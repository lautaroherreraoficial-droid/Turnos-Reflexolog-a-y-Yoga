#include "calculos.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define PI 3.14159265358979323846
#define N(x, d) calc_num((char[24]){0}, 24, (x), (d))

const char *calc_num(char *b, size_t n, double x, int dec)
{
    snprintf(b, n, "%.*f", dec, x);
    char *p = strchr(b, '.');
    if (p) {
        char *f = b + strlen(b) - 1;
        while (f > p && *f == '0') *f-- = 0;
        if (f == p) *f = 0; else *p = ',';
    }
    if (!strcmp(b, "-0")) strcpy(b, "0");
    return b;
}

double calc_leer(const char *s)
{
    char b[24];
    size_t n = s ? strlen(s) : 0;
    if (!n || n >= sizeof b) return NAN;
    int puntos = 0, digitos = 0;
    for (size_t i = 0; i <= n; i++) {
        char c = s[i] == ',' ? '.' : s[i];
        if (c == '.') puntos++;
        else if (c >= '0' && c <= '9') digitos++;
        else if (c) return NAN;
        b[i] = c;
    }
    return puntos > 1 || !digitos ? NAN : strtod(b, NULL);
}

void calc_resolver(const calculadora_t *c, const double *v, resultado_t *r)
{
    memset(r, 0, sizeof *r);
    for (int i = 0; i < c->cant; i++) {
        const campo_t *k = &c->campos[i];
        if (k->opciones) continue;
        if (isnan(v[i]) || v[i] < 0 || (v[i] == 0 && !k->admite_cero)) {
            strcpy(r->titulo, "Falta un dato");
            snprintf(r->detalle, sizeof r->detalle, "Revisá: %s.", k->nombre);
            return;
        }
    }
    r->ok = true;
    c->calcular(v, r);
}

// ---------- caida de tension (se desprecia la reactancia del cable)
static const double SECCIONES[] = { 1.5, 2.5, 4, 6, 10, 16, 25, 35 };
#define RHO_CU_70 0.0225   // ohm mm2/m, cobre a 70 grados

static void electrica(const double *v, resultado_t *r)
{
    bool tri = (int)v[0] == 1;
    double U = tri ? 380 : 220, P = v[1], L = v[2], S = SECCIONES[(int)v[3]], cosfi = v[4];
    if (cosfi > 1) {
        r->ok = false;
        strcpy(r->titulo, "Revisá el cos φ");
        strcpy(r->detalle, "No puede ser mayor que 1.");
        return;
    }
    double I = P / ((tri ? sqrt(3) : 1) * U * cosfi);
    double dU = (tri ? sqrt(3) : 2) * L * I * RHO_CU_70 * cosfi / S;
    snprintf(r->titulo, sizeof r->titulo, "Cae %s %%", N(dU / U * 100, 2));
    snprintf(r->detalle, sizeof r->detalle,
             "%s V con %s A. Cobre a 70 °C.\n"
             "Referencia usual: 3 %% en iluminación, 5 %% en otros usos.\n"
             "Falta verificar corriente admisible y térmica (AEA 90364).",
             N(dU, 2), N(I, 1));
}

const calculadora_t CALC_ELECTRICA = {
    "Caída de tensión", 5, {
        { "Red", "220 V monofásica\n380 V trifásica", 0, false },
        { "Potencia (W)", NULL, 3000, false },
        { "Largo (m)", NULL, 25, false },
        { "Sección (mm²)", "1,5\n2,5\n4\n6\n10\n16\n25\n35", 1, false },
        { "cos φ", NULL, 0.9, false },
    }, electrica
};

// ---------- perdida de carga: Darcy-Weisbach con f de Swamee-Jain
static void fluidos(const double *v, resultado_t *r)
{
    double D = v[1] / 1000, L = v[2], e = v[3] / 1000, nu = 1.004e-6;
    double V = v[0] / 60000 / (PI * D * D / 4), Re = V * D / nu;
    double f = Re < 2300 ? 64 / Re : 0.25 / pow(log10(e / (3.7 * D) + 5.74 / pow(Re, 0.9)), 2);
    double h = f * L / D * V * V / (2 * 9.81);
    const char *reg = Re < 2300 ? "laminar" : Re < 4000 ? "transición, poco confiable" : "turbulento";
    snprintf(r->titulo, sizeof r->titulo, "Pierde %s m", N(h, 2));
    snprintf(r->detalle, sizeof r->detalle,
             "Son %s kPa. Velocidad: %s m/s.\n"
             "Re = %s (%s), f = %s.\n"
             "Agua a 20 °C, tramo recto, sin codos ni válvulas.",
             N(h * 9.79, 1), N(V, 2), N(Re, 0), reg, N(f, 4));
}

const calculadora_t CALC_FLUIDOS = {
    "Pérdida de carga", 4, {
        { "Caudal (L/min)", NULL, 60, false },
        { "Diámetro interior (mm)", NULL, 26, false },
        { "Largo (m)", NULL, 30, false },
        { "Rugosidad (mm)", NULL, 0.0015, true },
    }, fluidos
};

// ---------- viga simplemente apoyada, carga repartida + puntual al centro
static void viga(const double *v, resultado_t *r)
{
    double L = v[0], q = v[1], P = v[2], EI = v[4] * 1e6 * v[3] * 1e-8;   // kN m2
    double R = q * L / 2 + P / 2, M = q * L * L / 8 + P * L / 4;
    double w = 5 * q * pow(L, 4) / (384 * EI) + P * pow(L, 3) / (48 * EI);
    if (q == 0 && P == 0) {
        r->ok = false;
        strcpy(r->titulo, "Falta la carga");
        strcpy(r->detalle, "Cargá la repartida, la del centro o las dos.");
        return;
    }
    snprintf(r->titulo, sizeof r->titulo, "M máx %s kN·m", N(M, 2));
    snprintf(r->detalle, sizeof r->detalle,
             "Cada apoyo: %s kN.\n"
             "Flecha al centro: %s mm (L/%s).\n"
             "No verifica tensión ni pandeo lateral.",
             N(R, 2), N(w * 1000, 2), N(L / w, 0));
}

const calculadora_t CALC_VIGA = {
    "Viga simplemente apoyada", 5, {
        { "Luz (m)", NULL, 4, false },
        { "Repartida (kN/m)", NULL, 5, true },
        { "Al centro (kN)", NULL, 0, true },
        { "Inercia (cm⁴)", NULL, 1710, false },
        { "Módulo E (GPa)", NULL, 200, false },
    }, viga
};
