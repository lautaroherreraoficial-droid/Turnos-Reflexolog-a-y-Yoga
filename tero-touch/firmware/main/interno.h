// Cosas compartidas entre los archivos de la placa (la interfaz usa plataforma.h)
#pragma once
#include <stddef.h>
#include <stdint.h>
#include "driver/i2c_master.h"
#include "esp_err.h"

// red.c
void red_iniciar(void);
// Lee un texto guardado; si no hay, copia el valor por defecto.
void guardado_leer(const char *clave, char *b, size_t n, const char *defecto);
#define URL_DEFECTO     "https://api.openai.com/v1/chat/completions"
#define MODELO_DEFECTO  "gpt-6-luna"
#define MODELO_ING_DEFECTO "gpt-6.1-terra"

// camara.c
void camara_iniciar(i2c_master_bus_handle_t i2c);
// Copia de la ultima foto en JPEG (liberar con free), o NULL
uint8_t *camara_copiar_foto(size_t *n);

// consulta.c
void consulta_iniciar(void);
