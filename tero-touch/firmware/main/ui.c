// Interfaz de Tero Touch: 800 x 480, todo con el dedo.
#include "ui.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "calculos.h"
#include "plataforma.h"

LV_FONT_DECLARE(tero_18)
LV_FONT_DECLARE(tero_22)
LV_FONT_DECLARE(tero_24)
LV_FONT_DECLARE(tero_40)

#define FONDO   lv_color_hex(0x10141c)
#define PANEL   lv_color_hex(0x1e2430)
#define PANEL2  lv_color_hex(0x2c3444)
#define TEXTO   lv_color_hex(0xeef1f5)
#define GRIS    lv_color_hex(0xb4bcc8)
#define ACENTO  lv_color_hex(0x22d3ee)
#define NARANJA lv_color_hex(0xff9f43)
#define BARRA   64

static lv_obj_t *raiz;
static lv_timer_t *reloj;          // un solo reloj por pantalla; se borra al cambiar
static void (*proxima)(void);
static bool camara_prendida;

// ---------- navegacion
static void cambiar(void *x)
{
    LV_UNUSED(x);
    if (!proxima) return;
    void (*f)(void) = proxima;
    proxima = NULL;
    if (reloj) { lv_timer_delete(reloj); reloj = NULL; }
    if (camara_prendida) { plat_camara_apagar(); camara_prendida = false; }
    lv_obj_clean(raiz);
    f();
}
// Se cambia despues del evento: no se puede borrar un boton mientras se lo esta tocando.
static void ir(void (*pantalla)(void)) { proxima = pantalla; lv_async_call(cambiar, NULL); }
static void al_ir(lv_event_t *e) { ir((void (*)(void))lv_event_get_user_data(e)); }

// ---------- piezas
static lv_obj_t *etiqueta(lv_obj_t *p, const char *t, const lv_font_t *f, lv_color_t c)
{
    lv_obj_t *l = lv_label_create(p);
    lv_label_set_text(l, t);
    lv_obj_set_style_text_font(l, f, 0);
    lv_obj_set_style_text_color(l, c, 0);
    return l;
}
static lv_obj_t *caja(lv_obj_t *p, int x, int y, int w, int h, lv_color_t c)
{
    lv_obj_t *o = lv_obj_create(p);
    lv_obj_remove_style_all(o);
    lv_obj_set_pos(o, x, y);
    lv_obj_set_size(o, w, h);
    lv_obj_set_style_bg_color(o, c, 0);
    lv_obj_set_style_bg_opa(o, LV_OPA_COVER, 0);
    lv_obj_set_style_radius(o, 12, 0);
    return o;
}
static lv_obj_t *boton(lv_obj_t *p, const char *t, int x, int y, int w, int h, bool fuerte, lv_event_cb_t cb, void *dato)
{
    lv_obj_t *b = lv_button_create(p);
    lv_obj_remove_style_all(b);
    lv_obj_set_pos(b, x, y);
    lv_obj_set_size(b, w, h);
    lv_obj_set_style_radius(b, 12, 0);
    lv_obj_set_style_bg_opa(b, LV_OPA_COVER, 0);
    lv_obj_set_style_bg_color(b, fuerte ? ACENTO : PANEL2, 0);
    lv_obj_set_style_bg_color(b, NARANJA, LV_STATE_PRESSED);
    lv_obj_set_style_opa(b, LV_OPA_50, LV_STATE_DISABLED);
    lv_obj_t *l = etiqueta(b, t, &tero_24, fuerte ? FONDO : TEXTO);
    lv_obj_set_style_text_align(l, LV_TEXT_ALIGN_CENTER, 0);
    lv_obj_center(l);
    if (cb) lv_obj_add_event_cb(b, cb, LV_EVENT_CLICKED, dato);
    return b;
}
static void barra(const char *t, void (*volver)(void))
{
    lv_obj_t *l = etiqueta(raiz, t, &tero_24, TEXTO);
    lv_obj_set_pos(l, 20, 18);
    boton(raiz, LV_SYMBOL_LEFT "  Volver", 640, 6, 148, 52, false, al_ir, (void *)volver);
}

// ---------- teclado en castellano
#define K(n) ((n) | LV_BUTTONMATRIX_CTRL_POPOVER)
#define E_(n) ((n) | LV_KEYBOARD_CTRL_BUTTON_FLAGS)
static const char *const T_MIN[] = {
    "q","w","e","r","t","y","u","i","o","p",LV_SYMBOL_BACKSPACE,"\n",
    "a","s","d","f","g","h","j","k","l","ñ",LV_SYMBOL_NEW_LINE,"\n",
    "ABC","z","x","c","v","b","n","m",",",".","-","\n",
    "1#","á","é","í","ó","ú"," ","¿","?",LV_SYMBOL_OK,"" };
