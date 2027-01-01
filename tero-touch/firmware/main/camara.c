// Camara OV5647: vista previa girada y achicada por hardware (PPA) y foto en JPEG.
// La cola de cuadros sigue el ejemplo 09_video_lcd_display de Waveshare.
#include <fcntl.h>
#include <stdatomic.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <unistd.h>
#include "driver/jpeg_encode.h"
#include "driver/ppa.h"
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_video_device.h"
#include "esp_video_init.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"
#include "linux/videodev2.h"
#include "interno.h"
#include "plataforma.h"

static const char *TAG = "camara";
#define BUFS      3
#define ALINEA    128
#define VISTA_MAX 480
#define JPEG_MAX  (1024 * 1024)

static int fd = -1;
static uint32_t ancho, alto;
static uint8_t *buf[BUFS];
static ppa_client_handle_t ppa;
static jpeg_encoder_handle_t jpeg;
static uint8_t *vista[2], *girada, *salida;   // salida: JPEG recien hecho
static size_t vista_n, girada_n, salida_n;
static lv_image_dsc_t dsc[2];
static int frente;                            // el que esta mostrando LVGL
static atomic_bool hay_nuevo, correr;
static atomic_int foto;                       // 0 nada, 1 pedida, 2 lista, -1 error
static SemaphoreHandle_t parada, mutex_foto;
static size_t foto_n;

static bool control(uint32_t id, int valor)
{
    struct v4l2_ext_control c = { .id = id, .value = valor };
    struct v4l2_ext_controls cs = { .ctrl_class = V4L2_CTRL_CLASS_USER, .count = 1, .controls = &c };
    return ioctl(fd, VIDIOC_S_EXT_CTRLS, &cs) == 0;
}

void camara_iniciar(i2c_master_bus_handle_t i2c)
{
    parada = xSemaphoreCreateBinary();
    mutex_foto = xSemaphoreCreateMutex();
    esp_video_init_csi_config_t csi = {
        .sccb_config = { .init_sccb = false, .i2c_handle = i2c, .freq = 400000 },
        .reset_pin = -1,
        .pwdn_pin = -1,
    };
    esp_video_init_config_t cfg = { .csi = &csi };
    if (esp_video_init(&cfg) != ESP_OK) { ESP_LOGE(TAG, "No aparece la camara"); return; }
    fd = open(ESP_VIDEO_MIPI_CSI_DEVICE_NAME, O_RDONLY);
    if (fd < 0) { ESP_LOGE(TAG, "No se pudo abrir la camara"); return; }

    struct v4l2_format f = { .type = V4L2_BUF_TYPE_VIDEO_CAPTURE };
    if (ioctl(fd, VIDIOC_G_FMT, &f)) goto mal;
    ancho = f.fmt.pix.width;
    alto = f.fmt.pix.height;
    f.fmt.pix.pixelformat = V4L2_PIX_FMT_RGB565;
    if (ioctl(fd, VIDIOC_S_FMT, &f)) goto mal;
    if (!control(V4L2_CID_VFLIP, 1) || !control(V4L2_CID_HFLIP, 1)) ESP_LOGW(TAG, "No se pudo espejar");

    ppa_client_config_t pc = { .oper_type = PPA_OPERATION_SRM };
    jpeg_encode_engine_cfg_t jc = { .timeout_ms = 1000 };
    if (ppa_register_client(&pc, &ppa) != ESP_OK || jpeg_new_encoder_engine(&jc, &jpeg) != ESP_OK) goto mal;
    vista_n = VISTA_MAX * VISTA_MAX * 2;
    for (int i = 0; i < 2; i++) vista[i] = heap_caps_aligned_calloc(ALINEA, 1, vista_n, MALLOC_CAP_SPIRAM);
    jpeg_encode_memory_alloc_cfg_t ent = { .buffer_direction = JPEG_ENC_ALLOC_INPUT_BUFFER };
    jpeg_encode_memory_alloc_cfg_t sal = { .buffer_direction = JPEG_ENC_ALLOC_OUTPUT_BUFFER };
    girada = jpeg_alloc_encoder_mem(ancho * alto * 2, &ent, &girada_n);
    salida = jpeg_alloc_encoder_mem(JPEG_MAX, &sal, &salida_n);
    if (!vista[0] || !vista[1] || !girada || !salida) goto mal;
    ESP_LOGI(TAG, "Camara lista: %u x %u", (unsigned)ancho, (unsigned)alto);
    return;
mal:
    ESP_LOGE(TAG, "La camara no se pudo configurar");
    close(fd);
    fd = -1;
}

// Gira y achica un cuadro. Devuelve el tamano que quedo.
static bool girar(const uint8_t *in, uint8_t *out, size_t out_n, float escala, uint32_t *w, uint32_t *h)
{
    // La camara esta alineada con el panel vertical: se compensa el giro de la pantalla,
    // mas lo que se haya elegido en Ajustes.
    int g = ((plat_ajuste(AJ_PANTALLA_INVERTIDA) ? 3 : 1) + plat_ajuste(AJ_GIRO_CAMARA)) % 4;
    uint32_t a = ancho * escala, b = alto * escala;
    *w = g % 2 ? b : a;
    *h = g % 2 ? a : b;
    ppa_srm_oper_config_t o = {
        .in = { .buffer = in, .pic_w = ancho, .pic_h = alto, .block_w = ancho, .block_h = alto, .srm_cm = PPA_SRM_COLOR_MODE_RGB565 },
        .out = { .buffer = out, .buffer_size = out_n, .pic_w = *w, .pic_h = *h, .srm_cm = PPA_SRM_COLOR_MODE_RGB565 },
        .rotation_angle = (ppa_srm_rotation_angle_t[]){ PPA_SRM_ROTATION_ANGLE_0, PPA_SRM_ROTATION_ANGLE_90, PPA_SRM_ROTATION_ANGLE_180, PPA_SRM_ROTATION_ANGLE_270 }[g],
        .scale_x = escala,
        .scale_y = escala,
        .mode = PPA_TRANS_MODE_BLOCKING,
    };
    return ppa_do_scale_rotate_mirror(ppa, &o) == ESP_OK;
}

