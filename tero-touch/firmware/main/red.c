// WiFi (lo maneja el ESP32-C6 de la placa) y pagina para configurar desde el telefono.
#include <stdlib.h>
#include <string.h>
#include "esp_event.h"
#include "esp_http_server.h"
#include "esp_log.h"
#include "esp_mac.h"
#include "esp_netif.h"
#include "esp_random.h"
#include "esp_timer.h"
#include "esp_wifi.h"
#include "nvs.h"
#include "interno.h"
#include "plataforma.h"

static const char *TAG = "red";
static esp_timer_handle_t reintento;
static volatile bool conectado, portal;
static bool wifi_ok;
static char red_actual[33], ip[16];
static int cual;              // 0 o 1: red guardada que se esta probando

void guardado_leer(const char *k, char *b, size_t n, const char *d)
{
    nvs_handle_t h;
    size_t m = n;
    bool ok = false;
    if (nvs_open("tero", NVS_READONLY, &h) == ESP_OK) {
        ok = nvs_get_str(h, k, b, &m) == ESP_OK && *b;
        nvs_close(h);
    }
    if (!ok) strlcpy(b, d, n);
}

static void conectar(void *x)
{
    (void)x;
    if (portal) return;
    char s[33], c[65];
    for (int i = 0; i < 2; i++) {          // se alternan las dos redes guardadas
        guardado_leer(cual ? "red2" : "red1", s, sizeof s, "");
        guardado_leer(cual ? "clave2" : "clave1", c, sizeof c, "");
        cual = !cual;
        if (*s) break;
    }
    strlcpy(red_actual, s, sizeof red_actual);
    if (!*s) return;
    wifi_config_t w = { 0 };
    memcpy(w.sta.ssid, s, strlen(s));
    memcpy(w.sta.password, c, strlen(c));
    esp_wifi_set_config(WIFI_IF_STA, &w);
    esp_wifi_connect();
}
static void evento(void *x, esp_event_base_t b, int32_t id, void *d)
{
    (void)x;
    if (b == WIFI_EVENT && id == WIFI_EVENT_STA_START) conectar(NULL);
    else if (b == WIFI_EVENT && id == WIFI_EVENT_STA_DISCONNECTED) {
        conectado = false;
        if (!portal) { esp_timer_stop(reintento); esp_timer_start_once(reintento, 3000000); }
    } else if (b == IP_EVENT && id == IP_EVENT_STA_GOT_IP) {
        snprintf(ip, sizeof ip, IPSTR, IP2STR(&((ip_event_got_ip_t *)d)->ip_info.ip));
        conectado = true;
        ESP_LOGI(TAG, "Conectado");
    }
}
void red_iniciar(void)
{
    ESP_ERROR_CHECK(esp_netif_init());
    ESP_ERROR_CHECK(esp_event_loop_create_default());
    esp_netif_create_default_wifi_sta();
    esp_netif_create_default_wifi_ap();
    const esp_timer_create_args_t t = { .callback = conectar, .name = "wifi" };
    ESP_ERROR_CHECK(esp_timer_create(&t, &reintento));
    wifi_init_config_t c = WIFI_INIT_CONFIG_DEFAULT();
    // Si el C6 no contesta, Tero arranca igual: las calculadoras no usan WiFi
    if (esp_wifi_init(&c) != ESP_OK) { ESP_LOGE(TAG, "El modulo WiFi no responde"); return; }
    esp_wifi_set_storage(WIFI_STORAGE_RAM);
    esp_event_handler_register(WIFI_EVENT, ESP_EVENT_ANY_ID, evento, NULL);
    esp_event_handler_register(IP_EVENT, IP_EVENT_STA_GOT_IP, evento, NULL);
    esp_wifi_set_mode(WIFI_MODE_STA);
    wifi_ok = esp_wifi_start() == ESP_OK;
}
void plat_estado_red(estado_red_t *e)
{
    char k[260];
    memset(e, 0, sizeof *e);
    e->conectado = conectado;
    strlcpy(e->red, red_actual, sizeof e->red);
    strlcpy(e->ip, ip, sizeof e->ip);
    guardado_leer("api", k, sizeof k, "");
    e->hay_clave = *k;
    memset(k, 0, sizeof k);
}

