#!/usr/bin/env python3
"""Convierte los datos reales (Overture Maps / OpenStreetMap + OurAirports) en los archivos
compactos que lee el simulador: src/datos/mundo.json y las mascaras PNG.
Uso: python3 hornear_mundo.py <carpeta con los .parquet de extraer_1 a extraer_4> <carpeta ourairports-data>"""
import sys, json, math, os
import duckdb, numpy as np
from shapely import wkb
from shapely.geometry import box, LineString, MultiLineString, Polygon
from shapely.ops import linemerge, unary_union
from PIL import Image, ImageDraw
from scipy import ndimage

SRC, OA = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'datos')
LAT0, LON0 = -34.75, -58.75
MLAT, MLON = 110940.0, 91510.0
BB = (-60.45, -35.80, -57.55, -34.15)
X = lambda lo: (lo - LON0) * MLON          # este
Z = lambda la: -(la - LAT0) * MLAT         # sur (convencion three.js)
c = duckdb.connect()
def rows(f, q='*', w='true'): return c.execute(f"select {q} from '{SRC}/{f}.parquet' where {w}").fetchall()
def G(b): return wkb.loads(bytes(b))
def polys(g):
    if g.geom_type == 'Polygon': return [g]
    if g.geom_type in ('MultiPolygon', 'GeometryCollection'): return [p for q in g.geoms for p in polys(q)]
    return []
def lines(g):
    if g.geom_type == 'LineString': return [g]
    if g.geom_type in ('MultiLineString', 'GeometryCollection'): return [p for q in g.geoms for p in lines(q)]
    return []

AGUA_OK = "class not in ('swimming_pool','wastewater','reflecting_pool','sewage','drain','ditch','cape','waterfall','spring','fairway')"
agua = [(p, cl) for cl, ge in rows('water', 'class,geometry', AGUA_OK) for p in polys(G(ge))]
verde = [p for cl, ge in rows('land', 'class,geometry', "subtype in('forest','wetland','shrub')") for p in polys(G(ge))]
verde += [p for cl, ge in rows('landuse', 'class,geometry', "class in('park','golf_course','garden','cemetery','recreation_ground','orchard')") for p in polys(G(ge))]
print('agua', len(agua), 'verde', len(verde))
dens = rows('dens', 'gx,gy,n,a,coalesce(h,0),coalesce(hm,0)')
NX, NY = int(2.9 / 0.00218) + 2, int(1.65 / 0.0018) + 2
D = np.zeros((NY, NX), np.float32); A = np.zeros((NY, NX), np.float32); H = np.zeros((NY, NX), np.float32)
for gx, gy, n, a, h, hm in dens:
    if 0 <= gx < NX and 0 <= gy < NY:
        D[gy, gx] = n; A[gy, gx] = a * MLAT * MLON; H[gy, gx] = max(h, hm * .6)
celda = 0.00218 * MLON * 0.0018 * MLAT
cobertura = np.clip(A / celda, 0, 1)                    # fraccion construida
roads = rows('roads', 'subtype,class,geometry')
tert = [l for st, cl, ge in roads if st == 'road' and cl in ('tertiary', 'secondary') for l in lines(G(ge))]

