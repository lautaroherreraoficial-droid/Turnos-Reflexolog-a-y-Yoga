// Tero Touch - arranque
#include "bsp/esp-bsp.h"
#include "esp_log.h"
#include "esp_system.h"
#include "nvs.h"
#include "nvs_flash.h"
#include "interno.h"
#include "plataforma.h"
#include "ui.h"

static const char *TAG = "tero";
static const char *const NOMBRE[AJ_CANT] = { "pant_inv", "cam_giro", "brillo" };
static int ajuste[AJ_CANT] = { 0, 0, 80 };

int plat_ajuste(ajuste_t a) { return ajuste[a]; }
void plat_guardar_ajuste(ajuste_t a, int v)
{
    if (a == AJ_BRILLO) bsp_display_brightness_set(v);
    if (ajuste[a] == v) return;
    ajuste[a] = v;
    nvs_handle_t h;
    if (nvs_open("tero", NVS_READWRITE, &h) != ESP_OK) return;
    nvs_set_i32(h, NOMBRE[a], v);
    nvs_commit(h);
    nvs_close(h);
}
void plat_reiniciar(void) { esp_restart(); }

void app_main(void)
{
    esp_err_t e = nvs_flash_init();
    if (e == ESP_ERR_NVS_NO_FREE_PAGES || e == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        e = nvs_flash_init();
    }
    ESP_ERROR_CHECK(e);
    nvs_handle_t h;
    if (nvs_open("tero", NVS_READONLY, &h) == ESP_OK) {
        for (int i = 0; i < AJ_CANT; i++) {
            int32_t v;
            if (nvs_get_i32(h, NOMBRE[i], &v) == ESP_OK) ajuste[i] = v;
        }
        nvs_close(h);
    }

    // El panel es vertical (480 x 800). Se usa acostado: LVGL gira el dibujo y aca se gira el tactil.
    bool inv = ajuste[AJ_PANTALLA_INVERTIDA];
    bsp_display_cfg_t cfg = {
        .lv_adapter_cfg = ESP_LV_ADAPTER_DEFAULT_CONFIG(),
        .rotation = inv ? ESP_LV_ADAPTER_ROTATE_270 : ESP_LV_ADAPTER_ROTATE_90,
        .tear_avoid_mode = ESP_LV_ADAPTER_TEAR_AVOID_MODE_TRIPLE_PARTIAL,
        .touch_flags = { .swap_xy = 1, .mirror_x = !inv, .mirror_y = inv },
    };
    cfg.lv_adapter_cfg.task_stack_size = 16 * 1024;
    if (!bsp_display_start_with_config(&cfg)) {
        ESP_LOGE(TAG, "La pantalla no arranca");
        return;
    }
    consulta_iniciar();
    red_iniciar();
    camara_iniciar(bsp_i2c_get_handle());

    ESP_ERROR_CHECK(bsp_display_lock(-1));
    ui_iniciar();
    bsp_display_unlock();
    bsp_display_brightness_set(ajuste[AJ_BRILLO]);
    ESP_LOGI(TAG, "Listo. Memoria libre: %u KB", (unsigned)(esp_get_free_heap_size() / 1024));
}