static void sacar(const uint8_t *cuadro)
{
    uint32_t w, h, n = 0;
    bool ok = girar(cuadro, girada, girada_n, 1, &w, &h);
    if (ok) {
        jpeg_encode_cfg_t c = {
            .width = w, .height = h, .src_type = JPEG_ENCODE_IN_FORMAT_RGB565,
            .sub_sample = JPEG_DOWN_SAMPLING_YUV420, .image_quality = 85,
        };
        xSemaphoreTake(mutex_foto, portMAX_DELAY);
        ok = jpeg_encoder_process(jpeg, &c, girada, w * h * 2, salida, salida_n, &n) == ESP_OK && n;
        foto_n = ok ? n : 0;
        xSemaphoreGive(mutex_foto);
    }
    ESP_LOGI(TAG, "Foto %u x %u, %u KB", (unsigned)w, (unsigned)h, (unsigned)(n / 1024));
    foto = ok ? 2 : -1;
}

static void tarea(void *x)
{
    (void)x;
    // escala en dieciseisavos (lo que acepta la PPA) para que el lado mayor entre en 480
    uint32_t mayor = ancho > alto ? ancho : alto;
    float escala = (VISTA_MAX * 16 / mayor) / 16.0f;
    while (correr) {
        struct v4l2_buffer b = { .type = V4L2_BUF_TYPE_VIDEO_CAPTURE, .memory = V4L2_MEMORY_MMAP };
        if (ioctl(fd, VIDIOC_DQBUF, &b)) {
            ESP_LOGE(TAG, "Se corto la imagen");
            if (foto == 1) foto = -1;
            vTaskDelay(pdMS_TO_TICKS(100));
            continue;
        }
        if (foto == 1) sacar(buf[b.index]);
        if (!hay_nuevo) {
            int i = 1 - frente;
            uint32_t w, h;
            if (girar(buf[b.index], vista[i], vista_n, escala, &w, &h)) {
                dsc[i] = (lv_image_dsc_t){
                    .header = { .magic = LV_IMAGE_HEADER_MAGIC, .cf = LV_COLOR_FORMAT_RGB565, .w = w, .h = h, .stride = w * 2 },
                    .data_size = w * h * 2, .data = vista[i],
                };
                hay_nuevo = true;
            }
        }
        ioctl(fd, VIDIOC_QBUF, &b);
    }
    int t = V4L2_BUF_TYPE_VIDEO_CAPTURE;
    ioctl(fd, VIDIOC_STREAMOFF, &t);
    xSemaphoreGive(parada);
    vTaskDelete(NULL);
}

bool plat_camara_prender(void)
{
    if (fd < 0 || correr) return false;
    struct v4l2_requestbuffers r = { .count = BUFS, .type = V4L2_BUF_TYPE_VIDEO_CAPTURE, .memory = V4L2_MEMORY_MMAP };
    if (ioctl(fd, VIDIOC_REQBUFS, &r)) return false;
    for (int i = 0; i < BUFS; i++) {
        struct v4l2_buffer b = { .type = r.type, .memory = r.memory, .index = i };
        if (ioctl(fd, VIDIOC_QUERYBUF, &b)) return false;
        buf[i] = mmap(NULL, b.length, PROT_READ | PROT_WRITE, MAP_SHARED, fd, b.m.offset);
        if (!buf[i] || buf[i] == MAP_FAILED || ioctl(fd, VIDIOC_QBUF, &b)) return false;
    }
    int t = V4L2_BUF_TYPE_VIDEO_CAPTURE;
    if (ioctl(fd, VIDIOC_STREAMON, &t)) return false;
    foto = 0;
    hay_nuevo = false;
    correr = true;
    if (xTaskCreatePinnedToCore(tarea, "camara", 6144, NULL, 4, NULL, 1) != pdPASS) {
        correr = false;
        ioctl(fd, VIDIOC_STREAMOFF, &t);
        return false;
    }
    return true;
}
void plat_camara_apagar(void)
{
    if (!correr) return;
    correr = false;
    xSemaphoreTake(parada, portMAX_DELAY);
}
const lv_image_dsc_t *plat_camara_cuadro(void)
{
    if (!hay_nuevo) return NULL;
    frente = 1 - frente;
    hay_nuevo = false;
    return &dsc[frente];
}
void plat_camara_foto(void) { foto = 1; }
int plat_camara_foto_lista(void)
{
    int f = foto;
    return f == 2 ? 1 : f == -1 ? -1 : 0;
}
uint8_t *camara_copiar_foto(size_t *n)
{
    uint8_t *c = NULL;
    xSemaphoreTake(mutex_foto, portMAX_DELAY);
    *n = foto_n;
    if (foto_n && (c = heap_caps_malloc(foto_n, MALLOC_CAP_SPIRAM))) memcpy(c, salida, foto_n);
    xSemaphoreGive(mutex_foto);
    return c;
}
