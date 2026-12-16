"""
Modelo parametrico del asistente MagSafe (version 0.1, prototipo).

Genera, con CadQuery, todas las piezas del nucleo y de los accesorios:
  - STEP (para Fusion 360, SolidWorks, FreeCAD y AutoCAD con el comando IMPORT)
  - STL y 3MF (para Bambu Studio, PrusaSlicer, Cura, OrcaSlicer o Tinkercad)
  - DXF con planos 2D acotados (para AutoCAD)
  - PNG de vista previa

Uso:
    pip install cadquery ezdxf trimesh matplotlib
    python modelo.py            # genera todo en ./salida

Sistema de coordenadas del nucleo:
  - z = 0 es la cara de adelante (pantalla). z crece hacia atras (cara MagSafe).
  - Mirando el nucleo DESDE ATRAS, +x queda a la derecha y +y arriba.
  - Angulo 0 = derecha (USB-C), 90 = arriba (conectores SPK/BAT), 270 = abajo (parlante).

Placa base: Waveshare ESP32-S3-Touch-AMOLED-1.75 (plano oficial de Waveshare):
  vidrio diam. 48.96, area visible diam. 43.76, PCB diam. 46.00,
  10.40 mm desde el frente del vidrio hasta el final de los separadores M2 (H3.5),
  agujeros M2 en (0, 20.5), (-13.75, -14.7) y (13.75, -14.7) vistos desde atras.

Todo lo que dice "VERIFICAR" conviene medirlo con calibre en la pieza real
antes de imprimir la version final. Primero imprimi las piezas de prueba.
"""

import math
import os
from pathlib import Path

import cadquery as cq

AQUI = Path(__file__).resolve().parent
SALIDA = AQUI / "salida"

# ---------------------------------------------------------------------------
# PARAMETROS (todo en milimetros)
# ---------------------------------------------------------------------------
P = dict(
    # Cuerpo
    R_EXT=30.0,             # radio exterior del disco (diam. 60)
    CHAFLAN_FRENTE=2.0,     # chaflan del borde de adelante (imprimible sin soportes)
    LABIO=0.8,              # espesor del labio que retiene el vidrio
    D_VENTANA=44.6,         # diam. de la ventana (area visible 43.76 + margen)
    CHAFLAN_VENTANA=0.5,
    D_VIDRIO=49.3,          # alojamiento del vidrio (48.96 + juego)
    Z_ESCALON=11.0,         # donde el agujero se agranda para la bateria
    D_ATRAS=55.0,           # agujero de la zona de bateria
    Z_FIN_CUERPO=17.6,      # cara trasera del cuerpo (ahi apoya la tapa)
    # Placa (relativo al frente del vidrio, que esta en z = LABIO)
    PLACA_FIN_SEPARADORES=10.4,
    AGUJEROS_M2=[(0.0, 20.45), (-13.75, -14.70), (13.75, -14.70)],
    # USB-C (VERIFICAR altura con la placa en la mano)
    USB_ANG=0.0,
    USB_Z=9.3,
    USB_ANCHO=13.0,         # pasa el capuchon de un cable comun (12.4 x 6.5)
    USB_ALTO=7.4,
    # Microfonos (dos MEMS en la cara trasera de la placa)
    MIC_ANGS=[32.3, -33.7],
    MIC_Z=9.2,
    MIC_D=1.0,
    # Botones laterales PWR (147.4 grados) y BOOT (212.6 grados)
    BOT_ANGS=[147.4, 212.6],
    BOT_Z=8.6,              # VERIFICAR
    BOT_AGUJERO=3.2,
    BOT_AVELLANADO_D=6.0,
    BOT_AVELLANADO_P=0.8,
    BOT_REBAJE_D=4.6,       # rebaje interior: el reborde del pulsador se esconde ahi
    BOT_REBAJE_P=0.8,       # mientras entra la placa (si no, el vidrio lo traba)
    # Parlante (rejilla abajo, angulo 270)
    PARL_ANG=270.0,
    PARL_RANURAS=5,
    PARL_RANURA_ANCHO=1.2,
    PARL_RANURA_PASO=2.4,
    PARL_Z0=11.6,
    PARL_Z1=13.8,
    # Bayoneta (la tapa entra y gira 25 grados en sentido horario mirando desde atras)
    BAY_ANGS=[90.0, 210.0, 330.0],
    BAY_GIRO=25.0,
    BAY_ANCHO=8.6,          # ancho de la entrada (arco, mm)
    BAY_ANCHO_LLAVE=12.0,   # la entrada de arriba es mas ancha: la tapa entra de una sola forma
    BAY_R_IN=27.3,
    BAY_R_OUT=28.5,
    BAY_Z0=14.0,
    BAY_Z1=15.8,
    # Ranura exterior para que los accesorios "abrochen"
    RANURA_EXT_Z0=16.0,
    RANURA_EXT_Z1=16.8,
    RANURA_EXT_P=0.4,
    # Bandeja interna (se atornilla a los separadores de la placa)
    BANDEJA_D=54.5,
    BANDEJA_T=1.2,
    # Bateria LiPo 502535 (5 x 25 x 35 mm, ~400 mAh). VERIFICAR la que compres.
    BAT_X=35.0, BAT_Y=25.0, BAT_T=5.0, BAT_CY=0.5,
    # Parlante 1511 (15 x 11 x 3.5 mm, 8 ohm). VERIFICAR el que compres.
    PAR_X=15.0, PAR_Y=11.0, PAR_T=3.5, PAR_CY=-19.0,
    # Tapa trasera
    TAPA_T=2.3,             # espesor del disco trasero
    ANILLO_ID=46.0,         # anillo de imanes tipo MagSafe 56 x 46
    ANILLO_OD=56.0,
    ANILLO_T=1.5,
    ANILLO_JUEGO=0.15,
    TAPON_R_IN=26.1,
    TAPON_R_OUT=27.3,
    STICKER_D=57.0,         # disco de vinilo/cuero con el logo, tapa el anillo
    STICKER_P=0.0,          # sin rebaje: la tapa se imprime boca abajo y necesita la cara plana
    # Accesorios
    ACC_ANILLO_T=1.0,       # anillo de acero 56 x 46 x 0.5-1.0 (barato)
    ACC_PIEL=0.6,
)