static const char *const T_MAY[] = {
    "Q","W","E","R","T","Y","U","I","O","P",LV_SYMBOL_BACKSPACE,"\n",
    "A","S","D","F","G","H","J","K","L","Ñ",LV_SYMBOL_NEW_LINE,"\n",
    "abc","Z","X","C","V","B","N","M",",",".","-","\n",
    "1#","Á","É","Í","Ó","Ú"," ","¿","?",LV_SYMBOL_OK,"" };
static const char *const T_NUM[] = {
    "1","2","3","4","5","6","7","8","9","0",LV_SYMBOL_BACKSPACE,"\n",
    "+","-","×","/","=","(",")","%","°","²",LV_SYMBOL_NEW_LINE,"\n",
    "abc","³","⁴","·","√","Ω","φ","ρ","μ",".",",","\n",
    "ABC","<",">",":",";","\""," ","¡","!",LV_SYMBOL_OK,"" };
static const lv_buttonmatrix_ctrl_t T_CTRL[] = {
    K(4),K(4),K(4),K(4),K(4),K(4),K(4),K(4),K(4),K(4),5 | LV_BUTTONMATRIX_CTRL_CHECKED,
    K(4),K(4),K(4),K(4),K(4),K(4),K(4),K(4),K(4),K(4),E_(5),
    E_(5),K(4),K(4),K(4),K(4),K(4),K(4),K(4),K(4),K(4),K(4),
    E_(5),K(4),K(4),K(4),K(4),K(4),12,K(4),K(4),E_(6) };

static lv_obj_t *teclado(lv_obj_t *area, lv_event_cb_t listo)
{
    lv_obj_t *t = lv_keyboard_create(raiz);
    lv_keyboard_set_map(t, LV_KEYBOARD_MODE_TEXT_LOWER, T_MIN, T_CTRL);
    lv_keyboard_set_map(t, LV_KEYBOARD_MODE_TEXT_UPPER, T_MAY, T_CTRL);
    lv_keyboard_set_map(t, LV_KEYBOARD_MODE_SPECIAL, T_NUM, T_CTRL);
    lv_keyboard_set_mode(t, LV_KEYBOARD_MODE_TEXT_LOWER);
    lv_keyboard_set_textarea(t, area);
    lv_obj_set_size(t, 800, 252);
    lv_obj_align(t, LV_ALIGN_BOTTOM_MID, 0, 0);
    lv_obj_set_style_bg_color(t, FONDO, 0);
    lv_obj_set_style_pad_all(t, 6, 0);
    lv_obj_set_style_pad_gap(t, 6, 0);
    lv_obj_set_style_border_width(t, 0, 0);
    lv_obj_set_style_text_font(t, &tero_24, LV_PART_ITEMS);
    lv_obj_set_style_text_color(t, TEXTO, LV_PART_ITEMS);
    lv_obj_set_style_text_color(t, ACENTO, LV_PART_ITEMS | LV_STATE_CHECKED);
    lv_obj_set_style_bg_color(t, PANEL, LV_PART_ITEMS);
    lv_obj_set_style_bg_color(t, PANEL2, LV_PART_ITEMS | LV_STATE_CHECKED);
    lv_obj_set_style_bg_color(t, NARANJA, LV_PART_ITEMS | LV_STATE_PRESSED);
    lv_obj_set_style_radius(t, 8, LV_PART_ITEMS);
    lv_obj_set_style_shadow_width(t, 0, LV_PART_ITEMS);
    if (listo) {
        lv_obj_add_event_cb(t, listo, LV_EVENT_READY, NULL);
        lv_obj_add_event_cb(t, listo, LV_EVENT_CANCEL, NULL);
    }
    return t;
}
static lv_obj_t *area_texto(int y, int h, const char *t, const char *pista)
{
    lv_obj_t *a = lv_textarea_create(raiz);
    lv_obj_set_pos(a, 12, y);
    lv_obj_set_size(a, 776, h);
    lv_textarea_set_max_length(a, 2000);
    lv_textarea_set_placeholder_text(a, pista);
    lv_textarea_set_text(a, t);
    lv_obj_set_style_text_font(a, &tero_22, 0);
    lv_obj_set_style_text_color(a, TEXTO, 0);
    lv_obj_set_style_text_line_space(a, 4, 0);
    lv_obj_set_style_bg_color(a, PANEL, 0);
    lv_obj_set_style_border_color(a, PANEL2, 0);
    lv_obj_set_style_border_color(a, ACENTO, LV_STATE_FOCUSED);
    lv_obj_set_style_border_width(a, 2, 0);
    lv_obj_set_style_radius(a, 12, 0);
    lv_obj_set_style_text_color(a, GRIS, LV_PART_TEXTAREA_PLACEHOLDER);
    lv_obj_set_style_border_color(a, ACENTO, LV_PART_CURSOR | LV_STATE_FOCUSED);
    return a;
}

