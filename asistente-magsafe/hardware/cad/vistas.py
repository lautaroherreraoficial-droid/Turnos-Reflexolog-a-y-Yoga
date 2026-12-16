"""
Genera imagenes PNG de vista previa (piezas sueltas y ensamble explotado).
Uso: python vistas.py   (correr despues de modelo.py)
"""
from pathlib import Path

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
import trimesh
import cadquery as cq

import modelo

AQUI = Path(__file__).resolve().parent
PNG = AQUI / "salida" / "png"
LUZ = np.array([0.4, -0.5, 0.75])
LUZ = LUZ / np.linalg.norm(LUZ)


def malla(w, tol=0.05):
    tmp = PNG / "_tmp.stl"
    cq.exporters.export(w, str(tmp), tolerance=tol, angularTolerance=0.2)
    m = trimesh.load(str(tmp))
    tmp.unlink()
    return m


def dibujar(ax, m, color, alpha=1.0):
    tri = m.vertices[m.faces]
    n = m.face_normals
    brillo = 0.35 + 0.65 * np.clip(n @ LUZ, 0, 1)
    c = np.clip(np.outer(brillo, np.array(color)), 0, 1)
    pc = Poly3DCollection(tri, facecolors=c, edgecolors="none", alpha=alpha)
    ax.add_collection3d(pc)


def encuadrar(ax, mallas, elev, azim):
    pts = np.vstack([m.vertices for m in mallas])
    mn, mx = pts.min(0), pts.max(0)
    c = (mn + mx) / 2
    r = (mx - mn).max() / 2 * 1.05
    ax.set_xlim(c[0] - r, c[0] + r)
    ax.set_ylim(c[1] - r, c[1] + r)
    ax.set_zlim(c[2] - r, c[2] + r)
    ax.set_box_aspect((1, 1, 1))
    ax.view_init(elev=elev, azim=azim)
    ax.set_axis_off()


def imagen(nombre, items, elev=25, azim=-60, titulo=None):
    fig = plt.figure(figsize=(6, 6), dpi=130)
    ax = fig.add_subplot(111, projection="3d")
    ms = []
    for m, color in items:
        dibujar(ax, m, color)
        ms.append(m)
    encuadrar(ax, ms, elev, azim)
    if titulo:
        fig.suptitle(titulo, fontsize=11)
    fig.tight_layout()
    fig.savefig(PNG / f"{nombre}.png", facecolor="white")
    plt.close(fig)


def main():
    PNG.mkdir(parents=True, exist_ok=True)
    piezas = modelo.construir()
    gris = (0.55, 0.57, 0.62)
    naranja = (0.95, 0.6, 0.2)
    for nombre, w in piezas.items():
        m = malla(w)
        imagen(nombre, [(m, naranja if nombre.startswith("acc_") else gris)], titulo=nombre)
        imagen(nombre + "_atras", [(m, naranja if nombre.startswith("acc_") else gris)], elev=-30, azim=120,
               titulo=nombre + " (desde atras)")

    # Ensamble explotado: frente arriba (z hacia abajo en la imagen)
    d = modelo.dummies()
    capas = [
        (piezas["cuerpo"], (0.2, 0.2, 0.24), 0),
        (d["vidrio_pantalla"], (0.05, 0.05, 0.1), -25),
        (d["pcb"].union(d["separadores"]).union(d["usb_c"]).union(d["conectores"]).union(d["tira_pines"]),
         (0.15, 0.35, 0.75), -15),
        (piezas["bandeja_interna"], (0.9, 0.6, 0.2), 14),
        (d["bateria"], (0.8, 0.82, 0.85), 26),
        (d["parlante"], (0.35, 0.35, 0.35), 40),
        (piezas["tapa_trasera"], (0.25, 0.25, 0.3), 52),
        (d["anillo_imanes"], (0.75, 0.75, 0.8), 66),
    ]
    items = []
    for w, color, dz in capas:
        m = malla(w.translate((0, 0, dz)))
        m.vertices[:, 2] *= -1          # frente hacia arriba
        m.invert()
        items.append((m, color))
    imagen("ensamble_explotado", items, elev=18, azim=-55, titulo="Nucleo: vista explotada")

    # Ensamble cerrado
    items = []
    for w, color in [(piezas["cuerpo"], (0.2, 0.2, 0.24)), (d["vidrio_pantalla"], (0.03, 0.03, 0.06)),
                     (piezas["tapa_trasera"], (0.25, 0.25, 0.3))]:
        m = malla(w)
        m.vertices[:, 2] *= -1
        m.invert()
        items.append((m, color))
    imagen("nucleo_cerrado", items, elev=30, azim=-50, titulo="Nucleo armado (60 x 19.9 mm)")
    print("PNG listos en", PNG)


if __name__ == "__main__":
    main()