R = P["R_EXT"]
Z_VIDRIO = P["LABIO"]
Z_SEPARADORES = Z_VIDRIO + P["PLACA_FIN_SEPARADORES"]       # 11.2
Z_BANDEJA_0 = Z_SEPARADORES                                 # 11.2
Z_BANDEJA_1 = Z_BANDEJA_0 + P["BANDEJA_T"]                  # 12.4
Z_TAPA_0 = P["Z_FIN_CUERPO"]                                # 17.6
Z_TAPA_1 = Z_TAPA_0 + P["TAPA_T"]                           # 19.9 (espesor total)
Z_PARLANTE_0 = 13.6     # base del parlante: 0.2 mm arriba de la tira de pines (VERIFICAR)


# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------
def polar(r, ang):
    a = math.radians(ang)
    return (r * math.cos(a), r * math.sin(a))


def revolucion(perfil):
    """Solido de revolucion alrededor del eje Z. perfil = [(radio, z), ...]."""
    return cq.Workplane("XZ").polyline(perfil).close().revolve(360, (0, 0, 0), (0, 1, 0))


def sector_anular(r_in, r_out, z0, z1, a0, a1):
    """Sector de anillo entre los angulos a0 y a1 (grados, antihorario visto desde atras)."""
    if a1 < a0:
        a0, a1 = a1, a0
    s = (cq.Workplane("XZ")
         .polyline([(r_in, z0), (r_out, z0), (r_out, z1), (r_in, z1)]).close()
         .revolve(a1 - a0, (0, 0, 0), (0, 1, 0)))
    return s.rotate((0, 0, 0), (0, 0, 1), a0)


def cilindro_radial(ang, z, diam, r0, r1):
    """Cilindro que atraviesa la pared en direccion radial."""
    x0, y0 = polar(r0, ang)
    dx, dy = polar(1.0, ang)
    sol = cq.Solid.makeCylinder(diam / 2, r1 - r0, cq.Vector(x0, y0, z), cq.Vector(dx, dy, 0))
    return cq.Workplane("XY").add(sol)


def caja(x0, x1, y0, y1, z0, z1):
    return cq.Workplane("XY").box(x1 - x0, y1 - y0, z1 - z0, centered=False).translate((x0, y0, z0))


def ranura_radial(ang, ancho, alto, zc, r0, r1):
    """Ranura tipo 'estadio' que atraviesa la pared (ancho tangencial, alto en z)."""
    s = (cq.Workplane("YZ").workplane(offset=r0)
         .center(0, zc).slot2D(ancho, alto).extrude(r1 - r0))
    return s.rotate((0, 0, 0), (0, 0, 1), ang)


