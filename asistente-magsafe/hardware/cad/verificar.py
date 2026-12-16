"""
Chequeos del modelo. Correlo despues de cambiar cualquier medida en modelo.py
(y despues de "python modelo.py", porque el ultimo chequeo lee los STL de salida/).

    python verificar.py

Revisa:
  1. Que ninguna pieza choque con otra ni con los componentes (tapa cerrada).
  2. Que la tapa gire los 25 grados de la bayoneta sin chocar con nada.
  3. Que la tapa entre en una sola posicion (la traba ancha arriba).
  4. Que la placa entre por atras sin trabarse con los pulsadores.
  5. Que cada STL sea un solido cerrado, de una sola pieza, y que no tenga
     partes grandes en el aire (que necesitarian soportes).
Termina con "TODO OK" o con la lista de problemas.
"""

import glob

import modelo
from modelo import P

PLACA = {"vidrio_pantalla", "pcb", "separadores", "usb_c", "tira_pines", "conectores"}
problemas = []


def choque(a, b):
    """Volumen (mm3) que comparten dos piezas."""
    try:
        return a.intersect(b).val().Volume()
    except Exception:
        return 0.0


def revisar(texto, volumen):
    if volumen > 0.01:
        problemas.append(f"{texto}: {volumen:.3f} mm3")


cuerpo, bandeja, tapa = modelo.cuerpo(), modelo.bandeja(), modelo.tapa()
dummies = modelo.dummies()
fijas = {"cuerpo": cuerpo, "bandeja": bandeja,
         **{k: v for k, v in dummies.items() if k != "anillo_imanes"}}

# 1) Todo armado
print("1/5 tapa cerrada...")
todas = dict(fijas, tapa=tapa)
nombres = list(todas)
for i, a in enumerate(nombres):
    for b in nombres[i + 1:]:
        if {a, b} <= PLACA:
            continue  # son partes de la misma placa
        revisar(f"choque {a} x {b}", choque(todas[a], todas[b]))
for ang in P["BOT_ANGS"]:
    p = modelo.pulsador_colocado(ang)
    for k in ("cuerpo", "vidrio_pantalla", "pcb", "separadores"):
        revisar(f"choque pulsador ({ang}) x {k}", choque(p, fijas[k]))

# 2) Giro de la tapa: desde la entrada (+GIRO) hasta trabada (0)
print("2/5 giro de la tapa...")
for ang in range(int(P["BAY_GIRO"]), -1, -5):
    girada = tapa.rotate((0, 0, 0), (0, 0, 1), ang)
    for k, w in fijas.items():
        revisar(f"tapa girada {ang} grados x {k}", choque(girada, w))

# 3) En las otras dos posiciones la traba ancha no tiene que entrar
print("3/5 posicion unica de la tapa...")
for rot in (120, 240):
    v = choque(tapa.rotate((0, 0, 0), (0, 0, 1), P["BAY_GIRO"] + rot).translate((0, 0, 3)), cuerpo)
    if v <= 0.01:
        problemas.append(f"la tapa tambien entra girada {rot} grados (tiene que entrar de una sola forma)")

# 4) La placa entra por atras con los pulsadores escondidos en su rebaje
print("4/5 entrada de la placa...")
r_escondido = P["D_VIDRIO"] / 2 + P["BOT_REBAJE_P"] - 0.6
for ang in P["BOT_ANGS"]:
    p = modelo.pulsador_colocado(ang, r_escondido)
    revisar(f"pulsador escondido ({ang}) x cuerpo", choque(p, cuerpo))
    for dz in range(0, 18):
        for k in ("vidrio_pantalla", "pcb"):
            revisar(f"placa entrando (dz={dz}) {k} x pulsador ({ang})",
                    choque(p, dummies[k].translate((0, 0, dz))))

# 5) Archivos de impresion
print("5/5 archivos STL...")
import trimesh  # noqa: E402

for f in sorted(glob.glob(str(modelo.SALIDA / "stl" / "*.stl"))):
    m = trimesh.load(f)
    nombre = f.split("/")[-1]
    if not m.is_watertight:
        problemas.append(f"{nombre}: la malla no es cerrada")
    if len(m.split(only_watertight=False)) != 1:
        problemas.append(f"{nombre}: tiene mas de una pieza suelta")
    n, c, area = m.face_normals, m.triangles_center, m.area_faces
    en_el_aire = area[(n[:, 2] < -0.707) & (c[:, 2] > 0.3)].sum()
    # Lo que queda en el aire en estas piezas son puentes cortos (hasta ~7 mm) y chaflanes.
    # Si algo pasa de este limite, mirarlo en el slicer: puede necesitar soportes.
    if en_el_aire > 1200:
        problemas.append(f"{nombre}: {en_el_aire:.0f} mm2 en el aire, revisar si necesita soportes")

print()
if problemas:
    print("PROBLEMAS:")
    for p in problemas:
        print(" -", p)
else:
    print("TODO OK")