static void p_menu(void);

// ---------- calculadoras
static const calculadora_t *calc;
static lv_obj_t *c_campo[CALC_MAX_CAMPOS], *c_titulo, *c_detalle;
static int c_activo;
static bool c_nuevo;       // el proximo digito reemplaza el valor

static void calc_actualizar(void)
{
    double v[CALC_MAX_CAMPOS];
    for (int i = 0; i < calc->cant; i++)
        v[i] = calc->campos[i].opciones ? lv_dropdown_get_selected(c_campo[i]) : calc_leer(lv_label_get_text(lv_obj_get_child(c_campo[i], 0)));
    resultado_t r;
    calc_resolver(calc, v, &r);
    lv_label_set_text(c_titulo, r.titulo);
    lv_obj_set_style_text_color(c_titulo, r.ok ? ACENTO : NARANJA, 0);
    lv_label_set_text(c_detalle, r.detalle);
}
static void calc_activar(int i)
{
    c_activo = i;
    c_nuevo = true;
    for (int k = 0; k < calc->cant; k++)
        lv_obj_set_style_border_color(c_campo[k], k == i ? ACENTO : PANEL2, 0);
}
static void al_campo(lv_event_t *e) { calc_activar((int)(intptr_t)lv_event_get_user_data(e)); }
static void al_opcion(lv_event_t *e) { LV_UNUSED(e); calc_actualizar(); }
static void al_tecla(lv_event_t *e)
{
    lv_obj_t *m = lv_event_get_target(e);
    const char *t = lv_buttonmatrix_get_button_text(m, lv_buttonmatrix_get_selected_button(m));
    if (!t) return;
    if (!strcmp(t, "Sig.")) {
        int i = c_activo;
        do i = (i + 1) % calc->cant; while (calc->campos[i].opciones);
        calc_activar(i);
        return;
    }
    lv_obj_t *l = lv_obj_get_child(c_campo[c_activo], 0);
    char b[16];
    snprintf(b, sizeof b, "%s", lv_label_get_text(l));
    size_t n = strlen(b);
    if (!strcmp(t, "C")) b[0] = 0;
    else if (!strcmp(t, LV_SYMBOL_BACKSPACE)) { if (n) b[n - 1] = 0; }
    else {
        if (c_nuevo) b[n = 0] = 0;
        if (*t == ',' && strchr(b, ',')) return;
        if (n < 9) { b[n] = *t; b[n + 1] = 0; }
    }
    c_nuevo = false;
    lv_label_set_text(l, b);
    calc_actualizar();
}
static void p_calc(void)
{
    static const char *const TECLAS[] = { "7","8","9","\n","4","5","6","\n","1","2","3","\n",",","0",LV_SYMBOL_BACKSPACE,"\n","C","Sig.","" };
    barra(calc->nombre, p_menu);
    int primero = -1;
    for (int i = 0; i < calc->cant; i++) {
        const campo_t *k = &calc->campos[i];
        int x = 20 + (i % 2) * 250, y = BARRA + 4 + (i / 2) * 84;
        lv_obj_set_pos(etiqueta(raiz, k->nombre, &tero_18, GRIS), x, y);
        lv_obj_t *o;
        if (k->opciones) {
            o = lv_dropdown_create(raiz);
            lv_obj_set_pos(o, x, y + 24);
            lv_obj_set_size(o, 238, 50);
            lv_dropdown_set_options(o, k->opciones);
            lv_dropdown_set_selected(o, (uint32_t)k->inicial);
            lv_obj_t *li = lv_dropdown_get_list(o);
            lv_obj_set_style_text_font(li, &tero_22, 0);
            lv_obj_set_style_bg_color(li, PANEL2, 0);
            lv_obj_set_style_text_color(li, TEXTO, 0);
            lv_obj_set_style_text_line_space(li, 18, 0);
            lv_obj_set_style_max_height(li, 330, 0);
            lv_obj_set_style_border_width(li, 0, 0);
            lv_obj_add_event_cb(o, al_opcion, LV_EVENT_VALUE_CHANGED, NULL);
        } else {
            char b[24];
            o = caja(raiz, x, y + 24, 238, 50, PANEL);
            lv_obj_t *l = etiqueta(o, calc_num(b, sizeof b, k->inicial, 4), &tero_22, TEXTO);
            lv_obj_align(l, LV_ALIGN_LEFT_MID, 12, 0);
            lv_obj_add_flag(o, LV_OBJ_FLAG_CLICKABLE);
            lv_obj_add_event_cb(o, al_campo, LV_EVENT_PRESSED, (void *)(intptr_t)i);
            if (primero < 0) primero = i;
        }
        lv_obj_set_style_text_font(o, &tero_22, 0);
        lv_obj_set_style_text_color(o, TEXTO, 0);
        lv_obj_set_style_bg_color(o, PANEL, 0);
        lv_obj_set_style_border_width(o, 2, 0);
        lv_obj_set_style_radius(o, 10, 0);
        c_campo[i] = o;
    }
    c_titulo = etiqueta(raiz, "", &tero_40, ACENTO);
    lv_obj_set_pos(c_titulo, 20, 324);
    c_detalle = etiqueta(raiz, "", &tero_18, GRIS);
    lv_obj_set_pos(c_detalle, 20, 376);
    lv_obj_set_width(c_detalle, 500);
    lv_label_set_long_mode(c_detalle, LV_LABEL_LONG_MODE_WRAP);

    lv_obj_t *m = lv_buttonmatrix_create(raiz);
    lv_buttonmatrix_set_map(m, TECLAS);
    lv_obj_set_pos(m, 536, BARRA + 4);
    lv_obj_set_size(m, 256, 408);
    lv_obj_set_style_bg_opa(m, 0, 0);
    lv_obj_set_style_border_width(m, 0, 0);
    lv_obj_set_style_pad_all(m, 0, 0);
    lv_obj_set_style_pad_gap(m, 8, 0);
    lv_obj_set_style_text_font(m, &tero_24, LV_PART_ITEMS);
    lv_obj_set_style_text_color(m, TEXTO, LV_PART_ITEMS);
    lv_obj_set_style_bg_color(m, PANEL2, LV_PART_ITEMS);
    lv_obj_set_style_bg_color(m, NARANJA, LV_PART_ITEMS | LV_STATE_PRESSED);
    lv_obj_set_style_radius(m, 10, LV_PART_ITEMS);
    lv_obj_set_style_shadow_width(m, 0, LV_PART_ITEMS);
    lv_obj_add_event_cb(m, al_tecla, LV_EVENT_VALUE_CHANGED, NULL);
    calc_activar(primero);
    calc_actualizar();
}
static void p_electrica(void) { calc = &CALC_ELECTRICA; p_calc(); }
static void p_fluidos(void)   { calc = &CALC_FLUIDOS;   p_calc(); }
static void p_viga(void)      { calc = &CALC_VIGA;      p_calc(); }

