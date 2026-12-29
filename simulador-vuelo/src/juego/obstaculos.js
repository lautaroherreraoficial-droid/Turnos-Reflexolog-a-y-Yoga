// Edificios que estorban el rodaje. Los datos reales traen casillas y sombras a centimetros de las calles:
// las chicas no se construyen y de las grandes se aleja el camino.
const seg = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
export const area = f => { let s = 0; for (let i = 0; i < f.length - 2; i += 2) s += f[i] * f[i + 3] - f[i + 2] * f[i + 1]; return Math.abs(s / 2); };
// distancia de un tramo (muestreado cada 5 m) al contorno
export function aTramo(f, a, b) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 5)); let m = 1e9; for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; for (let i = 0; i < f.length - 2; i += 2) m = Math.min(m, seg(x, z, f[i], f[i + 1], f[i + 2], f[i + 3])); } return m; }
export const lejos = (f, a, b, d) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < f.length; i += 2) { x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); z0 = Math.min(z0, f[i + 1]); z1 = Math.max(z1, f[i + 1]); } return Math.max(a[0], b[0]) < x0 - d || Math.min(a[0], b[0]) > x1 + d || Math.max(a[1], b[1]) < z0 - d || Math.min(a[1], b[1]) > z1 + d; };
// casilla de menos de 1600 m2 pegada a una calle
export function estorba(ap, f, A) { if (A > 1600) return false; for (const r of ap.geo.rodajes) for (let i = 0; i < r.length - 2; i += 2) { const a = [r[i], r[i + 1]], b = [r[i + 2], r[i + 3]]; if (!lejos(f, a, b, 11) && aTramo(f, a, b) < 11) return true; } return false; }