# ---------------------------------------------------------------------------
# NUCLEO
# ---------------------------------------------------------------------------
def cuerpo():
    """Carcasa principal: labio frontal, alojamiento de la placa y zona de bateria."""
    c = cq.Workplane("XY").circle(R).extrude(P["Z_FIN_CUERPO"])
    c = c.faces("<Z").edges().chamfer(P["CHAFLAN_FRENTE"])
    c = c.faces(">Z").edges().chamfer(0.4)

    r_v = P["D_VENTANA"] / 2
    ch = P["CHAFLAN_VENTANA"]
    hueco = revolucion([
        (0, -1), (r_v + ch + 1, -1), (r_v + ch, 0), (r_v, ch), (r_v, P["LABIO"]),
        (P["D_VIDRIO"] / 2, P["LABIO"]), (P["D_VIDRIO"] / 2, P["Z_ESCALON"]),
        (P["D_ATRAS"] / 2, P["Z_ESCALON"]), (P["D_ATRAS"] / 2, P["Z_FIN_CUERPO"] + 1),
        (0, P["Z_FIN_CUERPO"] + 1),
    ])
    c = c.cut(hueco)

    # USB-C
    c = c.cut(ranura_radial(P["USB_ANG"], P["USB_ANCHO"], P["USB_ALTO"], P["USB_Z"], 20, R + 2))
    # Microfonos
    for a in P["MIC_ANGS"]:
        c = c.cut(cilindro_radial(a, P["MIC_Z"], P["MIC_D"], 20, R + 2))
    # Botones: agujero pasante + avellanado exterior (evita toques sin querer)
    for a in P["BOT_ANGS"]:
        c = c.cut(cilindro_radial(a, P["BOT_Z"], P["BOT_AGUJERO"], 20, R + 2))
        c = c.cut(cilindro_radial(a, P["BOT_Z"], P["BOT_AVELLANADO_D"], R - P["BOT_AVELLANADO_P"], R + 2))
        c = c.cut(cilindro_radial(a, P["BOT_Z"], P["BOT_REBAJE_D"], 20,
                                  P["D_VIDRIO"] / 2 + P["BOT_REBAJE_P"]))
    # Rejilla del parlante (ranuras verticales abajo)
    n = P["PARL_RANURAS"]
    for i in range(n):
        off = (i - (n - 1) / 2) * P["PARL_RANURA_PASO"]
        ranura = (caja(-P["PARL_RANURA_ANCHO"] / 2, P["PARL_RANURA_ANCHO"] / 2, 24, R + 2,
                       P["PARL_Z0"], P["PARL_Z1"])
                  .translate((off, 0, 0))
                  .rotate((0, 0, 0), (0, 0, 1), P["PARL_ANG"] - 90))
        c = c.cut(ranura)
    # Bayoneta: entradas desde atras + canal donde gira la traba
    for a in P["BAY_ANGS"]:
        ancho = P["BAY_ANCHO_LLAVE"] if a == 90.0 else P["BAY_ANCHO"]
        medio = math.degrees((ancho / 2) / P["BAY_R_OUT"])
        z_ini = P["Z_ESCALON"] if a == 90.0 else P["BAY_Z0"]  # la de arriba guia la bandeja
        c = c.cut(sector_anular(P["BAY_R_IN"], P["BAY_R_OUT"], z_ini, P["Z_FIN_CUERPO"] + 1,
                                a - medio, a + medio))
        c = c.cut(sector_anular(P["BAY_R_IN"], P["BAY_R_OUT"], P["BAY_Z0"], P["BAY_Z1"],
                                a - P["BAY_GIRO"] - medio, a + medio))
    # Ranura exterior para accesorios
    c = c.cut(revolucion([(R - P["RANURA_EXT_P"], P["RANURA_EXT_Z0"]), (R + 1, P["RANURA_EXT_Z0"]),
                          (R + 1, P["RANURA_EXT_Z1"]), (R - P["RANURA_EXT_P"], P["RANURA_EXT_Z1"])]))
    return c


