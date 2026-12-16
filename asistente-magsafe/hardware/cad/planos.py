"""
Genera los planos 2D en DXF (se abren directo en AutoCAD, tambien en LibreCAD o DraftSight).

Cada plano tiene, en hoja A4 apaisada a escala 1:1 (unidades: mm):
  - vista desde adelante y desde atras (aristas visibles y ocultas)
  - cortes A-A (horizontal) y B-B (vertical) para las piezas redondas
  - cotas principales y rotulo

Uso: python planos.py   (necesita modelo.py en la misma carpeta)
"""
from datetime import date
from pathlib import Path

import cadquery as cq
import ezdxf
from ezdxf.enums import TextEntityAlignment
from OCP.BRepAdaptor import BRepAdaptor_CompCurve, BRepAdaptor_Curve
from OCP.BRepAlgoAPI import BRepAlgoAPI_Section
from OCP.GCPnts import GCPnts_QuasiUniformDeflection
from OCP.HLRAlgo import HLRAlgo_Projector
from OCP.HLRBRep import HLRBRep_Algo, HLRBRep_HLRToShape
from OCP.gp import gp_Ax2, gp_Dir, gp_Pln, gp_Pnt

import modelo
from modelo import P, R

DXF = Path(__file__).resolve().parent / "salida" / "dxf"
HOJA_W, HOJA_H = 297.0, 210.0

TITULOS = {
    "cuerpo": "Cuerpo del nucleo",
    "bandeja_interna": "Bandeja interna (sujeta bateria)",
    "tapa_trasera": "Tapa trasera con anillo MagSafe",
    "pulsador_x2": "Pulsador PWR/BOOT (x2)",
    "acc_placa_adhesiva": "Accesorio: placa adhesiva",
    "acc_sopapa": "Accesorio: receptor con sopapa",
    "acc_llavero": "Accesorio: llavero",
    "acc_auto": "Accesorio: soporte rejilla de auto",
    "acc_escritorio": "Accesorio: atril de escritorio",
}
REDONDAS = {"cuerpo", "bandeja_interna", "tapa_trasera", "pulsador_x2", "acc_placa_adhesiva", "acc_sopapa"}
MATERIAL = {
    "acc_auto": "PETG o ASA (calor del auto)",
    "pulsador_x2": "PETG o TPU 95A",
}


# ---------------------------------------------------------------------------
def puntos_arista(edge, desv=0.02):
    curva = BRepAdaptor_Curve(edge.wrapped)
    disc = GCPnts_QuasiUniformDeflection(curva, desv)
    if not disc.IsDone() or disc.NbPoints() < 2:
        return []
    return [(disc.Value(i).X(), disc.Value(i).Y()) for i in range(1, disc.NbPoints() + 1)]


def proyectar(forma, normal, eje_x):
    """Proyeccion con lineas ocultas. Devuelve (visibles, ocultas) como listas de polilineas 2D."""
    algo = HLRBRep_Algo()
    algo.Add(forma.wrapped)
    algo.Projector(HLRAlgo_Projector(gp_Ax2(gp_Pnt(0, 0, 0), gp_Dir(*normal), gp_Dir(*eje_x))))
    algo.Update()
    algo.Hide()
    h = HLRBRep_HLRToShape(algo)
    res = []
    for grupo in ((h.VCompound(), h.OutLineVCompound(), h.Rg1LineVCompound()), (h.HCompound(), h.OutLineHCompound())):
        polis = []
        for comp in grupo:
            if comp is None or comp.IsNull():
                continue
            for e in cq.Shape.cast(comp).Edges():
                pts = puntos_arista(e)
                if len(pts) >= 2:
                    polis.append(pts)
        res.append(polis)
    return res


def corte(forma, plano):
    """Corte por el plano 'y0' (y = 0) o 'x0' (x = 0).
    Devuelve contornos 2D cerrados (lista de polilineas)."""
    if plano == "y0":
        pln = gp_Pln(gp_Pnt(0, 0, 0), gp_Dir(0, 1, 0))
        conv = lambda p: (-p.X(), -p.Z())    # debajo de la vista frontal: x como en la vista frontal, z hacia abajo
    else:
        pln = gp_Pln(gp_Pnt(0, 0, 0), gp_Dir(1, 0, 0))
        conv = lambda p: (p.Z(), p.Y())      # a la derecha de la vista frontal: z hacia la derecha
    sec = BRepAlgoAPI_Section(forma.wrapped, pln, False)
    sec.Build()
    aristas = cq.Shape.cast(sec.Shape()).Edges()
    contornos = []
    for w in cq.Wire.combine(aristas, tol=1e-3):
        disc = GCPnts_QuasiUniformDeflection(BRepAdaptor_CompCurve(w.wrapped), 0.02)
        if not disc.IsDone():
            continue
        pts = [conv(disc.Value(i)) for i in range(1, disc.NbPoints() + 1)]
        # cierra huecos minimos que deja la union de aristas (chaflanes de menos de 1.5 mm)
        if len(pts) > 2 and _dist(pts[0], pts[-1]) < 1.5:
            contornos.append(pts)
    return contornos


