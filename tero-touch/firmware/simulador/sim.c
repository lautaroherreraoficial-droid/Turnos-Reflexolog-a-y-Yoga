// Prueba las cuentas y recorre la interfaz en la PC, con camara, red y ChatGPT de mentira.
// Guarda una captura .ppm de cada pantalla.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "calculos.h"
#include "plataforma.h"
#include "textos.h"
#include "ui.h"

static int fallas;
#define VER(c) do { if (!(c)) { printf("FALLA %s:%d  %s\n", __FILE__, __LINE__, #c); fallas++; } } while (0)

// ---------- aparato de mentira
static int aj[AJ_CANT] = { 0, 0, 80 }, reinicios, id_consulta, demora, modo_error, prendida;
static bool foto_pedida, ultima_con_foto;
static char ultimo_texto[3000];
static const char *ultimo_sistema;
static uint16_t cuadro[360 * 480];
static lv_image_dsc_t img;

int plat_ajuste(ajuste_t a) { return aj[a]; }
void plat_guardar_ajuste(ajuste_t a, int v) { aj[a] = v; }
void plat_reiniciar(void) { reinicios++; }
void plat_estado_red(estado_red_t *e) { *e = (estado_red_t){ true, "Casa", "192.168.0.35", true }; }
bool plat_portal(char r[33], char c[16]) { strcpy(r, "Tero-3F2A"); strcpy(c, "48213907"); return true; }
bool plat_camara_prender(void) { prendida++; return true; }
void plat_camara_apagar(void) { prendida--; }
const lv_image_dsc_t *plat_camara_cuadro(void)
{
    for (int y = 0; y < 480; y++) for (int x = 0; x < 360; x++) cuadro[y * 360 + x] = (y / 24 + x / 24) % 2 ? 0xef5d : 0xd69a;
    img.header.magic = LV_IMAGE_HEADER_MAGIC;
    img.header.cf = LV_COLOR_FORMAT_RGB565;
    img.header.w = 360; img.header.h = 480; img.header.stride = 720;
    img.data_size = sizeof cuadro; img.data = (const uint8_t *)cuadro;
    return &img;
}
void plat_camara_foto(void) { foto_pedida = true; }
int plat_camara_foto_lista(void) { return foto_pedida ? (foto_pedida = false, 1) : 0; }
int plat_consultar(const char *s, const char *t, bool f, nivel_t n)
{
    (void)n;
    ultimo_sistema = s; ultima_con_foto = f; demora = 3;
    snprintf(ultimo_texto, sizeof ultimo_texto, "%s", t);
    return ++id_consulta;
}
int plat_respuesta(int id, const char **t)
{
    if (id != id_consulta || demora-- > 0) return 0;
    demora = 0;
    if (modo_error) { *t = "No hay WiFi. Revisalo en Ajustes."; return -1; }
    if (ultimo_sistema == PEDIDO_LEER[TEMA_VIGAS])
        *t = "**Viga** simplemente apoyada\nApoyo fijo en A, móvil en B\nL = 4 m\nq = 5 kN/m en toda la luz\nPide: reacciones y momento máximo";
    else if (ultima_con_foto)
        *t = "## Resultado\nRA = RB = 10 kN\nM máx = 10 kN·m, en el centro\n\nFórmulas\nRA = RB = q·L/2\nM máx = q·L²/8\n\nCuentas\nRA = 5 × 4 / 2 = 10 kN\nM = 5 × 4² / 8 = 10 kN·m\n\n"
             "Control\nΣFy: 10 + 10 − 5 × 4 = 0 ✓\nΣM en A: 5 × 4 × 2 − 10 × 4 = 0";
    else *t = "Todo listo.";
    return 1;
}