// ---------- esperar y mostrar una respuesta
static int consulta;
static bool con_foto;              // la consulta en curso usa la foto
static char datos[2400];           // datos leidos de la foto, editables
static char aviso[200];
static tema_t tema = TEMA_VIGAS;
static void p_camara(void);
static void p_datos(void);
static void p_preguntar(void);
static void p_respuesta(void);
static void p_error(void);

static void esperando(const char *t, void (*volver)(void))
{
    lv_obj_t *s = lv_spinner_create(raiz);
    lv_obj_set_size(s, 90, 90);
    lv_obj_align(s, LV_ALIGN_CENTER, 0, -30);
    lv_obj_set_style_arc_color(s, PANEL2, 0);
    lv_obj_set_style_arc_color(s, ACENTO, LV_PART_INDICATOR);
    lv_obj_align(etiqueta(raiz, t, &tero_24, TEXTO), LV_ALIGN_CENTER, 0, 60);
    boton(raiz, "Cancelar", 310, 390, 180, 56, false, al_ir, (void *)volver);
}
static void mirar_lectura(lv_timer_t *t)
{
    LV_UNUSED(t);
    const char *r;
    int e = plat_respuesta(consulta, &r);
    if (!e) return;
    lv_timer_pause(reloj);
    snprintf(e > 0 ? datos : aviso, e > 0 ? sizeof datos : sizeof aviso, "%s", r);
    if (e > 0) texto_limpiar(datos);
    ir(e > 0 ? p_datos : p_error);
}
static void p_leyendo(void)
{
    con_foto = true;
    consulta = plat_consultar(PEDIDO_LEER[tema], "Copiá los datos del ejercicio de la foto.", true, NIVEL_RAPIDO);
    esperando("Leyendo la foto...", p_camara);
    reloj = lv_timer_create(mirar_lectura, 200, NULL);
}
static void mirar_solucion(lv_timer_t *t)
{
    LV_UNUSED(t);
    const char *r;
    int e = plat_respuesta(consulta, &r);
    if (!e) return;
    lv_timer_pause(reloj);
    if (e < 0) snprintf(aviso, sizeof aviso, "%s", r);
    ir(e > 0 ? p_respuesta : p_error);
}
static void p_resolviendo(void)
{
    con_foto = true;
    size_t n = strlen(datos) + 64;
    char *t = malloc(n);
    if (t) snprintf(t, n, "Datos confirmados por quien pregunta:\n%s", datos);
    consulta = plat_consultar(PEDIDO_RESOLVER[tema], t ? t : datos, true, NIVEL_INGENIERIA);
    free(t);
    esperando("Resolviendo. Puede tardar un minuto.", p_datos);
    reloj = lv_timer_create(mirar_solucion, 200, NULL);
}
static void p_error(void)
{
    barra("No salió", p_menu);
    lv_obj_t *l = etiqueta(raiz, aviso, &tero_24, TEXTO);
    lv_obj_set_width(l, 700);
    lv_obj_set_style_text_align(l, LV_TEXT_ALIGN_CENTER, 0);
    lv_obj_align(l, LV_ALIGN_CENTER, 0, -20);
    boton(raiz, "Probar de nuevo", 290, 380, 220, 60, true, al_ir, (void *)(con_foto ? p_camara : p_preguntar));
}
static void p_respuesta(void)
{
    const char *r = "";
    plat_respuesta(consulta, &r);
    char *c = malloc(strlen(r) + 1);
    if (c) { strcpy(c, r); texto_limpiar(c); }
    barra(con_foto ? TEMA_NOMBRE[tema] : "Respuesta", con_foto ? p_datos : p_preguntar);
    boton(raiz, con_foto ? "Otra foto" : "Otra pregunta", 420, 6, 208, 52, true, al_ir, (void *)(con_foto ? p_camara : p_preguntar));
    lv_obj_t *p = caja(raiz, 12, BARRA + 4, 776, 404, PANEL);
    lv_obj_set_style_pad_all(p, 18, 0);
    lv_obj_set_scroll_dir(p, LV_DIR_VER);
    lv_obj_set_style_bg_color(p, GRIS, LV_PART_SCROLLBAR);
    lv_obj_set_style_bg_opa(p, LV_OPA_50, LV_PART_SCROLLBAR);
    lv_obj_set_style_width(p, 6, LV_PART_SCROLLBAR);
    lv_obj_t *l = etiqueta(p, c ? c : r, &tero_22, TEXTO);
    lv_obj_set_width(l, 730);
    lv_obj_set_style_text_line_space(l, 6, 0);
    free(c);
}