def bandeja():
    """Bandeja interna: se atornilla a los 3 separadores M2 de la placa y sostiene la bateria."""
    r = P["BANDEJA_D"] / 2
    b = cq.Workplane("XY").circle(r).extrude(P["BANDEJA_T"]).translate((0, 0, Z_BANDEJA_0))
    # Pestana que entra en la ranura de arriba (fija la orientacion de la placa)
    b = b.union(caja(-3.0, 3.0, r - 0.5, P["BAY_R_OUT"] - 0.3, Z_BANDEJA_0, Z_BANDEJA_1))
    # Muesca para el cable USB-C
    b = b.cut(caja(23.6, 40, -7.5, 7.5, Z_BANDEJA_0 - 1, Z_BANDEJA_1 + 1))
    # Agujeros M2
    for (x, y) in P["AGUJEROS_M2"]:
        b = b.cut(cq.Workplane("XY").center(x, y).circle(1.15).extrude(10).translate((0, 0, Z_BANDEJA_0 - 2)))
    # Calados para la tira de pines (abajo) y los conectores SPK/BAT (arriba)
    b = b.cut(caja(-12.0, 11.5, -21.0, -15.5, Z_BANDEJA_0 - 1, Z_BANDEJA_1 + 1))
    b = b.cut(caja(-11.8, -2.3, 13.0, 22.5, Z_BANDEJA_0 - 1, Z_BANDEJA_1 + 1))
    b = b.cut(caja(2.3, 11.8, 13.0, 22.5, Z_BANDEJA_0 - 1, Z_BANDEJA_1 + 1))
    # Guias en L para la bateria
    bx, by, cy = P["BAT_X"] / 2 + 0.4, P["BAT_Y"] / 2 + 0.4, P["BAT_CY"]
    for sx in (-1, 1):
        for sy in (-1, 1):
            x0 = sx * bx
            y0 = cy + sy * by
            b = b.union(caja(min(x0, x0 + sx * 0.8), max(x0, x0 + sx * 0.8),
                             min(y0, y0 - sy * 5), max(y0, y0 - sy * 5), Z_BANDEJA_1, Z_BANDEJA_1 + 2))
            # (incluye la esquina, asi las dos patas de la L se superponen y no se tocan solo por una arista)
            b = b.union(caja(min(x0 + sx * 0.8, x0 - sx * 5), max(x0 + sx * 0.8, x0 - sx * 5),
                             min(y0, y0 + sy * 0.8), max(y0, y0 + sy * 0.8), Z_BANDEJA_1, Z_BANDEJA_1 + 2))
    # Cuna del parlante: dos apoyos a los costados de la tira de pines (el parlante pasa
    # por arriba de la tira) y paredes laterales que lo ubican. Va en la bandeja y no en
    # la tapa porque la tapa gira 25 grados y el parlante chocaria con la bateria.
    px, py, pcy = P["PAR_X"] / 2, P["PAR_Y"] / 2, P["PAR_CY"]
    z_par = Z_PARLANTE_0
    for (y0, y1) in ((pcy - py + 0.5, -21.0), (-15.5, pcy + py)):
        b = b.union(caja(-px, px, y0, y1, Z_BANDEJA_1 - 0.01, z_par))
        for sx in (-1, 1):
            b = b.union(caja(min(sx * (px + 0.2), sx * (px + 1.0)), max(sx * (px + 0.2), sx * (px + 1.0)),
                             y0, y1, Z_BANDEJA_1 - 0.01, z_par + 1.6))
    return b


def tapa():
    """Tapa trasera con bayoneta y alojamiento del anillo magnetico."""
    t = cq.Workplane("XY").circle(R).extrude(P["TAPA_T"]).translate((0, 0, Z_TAPA_0))
    t = t.faces(">Z").edges().chamfer(1.0)
    t = t.faces("<Z").edges().chamfer(0.4)
    # Tapon que entra en el cuerpo
    t = t.union(revolucion([(P["TAPON_R_IN"], Z_BANDEJA_1 + 0.1), (P["TAPON_R_OUT"], Z_BANDEJA_1 + 0.1),
                            (P["TAPON_R_OUT"], Z_TAPA_0 + 0.01), (P["TAPON_R_IN"], Z_TAPA_0 + 0.01)]))
    # Trabas de la bayoneta. La tapa se modela TRABADA (ya girada): cada traba esta al
    # final de su canal, BAY_GIRO grados antes de la entrada. Para colocarla se alinean
    # las trabas con las entradas y se gira en sentido horario (mirando desde atras).
    for a in P["BAY_ANGS"]:
        ancho = (P["BAY_ANCHO_LLAVE"] if a == 90.0 else P["BAY_ANCHO"]) - 0.6
        medio_l = math.degrees((ancho / 2) / P["BAY_R_OUT"])
        a_trabada = a - P["BAY_GIRO"]
        t = t.union(sector_anular(P["TAPON_R_OUT"] - 0.1, P["BAY_R_OUT"] - 0.2,
                                  P["BAY_Z0"] + 0.2, P["BAY_Z1"] - 0.2,
                                  a_trabada - medio_l, a_trabada + medio_l))
    # Ventanas en el tapon para el sonido (abajo) y el capuchon del USB-C (derecha)
    t = t.cut(sector_anular(P["TAPON_R_IN"] - 1, P["TAPON_R_OUT"] + 1, Z_BANDEJA_1, P["PARL_Z1"] + 0.3, 254, 286))
    t = t.cut(sector_anular(P["TAPON_R_IN"] - 1, P["TAPON_R_OUT"] + 1, Z_BANDEJA_1, 13.3, -15, 15))
    # Alojamiento del anillo de imanes (abierto hacia atras; despues va el sticker con el logo)
    ri = P["ANILLO_ID"] / 2 - P["ANILLO_JUEGO"]
    ro = P["ANILLO_OD"] / 2 + P["ANILLO_JUEGO"]
    t = t.cut(revolucion([(ri, Z_TAPA_1 - P["ANILLO_T"]), (ro, Z_TAPA_1 - P["ANILLO_T"]),
                          (ro, Z_TAPA_1 + 1), (ri, Z_TAPA_1 + 1)]))
    # Rebaje para el sticker (solo si STICKER_P > 0; boca abajo no se puede imprimir)
    if P["STICKER_P"] > 0:
        t = t.cut(cq.Workplane("XY").circle(P["STICKER_D"] / 2).extrude(2).translate((0, 0, Z_TAPA_1 - P["STICKER_P"])))
    # Estriado en el canto para girar la tapa con los dedos
    for i in range(24):
        a = i * 15 + 7.5
        estria = caja(-0.6, 0.6, R - 0.4, R + 1, Z_TAPA_0 + 0.3, Z_TAPA_1 - 1.0).rotate((0, 0, 0), (0, 0, 1), a - 90)
        t = t.cut(estria)
    return t


