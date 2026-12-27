// Constructor de geometria procedural: junta cientos de piezas en una sola malla con color y material por vertice.
import * as THREE from 'three';
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export class Malla {
  constructor() { this.P = []; this.C = []; this.D = []; this.U = []; this.I = []; this.M = new THREE.Matrix4(); this.pila = []; this.neg = false; this.color(0xffffff); this.mat(2); }
  color(h) { const c = new THREE.Color(h); this.c = [c.r, c.g, c.b]; return this; }
  mat(tipo = 2, rug = .6, met = 0, ex = 0) { this.d = [tipo, rug, met, ex]; return this; }
  estilo(h, tipo, rug, met, ex) { return this.color(h).mat(tipo, rug, met, ex); }
  dentro(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { this.pila.push([this.M.clone(), this.neg]); this.M.multiply(new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz))); if (sx * sy * sz < 0) this.neg = !this.neg; return this; }
  fuera() { [this.M, this.neg] = this.pila.pop(); return this; }
  grupo(x, y, z, rx, ry, rz, f) { this.dentro(x, y, z, rx, ry, rz); f(this); return this.fuera(); }
  espejo(f) { f(this, 1); this.dentro(0, 0, 0, 0, 0, 0, -1, 1, 1); f(this, -1); return this.fuera(); }
  v(x, y, z, u = 0, w = 0) { _v.set(x, y, z).applyMatrix4(this.M); this.P.push(_v.x, _v.y, _v.z); this.C.push(...this.c); this.D.push(...this.d); this.U.push(u, w); return this.P.length / 3 - 1; }
  tri(a, b, c) { this.neg ? this.I.push(a, c, b) : this.I.push(a, b, c); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  geo(g) { const p = g.attributes.position, u = g.attributes.uv, b = this.P.length / 3; for (let i = 0; i < p.count; i++) this.v(p.getX(i), p.getY(i), p.getZ(i), u ? u.getX(i) : 0, u ? u.getY(i) : 0); const ix = g.index; const n = ix ? ix.count : p.count; for (let i = 0; i < n; i += 3) ix ? this.tri(b + ix.getX(i), b + ix.getX(i + 1), b + ix.getX(i + 2)) : this.tri(b + i, b + i + 1, b + i + 2); g.dispose(); return this; }
  // superficie parametrica f(u,v)->[x,y,z]; us, vs: valores
  sup(us, vs, f, volt = false) { const b = this.P.length / 3, n = vs.length; for (const u of us) for (const v of vs) { const q = f(u, v); this.v(q[0], q[1], q[2], u, v); } for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = b + i * n + j; volt ? this.quad(a, a + 1, a + n + 1, a + n) : this.quad(a, a + n, a + n + 1, a + 1); } return this; }
  abanico(pts, volt = false) { const c = [0, 0, 0]; pts.forEach(p => { c[0] += p[0] / pts.length; c[1] += p[1] / pts.length; c[2] += p[2] / pts.length; }); const o = this.v(...c), b = pts.map(p => this.v(...p)); for (let i = 0; i < b.length - 1; i++) volt ? this.tri(o, b[i + 1], b[i]) : this.tri(o, b[i], b[i + 1]); return this; }
  caja(x, y, z, sx, sy, sz, r = 0, rx = 0, ry = 0, rz = 0) { this.dentro(x, y, z, rx, ry, rz); if (r > 0) this.geo(cajaR(sx, sy, sz, r)); else this.geo(new THREE.BoxGeometry(sx, sy, sz)); return this.fuera(); }
  // cilindro entre dos puntos
  tubo(a, b, r1, r2 = r1, n = 12, tapas = true) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); if (L < 1e-6) return this; const g = new THREE.CylinderGeometry(r2, r1, L, n, 1, !tapas); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z); return this.geo(g); }
  cano(pts, r, n = 8, seg) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .2); return this.geo(new THREE.TubeGeometry(c, seg ?? Math.max(4, pts.length * 5), r, n, false)); }
  esfera(x, y, z, r, sx = 1, sy = 1, sz = 1, n = 16) { const g = new THREE.SphereGeometry(r, n, Math.ceil(n * .7)); g.scale(sx, sy, sz); g.translate(x, y, z); return this.geo(g); }
  // perfil de revolucion alrededor de Z: [[r,z],...]
  torno(perfil, n = 24, auto = false) { if (auto) { let a = 0; for (let i = 0; i < perfil.length - 1; i++) a += (perfil[i][0] + perfil[i + 1][0]) * (perfil[i + 1][1] - perfil[i][1]); if (a < 0) perfil = [...perfil].reverse(); } const g = new THREE.LatheGeometry(perfil.map(p => new THREE.Vector2(p[0], p[1])), n); g.rotateX(Math.PI / 2); return this.geo(g); }
  toro(x, y, z, R, r, rx = 0, ry = 0, rz = 0, n = 28, m = 10, arco = Math.PI * 2) { this.dentro(x, y, z, rx, ry, rz); this.geo(new THREE.TorusGeometry(R, r, m, n, arco)); return this.fuera(); }
  // polilinea 2D (x,y) extruida en z
  extruir(pts, z0, z1, bisel = 0) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * bisel, bevelEnabled: bisel > 0, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, z0 + bisel); return this.geo(g); }
  plano(x, y, z, w, h, rx = 0, ry = 0, rz = 0) { this.dentro(x, y, z, rx, ry, rz); this.geo(new THREE.PlaneGeometry(w, h)); return this.fuera(); }
  get vacia() { return !this.I.length; }
  // normales con arista viva por encima de 'ang' grados
  hacer(ang = 38) {
    const n = this.I.length, P = this.P, I = this.I, F = new Float32Array(n), key = new Map(), id = new Int32Array(P.length / 3); let nk = 0;
    for (let i = 0; i < id.length; i++) { const k = Math.round(P[i * 3] * 5000) * 73856093 ^ Math.round(P[i * 3 + 1] * 5000) * 19349663 ^ Math.round(P[i * 3 + 2] * 5000) * 83492791; let e = key.get(k); if (e === undefined) { e = nk++; key.set(k, e); } id[i] = e; }
    const cab = new Int32Array(nk).fill(-1), sig = new Int32Array(n), A = new Float32Array(n);
    for (let t = 0; t < n; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z); A[t] = l; const q = l > 1e-14 ? 1 / l : 0; F[t] = x * q; F[t + 1] = y * q; F[t + 2] = z * q; if (q) for (let k = 0; k < 3; k++) { const e = id[I[t + k]]; sig[t + k] = cab[e]; cab[e] = t + k; } }
    const cs = Math.cos(ang * Math.PI / 180), oP = [], oN = [], oC = [], oD = [], oU = [], oI = [], mapa = new Map();
    for (let t = 0; t < n; t += 3) { if (A[t] <= 1e-14) continue; for (let k = 0; k < 3; k++) { const vi = I[t + k]; let x = 0, y = 0, z = 0; for (let c = cab[id[vi]]; c >= 0; c = sig[c]) { const u = c - c % 3; if (F[u] * F[t] + F[u + 1] * F[t + 1] + F[u + 2] * F[t + 2] >= cs) { x += F[u] * A[u]; y += F[u + 1] * A[u]; z += F[u + 2] * A[u]; } } const l = 1 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l; const kk = vi + '_' + Math.round(x * 40) + '_' + Math.round(y * 40) + '_' + Math.round(z * 40); let o = mapa.get(kk); if (o === undefined) { o = oP.length / 3; mapa.set(kk, o); oP.push(P[vi * 3], P[vi * 3 + 1], P[vi * 3 + 2]); oN.push(x, y, z); oC.push(this.C[vi * 3], this.C[vi * 3 + 1], this.C[vi * 3 + 2]); oD.push(this.D[vi * 4], this.D[vi * 4 + 1], this.D[vi * 4 + 2], this.D[vi * 4 + 3]); oU.push(this.U[vi * 2], this.U[vi * 2 + 1]); } oI.push(o); } }
    const g = new THREE.BufferGeometry(), a = (n, d, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s)); a('position', oP, 3); a('normal', oN, 3); a('color', oC, 3); a('aD', oD, 4); a('uv', oU, 2); g.setIndex(oI); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