// ---------- datos leidos de la foto: se corrigen antes de calcular
static lv_obj_t *d_area, *d_tecla, *d_pie;
static void al_cerrar_teclado(lv_event_t *e)
{
    LV_UNUSED(e);
    lv_obj_add_flag(d_tecla, LV_OBJ_FLAG_HIDDEN);
    lv_obj_remove_flag(d_pie, LV_OBJ_FLAG_HIDDEN);
    lv_obj_set_height(d_area, 290);
}
static void al_tocar_area(lv_event_t *e)
{
    LV_UNUSED(e);
    lv_obj_remove_flag(d_tecla, LV_OBJ_FLAG_HIDDEN);
    lv_obj_add_flag(d_pie, LV_OBJ_FLAG_HIDDEN);
    lv_obj_set_height(d_area, 156);
    lv_obj_update_layout(d_area);
    lv_textarea_set_cursor_pos(d_area, lv_textarea_get_cursor_pos(d_area));
}
static void al_calcular(lv_event_t *e)
{
    LV_UNUSED(e);
    snprintf(datos, sizeof datos, "%s", lv_textarea_get_text(d_area));
    ir(p_resolviendo);
}
static void p_datos(void)
{
    barra("Leí esto, ¿está bien?", p_menu);
    d_area = area_texto(BARRA + 4, 290, datos, "Escribí los datos del ejercicio");
    lv_obj_add_event_cb(d_area, al_tocar_area, LV_EVENT_CLICKED, NULL);
    d_pie = caja(raiz, 0, 368, 800, 112, FONDO);
    lv_obj_align(etiqueta(d_pie, "Tocá el texto para corregirlo.", &tero_18, GRIS), LV_ALIGN_TOP_LEFT, 20, 4);
    boton(d_pie, "Sacar otra", 12, 38, 260, 62, false, al_ir, (void *)p_camara);
    boton(d_pie, "Está bien, calcular", 284, 38, 504, 62, true, al_calcular, NULL);
    d_tecla = teclado(d_area, al_cerrar_teclado);
    lv_obj_add_flag(d_tecla, LV_OBJ_FLAG_HIDDEN);
}