def pulsador():
    """Pulsador para PWR/BOOT. Se coloca desde adentro antes de meter la placa.
    Modelado parado (pestana abajo) que es como se imprime."""
    pestana = cq.Workplane("XY").circle(2.0).extrude(0.6)
    vastago = cq.Workplane("XY").circle(1.35).extrude(5.1).translate((0, 0, 0.6))
    p = pestana.union(vastago)
    p = p.faces(">Z").edges().fillet(0.4)
    return p


def pulsador_colocado(ang, r_reborde=23.9):
    """Pulsador en su lugar: el reborde (cara de adentro) en el radio r_reborde,
    apoyado contra el boton de la placa, y el vastago saliendo por la pared."""
    p = pulsador().rotate((0, 0, 0), (0, 1, 0), 90)       # eje del pulsador = +x
    p = p.translate((r_reborde, 0, P["BOT_Z"]))
    return p.rotate((0, 0, 0), (0, 0, 1), ang)


# ---------------------------------------------------------------------------
# Componentes de referencia (solo para el ensamble y las imagenes)
# ---------------------------------------------------------------------------
def dummies():
    d = {}
    d["vidrio_pantalla"] = cq.Workplane("XY").circle(48.96 / 2).extrude(2.05).translate((0, 0, Z_VIDRIO))
    d["pcb"] = cq.Workplane("XY").circle(23.0).extrude(1.0).translate((0, 0, Z_VIDRIO + 5.9))
    sep = None
    for (x, y) in P["AGUJEROS_M2"]:
        s = cq.Workplane("XY").center(x, y).circle(1.6).extrude(3.5).translate((0, 0, Z_VIDRIO + 6.9))
        sep = s if sep is None else sep.union(s)
    d["separadores"] = sep
    d["usb_c"] = caja(16.0, 23.8, -4.5, 4.5, P["USB_Z"] - 1.6, P["USB_Z"] + 1.6)
    d["tira_pines"] = caja(-10.5, 10.5, -19.5, -17.0, Z_VIDRIO + 6.9, Z_VIDRIO + 12.6)
    d["conectores"] = (caja(-11.0, -2.5, 14.0, 21.0, Z_VIDRIO + 6.9, Z_VIDRIO + 12.0)
                       .union(caja(2.5, 11.0, 14.0, 21.0, Z_VIDRIO + 6.9, Z_VIDRIO + 12.0)))
    d["bateria"] = caja(-P["BAT_X"] / 2, P["BAT_X"] / 2, P["BAT_CY"] - P["BAT_Y"] / 2, P["BAT_CY"] + P["BAT_Y"] / 2,
                        Z_BANDEJA_1, Z_BANDEJA_1 + P["BAT_T"])
    d["parlante"] = caja(-P["PAR_X"] / 2, P["PAR_X"] / 2, P["PAR_CY"] - P["PAR_Y"] / 2, P["PAR_CY"] + P["PAR_Y"] / 2,
                         Z_PARLANTE_0, Z_PARLANTE_0 + P["PAR_T"])
    d["anillo_imanes"] = revolucion([(P["ANILLO_ID"] / 2, Z_TAPA_1 - P["ANILLO_T"]), (P["ANILLO_OD"] / 2, Z_TAPA_1 - P["ANILLO_T"]),
                                     (P["ANILLO_OD"] / 2, Z_TAPA_1 - P["STICKER_P"]), (P["ANILLO_ID"] / 2, Z_TAPA_1 - P["STICKER_P"])])
    return d


