// Consultas a ChatGPT (API de OpenAI, formato chat completions) en una tarea aparte.
#include <stdlib.h>
#include <string.h>
#include "cJSON.h"
#include "esp_crt_bundle.h"
#include "esp_heap_caps.h"
#include "esp_http_client.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"
#include "mbedtls/base64.h"
#include "interno.h"
#include "plataforma.h"

static const char *TAG = "consulta";
#define RESP_MAX (256 * 1024)

static SemaphoreHandle_t mutex, hay_pedido;
static struct {
    int id;
    const char *sistema;      // siempre son textos fijos
    char texto[2600];
    bool con_foto;
    nivel_t nivel;
} pedido;
static int listo_id, listo_estado;
static char *listo_texto;     // de la tarea hasta que se publica
static char *visto;           // lo que tiene en la mano la interfaz

int plat_consultar(const char *sistema, const char *texto, bool con_foto, nivel_t nivel)
{
    xSemaphoreTake(mutex, portMAX_DELAY);
    int id = ++pedido.id;
    pedido.sistema = sistema;
    strlcpy(pedido.texto, texto, sizeof pedido.texto);
    pedido.con_foto = con_foto;
    pedido.nivel = nivel;
    xSemaphoreGive(mutex);
    xSemaphoreGive(hay_pedido);
    return id;
}
int plat_respuesta(int id, const char **t)
{
    int e = 0;
    xSemaphoreTake(mutex, portMAX_DELAY);
    if (listo_id == id) {
        if (listo_texto) { free(visto); visto = listo_texto; listo_texto = NULL; }
        *t = visto ? visto : "";
        e = listo_estado;
    }
    xSemaphoreGive(mutex);
    return e;
}

static char *foto_en_texto(void)
{
    static const char PRE[] = "data:image/jpeg;base64,";
    size_t n, m = 0;
    uint8_t *f = camara_copiar_foto(&n);
    if (!f) return NULL;
    size_t cap = sizeof PRE + 4 * ((n + 2) / 3) + 1;
    char *s = heap_caps_malloc(cap, MALLOC_CAP_SPIRAM);
    if (s) {
        strcpy(s, PRE);
        if (mbedtls_base64_encode((unsigned char *)s + sizeof PRE - 1, cap - sizeof PRE + 1, &m, f, n)) { free(s); s = NULL; }
    }
    free(f);
    return s;
}
static void parte(cJSON *c, const char *tipo, cJSON *valor)
{
    cJSON *p = cJSON_CreateObject();
    cJSON_AddStringToObject(p, "type", tipo);
    cJSON_AddItemToObject(p, tipo, valor);
    cJSON_AddItemToArray(c, p);
}
static char *armar(const char *sistema, const char *texto, char *foto, nivel_t nivel)
{
    char modelo[64];
    bool ing = nivel == NIVEL_INGENIERIA;
    guardado_leer(ing ? "modelo_ing" : "modelo", modelo, sizeof modelo, ing ? MODELO_ING_DEFECTO : MODELO_DEFECTO);
    cJSON *r = cJSON_CreateObject();
    cJSON_AddStringToObject(r, "model", modelo);
    cJSON_AddStringToObject(r, "reasoning_effort", ing ? "medium" : "low");
    cJSON_AddNumberToObject(r, "max_completion_tokens", ing ? 12000 : 3000);
    cJSON *ms = cJSON_AddArrayToObject(r, "messages"), *s = cJSON_CreateObject(), *u = cJSON_CreateObject();
    cJSON_AddItemToArray(ms, s);
    cJSON_AddStringToObject(s, "role", "system");
    cJSON_AddStringToObject(s, "content", sistema);
    cJSON_AddItemToArray(ms, u);
    cJSON_AddStringToObject(u, "role", "user");
    cJSON *c = cJSON_AddArrayToObject(u, "content");
    parte(c, "text", cJSON_CreateString(texto));
    if (foto) {
        cJSON *i = cJSON_CreateObject();
        cJSON_AddItemToObject(i, "url", cJSON_CreateStringReference(foto));
        cJSON_AddStringToObject(i, "detail", "high");
        parte(c, "image_url", i);
    }
    char *j = cJSON_PrintUnformatted(r);
    cJSON_Delete(r);
    return j;
}