// ---------- camara
static lv_obj_t *cam_img, *cam_btn, *cam_tema[TEMA_CANT], *cam_aviso;
static bool cam_sacando;
static void pintar_temas(void)
{
    for (int i = 0; i < TEMA_CANT; i++) {
        lv_obj_set_style_bg_color(cam_tema[i], i == (int)tema ? ACENTO : PANEL2, 0);
        lv_obj_set_style_text_color(lv_obj_get_child(cam_tema[i], 0), i == (int)tema ? FONDO : TEXTO, 0);
    }
}
static void al_tema(lv_event_t *e) { tema = (tema_t)(intptr_t)lv_event_get_user_data(e); pintar_temas(); }
static void mirar_camara(lv_timer_t *t)
{
    LV_UNUSED(t);
    const lv_image_dsc_t *c = plat_camara_cuadro();
    if (c) {
        lv_image_set_src(cam_img, c);
        lv_obj_invalidate(cam_img);
        lv_obj_add_flag(cam_aviso, LV_OBJ_FLAG_HIDDEN);
    }
    if (!cam_sacando) return;
    int r = plat_camara_foto_lista();
    if (!r) return;
    cam_sacando = false;
    if (r > 0) { ir(p_leyendo); return; }
    con_foto = true;
    strcpy(aviso, "No se pudo sacar la foto.");
    ir(p_error);
}
static void al_foto(lv_event_t *e)
{
    LV_UNUSED(e);
    if (cam_sacando) return;
    cam_sacando = true;
    lv_obj_add_state(cam_btn, LV_STATE_DISABLED);
    plat_camara_foto();
}
static void p_camara(void)
{
    lv_obj_t *v = caja(raiz, 0, 0, 480, 480, lv_color_black());
    lv_obj_set_style_radius(v, 0, 0);
    cam_img = lv_image_create(v);
    lv_obj_center(cam_img);
    cam_aviso = etiqueta(v, "Prendiendo la cámara...", &tero_22, GRIS);
    lv_obj_center(cam_aviso);
    boton(raiz, LV_SYMBOL_LEFT "  Volver", 640, 6, 148, 52, false, al_ir, (void *)p_menu);
    lv_obj_set_pos(etiqueta(raiz, "¿De qué es?", &tero_22, GRIS), 500, 80);
    for (int i = 0; i < TEMA_CANT; i++)
        cam_tema[i] = boton(raiz, TEMA_NOMBRE[i], 500 + (i % 2) * 148, 114 + (i / 2) * 68, 140, 60, false, al_tema, (void *)(intptr_t)i);
    pintar_temas();
    lv_obj_t *l = etiqueta(raiz, "A 20 cm o más de la hoja, con buena luz.", &tero_18, GRIS);
    lv_obj_set_pos(l, 500, 266);
    lv_obj_set_width(l, 288);
    cam_btn = boton(raiz, "Sacar foto", 500, 340, 288, 124, true, al_foto, NULL);
    cam_sacando = false;
    camara_prendida = plat_camara_prender();
    if (!camara_prendida) {
        lv_label_set_text(cam_aviso, "No encuentro la cámara.\nRevisá la cinta.");
        lv_obj_add_state(cam_btn, LV_STATE_DISABLED);
        return;
    }
    reloj = lv_timer_create(mirar_camara, 40, NULL);
}

