// Mundo: proyeccion, altura del terreno, tipo de superficie y consultas de mascara (agua / ciudad / arboleda).
import DAT from '../datos/mundo.json'; import pMundo from '../datos/mundo.png'; import pMetro from '../datos/metro.png'; import pChas from '../datos/chascomus.png';
import { AERODROMOS, VORES } from '../datos/aeropuertos.js'; import { clamp } from '../fisica/util.js';
export { DAT };
export const X = lo => (lo - DAT.lon0) * DAT.mlon, Z = la => -(la - DAT.lat0) * DAT.mlat, LON = x => DAT.lon0 + x / DAT.mlon, LAT = z => DAT.lat0 - z / DAT.mlat;
export const SUP = { asfalto: { mu: .8, rod: .018, rug: 0, n: 'asfalto' }, pasto: { mu: .5, rod: .05, rug: .012, n: 'pasto' }, campo: { mu: .45, rod: .11, rug: .035, n: 'campo' }, agua: { mu: .1, rod: .5, rug: 0, agua: true, n: 'agua' } };
export const NA = 96, MA = 68; // grilla de alturas
const ctrl = [[-34.6763, -58.6428, 29], [-34.6803, -59.0358, 28], [-34.8222, -58.5358, 20.4], [-34.5594, -58.4155, 5.5], [-34.9639, -60.0333, 52.7], [-35.5426, -58.0521, 9.8], [-34.97, -57.9, 18], [-34.55, -59.12, 24], [-34.65, -59.43, 42], [-35.19, -59.1, 29], [-35.05, -58.76, 27], [-34.6, -58.45, 22], [-34.45, -58.59, 4], [-34.36, -58.75, 18], [-34.25, -59.47, 32], [-35.03, -60.28, 52], [-35.44, -60.17, 48], [-35.64, -59.78, 40], [-35.52, -58.95, 20], [-35.77, -58.5, 14], [-35.75, -57.7, 6],
  [-34.5, -58.3, .6], [-34.62, -58.2, .6], [-34.75, -58.05, .6], [-34.4, -58.35, .6], [-34.55, -58.37, 1], [-34.3, -58.2, .6], [-34.5, -57.9, .6], [-34.7, -57.7, .6], [-34.85, -57.75, .6], [-34.6, -58.345, 1.6], [-34.68, -58.28, 2], [-34.8, -58.1, 3], [-34.52, -58.45, 3], [-34.2, -57.7, 12], [-34.9, -59.6, 45]].map(([a, o, h]) => [X(o), Z(a), h]);
