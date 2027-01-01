// Cuentas de ingenieria. C puro: se prueba en la PC sin la placa.
#pragma once
#include <stdbool.h>
#include <stddef.h>

#define CALC_MAX_CAMPOS 6

typedef struct {
    const char *nombre;
    const char *opciones;   // NULL = numero; si no, opciones separadas por \n
    double inicial;         // valor inicial, o indice de la opcion
    bool admite_cero;
} campo_t;

typedef struct {
    bool ok;
    char titulo[48];
    char detalle[420];
} resultado_t;

typedef struct {
    const char *nombre;
    int cant;
    campo_t campos[CALC_MAX_CAMPOS];
    void (*calcular)(const double *v, resultado_t *r);
} calculadora_t;

extern const calculadora_t CALC_ELECTRICA, CALC_FLUIDOS, CALC_VIGA;

// Valida los campos y calcula. v tiene un valor por campo (NAN si esta vacio).
void calc_resolver(const calculadora_t *c, const double *v, resultado_t *r);
// Lee un numero escrito con coma o punto. Devuelve NAN si no es valido.
double calc_leer(const char *s);
// Escribe un numero con coma decimal y sin ceros de mas.
const char *calc_num(char *b, size_t n, double x, int dec);