// ---------- preguntar escribiendo
static lv_obj_t *q_area;
static char pregunta[2400];
static void p_pensando(void)
{
    con_foto = false;
    consulta = plat_consultar(PEDIDO_CHARLA, pregunta, false, NIVEL_RAPIDO);
    esperando("Pensando...", p_preguntar);
    reloj = lv_timer_create(mirar_solucion, 200, NULL);
}
static void al_enviar(lv_event_t *e)
{
    if (lv_event_get_code(e) == LV_EVENT_CANCEL) return;
    const char *t = lv_textarea_get_text(q_area);
    while (*t == ' ' || *t == '\n') t++;
    if (!*t) return;
    snprintf(pregunta, sizeof pregunta, "%s", t);
    ir(p_pensando);
}
static void p_preguntar(void)
{
    barra("Preguntar", p_menu);
    boton(raiz, "Enviar", 468, 6, 160, 52, true, al_enviar, NULL);
    q_area = area_texto(BARRA + 4, 152, "", "Escribí tu pregunta");
    lv_obj_add_state(q_area, LV_STATE_FOCUSED);
    teclado(q_area, al_enviar);
}

// ---------- ajustes
static lv_obj_t *a_estado;
static void p_ajustes(void);
static void mirar_red(lv_timer_t *t)
{
    LV_UNUSED(t);
    estado_red_t e;
    plat_estado_red(&e);
    if (e.conectado) lv_label_set_text_fmt(a_estado, "WiFi: %s (%s)\nClave de OpenAI: %s", e.red, e.ip, e.hay_clave ? "cargada" : "falta");
    else lv_label_set_text_fmt(a_estado, "WiFi: %s\nClave de OpenAI: %s", e.red[0] ? "buscando la red..." : "sin configurar", e.hay_clave ? "cargada" : "falta");
}
static void p_probando(void)
{
    con_foto = false;
    strcpy(pregunta, "Respondé solo: Todo listo.");
    consulta = plat_consultar(PEDIDO_CHARLA, pregunta, false, NIVEL_RAPIDO);
    esperando("Probando la conexión...", p_ajustes);
    reloj = lv_timer_create(mirar_solucion, 200, NULL);
}
static void al_girar_pantalla(lv_event_t *e)
{
    LV_UNUSED(e);
    plat_guardar_ajuste(AJ_PANTALLA_INVERTIDA, !plat_ajuste(AJ_PANTALLA_INVERTIDA));
    plat_reiniciar();
}
static void al_girar_camara(lv_event_t *e)
{
    plat_guardar_ajuste(AJ_GIRO_CAMARA, (plat_ajuste(AJ_GIRO_CAMARA) + 1) % 4);
    lv_label_set_text_fmt(lv_obj_get_child(lv_event_get_target(e), 0), "Girar cámara: %d°", plat_ajuste(AJ_GIRO_CAMARA) * 90);
}
static void al_brillo(lv_event_t *e) { plat_guardar_ajuste(AJ_BRILLO, lv_slider_get_value(lv_event_get_target(e))); }
static void al_listo(lv_event_t *e) { LV_UNUSED(e); plat_reiniciar(); }