def _dist(a, b):
    return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5


# ---------------------------------------------------------------------------
def nuevo_doc():
    doc = ezdxf.new("R2010", setup=True)
    doc.units = ezdxf.units.MM
    doc.header["$INSUNITS"] = 4
    doc.header["$MEASUREMENT"] = 1
    capas = {"VISIBLE": (7, "CONTINUOUS"), "OCULTO": (8, "DASHED"), "CORTE": (1, "CONTINUOUS"),
             "RAYADO": (9, "CONTINUOUS"), "COTAS": (3, "CONTINUOUS"), "EJES": (4, "CENTER"),
             "TEXTO": (7, "CONTINUOUS"), "MARCO": (7, "CONTINUOUS")}
    for n, (color, tipo) in capas.items():
        doc.layers.add(n, color=color, linetype=tipo)
    doc.header["$LTSCALE"] = 0.4
    estilo = doc.dimstyles.get("EZDXF")
    estilo.dxf.dimlfac = 1.0          # el estilo de fabrica de ezdxf asume metros -> centimetros
    estilo.dxf.dimdsep = ord(".")
    estilo.dxf.dimtxt = 2.5
    estilo.dxf.dimasz = 2.0
    estilo.dxf.dimdec = 1
    estilo.dxf.dimexe = 1.0
    estilo.dxf.dimexo = 0.8
    return doc


def dibujar_polis(msp, polis, capa, dx, dy):
    for pts in polis:
        msp.add_lwpolyline([(x + dx, y + dy) for x, y in pts], dxfattribs={"layer": capa})


def dibujar_corte(msp, contornos, dx, dy):
    for pts in contornos:
        p = [(x + dx, y + dy) for x, y in pts]
        msp.add_lwpolyline(p, close=True, dxfattribs={"layer": "CORTE"})
        hatch = msp.add_hatch(dxfattribs={"layer": "RAYADO"})
        hatch.set_pattern_fill("ANSI31", scale=0.25)
        hatch.paths.add_polyline_path(p, is_closed=True)


def cota_lineal(msp, p1, p2, base, angulo=0, texto="<>"):
    d = msp.add_linear_dim(base=base, p1=p1, p2=p2, angle=angulo, text=texto,
                           dimstyle="EZDXF", dxfattribs={"layer": "COTAS"})
    d.render()


def cota_diametro(msp, centro, radio, ang=45):
    d = msp.add_diameter_dim(center=centro, radius=radio, angle=ang, dimstyle="EZDXF",
                             dxfattribs={"layer": "COTAS"})
    d.render()


def texto(msp, s, x, y, alto=2.5, capa="TEXTO"):
    msp.add_text(s, height=alto, dxfattribs={"layer": capa}).set_placement((x, y))


def marco_y_rotulo(msp, nombre, escala="1:1"):
    msp.add_lwpolyline([(0, 0), (HOJA_W, 0), (HOJA_W, HOJA_H), (0, HOJA_H)], close=True, dxfattribs={"layer": "MARCO"})
    msp.add_lwpolyline([(10, 10), (HOJA_W - 10, 10), (HOJA_W - 10, HOJA_H - 10), (10, HOJA_H - 10)], close=True,
                       dxfattribs={"layer": "MARCO"})
    x0, y0 = HOJA_W - 120, 10
    msp.add_lwpolyline([(x0, y0), (HOJA_W - 10, y0), (HOJA_W - 10, y0 + 36), (x0, y0 + 36)], close=True,
                       dxfattribs={"layer": "MARCO"})
    for yy in (y0 + 12, y0 + 24):
        msp.add_line((x0, yy), (HOJA_W - 10, yy), dxfattribs={"layer": "MARCO"})
    texto(msp, TITULOS.get(nombre, nombre), x0 + 3, y0 + 27, 3.5)
    texto(msp, f"Proyecto: Asistente MagSafe (nombre provisorio)  -  v0.1  -  {date.today().isoformat()}", x0 + 3, y0 + 16, 2.2)
    texto(msp, f"Escala {escala}  -  mm  -  Material: {MATERIAL.get(nombre, 'PETG (o PLA para pruebas)')}", x0 + 3, y0 + 4, 2.2)
    texto(msp, "Medidas marcadas VERIFICAR en modelo.py: confirmar con calibre antes de la version final.",
          12, 13, 2.0)