// ---------- pagina de configuracion
static const struct { const char *k, *nombre, *pista; bool secreto; size_t max; } CAMPOS[] = {
    { "red1", "WiFi de tu casa", "nombre de la red, de 2,4 GHz", false, 32 },
    { "clave1", "Contraseña de esa red", "", true, 63 },
    { "red2", "Segunda red (opcional)", "por ejemplo, la del teléfono", false, 32 },
    { "clave2", "Contraseña de la segunda", "", true, 63 },
    { "api", "Clave de la API de OpenAI", "sk-...", true, 250 },
    { "modelo", "Modelo rápido", MODELO_DEFECTO, false, 60 },
    { "modelo_ing", "Modelo para ejercicios", MODELO_ING_DEFECTO, false, 60 },
    { "url", "Dirección del servicio", URL_DEFECTO, false, 190 },
};
#define CANT (sizeof CAMPOS / sizeof *CAMPOS)

static void escapado(httpd_req_t *r, const char *s)
{
    char b[8];
    for (; *s; s++) {
        if (strchr("&<>\"'", *s)) snprintf(b, sizeof b, "&#%d;", *s);
        else { b[0] = *s; b[1] = 0; }
        httpd_resp_sendstr_chunk(r, b);
    }
}
static esp_err_t pagina(httpd_req_t *r)
{
    char v[260];
    httpd_resp_set_type(r, "text/html; charset=utf-8");
    httpd_resp_set_hdr(r, "Cache-Control", "no-store");
    httpd_resp_sendstr_chunk(r, "<!DOCTYPE html><html lang=es><meta name=viewport content='width=device-width,initial-scale=1'><title>Tero</title>"
        "<style>body{font:17px system-ui;max-width:460px;margin:auto;padding:16px}label{display:block;margin:14px 0}input,button{font:inherit;width:100%;padding:12px;box-sizing:border-box;border:1px solid #999;border-radius:8px}button{background:#0e7490;color:#fff;border:0}</style>"
        "<h1>Configurar Tero</h1><p>Lo que dejes vacío queda como estaba. Las claves guardadas no se muestran.</p><form method=post>");
    for (size_t i = 0; i < CANT; i++) {
        guardado_leer(CAMPOS[i].k, v, sizeof v, "");
        httpd_resp_sendstr_chunk(r, "<label>");
        httpd_resp_sendstr_chunk(r, CAMPOS[i].nombre);
        httpd_resp_sendstr_chunk(r, CAMPOS[i].secreto ? "<input type=password autocomplete=off name=" : "<input autocapitalize=none name=");
        httpd_resp_sendstr_chunk(r, CAMPOS[i].k);
        httpd_resp_sendstr_chunk(r, " placeholder=\"");
        httpd_resp_sendstr_chunk(r, CAMPOS[i].secreto && *v ? "ya está guardada" : CAMPOS[i].pista);
        httpd_resp_sendstr_chunk(r, "\" value=\"");
        if (!CAMPOS[i].secreto) escapado(r, v);
        httpd_resp_sendstr_chunk(r, "\"></label>");
    }
    memset(v, 0, sizeof v);
    httpd_resp_sendstr_chunk(r, "<button>Guardar</button></form></html>");
    return httpd_resp_sendstr_chunk(r, NULL);
}
static int hexa(char c) { return c >= '0' && c <= '9' ? c - '0' : (c | 32) >= 'a' && (c | 32) <= 'f' ? (c | 32) - 'a' + 10 : -1; }
static void decodificar(char *s)
{
    char *d = s;
    for (; *s; s++) {
        int a, b;
        if (*s == '+') *d++ = ' ';
        else if (*s == '%' && (a = hexa(s[1])) >= 0 && (b = hexa(s[2])) >= 0) { *d++ = a * 16 + b; s += 2; }
        else *d++ = *s;
    }
    *d = 0;
}
static esp_err_t guardar(httpd_req_t *r)
{
    const char *mal = NULL;
    size_t n = r->content_len, k = 0;
    if (n > 4096) return httpd_resp_send_err(r, HTTPD_400_BAD_REQUEST, "Demasiado largo");
    char *c = calloc(1, n + 1), *v = malloc(1024);
    nvs_handle_t h;
    if (!c || !v) { free(c); free(v); return httpd_resp_send_500(r); }
    while (k < n) {
        int l = httpd_req_recv(r, c + k, n - k);
        if (l <= 0) { free(c); free(v); return ESP_FAIL; }
        k += l;
    }
    if (nvs_open("tero", NVS_READWRITE, &h) == ESP_OK) {
        for (size_t i = 0; i < CANT; i++) {
            if (httpd_query_key_value(c, CAMPOS[i].k, v, 1024) != ESP_OK || !*v) continue;
            decodificar(v);
            if (strlen(v) > CAMPOS[i].max) { mal = CAMPOS[i].nombre; continue; }
            if (!strcmp(CAMPOS[i].k, "url") && strncmp(v, "https://", 8)) { mal = "Dirección del servicio (tiene que empezar con https://)"; continue; }
            if (nvs_set_str(h, CAMPOS[i].k, v) != ESP_OK) mal = CAMPOS[i].nombre;
        }
        if (nvs_commit(h) != ESP_OK) mal = "la memoria";
        nvs_close(h);
    } else mal = "la memoria";
    memset(c, 0, n);
    memset(v, 0, 1024);
    free(c);
    free(v);
    httpd_resp_set_type(r, "text/html; charset=utf-8");
    httpd_resp_sendstr_chunk(r, "<!DOCTYPE html><meta name=viewport content='width=device-width'><body style='font:20px system-ui;padding:20px'>");
    httpd_resp_sendstr_chunk(r, mal ? "No se pudo guardar: " : "Guardado. Tocá <b>Listo, reiniciar</b> en Tero.");
    if (mal) { httpd_resp_sendstr_chunk(r, mal); httpd_resp_sendstr_chunk(r, ". <a href='/'>Volver</a>"); }
    return httpd_resp_sendstr_chunk(r, NULL);
}
bool plat_portal(char red[33], char clave[16])
{
    static char nombre[33], pase[16];
    if (!wifi_ok) return false;
    if (!portal) {
        uint8_t mac[6] = { 0 };
        esp_read_mac(mac, ESP_MAC_BASE);
        snprintf(nombre, sizeof nombre, "Tero-%02X%02X", mac[4], mac[5]);
        snprintf(pase, sizeof pase, "%08u", (unsigned)(esp_random() % 100000000));
        portal = true;
        conectado = false;
        esp_timer_stop(reintento);
        wifi_config_t w = { .ap = { .max_connection = 2, .authmode = WIFI_AUTH_WPA2_PSK, .channel = 6 } };
        strlcpy((char *)w.ap.ssid, nombre, sizeof w.ap.ssid);
        strlcpy((char *)w.ap.password, pase, sizeof w.ap.password);
        esp_wifi_disconnect();
        httpd_handle_t s;
        httpd_config_t c = HTTPD_DEFAULT_CONFIG();
        c.stack_size = 8192;
        const httpd_uri_t ver = { "/", HTTP_GET, pagina, NULL }, gua = { "/", HTTP_POST, guardar, NULL };
        if (esp_wifi_set_mode(WIFI_MODE_AP) != ESP_OK || esp_wifi_set_config(WIFI_IF_AP, &w) != ESP_OK || httpd_start(&s, &c) != ESP_OK) {
            portal = false;
            return false;
        }
        httpd_register_uri_handler(s, &ver);
        httpd_register_uri_handler(s, &gua);
    }
    strcpy(red, nombre);
    strcpy(clave, pase);
    return true;
}