// Devuelve 1 o -1; *out queda con un texto nuevo (o NULL si no hubo memoria)
static int leer_respuesta(int cod, const char *cuerpo, char **out)
{
    int e = -1;
    cJSON *j = cJSON_Parse(cuerpo);
    cJSON *o = cJSON_GetArrayItem(cJSON_GetObjectItem(j, "choices"), 0);
    const char *t = cJSON_GetStringValue(cJSON_GetObjectItem(cJSON_GetObjectItem(o, "message"), "content"));
    const char *m = cJSON_GetStringValue(cJSON_GetObjectItem(cJSON_GetObjectItem(j, "error"), "message"));
    const char *fin = cJSON_GetStringValue(cJSON_GetObjectItem(o, "finish_reason"));
    if (cod == 200 && t && *t) {
        e = 1;
        if (fin && !strcmp(fin, "length")) { if (asprintf(out, "%s\n\n(La respuesta quedó cortada.)", t) < 0) *out = NULL; }
        else *out = strdup(t);
    } else if (cod == 200) *out = strdup("La respuesta llegó vacía. Probá de nuevo.");
    else if (cod == 401) *out = strdup("La clave de OpenAI no sirve. Cargala de nuevo en Ajustes.");
    else if (cod == 429) *out = strdup("Sin saldo en OpenAI o demasiadas consultas seguidas.");
    else if (asprintf(out, "Error %d. %.140s", cod, m ? m : "El servicio no respondió bien.") < 0) *out = NULL;
    cJSON_Delete(j);
    return e;
}

static int consultar(const char *sistema, const char *texto, bool con_foto, nivel_t nivel, char **out)
{
    estado_red_t red;
    plat_estado_red(&red);
    if (!red.conectado) { *out = strdup("No hay WiFi. Revisalo en Ajustes."); return -1; }
    if (!red.hay_clave) { *out = strdup("Falta la clave de OpenAI. Cargala en Ajustes."); return -1; }

    int e = -1, cod = 0;
    char url[200], clave[260], aut[280], *foto = NULL, *j = NULL, *r = NULL;
    esp_http_client_handle_t h = NULL;
    if (con_foto && !(foto = foto_en_texto())) { *out = strdup("No hay foto. Sacá una nueva."); return -1; }
    j = armar(sistema, texto, foto, nivel);
    free(foto);
    r = heap_caps_malloc(RESP_MAX, MALLOC_CAP_SPIRAM);
    if (!j || !r) { *out = strdup("No alcanzó la memoria."); goto fin; }

    guardado_leer("url", url, sizeof url, URL_DEFECTO);
    guardado_leer("api", clave, sizeof clave, "");
    snprintf(aut, sizeof aut, "Bearer %s", clave);
    esp_http_client_config_t c = {
        .url = url, .method = HTTP_METHOD_POST, .timeout_ms = 180000,
        .crt_bundle_attach = esp_crt_bundle_attach, .buffer_size = 4096, .buffer_size_tx = 2048,
        .disable_auto_redirect = true,     // la clave no viaja a otra direccion
    };
    h = esp_http_client_init(&c);
    if (!h) { *out = strdup("La dirección del servicio está mal."); goto fin; }
    esp_http_client_set_header(h, "Content-Type", "application/json");
    esp_http_client_set_header(h, "Authorization", aut);
    int n = strlen(j), k = 0, m = 0, l;
    ESP_LOGI(TAG, "Mando %d KB", n / 1024);
    if (esp_http_client_open(h, n) == ESP_OK) {
        while (k < n && (l = esp_http_client_write(h, j + k, n - k > 16384 ? 16384 : n - k)) > 0) k += l;
        if (k == n && esp_http_client_fetch_headers(h) >= 0) {
            cod = esp_http_client_get_status_code(h);
            while (m < RESP_MAX - 1 && (l = esp_http_client_read(h, r + m, RESP_MAX - 1 - m)) > 0) m += l;
        }
    }
    r[m] = 0;
    ESP_LOGI(TAG, "Codigo %d, %d bytes", cod, m);
    if (cod > 0) e = leer_respuesta(cod, r, out);
    else *out = strdup("No pude llegar a ChatGPT. Revisá que el WiFi tenga internet.");
fin:
    if (h) esp_http_client_cleanup(h);
    memset(clave, 0, sizeof clave);
    memset(aut, 0, sizeof aut);
    cJSON_free(j);
    free(r);
    return e;
}

static void tarea(void *x)
{
    (void)x;
    static char texto[sizeof pedido.texto];
    while (1) {
        xSemaphoreTake(hay_pedido, portMAX_DELAY);
        xSemaphoreTake(mutex, portMAX_DELAY);
        int id = pedido.id;
        const char *s = pedido.sistema;
        bool f = pedido.con_foto;
        nivel_t n = pedido.nivel;
        strcpy(texto, pedido.texto);
        xSemaphoreGive(mutex);
        char *t = NULL;
        int e = consultar(s, texto, f, n, &t);
        xSemaphoreTake(mutex, portMAX_DELAY);
        if (id == pedido.id) {             // si pidieron otra, esta se descarta
            free(listo_texto);
            listo_texto = t ? t : strdup("No alcanzó la memoria.");
            listo_estado = t ? e : -1;
            listo_id = id;
        } else free(t);
        xSemaphoreGive(mutex);
    }
}
void consulta_iniciar(void)
{
    mutex = xSemaphoreCreateMutex();
    hay_pedido = xSemaphoreCreateBinary();
    xTaskCreatePinnedToCore(tarea, "consulta", 12288, NULL, 3, NULL, 0);
}