export function cajaR(sx, sy, sz, r, seg = 2) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1), p = g.attributes.position; r = Math.min(r, sx / 2, sy / 2, sz / 2) * .999; const h = [sx / 2, sy / 2, sz / 2], N = seg * 2 + 1;
  const map = (t, H) => { const i = Math.round((t + .5) * N); return i <= seg ? [-H + r, -(1 - i / seg)] : [H - r, (i - seg - 1) / seg]; };
  for (let i = 0; i < p.count; i++) { const o = [p.getX(i), p.getY(i), p.getZ(i)].map((t, k) => map(t, h[k])); const d = o.map(q => Math.tan(q[1] * Math.PI / 4)), l = Math.hypot(...d) || 1; p.setXYZ(i, o[0][0] + d[0] / l * r, o[1][0] + d[1] / l * r, o[2][0] + d[2] / l * r); } return g;
}
export const paso = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
// interpolacion monotona por columnas (pchip)
export function pchip(T) {
  const n = T.length, k = T[0].length, D = T.map(() => new Array(k).fill(0)); for (let c = 1; c < k; c++) { const h = [], d = []; for (let i = 0; i < n - 1; i++) { h[i] = T[i + 1][0] - T[i][0]; d[i] = (T[i + 1][c] - T[i][c]) / h[i]; } D[0][c] = d[0]; D[n - 1][c] = d[n - 2]; for (let i = 1; i < n - 1; i++) D[i][c] = d[i - 1] * d[i] <= 0 ? 0 : (() => { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; return (a + b) / (a / d[i - 1] + b / d[i]); })(); }
  return x => { if (x <= T[0][0]) return T[0].slice(1); if (x >= T[n - 1][0]) return T[n - 1].slice(1); let i = 0; while (x > T[i + 1][0]) i++; const h = T[i + 1][0] - T[i][0], t = (x - T[i][0]) / h, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = -2 * t ** 3 + 3 * t * t, d = t ** 3 - t * t; const o = []; for (let q = 1; q < k; q++) o.push(a * T[i][q] + b * h * D[i][q] + c * T[i + 1][q] + d * h * D[i + 1][q]); return o; };
}