def mascara(nombre, bb, w):
    x0, y0, x1, y1 = bb; h = int(round(w * ((y1 - y0) * MLAT) / ((x1 - x0) * MLON)))
    S = 2; W, HH = w * S, h * S
    fx = lambda lo: (lo - x0) / (x1 - x0) * W; fy = lambda la: (y1 - la) / (y1 - y0) * HH
    caja = box(*bb).buffer(.02)
    def pinta(ps, img, v=255):
        d = ImageDraw.Draw(img)
        for p in ps:
            if not p.intersects(caja): continue
            if len(p.exterior.coords) > 4000 or p.area > .5: 
                q = polys(p.intersection(caja))
            else: q = [p]
            for t in q:
                d.polygon([(fx(a), fy(b)) for a, b, *_ in t.exterior.coords], fill=v)
                for r in t.interiors: d.polygon([(fx(a), fy(b)) for a, b, *_ in r.coords], fill=0)
    im = Image.new('L', (W, HH), 0); pinta([p for p, _ in agua], im); aw = np.asarray(im) > 127
    # distancia con signo a la orilla (en pixeles finales) -> costa nitida con poca resolucion
    dist = ndimage.distance_transform_edt(aw) - ndimage.distance_transform_edt(~aw)
    dist = dist.reshape(h, S, w, S).mean((1, 3)) / S
    G_ = np.clip(127.5 + dist * 16, 0, 255)
    # densidad urbana: bilineal desde la grilla real de edificios
    yy, xx = np.mgrid[0:h, 0:w]
    lo = x0 + (xx + .5) / w * (x1 - x0); la = y1 - (yy + .5) / h * (y1 - y0)
    cx = (lo + 60.45) / 0.00218 - .5; cy = (la + 35.80) / 0.0018 - .5
    R_ = ndimage.map_coordinates(ndimage.gaussian_filter(cobertura, .6), [cy, cx], order=1, mode='nearest')
    R_ = np.clip(R_ * 1.8, 0, 1) * 255
    iv = Image.new('L', (W, HH), 0); pinta(verde, iv)
    B_ = np.asarray(iv, np.float32).reshape(h, S, w, S).mean((1, 3))
    img = Image.fromarray(np.dstack([R_, G_, B_]).astype(np.uint8), 'RGB')
    img.quantize  # (sin paleta: hace falta precision en la distancia)
    f = os.path.join(OUT, nombre + '.png'); img.save(f, optimize=True)
    print(nombre, w, h, round((x1 - x0) * MLON / w, 1), 'm/px', os.path.getsize(f) // 1024, 'KB')
    return dict(n=nombre, x0=round(X(x0)), z0=round(Z(y1)), x1=round(X(x1)), z1=round(Z(y0)), w=w, h=h)

masks = [mascara('mundo', BB, 3072),
         mascara('metro', (-59.12, -34.98, -58.18, -34.40), 3072),
         mascara('chascomus', (-58.20, -35.68, -57.93, -35.49), 1024)]

# --- rutas, trenes y rios como lineas -------------------------------------------------
def comprimir(ls, tol):
    m = linemerge([LineString([(X(a), Z(b)) for a, b, *_ in l.coords]) for l in ls if len(l.coords) > 1])
    out = []
    for l in lines(m):
        s = l.simplify(tol)
        if s.length < 60: continue
        pts = [(round(x / 2), round(z / 2)) for x, z in s.coords]
        flat = [pts[0][0], pts[0][1]]
        for (a, b), (p, q) in zip(pts, pts[1:]): flat += [p - a, q - b]
        out.append(flat)
    return out
via = {}
for k, cls, tol in (('autopista', ('motorway',), 4), ('troncal', ('trunk',), 5), ('primaria', ('primary',), 8), ('secundaria', ('secondary',), 14)):
    via[k] = comprimir([l for st, cl, ge in roads if st == 'road' and cl in cls for l in lines(G(ge))], tol)
via['tren'] = comprimir([l for st, cl, ge in roads if st == 'rail' and cl == 'standard_gauge' for l in lines(G(ge))], 8)
via['rio'] = comprimir([l for cl, ge in rows('water', 'class,geometry', "class in ('river')") for l in lines(G(ge))], 12)
via['arroyo'] = comprimir([l for cl, ge in rows('water', 'class,geometry', "class in ('stream','canal')") for l in lines(G(ge)) if l.length > .03], 25)
for k, v in via.items(): print(k, len(v), 'lineas', sum(len(l) for l in v) // 2, 'puntos')

# --- aeropuertos ------------------------------------------------------------------------
infra = rows('infra', 'class,name,geometry', "subtype='airport'")
AP = dict(SADM=(-34.6763, -58.6428), GEZ=(-34.6803, -59.0358), SAEZ=(-34.8222, -58.5358), SABE=(-34.5594, -58.4155), CHV=(-34.9639, -60.0333), CHS=(-35.5426, -58.0521))
aer = {}
for k, (la, lo) in AP.items():
    ox, oz = X(lo), Z(la); loc = lambda cs: [v for a, b, *_ in cs for v in (round(X(a) - ox), round(Z(b) - oz))]
    a = dict(x=round(ox), z=round(oz), rodajes=[], plataformas=[], edificios=[], perimetro=[])
    pistas = []
    for cl, nm, ge in infra:
        g = G(ge); p = g.centroid
        if abs(p.x - lo) > .035 or abs(p.y - la) > .035: continue
        if cl == 'taxiway' and g.geom_type == 'LineString': a['rodajes'].append(loc(LineString(g.coords).simplify(.00001).coords))
        if cl == 'apron': a['plataformas'] += [loc(q.simplify(.00001).exterior.coords) for q in polys(g)]
        if 'airport' in cl and cl != 'airport_gate': a['perimetro'] += [loc(q.simplify(.0001).exterior.coords) for q in polys(g)]
        if cl == 'runway': pistas.append(g)
    zona = unary_union([p.buffer(.0045) for p in pistas] + [Polygon([(LON0 + (ox + q[i]) / MLON, LAT0 - (oz + q[i + 1]) / MLAT) for i in range(0, len(q), 2)]).buffer(.0004) for q in a['plataformas'] if len(q) >= 8])
    per = [Polygon([(LON0 + (ox + q[i]) / MLON, LAT0 - (oz + q[i + 1]) / MLAT) for i in range(0, len(q), 2)]).buffer(0) for q in a['perimetro'] if len(q) >= 8]
    if per: zona = zona.intersection(unary_union(per).buffer(.0003))
    es = []
    for cl, h, f, nm, ge in rows('edif_' + k, 'class,height,num_floors,name,geometry'):
        for q in polys(G(ge)):
            if q.area * MLAT * MLON < 60 or not q.centroid.within(zona): continue
            es.append((q.area * MLAT * MLON, cl, h or (f or 0) * 3.2, nm, loc(q.simplify(.00001).exterior.coords)))
    es.sort(key=lambda t: -t[0])
    a['edificios'] = [[round(h) if h else 0, cl or '', e] for ar, cl, h, nm, e in es[:140]]
    print(k, 'rodajes', len(a['rodajes']), 'plataformas', len(a['plataformas']), 'edificios', len(es), [(cl, round(ar), h, nm) for ar, cl, h, nm, e in es[:5]])
    aer[k] = a

torres = [[round(X(x)), round(Z(y)), round(max(12, w * MLON)), round(max(12, d * MLAT)), round(h or f * 3.1)] for h, f, nm, x, y, w, d in rows('altos')]
lug = {}
for nm, pop, st, ge in rows('lugares', 'name,population,subtype,geometry', "subtype='locality'"):
    p = G(ge); lug.setdefault(nm, [nm, round(X(p.x)), round(Z(p.y)), pop or 0])
lugares = sorted(lug.values(), key=lambda t: -t[3])[:130]
json.dump(dict(lat0=LAT0, lon0=LON0, mlat=MLAT, mlon=MLON, mascaras=masks, vias=via, aeropuertos=aer, torres=torres, lugares=lugares),
          open(os.path.join(OUT, 'mundo.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('mundo.json', os.path.getsize(os.path.join(OUT, 'mundo.json')) // 1024, 'KB')