export class Mundo {
  constructor() {
    const m = DAT.mascaras[0]; this.x0 = m.x0; this.z0 = m.z0; this.dx = (m.x1 - m.x0) / (NA - 1); this.dz = (m.z1 - m.z0) / (MA - 1); this.alt = new Float32Array(NA * MA);
    for (let j = 0; j < MA; j++) for (let i = 0; i < NA; i++) { const x = this.x0 + i * this.dx, z = this.z0 + j * this.dz; let s = 0, w = 0; for (const [a, b, h] of ctrl) { const q = 1 / ((x - a) ** 2 + (z - b) ** 2 + 4e6) ** 1.6; s += h * q; w += q; } this.alt[j * NA + i] = s / w; }
    // zona plana alrededor de cada aerodromo a su elevacion oficial
    this.aer = Object.values(AERODROMOS).map(a => { const d = DAT.aeropuertos[a.id]; const o = { ...a, x: d.x, z: d.z, geo: d }; o.h = a.elev * .3048; o.pistas = a.pistas.map(p => { const A = { x: X(p.A[1]), z: Z(p.A[0]) }, B = { x: X(p.B[1]), z: Z(p.B[0]) }, L = Math.hypot(B.x - A.x, B.z - A.z), ux = (B.x - A.x) / L, uz = (B.z - A.z) / L; return { ...p, A, B, L, ux, uz, rumbo: (Math.atan2(ux, -uz) * 180 / Math.PI + 360) % 360 }; }); return o; });
    this.porId = Object.fromEntries(this.aer.map(a => [a.id, a])); this.vores = VORES.map(v => ({ ...v, x: X(v.lo), z: Z(v.la) })); this.solidos = []; this.pisos = []; this.masks = [];
  }
  async cargar(avance) {
    const f = [pMundo, pMetro, pChas]; for (let k = 0; k < 3; k++) { const im = new Image(); im.src = f[k]; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); this.masks.push({ ...DAT.mascaras[k], d: g.getImageData(0, 0, c.width, c.height).data }); avance?.(k); await new Promise(r => setTimeout(r)); }
    this.despejar();
  }
  // dentro de los aerodromos no hay manzanas: se borra la ciudad de la mascara
  // true si (lx,lz), relativo al aerodromo, cae adentro o a menos de 'mar' metros de algo donde rueda un avion
  dentroCampo(a, lx, lz, mar = 45) { for (const f of a.geo.perimetro) if (dentro(f, lx, lz)) return true; for (const r of a.geo.rodajes) for (let i = 0; i < r.length - 2; i += 2) if (dSeg(lx, lz, r[i], r[i + 1], r[i + 2], r[i + 3]) < mar) return true; for (const f of a.geo.plataformas) { if (dentro(f, lx, lz)) return true; for (let i = 0; i < f.length - 2; i += 2) if (dSeg(lx, lz, f[i], f[i + 1], f[i + 2], f[i + 3]) < mar) return true; } return !!a.hangar && Math.hypot(a.hangar.x - lx, a.hangar.z - lz) < 60 + mar; }
  despejar() { for (const m of this.masks) { const px = (m.x1 - m.x0) / m.w, pz = (m.z1 - m.z0) / m.h; for (const a of this.aer) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const f of [...a.geo.perimetro, ...a.geo.rodajes, ...a.geo.plataformas]) for (let i = 0; i < f.length; i += 2) { x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); z0 = Math.min(z0, f[i + 1]); z1 = Math.max(z1, f[i + 1]); } x0 -= 60; x1 += 60; z0 -= 60; z1 += 60; for (let j = Math.max(0, Math.floor((z0 + a.z - m.z0) / pz)); j <= Math.min(m.h - 1, (z1 + a.z - m.z0) / pz); j++) for (let i = Math.max(0, Math.floor((x0 + a.x - m.x0) / px)); i <= Math.min(m.w - 1, (x1 + a.x - m.x0) / px); i++) if (this.dentroCampo(a, m.x0 + (i + .5) * px - a.x, m.z0 + (j + .5) * pz - a.z, 55)) m.d[(j * m.w + i) * 4] = 0; } } }
  // [urbano 0..1, orilla (m, + agua), verde 0..1]
  mascara(x, z) {
    for (const k of [1, 2, 0]) { const m = this.masks[k]; if (!m || x < m.x0 || x >= m.x1 || z < m.z0 || z >= m.z1) continue; const u = (x - m.x0) / (m.x1 - m.x0) * m.w - .5, v = (z - m.z0) / (m.z1 - m.z0) * m.h - .5, i = clamp(Math.floor(u), 0, m.w - 2), j = clamp(Math.floor(v), 0, m.h - 2), a = clamp(u - i, 0, 1), b = clamp(v - j, 0, 1), p = (j * m.w + i) * 4, d = m.d, q = p + m.w * 4; const L = c => (d[p + c] * (1 - a) + d[p + 4 + c] * a) * (1 - b) + (d[q + c] * (1 - a) + d[q + 4 + c] * a) * b; return [L(0) / 255, (L(1) - 127.5) / 16 * (m.x1 - m.x0) / m.w, L(2) / 255]; }
    return [0, -999, 0];
  }
  base(x, z) { const u = clamp((x - this.x0) / this.dx, 0, NA - 1.001), v = clamp((z - this.z0) / this.dz, 0, MA - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, A = this.alt, p = j * NA + i; return (A[p] * (1 - a) + A[p + 1] * a) * (1 - b) + (A[p + NA] * (1 - a) + A[p + NA + 1] * a) * b; }
  cercano(x, z) { let m = null, d = 1e12; for (const a of this.aer) { const q = (a.x - x) ** 2 + (a.z - z) ** 2; if (q < d) { d = q; m = a; } } return { a: m, d: Math.sqrt(d) }; }
  suelo(x, z) { let h = this.base(x, z); for (const a of this.aer) { const dx = a.x - x, dz = a.z - z, q = dx * dx + dz * dz; if (q < 4.41e7) { const r = Math.sqrt(q), k = clamp((6600 - r) / 3400, 0, 1), s = k * k * (3 - 2 * k); h += (a.h - h) * s; break; } } return h; }
  enPista(x, z, margen = 0) { const { a, d } = this.cercano(x, z); if (d > 4000) return null; for (const p of a.pistas) { const dx = x - p.A.x, dz = z - p.A.z, s = dx * p.ux + dz * p.uz, t = -dx * p.uz + dz * p.ux; if (s > -margen && s < p.L + margen && Math.abs(t) < p.ancho / 2 + margen) return { a, p, s, t }; } return null; }
  superficie(x, z) {
    const { a, d } = this.cercano(x, z); if (d < 4500) {
      const p = this.enPista(x, z); if (p) return p.p.sup === 'pasto' ? SUP.pasto : SUP.asfalto; const lx = x - a.x, lz = z - a.z;
      for (const f of this.pisos) if (dentro(f, x, z)) return SUP.asfalto; for (const f of a.geo.plataformas) if (dentro(f, lx, lz)) return a.id === 'GEZ' || a.id === 'CHV' ? SUP.pasto : SUP.asfalto;
      const an = a.tipo === 'torre' ? 9 : 5.5; for (const r of a.geo.rodajes) for (let i = 0; i < r.length - 2; i += 2) if (dSeg(lx, lz, r[i], r[i + 1], r[i + 2], r[i + 3]) < an) return a.id === 'GEZ' || a.id === 'CHV' ? SUP.pasto : SUP.asfalto;
      if (d < 2600) return SUP.pasto;
    }
    const m = this.mascara(x, z); if (m[1] > 6) return SUP.agua; return SUP.campo;
  }
  choca(x, y, z) { for (const s of this.solidos) { if (y > s.y1 || y < s.y0 || x < s.bx0 || x > s.bx1 || z < s.bz0 || z > s.bz1) continue; if (dentro(s.p, x, z)) { if (s.salvo?.(x, y, z)) continue; return true; } } return this.chocaCiudad?.(x, y, z) ?? false; }
  solido(p, y0, y1, salvo) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); } const s = { p, y0, y1, bx0: a, bx1: b, bz0: c, bz1: d, salvo }; this.solidos.push(s); return s; }
}
export function dentro(p, x, z) { let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const zi = p[i + 1], zj = p[j + 1]; if ((zi > z) !== (zj > z) && x < (p[j] - p[i]) * (z - zi) / (zj - zi) + p[i]) r = !r; } return r; }
export function dSeg(x, z, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t); }