# ---------------------------------------------------------------------------
def plano(nombre, w):
    doc = nuevo_doc()
    msp = doc.modelspace()
    marco_y_rotulo(msp, nombre)
    forma = w.val()
    bb = forma.BoundingBox()

    # Vista desde adelante (arriba a la izquierda) y desde atras (arriba al centro)
    cx_f, cy_f = 55, 140
    vis, ocu = proyectar(forma, (0, 0, -1), (-1, 0, 0))
    dibujar_polis(msp, ocu, "OCULTO", cx_f, cy_f)
    dibujar_polis(msp, vis, "VISIBLE", cx_f, cy_f)
    texto(msp, "VISTA DESDE ADELANTE", cx_f - 22, cy_f + 40, 2.5)
    cx_a = 135
    vis, ocu = proyectar(forma, (0, 0, 1), (1, 0, 0))
    dibujar_polis(msp, ocu, "OCULTO", cx_a, cy_f)
    dibujar_polis(msp, vis, "VISIBLE", cx_a, cy_f)
    texto(msp, "VISTA DESDE ATRAS", cx_a - 20, cy_f + 40, 2.5)
    for cx in (cx_f, cx_a):
        msp.add_line((cx - 36, cy_f), (cx + 36, cy_f), dxfattribs={"layer": "EJES"})
        msp.add_line((cx, cy_f - 36), (cx, cy_f + 36), dxfattribs={"layer": "EJES"})

    if nombre in REDONDAS:
        # Corte A-A (plano horizontal y = 0) debajo de la vista frontal
        cy_c = 68
        dibujar_corte(msp, corte(forma, "y0"), cx_f, cy_c)
        texto(msp, "CORTE A-A (por el USB-C)", cx_f - 22, cy_c + 8, 2.5)
        # Corte B-B (plano vertical x = 0) a la derecha
        cx_b = 205
        dibujar_corte(msp, corte(forma, "x0"), cx_b, cy_f)
        texto(msp, "CORTE B-B", cx_b - 2, cy_f + 40, 2.5)
        # Cotas
        r_ext = max(bb.xlen, bb.ylen) / 2
        cota_diametro(msp, (cx_f, cy_f), r_ext, 40)
        cota_lineal(msp, (cx_b + bb.zmin, cy_f - r_ext), (cx_b + bb.zmax, cy_f - r_ext), (0, cy_f - r_ext - 6))
        cota_lineal(msp, (cx_f - r_ext, cy_c - bb.zmin), (cx_f - r_ext, cy_c - bb.zmax), (cx_f - r_ext - 8, 0), angulo=90)
        if nombre == "cuerpo":
            cota_diametro(msp, (cx_a, cy_f), P["D_VENTANA"] / 2, 135)
            cota_lineal(msp, (cx_b, cy_f + P["D_VENTANA"] / 2), (cx_b + P["LABIO"], cy_f + P["D_VENTANA"] / 2),
                        (0, cy_f + 35))
            cota_lineal(msp, (cx_b + P["LABIO"], cy_f - P["D_VIDRIO"] / 2), (cx_b + P["LABIO"], cy_f + P["D_VIDRIO"] / 2),
                        (cx_b + 26, 0), angulo=90)
            cota_lineal(msp, (cx_b + P["Z_ESCALON"], cy_f - P["D_ATRAS"] / 2),
                        (cx_b + P["Z_ESCALON"], cy_f + P["D_ATRAS"] / 2), (cx_b + 33, 0), angulo=90)
            cota_lineal(msp, (cx_f - P["USB_ANCHO"] / 2, cy_c - P["USB_Z"]), (cx_f + P["USB_ANCHO"] / 2, cy_c - P["USB_Z"]),
                        (0, cy_c - 28))
        if nombre == "tapa_trasera":
            cota_diametro(msp, (cx_a, cy_f), P["ANILLO_OD"] / 2 + P["ANILLO_JUEGO"], 120)
            cota_diametro(msp, (cx_a, cy_f), P["ANILLO_ID"] / 2 - P["ANILLO_JUEGO"], 300)
    else:
        # Vista lateral (desde la derecha) para las piezas no redondas
        cx_l = 215
        vis, ocu = proyectar(forma, (1, 0, 0), (0, 0, 1))
        dibujar_polis(msp, ocu, "OCULTO", cx_l - (bb.zmin + bb.zmax) / 2, cy_f - 10)
        dibujar_polis(msp, vis, "VISIBLE", cx_l - (bb.zmin + bb.zmax) / 2, cy_f - 10)
        texto(msp, "VISTA LATERAL (DERECHA)", cx_l - 25, cy_f + 40, 2.5)
        cota_lineal(msp, (cx_f + bb.xmin, cy_f + bb.ymin), (cx_f + bb.xmax, cy_f + bb.ymin), (0, cy_f + bb.ymin - 8))
        cota_lineal(msp, (cx_f - bb.xmax - 0, cy_f + bb.ymin), (cx_f - bb.xmax, cy_f + bb.ymax),
                    (cx_f - bb.xmax - 8, 0), angulo=90)
        texto(msp, f"Medidas totales: {bb.xlen:.1f} x {bb.ylen:.1f} x {bb.zlen:.1f} mm", 20, 40, 2.5)

    texto(msp, f"Volumen: {forma.Volume() / 1000:.1f} cm3  (~{forma.Volume() / 1000 * 1.27:.0f} g en PETG macizo)", 20, 34, 2.2)
    ruta = DXF / f"{nombre}.dxf"
    doc.saveas(ruta)
    return ruta