// ---------- pantalla y dedo
static uint16_t px[800 * 480];
static uint32_t ahora;
static int dedo_x, dedo_y;
static bool dedo;
static const char *carpeta;
static uint32_t reloj_ms(void) { return ahora; }
static void volcar(lv_display_t *d, const lv_area_t *a, uint8_t *b) { (void)a; (void)b; lv_display_flush_ready(d); }
static void leer(lv_indev_t *i, lv_indev_data_t *d)
{
    (void)i; d->point.x = dedo_x; d->point.y = dedo_y;
    d->state = dedo ? LV_INDEV_STATE_PRESSED : LV_INDEV_STATE_RELEASED;
}
static void pasar(int ms) { for (int k = 0; k < ms; k += 10) { ahora += 10; lv_timer_handler(); } }
static void tocar(int x, int y) { dedo_x = x; dedo_y = y; dedo = true; pasar(80); dedo = false; pasar(160); }
static void captura(const char *n)
{
    char p[300];
    lv_obj_invalidate(lv_screen_active()); pasar(60);
    snprintf(p, sizeof p, "%s/%s.ppm", carpeta, n);
    FILE *f = fopen(p, "wb");
    if (!f) { perror(p); exit(2); }
    fprintf(f, "P6\n800 480\n255\n");
    for (int i = 0; i < 800 * 480; i++) { uint16_t c = px[i]; fputc((c >> 11) * 255 / 31, f); fputc((c >> 5 & 63) * 255 / 63, f); fputc((c & 31) * 255 / 31, f); }
    fclose(f);
}
// Busca un texto visible en la pantalla
static lv_obj_t *buscar(lv_obj_t *o, const char *t)
{
    if (lv_obj_has_flag(o, LV_OBJ_FLAG_HIDDEN)) return NULL;
    if (lv_obj_check_type(o, &lv_label_class) && strstr(lv_label_get_text(o), t)) return o;
    for (uint32_t i = 0; i < lv_obj_get_child_count(o); i++) { lv_obj_t *r = buscar(lv_obj_get_child(o, i), t); if (r) return r; }
    return NULL;
}
static bool hay(const char *t) { return buscar(lv_screen_active(), t) != NULL; }
static void boton(const char *t)
{
    lv_obj_t *o = buscar(lv_screen_active(), t);
    if (!o) { printf("FALLA no esta el boton \"%s\"\n", t); fallas++; return; }
    lv_area_t a; lv_obj_update_layout(o); lv_obj_get_coords(o, &a);
    tocar((a.x1 + a.x2) / 2, (a.y1 + a.y2) / 2);
}

// ---------- cuentas, contra valores hechos a mano
static void probar_cuentas(void)
{
    resultado_t r; char b[24];
    calc_resolver(&CALC_ELECTRICA, (double[]){ 0, 3000, 25, 1, .9 }, &r);
    VER(r.ok && !strcmp(r.titulo, "Cae 2,79 %")); VER(strstr(r.detalle, "6,14 V con 15,2 A"));
    calc_resolver(&CALC_ELECTRICA, (double[]){ 1, 10000, 50, 3, .85 }, &r);   // I 17,87 A, dU = L P rho / (S U) = 4,93 V
    VER(strstr(r.detalle, "4,93 V con 17,9 A")); VER(!strcmp(r.titulo, "Cae 1,3 %"));
    calc_resolver(&CALC_ELECTRICA, (double[]){ 0, 3000, 25, 1, 1.2 }, &r); VER(!r.ok);
    calc_resolver(&CALC_FLUIDOS, (double[]){ 60, 26, 30, .0015 }, &r);
    VER(!strcmp(r.titulo, "Pierde 4,4 m")); VER(strstr(r.detalle, "turbulento"));
    calc_resolver(&CALC_FLUIDOS, (double[]){ 1, 20, 10, 0 }, &r);              // laminar: h = 128 nu L Q/(pi g D^4) = 0,0043 m
    VER(strstr(r.detalle, "laminar")); VER(!strcmp(r.titulo, "Pierde 0 m"));
    calc_resolver(&CALC_VIGA, (double[]){ 4, 5, 0, 1710, 200 }, &r);
    VER(!strcmp(r.titulo, "M máx 10 kN·m")); VER(strstr(r.detalle, "4,87 mm (L/821)"));
    calc_resolver(&CALC_VIGA, (double[]){ 4, 0, 10, 1710, 200 }, &r);          // PL/4 = 10; PL3/48EI = 3,90 mm
    VER(!strcmp(r.titulo, "M máx 10 kN·m")); VER(strstr(r.detalle, "3,9 mm"));
    calc_resolver(&CALC_VIGA, (double[]){ 4, 0, 0, 1710, 200 }, &r); VER(!r.ok);
    calc_resolver(&CALC_VIGA, (double[]){ NAN, 5, 0, 1710, 200 }, &r); VER(!r.ok && strstr(r.detalle, "Luz"));
    VER(calc_leer("2,5") == 2.5 && calc_leer("0.0015") == .0015 && isnan(calc_leer("")) && isnan(calc_leer(",")) && isnan(calc_leer("1,2,3")) && isnan(calc_leer("nan")));
    VER(!strcmp(calc_num(b, 24, 1710, 0), "1710") && !strcmp(calc_num(b, 24, 0.0015, 4), "0,0015") && !strcmp(calc_num(b, 24, -0.001, 1), "0"));
    char t[] = "## Hola\n**uno** `dos` \\(x\\) #3\n#";
    texto_limpiar(t); VER(!strcmp(t, "Hola\nuno dos x #3\n"));
}

