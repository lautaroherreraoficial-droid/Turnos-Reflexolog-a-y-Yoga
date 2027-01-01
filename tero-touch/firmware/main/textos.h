// Lo que se le pide a ChatGPT y la limpieza de lo que contesta.
#pragma once
typedef enum { TEMA_ELECTRICA, TEMA_FLUIDOS, TEMA_VIGAS, TEMA_OTRO, TEMA_CANT } tema_t;
extern const char *const TEMA_NOMBRE[TEMA_CANT];
extern const char *const PEDIDO_LEER[TEMA_CANT];      // primer paso: copiar los datos de la foto
extern const char *const PEDIDO_RESOLVER[TEMA_CANT];  // segundo paso: resolver
extern const char *const PEDIDO_CHARLA;
// Saca marcas de markdown y de LaTeX que la pantalla no dibuja. Modifica s.
void texto_limpiar(char *s);