# ---------------------------------------------------------------------------
# ACCESORIOS (todos comparten la "interfaz magnetica": anillo 56 x 46)
# ---------------------------------------------------------------------------
def disco_magnetico(espesor, bolsillo_hacia_atras=True):
    """Disco de contacto con alojamiento para anillo de acero (o de imanes).
    La cara z=0 es la que toca la tapa del nucleo."""
    ri = P["ANILLO_ID"] / 2 - P["ANILLO_JUEGO"]
    ro = P["ANILLO_OD"] / 2 + P["ANILLO_JUEGO"]
    d = cq.Workplane("XY").circle(R).extrude(espesor)
    d = d.faces("<Z").edges().chamfer(0.6)
    if bolsillo_hacia_atras:
        z0 = P["ACC_PIEL"]
        d = d.cut(revolucion([(ri, z0), (ro, z0), (ro, espesor + 1), (ri, espesor + 1)]))
    return d


def acc_placa_adhesiva():
    """Placa finita para pegar con cinta VHB atras del monitor, en la pared o el escritorio."""
    return disco_magnetico(P["ACC_PIEL"] + P["ACC_ANILLO_T"])


def acc_sopapa(tuerca="M4"):
    """Receptor con sopapa: disco magnetico + cubo con trampa para tuerca.
    La sopapa comun trae un perno M4 (o M5) que se enrosca en la tuerca."""
    tuercas = {"M4": (7.0, 3.2, 4.3), "M5": (8.0, 4.0, 5.3)}
    ec, alto, agujero = tuercas[tuerca]
    base_t = P["ACC_PIEL"] + P["ACC_ANILLO_T"] + 1.2
    # Alojamiento del anillo abierto hacia atras: el anillo se pega despues de imprimir
    # (el cubo y los nervios quedan adentro del diametro interior del anillo).
    d = disco_magnetico(base_t, bolsillo_hacia_atras=True)
    cubo = cq.Workplane("XY").circle(9.0).extrude(9.0).translate((0, 0, base_t))
    cubo = cubo.faces(">Z").edges().chamfer(1.0)
    for i in range(4):
        nervio = caja(-0.9, 0.9, 8.0, 20.0, base_t, base_t + 4.0).rotate((0, 0, 0), (0, 0, 1), i * 90 + 45)
        cubo = cubo.union(nervio)
    d = d.union(cubo)
    d = d.cut(cq.Workplane("XY").circle(agujero / 2).extrude(30).translate((0, 0, base_t)))
    d = d.cut(cq.Workplane("XY").polygon(6, ec / math.cos(math.radians(30))).extrude(alto + 0.3)
              .translate((0, 0, base_t + 9.0 - alto - 2.0)))
    # ventana lateral para meter la tuerca
    d = d.cut(caja(-ec / 2, ec / 2, 0, 12, base_t + 9.0 - alto - 2.0, base_t + 9.0 - 2.0 + 0.3))
    return d


def acc_llavero():
    """Cazoleta para llevar el nucleo como llavero. Se sostiene con el iman y
    con 3 topes que entran en la ranura exterior del nucleo."""
    piso = P["ACC_PIEL"] + P["ACC_ANILLO_T"]           # 1.6
    prof = 5.5
    r_in = R + 0.2
    pared = 1.6
    c = cq.Workplane("XY").circle(r_in + pared).extrude(piso + prof)
    c = c.faces("<Z").edges().chamfer(0.8)
    c = c.cut(cq.Workplane("XY").circle(r_in).extrude(prof + 1).translate((0, 0, piso)))
    ri = P["ANILLO_ID"] / 2 - P["ANILLO_JUEGO"]
    ro = P["ANILLO_OD"] / 2 + P["ANILLO_JUEGO"]
    c = c.cut(revolucion([(ri, piso - P["ACC_ANILLO_T"]), (ro, piso - P["ACC_ANILLO_T"]),
                          (ro, piso + 0.1), (ri, piso + 0.1)]))
    # La ranura del nucleo esta a (19.9 - 16.8) = 3.1 mm de su cara trasera
    z_tope = piso + (Z_TAPA_1 - P["RANURA_EXT_Z1"]) + 0.35
    for a in (90 + 60, 90 + 180, 90 + 300):
        # tope: cilindro corto acostado (tangente a la pared), entra en la ranura del nucleo
        tx, ty = -math.sin(math.radians(a)), math.cos(math.radians(a))
        cx, cy_ = polar(r_in, a)
        tope = cq.Workplane("XY").add(cq.Solid.makeCylinder(
            0.6, 3.0, cq.Vector(cx - 1.5 * tx, cy_ - 1.5 * ty, z_tope), cq.Vector(tx, ty, 0)))
        c = c.union(tope)
        # dedos flexibles: dos cortes a los costados de cada tope
        for s in (-1, 1):
            corte = caja(-0.4, 0.4, r_in - 0.5, r_in + pared + 1, piso + 1.5, piso + prof + 1).rotate(
                (0, 0, 0), (0, 0, 1), a - 90 + s * 9)
            c = c.cut(corte)
    # Ojal para la argolla, arriba
    ojal = (cq.Workplane("XY").center(0, r_in + pared + 3.0).rect(10, 8).extrude(3.0)
            .edges("|Z").fillet(2.5))
    ojal = ojal.cut(cq.Workplane("XY").center(0, r_in + pared + 4.0).circle(2.6).extrude(5).translate((0, 0, -1)))
    c = c.union(ojal)
    return c


