export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const G = 9.80665, RAD = Math.PI / 180, KT = 0.514444, PIE = 0.3048, FPM = 0.00508;
export function tabla(t, x) {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const a = t[i - 1], b = t[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  return t[t.length - 1][1];
}
export function tablaInv(t, y) {
  for (let i = 1; i < t.length; i++) if (y <= t[i][1]) { const a = t[i - 1], b = t[i]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); }
  const a = t[t.length - 2], b = t[t.length - 1]; return b[0] + (y - b[1]) * (b[0] - a[0]) / (b[1] - a[1]);
}
export const tender = (v, obj, tasa, dt) => v + (obj - v) * (1 - Math.exp(-tasa * dt));
export const acercar = (v, obj, paso) => (v < obj ? Math.min(obj, v + paso) : Math.max(obj, v - paso));
// azar con semilla (mulberry32)
export function azar(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const angDif = (a, b) => { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
export const norm360 = a => ((a % 360) + 360) % 360;