static void p_portal(void)
{
    char red[33], clave[16], qr[96];
    if (!plat_portal(red, clave)) {
        barra("Configurar", p_ajustes);
        lv_obj_center(etiqueta(raiz, "No se pudo prender la red. Reiniciá Tero y probá de nuevo.", &tero_22, TEXTO));
        return;
    }
    snprintf(qr, sizeof qr, "WIFI:T:WPA;S:%s;P:%s;;", red, clave);
    lv_obj_set_pos(etiqueta(raiz, "Configurar desde el teléfono", &tero_24, TEXTO), 20, 18);
    lv_obj_t *m = caja(raiz, 20, 76, 300, 300, lv_color_white());
    lv_obj_t *q = lv_qrcode_create(m);
    lv_qrcode_set_size(q, 268);
    lv_qrcode_update(q, qr, strlen(qr));
    lv_obj_center(q);
    lv_obj_t *l = etiqueta(raiz, "", &tero_22, TEXTO);
    lv_obj_set_pos(l, 350, 84);
    lv_obj_set_width(l, 430);
    lv_obj_set_style_text_line_space(l, 8, 0);
    lv_label_set_text_fmt(l, "1. Escaneá el código con la cámara del teléfono.\n\n2. Si no anda, conectate a mano:\nRed %s\nClave %s\n\n3. Abrí en el navegador:\n192.168.4.1", red, clave);
    boton(raiz, "Listo, reiniciar", 20, 400, 300, 62, true, al_listo, NULL);
}
static void p_ajustes(void)
{
    barra("Ajustes", p_menu);
    lv_obj_t *p = caja(raiz, 12, BARRA + 4, 776, 96, PANEL);
    a_estado = etiqueta(p, "", &tero_22, TEXTO);
    lv_obj_set_style_text_line_space(a_estado, 8, 0);
    lv_obj_align(a_estado, LV_ALIGN_LEFT_MID, 18, 0);
    mirar_red(NULL);
    reloj = lv_timer_create(mirar_red, 1000, NULL);
    boton(raiz, "Configurar desde el teléfono", 12, 180, 382, 72, true, al_ir, (void *)p_portal);
    boton(raiz, "Probar conexión", 406, 180, 382, 72, false, al_ir, (void *)p_probando);
    boton(raiz, "Dar vuelta la pantalla", 12, 264, 382, 72, false, al_girar_pantalla, NULL);
    lv_obj_t *g = boton(raiz, "", 406, 264, 382, 72, false, al_girar_camara, NULL);
    lv_label_set_text_fmt(lv_obj_get_child(g, 0), "Girar cámara: %d°", plat_ajuste(AJ_GIRO_CAMARA) * 90);
    lv_obj_set_pos(etiqueta(raiz, "Brillo", &tero_22, TEXTO), 20, 384);
    lv_obj_t *s = lv_slider_create(raiz);
    lv_obj_set_pos(s, 130, 386);
    lv_obj_set_size(s, 620, 22);
    lv_slider_set_range(s, 10, 100);
    lv_slider_set_value(s, plat_ajuste(AJ_BRILLO), LV_ANIM_OFF);
    lv_obj_set_style_bg_color(s, PANEL2, 0);
    lv_obj_set_style_bg_opa(s, LV_OPA_COVER, 0);
    lv_obj_set_style_bg_color(s, ACENTO, LV_PART_INDICATOR);
    lv_obj_set_style_bg_color(s, TEXTO, LV_PART_KNOB);
    lv_obj_set_ext_click_area(s, 20);
    lv_obj_add_event_cb(s, al_brillo, LV_EVENT_VALUE_CHANGED, NULL);
}

// ---------- menu
static void p_menu(void)
{
    static const struct { const char *nombre, *signo, *pie; void (*ir)(void); } APPS[] = {
        { "Cámara",    LV_SYMBOL_IMAGE, "Foto de un ejercicio", p_camara },
        { "Preguntar", LV_SYMBOL_KEYBOARD, "Escribile a ChatGPT", p_preguntar },
        { "Ajustes",   LV_SYMBOL_SETTINGS, "WiFi y clave", p_ajustes },
        { "Eléctrica", LV_SYMBOL_CHARGE, "Caída de tensión", p_electrica },
        { "Fluidos",   LV_SYMBOL_TINT, "Pérdida de carga", p_fluidos },
        { "Vigas",     LV_SYMBOL_DOWNLOAD, "Momento y flecha", p_viga },
    };
    lv_obj_set_pos(etiqueta(raiz, "Tero", &tero_24, TEXTO), 20, 16);
    estado_red_t e;
    plat_estado_red(&e);
    lv_obj_align(etiqueta(raiz, e.conectado ? LV_SYMBOL_WIFI : LV_SYMBOL_WARNING "  Sin WiFi", &tero_24, e.conectado ? ACENTO : NARANJA), LV_ALIGN_TOP_RIGHT, -20, 16);
    for (int i = 0; i < 6; i++) {
        lv_obj_t *b = boton(raiz, APPS[i].nombre, 12 + (i % 3) * 262, BARRA + (i / 3) * 206, 252, 196, false, al_ir, (void *)APPS[i].ir);
        lv_obj_set_style_bg_color(b, PANEL, 0);
        lv_obj_align(lv_obj_get_child(b, 0), LV_ALIGN_CENTER, 0, 26);
        lv_obj_t *s = etiqueta(b, APPS[i].signo, &lv_font_montserrat_40, ACENTO);
        lv_obj_align(s, LV_ALIGN_CENTER, 0, -36);
        lv_obj_align(etiqueta(b, APPS[i].pie, &tero_18, GRIS), LV_ALIGN_CENTER, 0, 60);
    }
}

void ui_iniciar(void)
{
    raiz = lv_screen_active();
    lv_obj_set_style_bg_color(raiz, FONDO, 0);
    lv_obj_set_style_bg_opa(raiz, LV_OPA_COVER, 0);
    lv_obj_remove_flag(raiz, LV_OBJ_FLAG_SCROLLABLE);
    p_menu();
}