def acc_auto():
    """Soporte para la rejilla de ventilacion del auto: disco magnetico + clip de 2 patas.
    Imprimir en PETG o ASA (el PLA se deforma al sol dentro del auto), acostado,
    con 100% de relleno para que las patas no se abran por las capas."""
    base_t = P["ACC_PIEL"] + P["ACC_ANILLO_T"] + 0.8
    d = disco_magnetico(base_t, bolsillo_hacia_atras=True)   # anillo pegado desde atras
    # Bloque central y dos patas horizontales que abrazan la aleta de la rejilla
    ancho, esp, largo, luz = 14.0, 2.2, 20.0, 1.8
    bloque = caja(-ancho / 2, ancho / 2, -(luz / 2 + esp), luz / 2 + esp, base_t, base_t + 5.0)
    pata_sup = caja(-ancho / 2, ancho / 2, luz / 2, luz / 2 + esp, base_t + 5.0, base_t + 5.0 + largo)
    pata_inf = caja(-ancho / 2, ancho / 2, -(luz / 2 + esp), -luz / 2, base_t + 5.0, base_t + 5.0 + largo)
    # Dientes (gancho) en la punta de la pata inferior, y entrada abierta
    diente = caja(-ancho / 2, ancho / 2, -luz / 2, -luz / 2 + 0.6, base_t + 5.0 + largo - 6, base_t + 5.0 + largo - 4)
    d = d.union(bloque).union(pata_sup).union(pata_inf).union(diente)
    return d


def acc_escritorio():
    """Atril de escritorio a 70 grados. Tiene un hueco atras para lastre (monedas o arandelas)
    y una muesca para pasar el cable USB-C."""
    inclinacion = 20.0                     # grados respecto de la vertical (70 respecto de la mesa)
    t = P["ACC_PIEL"] + P["ACC_ANILLO_T"] + 1.4   # espesor de la placa inclinada (3.0)
    # 1) Placa armada "acostada": cara z=0 es donde se pega el nucleo, y local hacia arriba
    placa = disco_magnetico(t, bolsillo_hacia_atras=True)
    placa = placa.union(caja(-25, 25, -40, -20, 0, t))                       # pie hacia la base
    placa = placa.union(caja(-18, 18, -33.5, -30.5, -10, t))                 # reborde donde apoya el nucleo
    # Cuna debajo del reborde (unos 53 grados): asi se imprime sin soportes
    cuna = (cq.Workplane("YZ").polyline([(-33.5, -10.0), (-33.5, 0.0), (-40.0, 0.0)]).close()
            .extrude(18.0, both=True))
    placa = placa.union(cuna)
    placa = placa.cut(caja(-7.5, 7.5, -41, -30, -11, -0.01))                 # muesca para el cable USB-C
    # 2) Pararla y reclinarla (frente mirando al usuario = -Y)
    placa = (placa.rotate((0, 0, 0), (1, 0, 0), 90)
             .rotate((0, 0, 0), (0, 0, 1), 180)
             .rotate((0, 0, 0), (1, 0, 0), -inclinacion))
    dz = -placa.val().BoundingBox().zmin
    placa = placa.translate((0, 0, dz))
    s20, c20 = math.sin(math.radians(inclinacion)), math.cos(math.radians(inclinacion))

    def cara_trasera(yl):  # punto (Y, Z) de la cara trasera de la placa para una altura local yl
        return (t * c20 + yl * s20, -t * s20 + yl * c20 + dz)

    # 3) Base con hueco de lastre abierto hacia arriba, entre los nervios (monedas o
    #    arandelas con cinta). Abierto hacia abajo obligaria a un puente de 24 mm.
    base = caja(-32, 32, -24, 42, 0, 4.0)
    base = base.cut(caja(-16.5, 16.5, 14, 38, 1.2, 5.0))
    # 4) Dos nervios triangulares atras
    y_b, _ = cara_trasera((3.0 - (-t * s20 + dz)) / c20)
    y_a, z_a = cara_trasera(18.0)
    s = placa.union(base)
    for x in (-20, 20):
        nervio = (cq.Workplane("YZ").polyline([(y_b - 0.6, 3.0), (34.0, 3.0), (y_a - 0.6, z_a)]).close()
                  .extrude(1.5, both=True).translate((x, 0, 0)))
        s = s.union(nervio)
    return s


