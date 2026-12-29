// Caras de los instrumentos dibujadas por codigo (atlas 4x4 de 512 px) y rotulos del tablero.
import * as THREE from 'three';
import { tabla, RAD } from '../fisica/util.js';
const B = '#eef0ea', F = 'Arial,"Helvetica Neue",sans-serif';
export const ESC = {
  c152: { ias: [[0, 0], [30, 14], [40, 32], [50, 54], [60, 78], [70, 103], [80, 128], [90, 153], [100, 177], [110, 199], [120, 220], [130, 241], [140, 262], [150, 283], [160, 304]], arcos: { blanco: [35, 85], verde: [40, 111], amarillo: [111, 149], roja: 149 }, tac: { max: 3000, verde: [1900, 2550], roja: 2550 } },
  c172: { ias: [[0, 0], [40, 30], [50, 50], [60, 72], [70, 95], [80, 118], [90, 140], [100, 162], [110, 183], [120, 204], [130, 224], [140, 243], [150, 262], [160, 280], [170, 297], [180, 314]], arcos: { blanco: [41, 85], verde: [47, 128], amarillo: [128, 160], roja: 160 }, tac: { max: 3000, verde: [2200, 2700], roja: 2700 } },
  sf50: { ias: [[0, 0], [40, 20], [270, 320]], arcos: { blanco: [67, 150], verde: [82, 235], amarillo: [235, 250], roja: 250 }, tac: { max: 3000, verde: [900, 3000], roja: 3000 } },
  cj3: { ias: [[0, 0], [40, 20], [300, 320]], arcos: { blanco: [84, 161], verde: [98, 260], amarillo: [260, 278], roja: 278 }, tac: { max: 3000, verde: [900, 3000], roja: 3000 } },
  f15: { ias: [[0, 0], [50, 20], [850, 330]], arcos: { blanco: [98, 250], verde: [106, 700], amarillo: [700, 790], roja: 790 }, tac: { max: 3000, verde: [900, 3000], roja: 3000 } },
};
export const vsiAng = v => 270 + (v >= 0 ? 1 : -1) * tabla([[0, 0], [500, 38], [1000, 80], [1500, 122], [2000, 172]], Math.abs(v));
export const tacAng = r => 235 + Math.min(r, 3400) / 3500 * 290;
export const chico = f => -52 + 104 * f; // relojes de media esfera
export function atlas(def) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S * 4; const g = c.getContext('2d'); const E = ESC[def.id]; let n = 0; const uv = {};
  const celda = (id, f) => { const x = (n % 4) * S, y = Math.floor(n / 4) * S; n++; g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip(); g.translate(x + S / 2, y + S / 2); g.fillStyle = '#0b0c0d'; g.fillRect(-S / 2, -S / 2, S, S); g.textAlign = 'center'; g.textBaseline = 'middle'; f(); g.restore(); uv[id] = [x / (S * 4), 1 - (y + S) / (S * 4), .25]; };
  const P = (a, r) => [Math.sin(a * RAD) * r, -Math.cos(a * RAD) * r];
  const raya = (a, r0, r1, w, col = B) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...P(a, r0)); g.lineTo(...P(a, r1)); g.stroke(); };
  const arco = (a0, a1, r, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, (a0 - 90) * RAD, (a1 - 90) * RAD); g.stroke(); };
  const tx = (t, x, y, s, col = B, peso = 700) => { g.fillStyle = col; g.font = `${peso} ${s}px ${F}`; g.fillText(t, x, y); }, ta = (t, a, r, s, col) => tx(t, ...P(a, r), s, col);
  // 0 anemometro
  celda('ias', () => { const A = v => tabla(E.ias, v), q = E.arcos; arco(A(q.verde[0]), A(q.verde[1]), 206, 22, '#2f9e44'); arco(A(q.amarillo[0]), A(q.amarillo[1]), 206, 22, '#f2c12e'); arco(A(q.blanco[0]), A(q.blanco[1]), 184, 16, '#f4f4f0'); const mx = def.asi.max; for (let v = 40; v <= mx; v += 5) raya(A(v), v % 10 ? 200 : 178, 226, v % 10 ? 4 : 8); raya(A(q.roja), 168, 232, 13, '#e03125'); for (let v = 40; v <= mx; v += 20) ta(v, A(v), 142, 42); tx('AIRSPEED', 0, -66, 25); tx('KNOTS', 0, 74, 27); });
  // 1 altimetro
  celda('alt', () => { for (let i = 0; i < 50; i++) raya(i * 7.2, i % 5 ? 206 : 188, 226, i % 5 ? 4 : 9); for (let i = 0; i < 10; i++) ta(i, i * 36, 156, 52); tx('ALT', -74, -44, 28); tx('100 FT', 0, -96, 19); tx('10,000 · 1,000', 0, 82, 19); g.fillStyle = '#000'; g.fillRect(66, -24, 96, 48); g.strokeStyle = '#777'; g.lineWidth = 3; g.strokeRect(66, -24, 96, 48); });
  // 2 variometro
  celda('vsi', () => { for (const s of [1, -1]) for (let v = 0; v <= 2000; v += 100) raya(vsiAng(v * s), v % 500 ? 204 : 184, 226, v % 500 ? 4 : 9); for (const v of [500, 1000, 1500, 2000]) for (const s of [1, -1]) if (v < 2000 || s > 0) ta(v / 100, vsiAng(v * s), 148, 42); ta('0', 270, 150, 46); tx('VERTICAL SPEED', 34, -30, 20); tx('100 FT PER MIN', 34, 34, 20); tx('UP', -100, -58, 22); tx('DN', -100, 58, 22); });
  // 3 coordinador de giro (fondo)
  celda('tc', () => { for (const a of [90, 270]) { raya(a, 196, 232, 11); } for (const a of [110, 250]) raya(a, 190, 232, 13); ta('L', 252, 164, 34); ta('R', 108, 164, 34); tx('D.C. ELEC.', 0, -146, 22); tx('TURN COORDINATOR', 0, -110, 22); tx('2 MIN.', 0, 176, 30); tx('NO PITCH INFORMATION', 0, 212, 17); g.fillStyle = '#d9dccb'; g.beginPath(); g.roundRect(-112, 86, 224, 50, 25); g.fill(); g.fillStyle = '#0b0c0d'; g.fillRect(-32, 84, 5, 54); g.fillRect(27, 84, 5, 54); });
  // 4 rosa del giro direccional
  celda('rosa', () => { g.fillStyle = '#0d0e10'; g.fillRect(-256, -256, 512, 512); for (let a = 0; a < 360; a += 5) raya(a, a % 10 ? 224 : 208, 246, a % 10 ? 4 : 7); for (let a = 0; a < 360; a += 30) { g.save(); g.rotate(a * RAD); tx({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[a] ?? a / 10, 0, -174, a % 90 ? 44 : 56); g.restore(); } });
  // 5 tacometro
  celda('tac', () => { const T = E.tac; arco(tacAng(T.verde[0]), tacAng(T.verde[1]), 208, 24, '#2f9e44'); for (let r = 0; r <= 3500; r += 100) raya(tacAng(r), r % 500 ? 204 : 186, 226, r % 500 ? 4 : 9); raya(tacAng(T.roja), 172, 232, 13, '#e03125'); for (let r = 0; r <= 3500; r += 500) ta(r / 100, tacAng(r), 148, 42); tx('RPM', 0, -62, 32); tx('X 100', 0, -30, 22); tx('HOURS', 0, 62, 17); g.fillStyle = '#000'; g.fillRect(-80, 76, 160, 40); g.strokeStyle = '#666'; g.lineWidth = 3; g.strokeRect(-80, 76, 160, 40); });
  // 6 VOR
  celda('vor', () => { g.fillStyle = '#15171a'; g.beginPath(); g.arc(0, 0, 176, 0, 7); g.fill(); for (let i = -5; i <= 5; i++) if (i) { g.fillStyle = B; g.beginPath(); g.arc(i * 25, 0, 6, 0, 7); g.fill(); } g.strokeStyle = B; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.stroke(); g.fillStyle = B; g.beginPath(); g.moveTo(0, -178); g.lineTo(-14, -152); g.lineTo(14, -152); g.fill(); tx('NAV', -96, 96, 26); tx('OBS', -190, 200, 22); });
  // 7 rosa OBS
  celda('obs', () => { g.fillStyle = '#1b1d20'; g.fillRect(-256, -256, 512, 512); for (let a = 0; a < 360; a += 5) raya(a, a % 10 ? 236 : 226, 250, a % 10 ? 3 : 6); for (let a = 0; a < 360; a += 30) { g.save(); g.rotate(a * RAD); tx(a / 10 || 36, 0, -202, 34); g.restore(); } });
  // relojes chicos (media esfera): indice en valor 0..1
  const ch = (id, tit, sub, marcas, zonas) => celda(id, () => { const A = f => chico(f); for (const [a, b, col] of zonas) arco(A(a), A(b), 168, 26, col); for (const [f, t, col] of marcas) { raya(A(f), 150, 196, 11, col || B); if (t !== '') ta(t, A(f), 112, 46, col || B); } tx(tit, 0, 66, 46); tx(sub, 0, 112, 32); });
  const gal = def.id === 'c152' ? ['0', '6', '12'] : ['0', '10', '20'];
  ch('fI', 'FUEL', 'IZQ · GAL', [[0, 'E', '#ff5a48'], [.5, '½'], [1, 'F']], [[0, .06, '#e03125']]); ch('fD', 'FUEL', 'DER · GAL', [[0, 'E', '#ff5a48'], [.5, '½'], [1, 'F']], [[0, .06, '#e03125']]);
  ch('oT', 'OIL', '°F', [[0, '75'], [.5, ''], [1, '245', '#ff5a48']], [[.15, .94, '#2f9e44']]); ch('oP', 'OIL', 'PSI', [[0, '0'], [.25, '25', '#ff5a48'], [.6, '60'], [1, '100', '#ff5a48']], [[.6, .9, '#2f9e44']]);
  ch('amp', 'AMP', '', [[0, '−60'], [.5, '0'], [1, '60']], []); ch('vac', 'SUCTION', 'IN. HG', [[0, '3'], [.4, '4.4'], [.6, '5.4'], [1, '7']], [[.4, .6, '#2f9e44']]);
  ch('egt', 'EGT', '25°/DIV', [[0, ''], [.2, ''], [.4, ''], [.6, ''], [.8, '*', '#ff5a48'], [1, '']], []);
  celda('reloj', () => { for (let i = 0; i < 60; i++) raya(i * 6, i % 5 ? 214 : 194, 230, i % 5 ? 4 : 10); for (let i = 1; i <= 12; i++) ta(i, i * 30, 156, 46); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, uv };
}
// rotulos: textos chicos empaquetados en una textura
export class Rotulos {
  constructor() { const c = this.c = document.createElement('canvas'); c.width = 1024; c.height = 1024; this.g = c.getContext('2d'); this.x = 2; this.y = 2; this.m = {}; }
  poner(t, o = {}) { const k = t + JSON.stringify(o); if (this.m[k]) return this.m[k]; const g = this.g, s = o.s ?? 34, ls = t.split('|'); g.font = `700 ${s}px ${F}`; const w = Math.ceil(Math.max(...ls.map(l => g.measureText(l).width))) + 14, h = Math.ceil(ls.length * s * 1.12) + 8; if (this.x + w > 1022) { this.x = 2; this.y += (this.hm ?? 0) + 3; this.hm = 0; } this.hm = Math.max(this.hm ?? 0, h); if (o.fondo) { g.fillStyle = o.fondo; g.fillRect(this.x, this.y, w, h); } g.fillStyle = o.col ?? '#e8eae4'; g.textAlign = 'center'; g.textBaseline = 'middle'; ls.forEach((l, i) => g.fillText(l, this.x + w / 2, this.y + 5 + s * 1.12 * (i + .5))); const r = this.m[k] = { u0: this.x / 1024, v0: 1 - (this.y + h) / 1024, u1: (this.x + w) / 1024, v1: 1 - this.y / 1024, r: w / h, h, w }; this.x += w + 3; return r; }
  tex() { const t = new THREE.CanvasTexture(this.c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
}