def _caja_polis(polis):
    xs = [x for p in polis for x, _ in p]
    ys = [y for p in polis for _, y in p]
    return min(xs), max(xs), min(ys), max(ys)


def plano_con_vistas(nombre, w, vistas):
    """Plano con vistas elegidas a mano (para piezas que no se miran 'de frente' como el nucleo).
    vistas = [(titulo, normal, eje_x), ...]; la primera lleva las cotas de ancho y alto."""
    doc = nuevo_doc()
    msp = doc.modelspace()
    marco_y_rotulo(msp, nombre)
    forma = w.val()
    bb = forma.BoundingBox()
    centros = [(60, 120), (150, 120), (235, 120)]
    for i, (titulo, normal, eje_x) in enumerate(vistas):
        vis, ocu = proyectar(forma, normal, eje_x)
        x0, x1, y0, y1 = _caja_polis(vis + ocu)
        cx, cy = centros[i]
        dx, dy = cx - (x0 + x1) / 2, cy - (y0 + y1) / 2
        dibujar_polis(msp, ocu, "OCULTO", dx, dy)
        dibujar_polis(msp, vis, "VISIBLE", dx, dy)
        texto(msp, titulo, cx - 20, y1 + dy + 8, 2.5)
        if i == 0:
            cota_lineal(msp, (x0 + dx, y0 + dy), (x1 + dx, y0 + dy), (0, y0 + dy - 8))
            cota_lineal(msp, (x0 + dx, y0 + dy), (x0 + dx, y1 + dy), (x0 + dx - 8, 0), angulo=90)
        if i == 1:
            cota_lineal(msp, (x0 + dx, y0 + dy), (x1 + dx, y0 + dy), (0, y0 + dy - 8))
    texto(msp, f"Medidas totales: {bb.xlen:.1f} x {bb.ylen:.1f} x {bb.zlen:.1f} mm", 20, 40, 2.5)

    texto(msp, f"Volumen: {forma.Volume() / 1000:.1f} cm3  (~{forma.Volume() / 1000 * 1.27:.0f} g en PETG macizo)", 20, 34, 2.2)
    ruta = DXF / f"{nombre}.dxf"
    doc.saveas(ruta)
    return ruta


def main():
    DXF.mkdir(parents=True, exist_ok=True)
    piezas = modelo.construir()
    for nombre in TITULOS:
        if nombre == "acc_escritorio":
            ruta = plano_con_vistas(nombre, piezas[nombre], [
                ("VISTA DE FRENTE", (0, -1, 0), (1, 0, 0)),
                ("VISTA LATERAL (DERECHA)", (1, 0, 0), (0, 1, 0)),
                ("VISTA SUPERIOR", (0, 0, 1), (1, 0, 0)),
            ])
        else:
            ruta = plano(nombre, piezas[nombre])
        print("DXF:", ruta.name)


if __name__ == "__main__":
    main()