int main(int c, char **v)
{
    carpeta = c > 1 ? v[1] : ".";
    probar_cuentas();
    lv_init(); lv_tick_set_cb(reloj_ms);
    lv_display_t *d = lv_display_create(800, 480);
    lv_display_set_buffers(d, px, NULL, sizeof px, LV_DISPLAY_RENDER_MODE_DIRECT);
    lv_display_set_flush_cb(d, volcar);
    lv_indev_t *i = lv_indev_create(); lv_indev_set_type(i, LV_INDEV_TYPE_POINTER); lv_indev_set_read_cb(i, leer);
    ui_iniciar(); pasar(100);
    captura("1-menu");

    boton("Eléctrica"); VER(hay("Cae 2,79 %")); captura("2-electrica");
    tocar(390, 200); pasar(300); captura("2b-opciones");
    lv_obj_t *lista = lv_obj_get_child_by_type(lv_screen_active(), 1, &lv_dropdown_class);   // la segunda: seccion
    VER(lista && lv_dropdown_is_open(lista));
    if (lista) {
        lv_area_t z;
        lv_obj_get_coords(lv_dropdown_get_list(lista), &z);
        tocar((z.x1 + z.x2) / 2, z.y1 + (z.y2 - z.y1) / 2);
        VER(!lv_dropdown_is_open(lista) && !hay("Cae 2,79 %"));
    }
    boton("Volver");
    boton("Fluidos"); VER(hay("Pierde 4,4 m")); captura("3-fluidos"); boton("Volver");
    boton("Vigas"); VER(hay("M máx 10 kN·m"));
    tocar(750, 188); VER(hay("M máx 22,5 kN·m"));         // tecla 6: reemplaza la luz, 5 x 6 x 6 / 8
    tocar(576, 350); tocar(663, 188); VER(hay("M máx 26,41 kN·m"));   // 6,5 m
    captura("4-viga"); tocar(598, 438); VER(hay("Falta un dato"));
    boton("Volver");

    boton("Cámara"); pasar(200); VER(prendida == 1); captura("5-camara");
    boton("Sacar foto"); pasar(100); VER(prendida == 0); captura("6-leyendo");
    pasar(1500); VER(hay("¿está bien?")); captura("7-datos");
    tocar(300, 120); pasar(200); captura("8-corregir");
    tocar(760, 450); pasar(200);
    boton("Está bien, calcular"); pasar(200); VER(strstr(ultimo_texto, "L = 4 m") && !strstr(ultimo_texto, "**")); VER(ultima_con_foto);
    pasar(1500); VER(hay("RA = RB = 10 kN")); captura("9-respuesta");
    boton("Otra foto"); modo_error = 1; boton("Sacar foto"); pasar(1800); VER(hay("No hay WiFi")); captura("10-error"); modo_error = 0;
    boton("Volver");

    boton("Preguntar"); tocar(40, 260); tocar(110, 260); pasar(100); captura("11-preguntar");
    boton("Enviar"); pasar(100); VER(!strcmp(ultimo_texto, "qw")); pasar(1500); VER(hay("Todo listo.")); boton("Volver"); boton("Volver");
    boton("Ajustes"); boton("Girar cámara"); VER(aj[AJ_GIRO_CAMARA] == 1 && hay("90°")); captura("12-ajustes");
    boton("Configurar desde"); pasar(200); captura("13-portal"); boton("Listo"); VER(reinicios == 1);

    // dedo apurado: muchas pantallas seguidas sin que se cuelgue
    srand(7);
    int visto[7] = { 0 };
    static const char *const SENAL[7] = { " (m)", "¿De qué es?", "¿está bien?", "Otra foto", "No salió", "Enviar", "Brillo" };
    for (int k = 0; k < 6000; k++) {
        if (hay("192.168.4.1")) { lv_obj_clean(lv_screen_active()); ui_iniciar(); }   // del portal se sale reiniciando
        modo_error = rand() % 4 == 0;
        if (rand() % 3) tocar(rand() % 800, rand() % 480);
        else if (hay("Sacar foto")) boton("Sacar foto");
        else if (hay("Está bien, calcular")) boton("Está bien, calcular");
        else if (hay("Volver")) boton("Volver");
        if (k % 5 == 0) pasar(1000);
        for (int j = 0; j < 7; j++) visto[j] += hay(SENAL[j]);
        VER(prendida == (hay("Sacar foto") ? 1 : 0));
        if (fallas > 5) break;
    }
    for (int j = 0; j < 7; j++) { printf("%s: %d veces\n", SENAL[j], visto[j]); VER(visto[j] > 0); }
    printf(fallas ? "%d fallas\n" : "Todo bien\n", fallas);
    return fallas != 0;
}
