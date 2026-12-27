// Texturas procedurales (ruido, PBR). Todo se genera al arrancar: no hay ni un archivo de imagen externo.
import * as THREE from 'three';
import { azar } from '../fisica/util.js';
// ruido de gradiente periodico
function perlin2(per, sem) {
  const r = azar(sem), n = per * per, gx = new Float32Array(n), gy = new Float32Array(n); for (let i = 0; i < n; i++) { const a = r() * 6.2832; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, x0 = ((X % per) + per) % per, x1 = (x0 + 1) % per, y0 = ((Y % per) + per) % per, y1 = (y0 + 1) % per; const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10); const g = (i, dx, dy) => gx[i] * dx + gy[i] * dy; const a = g(y0 * per + x0, fx, fy), b = g(y0 * per + x1, fx - 1, fy), c = g(y1 * per + x0, fx, fy - 1), d = g(y1 * per + x1, fx - 1, fy - 1); return a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v; };
}
export function ruidoTex(N = 512) {
  const o1 = [4, 8, 16, 32, 64, 128].map((p, i) => [perlin2(p, 11 + i), p, .5 ** i]), o2 = [32, 64, 128, 256].map((p, i) => [perlin2(p, 31 + i), p, .6 ** i]), o3 = [8, 16, 32, 64].map((p, i) => [perlin2(p, 51 + i), p, .5 ** i]);
  const d = new Uint8Array(N * N * 4), r = azar(5), fb = (o, x, y) => { let s = 0; for (const [f, p, a] of o) s += f(x * p, y * p) * a; return s; };
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) { const x = i / N, y = j / N; d[k] = Math.max(0, Math.min(255, 128 + fb(o1, x, y) * 150)); d[k + 1] = Math.max(0, Math.min(255, 128 + fb(o2, x, y) * 130)); d[k + 2] = r() * 255; d[k + 3] = Math.max(0, Math.min(255, 128 + fb(o3, x, y) * 160)); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export function lienzo(w, h, f, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); const t = new THREE.CanvasTexture(c); if (!o.lineal) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = o.repetir ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = o.aniso ?? 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
// mapa de normales a partir de una funcion de altura periodica
export function normalesDe(N, alt, fuerza = 1) {
  const h = new Float32Array(N * N), d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = alt(i / N, j / N);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) { const dx = (h[j * N + (i + 1) % N] - h[j * N + (i + N - 1) % N]) * fuerza, dy = (h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i]) * fuerza, l = 1 / Math.hypot(dx, dy, 1); d[k] = 127.5 - dx * l * 127.5; d[k + 1] = 127.5 - dy * l * 127.5; d[k + 2] = 127.5 + l * 127.5; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export { perlin2 };