# ---------------------------------------------------------------------------
# Piezas de prueba de ajuste (imprimen en minutos, usan muy poco filamento)
# ---------------------------------------------------------------------------
def prueba_frente(c):
    return c.intersect(caja(-40, 40, -40, 40, -1, 4.0))


def prueba_bayoneta(c):
    return c.intersect(caja(-40, 40, -40, 40, 13.0, 30))


# ---------------------------------------------------------------------------
# Exportacion
# ---------------------------------------------------------------------------
def a_impresion(nombre, w):
    """Devuelve la pieza en la orientacion recomendada para imprimir (apoyada en z=0)."""
    if nombre in ("tapa_trasera", "prueba_bayoneta_tapa"):
        w = w.rotate((0, 0, 0), (1, 0, 0), 180)          # cara MagSafe contra la cama
    if nombre == "bandeja_interna":
        pass
    bb = w.val().BoundingBox()
    return w.translate((-(bb.xmin + bb.xmax) / 2, -(bb.ymin + bb.ymax) / 2, -bb.zmin))


def exportar_3mf(w, ruta):
    """3MF via trimesh (lo abre Bambu Studio, PrusaSlicer, Cura y OrcaSlicer)."""
    import trimesh
    tmp = str(ruta) + ".tmp.stl"
    cq.exporters.export(w, tmp, tolerance=0.01, angularTolerance=0.1)
    m = trimesh.load(tmp)
    m.export(str(ruta))
    os.remove(tmp)


def construir():
    c = cuerpo()
    piezas = {
        "cuerpo": c,
        "bandeja_interna": bandeja(),
        "tapa_trasera": tapa(),
        "pulsador_x2": pulsador(),
        "acc_placa_adhesiva": acc_placa_adhesiva(),
        "acc_sopapa": acc_sopapa("M4"),
        "acc_llavero": acc_llavero(),
        "acc_auto": acc_auto(),
        "acc_escritorio": acc_escritorio(),
        "prueba_frente": prueba_frente(c),
        "prueba_bayoneta_cuerpo": prueba_bayoneta(c),
    }
    return piezas


def main():
    for sub in ("stl", "3mf", "step"):
        (SALIDA / sub).mkdir(parents=True, exist_ok=True)
    piezas = construir()
    for nombre, w in piezas.items():
        val = w.val()
        if not val.isValid():
            print(f"ATENCION: {nombre} no es un solido valido")
        imp = a_impresion(nombre, w)
        cq.exporters.export(imp, str(SALIDA / "stl" / f"{nombre}.stl"), tolerance=0.01, angularTolerance=0.1)
        exportar_3mf(imp, SALIDA / "3mf" / f"{nombre}.3mf")
        cq.exporters.export(w, str(SALIDA / "step" / f"{nombre}.step"))
        bb = val.BoundingBox()
        print(f"{nombre:26s} {bb.xlen:6.1f} x {bb.ylen:6.1f} x {bb.zlen:6.1f} mm  vol {val.Volume() / 1000:6.2f} cm3")

    # Ensamble del nucleo con componentes de referencia (colores)
    asm = cq.Assembly(name="nucleo_asistente_magsafe")
    colores = {
        "cuerpo": (0.12, 0.12, 0.14), "bandeja_interna": (0.85, 0.55, 0.15), "tapa_trasera": (0.18, 0.18, 0.2),
        "vidrio_pantalla": (0.05, 0.05, 0.08), "pcb": (0.1, 0.3, 0.7), "separadores": (0.8, 0.65, 0.3),
        "usb_c": (0.75, 0.75, 0.78), "tira_pines": (0.1, 0.1, 0.1), "conectores": (0.95, 0.95, 0.9),
        "bateria": (0.75, 0.78, 0.8), "parlante": (0.3, 0.3, 0.3), "anillo_imanes": (0.6, 0.6, 0.65),
    }
    for nombre in ("cuerpo", "bandeja_interna", "tapa_trasera"):
        asm.add(piezas[nombre], name=nombre, color=cq.Color(*colores[nombre]))
    for nombre, w in dummies().items():
        asm.add(w, name=nombre, color=cq.Color(*colores[nombre]))
    for i, a in enumerate(P["BOT_ANGS"]):
        asm.add(pulsador_colocado(a), name=f"pulsador_{i + 1}", color=cq.Color(0.2, 0.2, 0.2))
    asm.save(str(SALIDA / "step" / "ensamble_nucleo.step"))
    print("Ensamble guardado")
    return piezas


if __name__ == "__main__":
    main()
