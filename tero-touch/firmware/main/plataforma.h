// Lo que la interfaz necesita del aparato. Hay dos versiones:
// la real (camara.c, red.c, consulta.c) y la de mentira (simulador/sim.c).
#pragma once
#include <stdbool.h>
#include <stdint.h>
#include "lvgl.h"
#include "textos.h"

// ---------- ajustes guardados
typedef enum { AJ_PANTALLA_INVERTIDA, AJ_GIRO_CAMARA, AJ_BRILLO, AJ_CANT } ajuste_t;
int  plat_ajuste(ajuste_t a);
void plat_guardar_ajuste(ajuste_t a, int valor);   // el brillo y la camara se aplican al toque
void plat_reiniciar(void);

// ---------- red
typedef struct {
    bool conectado;
    char red[33];
    char ip[16];
    bool hay_clave;       // hay clave de la API cargada (nunca se muestra)
} estado_red_t;
void plat_estado_red(estado_red_t *e);
// Prende una red propia con una pagina para cargar WiFi y clave.
bool plat_portal(char red[33], char clave[16]);

// ---------- camara
bool plat_camara_prender(void);
void plat_camara_apagar(void);
// Cuadro nuevo para mostrar, o NULL si no hay. Llamar desde la tarea de LVGL.
const lv_image_dsc_t *plat_camara_cuadro(void);
void plat_camara_foto(void);
int  plat_camara_foto_lista(void);                 // 0 esperando, 1 lista, -1 error

// ---------- ChatGPT
typedef enum { NIVEL_RAPIDO, NIVEL_INGENIERIA } nivel_t;
// Devuelve el numero de consulta. Una nueva reemplaza a la anterior.
int plat_consultar(const char *sistema, const char *texto, bool con_foto, nivel_t nivel);
// 0 esperando, 1 lista, -1 error (texto explica). El texto vale hasta la proxima consulta.
int plat_respuesta(int id, const char **texto);
