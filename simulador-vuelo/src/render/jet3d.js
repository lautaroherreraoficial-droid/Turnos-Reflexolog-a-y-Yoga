// Vision Jet modelado por codigo: ala baja, turbina sobre el fuselaje, cola en V, tren que se guarda y paracaidas del avion entero.
import * as THREE from 'three';
import { Malla, paso } from './malla.js'; import { fuselaje, alar, rueda } from './avion3d.js'; import { RAD, clamp, tabla, tender, suave } from '../fisica/util.js';
const N = Math; export const PI2 = N.PI * 2, naca = (x, e) => 5 * e * (.2969 * N.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4);
const RT = [[.92, .335], [.97, .385], [1.1, .425], [1.5, .455], [2, .45], [2.5, .405], [3, .325], [3.45, .235]], YT = [[.92, 1.185], [1.9, 1.16], [3.45, 1.0]];
export const pintada = (m, ex = 0) => m.estilo(0xffffff, 1, .4, 0, ex), acero = m => m.estilo(0x9a9ea3, 2, .36, .9), pulido = m => m.estilo(0xd9dcdf, 2, .14, 1), negro = m => m.estilo(0x121315, 2, .6), blanco = m => m.estilo(0xe9e9e4, 2, .4, .1);
// marco local de una bisagra: X a lo largo del eje (siempre hacia la derecha del avion), Z hacia atras
export function bisagra(a, b) { const X = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize(), Y = new THREE.Vector3(0, 0, 1).cross(X).normalize(), Z = X.clone().cross(Y); return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(...a); }
// una superficie movil por lado, en el marco de su bisagra
export const hacerMovil = mov => (id, a, b, fn) => { for (const [n, sg] of [['D', 1], ['I', -1]]) { const p = [a[0] * sg, a[1], a[2]], q = [b[0] * sg, b[1], b[2]], M = sg > 0 ? bisagra(p, q) : bisagra(q, p), g = new Malla(); g.M.copy(M).invert(); if (sg < 0) g.dentro(0, 0, 0, 0, 0, 0, -1, 1, 1); fn(g); if (sg < 0) g.fuera(); mov[id + n] = { m: g, base: M }; } };
// tren de brazo arrastrado, como el del Vision Jet y el Citation
export function trenBrazo(e, tan) {
  const pata = new Malla(), nar = new Malla(), mrn = new Malla(), mrp = new Malla(), yR = e.py - e.tp, yN = e.ny - e.tn; rueda(mrn, e.nr, .13); rueda(mrp, e.pr, .16);
  blanco(pata); pata.tubo([0, .02, -.10], [0, -.36, -.13], .036, .032, 14); pata.cano([[0, -.34, -.14], [0, -.44, -.12], [0, yR, 0]], .028, 10); pata.tubo([-.13, yR, 0], [.02, yR, 0], .02, .02, 12); pulido(pata); pata.tubo([0, -.10, .02], [0, yR + .06, -.02], .017, .017, 12); blanco(pata); pata.tubo([0, .0, .02], [0, -.24, .015], .026, .026, 12); acero(pata); pata.dentro(-.02, yR, 0, 0, N.PI / 2); pata.torno([[.03, .008], [e.pr * .62, .008], [e.pr * .62, -.008], [.03, -.008]], 28, true); pata.fuera(); pintada(pata); pata.caja(.085, -.20, -.03, .016, .42, .40, .006, 0, 0, .05); negro(pata); pata.cano([[.02, .0, -.06], [.03, -.3, -.08], [.02, yR + .05, -.04]], .006, 6);
  blanco(nar); nar.tubo([0, .04, 0], [0, -.34, 0], .036, .034, 14); pulido(nar); nar.tubo([0, -.30, 0], [0, yN + e.nr + .05, 0], .022, .022, 14); blanco(nar); nar.caja(0, yN + e.nr + .03, 0, .17, .045, .07, .012); for (const s of [-1, 1]) nar.caja(s * .08, yN + e.nr * .5, 0, .013, e.nr + .06, .055, .005); acero(nar); nar.tubo([-.095, yN, 0], [.095, yN, 0], .013); nar.cano([[0, -.30, .035], [0, -.36, .12], [0, yN + e.nr + .06, .05]], .010, 6);
  return { pata, nar, mrn, mrp };
}
export function construirJet(F) {
  const f = fuselaje(F), A = F.ala, V = F.ve, S = F.fus, m = new Malla(), mf = new Malla(), mov = {}, tan = N.tan(A.diedro * RAD), piezas = {};
  // fuselaje
  const zs = []; for (let i = 0; i < S.length - 1; i++) { const L = S[i + 1][0] - S[i][0], n = N.max(1, N.ceil(L / .07)); for (let k = 0; k < n; k++) zs.push(S[i][0] + L * k / n); } zs.push(S.at(-1)[0]);
  mf.estilo(0xffffff, 0, .4, 0); mf.sup(zs, paso(0, 1, 72), (z, t) => f(z, t), true); m.estilo(0xffffff, 0, .4, 0); m.d[3] = 1; m.abanico(paso(0, 1, 40).map(t => f(S[0][0], t)), true); m.abanico(paso(0, 1, 24).map(t => f(S.at(-1)[0], t)), false);
  // carenado de la panza, une ala y fuselaje
  pintada(m); m.color(0x9298a0); const pz = q => N.sin(N.PI * clamp(q, 0, 1)) ** .55; m.sup(paso(0, 1, 40), paso(0, 1, 28), (u, v) => { const z = -1.45 + 3.7 * u, k = pz(u), a = v * N.PI, c = N.cos(a), s = N.sin(a); return [N.sign(c) * N.abs(c) ** .7 * .93 * k, -.46 - .345 * k * N.abs(s) ** .62, z]; }, false);
  // ala
  const sec = x => { const k = clamp(x / A.semi, 0, 1); return { p: [x, A.y + tan * x, A.le + A.barr * k], c: A.raiz + (A.punta - A.raiz) * k, e: A.esp - .015 * k }; }, xt = A.semi - .26, B = A.bis;
  m.espejo(m => {
    pintada(m, 1); alar(m, sec(.78), sec(A.flap[0]), { tA: false }); alar(m, sec(A.flap[0]), sec(A.aleron[1]), { x1: B, tA: false, tB: false, tramos: 5, n: 18 }); alar(m, sec(A.aleron[1]), sec(xt), { tB: false });
    const w = sec(xt); m.sup(paso(0, 1, 10), paso(-1, 1, 28), (u, v) => { const x = v * v, sg = v < 0 ? -1 : 1, kk = N.sqrt(1 - u * u * .985), c = w.c * (1 - .34 * u * u), t = naca(x, w.e) * c * kk, cam = x < .4 ? .125 * (.8 * x - x * x) : .0556 * (.2 + .8 * x - x * x); return [w.p[0] + .26 * N.sin(u * N.PI / 2), w.p[1] + cam * w.c + sg * t + .05 * u * u, w.p[2] + .27 * u * u * w.c + x * c]; }, true);
    // bota de goma del borde de ataque y luz de aterrizaje
    m.estilo(0x1b1c1e, 5, .85); for (const [a, b] of [[1.25, 3.3], [3.34, A.aleron[1]]]) { const p = sec(a), q = sec(b); m.sup(paso(0, 1, 4), paso(-1, 1, 12), (u, v) => { const c = p.c + (q.c - p.c) * u, x = v * v * .055, e = p.e + (q.e - p.e) * u, sg = v < 0 ? -1 : 1; return [p.p[0] + (q.p[0] - p.p[0]) * u, p.p[1] + (q.p[1] - p.p[1]) * u + sg * (naca(x, e) * c + .0035) + .1 * x * c, p.p[2] + (q.p[2] - p.p[2]) * u + x * c - .004]; }, true); }
    acero(m); for (const x of [3.8, 4.5, 5.2]) { const s = sec(x); m.tubo([x, s.p[1] + .01, s.p[2] + s.c * .99], [x, s.p[1] - .005, s.p[2] + s.c + .10], .003, .002, 6); }
    // guias de flap
    pintada(m); for (const x of [1.5, 2.95]) { const s = sec(x); m.sup(paso(0, 1, 12), paso(0, 1, 12), (u, v) => { const r = .055 * N.sin(N.PI * u) ** .6, a = v * PI2; return [x + N.cos(a) * r * .55, s.p[1] - .055 * s.c * .9 - .03 + N.sin(a) * r, s.p[2] + s.c * (.45 + .66 * u)]; }, false); }
    // aletas de abajo de la cola
    m.dentro(.13, .0, 0, 0, 0, -58 * RAD); pintada(m, 0); alar(m, { p: [0, 0, 3.12], c: .95, e: .07 }, { p: [.52, 0, 3.52], c: .50, e: .07 }, { cam: 0, n: 10, tA: false }); m.fuera();
    // cola en V, parte fija
    m.dentro(V.x, V.y, 0, 0, 0, V.ang * RAD); pintada(m, 2); const va = { p: [-.12, 0, V.le0 - .08], c: V.c0 + .03, e: .10 }, vb = { p: [V.L, 0, V.le1], c: V.c1, e: .09 }; alar(m, va, vb, { cam: 0, x1: V.bis, tramos: 4, n: 14, tA: false }); m.sup(paso(0, 1, 6), paso(-1, 1, 16), (u, v) => { const x = v * v * V.bis, t = naca(x, .09) * V.c1 * N.sqrt(1 - u * u * .98) * N.sign(v || 1); return [V.L + .07 * N.sin(u * 1.57), t, V.le1 + .05 * u * u + x * V.c1]; }, true); m.fuera();
  });
  // antenas, placa y cono de cola
  blanco(m); m.dentro(0, .825, -.62); alar(m, { p: [0, 0, 0], c: .22, e: .10 }, { p: [0, .19, .09], c: .13, e: .09 }, { dir: 'x', cam: 0, n: 8 }); m.fuera(); m.caja(0, .835, -1.05, .10, .018, .16, .008); m.dentro(0, -.79, 1.35, N.PI); alar(m, { p: [0, 0, -.2], c: .22, e: .10 }, { p: [0, .17, -.12], c: .13, e: .09 }, { dir: 'x', cam: 0, n: 8 }); m.fuera();
  m.estilo(0x7a0f0a, 2, .2); m.esfera(0, .835, .34, .045, 1, .8, 1.3, 14);
  // tubos pitot a los dos lados de la nariz, tomas estaticas
  const [px, py, pzt] = F.pitot; m.espejo(m => { acero(m); m.cano([[px - .03, py, pzt + .10], [px + .055, py - .02, pzt + .07], [px + .075, py - .02, pzt - .02], [px + .075, py - .02, pzt - .17]], .011, 8); m.estilo(0x8d9196, 2, .3, .9); m.dentro(.832, -.14, -.02, 0, N.PI / 2); m.torno([[.001, .006], [.045, .006], [.045, 0]], 22); m.fuera(); });
  // --- turbina: gondola, labio pulido, conducto, escape
  const rt = z => tabla(RT, z), yt = z => tabla(YT, z); pintada(m, 0); m.sup(paso(.95, 3.45, 34), paso(0, 1, 48), (z, t) => { const a = t * PI2, r = rt(z); return [N.sin(a) * r, yt(z) - N.cos(a) * r, z]; }, true);
  m.espejo(m => { pintada(m, 0); m.sup(paso(0, 1, 26), paso(0, 1, 12), (u, q) => { const z = 1.12 + 2.42 * u, r = rt(N.min(z, 3.45)), ent = suave(0, .22, u) * (1 - .15 * suave(.8, 1, u)), xa = r * .93 * ent, ya = yt(z) - r * .36, t = f(z, .5)[1], xb = (N.min(.52, f(z, .36)[0] * .96)) * ent, yb = f(z, .40)[1] - .02; return [xa + (xb - xa) * q - N.sin(q * N.PI) * .075 * ent, ya + (N.min(yb, t) - ya) * q, z]; }, false); });
  pulido(m); m.dentro(0, YT[0][1], 0); m.torno([[.300, 1.02], [.306, .96], [.318, .925], [.338, .905], [.360, .915], [.376, .940], [.388, .985]].reverse(), 48, true); m.fuera();
  m.estilo(0x2b2e32, 2, .5, .4); m.dentro(0, YT[0][1], 0); m.sup(paso(.99, 1.62, 6), paso(0, 1, 36), (z, t) => { const a = t * PI2, r = .302 - .012 * (z - .99); return [N.sin(a) * r, -N.cos(a) * r, z]; }, false); m.estilo(0x060607, 2, .9); m.torno([[.29, 1.62], [.001, 1.62]], 28); m.fuera();
  m.dentro(0, YT.at(-1)[1], 0); acero(m); m.torno([[.238, 3.40], [.240, 3.52], [.226, 3.53], [.222, 3.42]], 40, true); m.estilo(0x1a1512, 2, .8, .3); m.sup(paso(3.12, 3.52, 4), paso(0, 1, 32), (z, t) => { const a = t * PI2; return [N.sin(a) * .222, -N.cos(a) * .222, z]; }, false); m.torno([[.22, 3.14], [.001, 3.14]].reverse(), 24, true); m.estilo(0x5a4a3e, 2, .4, .9); m.torno([[.12, 3.16], [.105, 3.40], [.05, 3.58], [.001, 3.63]], 26, true); m.fuera();
  // --- superficies moviles: cada una en el marco de su bisagra
  const movil = hacerMovil(mov);
  const enAla = (x, x0) => { const s = sec(x); return [x, s.p[1] + .012, s.p[2] + x0 * s.c]; };
  movil('flap', enAla(A.flap[0] + .01, B + .02), enAla(A.flap[1] - .01, B + .02), g => { pintada(g, 1.3); alar(g, sec(A.flap[0] + .012), sec(A.flap[1] - .012), { x0: B + .008, n: 8, tramos: 3 }); });
  movil('ail', enAla(A.aleron[0], B + .01), enAla(A.aleron[1], B + .01), g => { pintada(g, 1.3); alar(g, sec(A.aleron[0] + .012), sec(A.aleron[1] - .012), { x0: B + .008, n: 8, tramos: 3 }); });
  const cv = N.cos(V.ang * RAD), sv = N.sin(V.ang * RAD), enV = (x, z) => [V.x + cv * x, V.y + sv * x, z], hz = x => { const k = x / V.L; return V.le0 + (V.le1 - V.le0) * k + V.bis * (V.c0 + (V.c1 - V.c0) * k); }; const sv_ = x => { const k = x / V.L; return { p: [x, 0, V.le0 + (V.le1 - V.le0) * k], c: V.c0 + (V.c1 - V.c0) * k, e: .095 }; };
  movil('tim', enV(.16, hz(.16)), enV(V.L, hz(V.L)), g => { g.dentro(V.x, V.y, 0, 0, 0, V.ang * RAD); pintada(g, 2); alar(g, sv_(.16), sv_(V.L + .05), { x0: V.bis + .012, cam: 0, n: 8, tramos: 3 }); g.fuera(); });
  // --- tren: patas con su compuerta, ruedas aparte
  const e = F.eje, { pata, nar, mrn, mrp } = trenBrazo(e, tan); m.d = [2, .6, 0, 0];
  const mp = new Malla(); mp.estilo(0x101113, 2, .9); mp.espejo(m => { const s = sec(1.45); m.caja(1.45, s.p[1] - .088, e.pz - .02, .80, .012, .46, .004, 0, 0, tan); }); mp.caja(0, -.640, e.nz - .30, .24, .012, .74, .004, .085); pintada(mp); mp.espejo(m => m.caja(.128, -.70, e.nz - .28, .010, .13, .58, .004, .06, 0, .16));
  // tapas de combustible sobre el ala y luces
  for (const s of [-1, 1]) { const q = sec(F.tapa[0]), p = [F.tapa[0] * s, q.p[1] + q.e * q.c * .56 + .012, q.p[2] + F.tapa[1] * q.c]; piezas[s < 0 ? 'tapaI' : 'tapaD'] = p; m.dentro(...p); m.estilo(0x2a2a2a, 2, .6); m.tubo([0, -.03, 0], [0, -.004, 0], .045, .045, 20); m.fuera(); }
  const q = sec(A.semi - .02), ql = sec(1.12), luces = { navI: [-(A.semi - .05), q.p[1] + .03, q.p[2] + .10], navD: [A.semi - .05, q.p[1] + .03, q.p[2] + .10], navC: [0, .26, S.at(-1)[0] + .02], baliza: [0, .88, .34], aterr: [-1.12, ql.p[1] + .01, ql.p[2] - .012], taxi: [1.12, ql.p[1] + .01, ql.p[2] - .012] };
  m.estilo(0xb00d08, 2, .1); m.esfera(...luces.navI, .045, .7, .6, 1.9, 12); m.estilo(0x0a9a3a, 2, .1); m.esfera(...luces.navD, .045, .7, .6, 1.9, 12); m.estilo(0xe8e8e8, 2, .1); m.esfera(...luces.navC, .028); m.estilo(0xcfd6da, 2, .08, .9); m.esfera(...luces.aterr, .05, 1.4, .8, .5); m.esfera(...luces.taxi, .05, 1.4, .8, .5);
  return Object.assign(piezas, { m, mf, mov, luces, sec, tan, f, pata, nar, mrn, mrp, mp, rt, yt });
}
// arma lo que se mueve: superficies, tren y ventilador
export function armarJet(o, malla) {
  bisagras(o); trenJet(o, malla); o.fans = [ventilador(o, malla, 0, o.E.yt(.92), 1.36, 1)]; o.fan = o.fans[0];
}
export function bisagras(o) {
  for (const [k, v] of Object.entries(o.E.mov)) { if (!v.base) continue; const g = o.mov[k]; g.position.setFromMatrixPosition(v.base); g.quaternion.setFromRotationMatrix(v.base); const h = new THREE.Group(); while (g.children.length) h.add(g.children[0]); g.add(h); h.userData.g = g; o.mov[k] = h; }
}
export function espejada(s) { const w = new Malla(); w.dentro(0, 0, 0, 0, 0, 0, -1, 1, 1); for (let i = 0; i < s.P.length / 3; i++) { w.c = s.C.slice(i * 3, i * 3 + 3); w.d = s.D.slice(i * 4, i * 4 + 4); w.v(s.P[i * 3], s.P[i * 3 + 1], s.P[i * 3 + 2], s.U[i * 2], s.U[i * 2 + 1]); } for (let i = 0; i < s.I.length; i += 3) w.tri(s.I[i], s.I[i + 1], s.I[i + 2]); return w; }
export function trenJet(o, malla) {
  const F = o.F, E = o.E, e = F.eje, mA = o.mA; o.tren = {}; for (const [n, sg] of [['I', -1], ['D', 1]]) { const g = new THREE.Group(); g.position.set(sg * e.px, e.tp, e.pz); o.g.add(g); malla(sg < 0 ? espejada(E.pata) : E.pata, mA, g); const r = malla(E.mrp, mA, g); r.position.set(-sg * .06, e.py - e.tp, 0); o.tren[n] = { g, r, sg }; }
  const g = new THREE.Group(); g.position.set(0, e.tn, e.nz); o.g.add(g); o.nariz = new THREE.Group(); g.add(o.nariz); malla(E.nar, mA, o.nariz); o.rN = malla(E.mrn, mA, o.nariz); o.rN.position.y = e.ny - e.tn; o.tren.N = { g }; o.pozos = malla(E.mp); o.pozos.castShadow = false;
}
// ventilador: 20 palas y cono con la espiral blanca
export function ventilador(o, malla, x, y, z, k) {
  const mA = o.mA, fan = new THREE.Group(); fan.position.set(x, y, z); fan.scale.setScalar(k); o.g.add(fan); const q = new Malla(); q.estilo(0x5d6268, 2, .28, .9); for (let i = 0; i < 20; i++) { q.dentro(0, 0, 0, 0, 0, i / 20 * PI2); q.sup(paso(.085, .288, 6), [0, 1], (r, v) => { const tw = .35 + (r - .085) * 3.4, c = .062; return [(v - .5) * c * N.sin(tw) * 1.5 - .02 * N.sin((r - .085) * 12), r, (v - .5) * c * N.cos(tw)]; }); q.sup(paso(.085, .288, 6), [1, 0], (r, v) => { const tw = .35 + (r - .085) * 3.4, c = .062; return [(v - .5) * c * N.sin(tw) * 1.5 - .02 * N.sin((r - .085) * 12), r, (v - .5) * c * N.cos(tw)]; }); q.fuera(); } malla(q, mA, fan);
  const c = new Malla(); c.estilo(0x1a1b1d, 2, .35, .2); c.torno([[.001, -.20], [.03, -.185], [.062, -.12], [.082, -.04], [.088, .05]], 28, true); c.estilo(0xeeeeea, 2, .5); const esp = paso(0, 1, 26); c.sup(esp, [0, 1], (u, v) => { const a = u * PI2 * 1.1, z = -.185 + u * .15 + v * .022, r = tabla([[-.20, .001], [-.185, .03], [-.12, .062], [-.04, .082], [.05, .088]], z) + .002; return [N.cos(a) * r, N.sin(a) * r, z]; }, false); c.sup(esp, [1, 0], (u, v) => { const a = u * PI2 * 1.1, z = -.185 + u * .15 + v * .022, r = tabla([[-.20, .001], [-.185, .03], [-.12, .062], [-.04, .082], [.05, .088]], z) + .002; return [N.cos(a) * r, N.sin(a) * r, z]; }, false); malla(c, mA, fan); return fan;
}
export function accesoriosJet(o) {
  const F = o.F, E = o.E, e = F.eje, S = -o.def.tren.der.y, ac = o.acc = {}, mk = f => { const m = new Malla(); f(m); const x = new THREE.Mesh(m.hacer(), o.mA); x.castShadow = x.receiveShadow = true; o.g.add(x); return x; }; const rojo = m => m.estilo(0xc21f12, 4, .9), cinta = m => m.estilo(0xf4f4f0, 4, .9), [px, py, pz] = F.pitot;
  ac.fundaPitot = mk(m => m.espejo(m => { rojo(m); m.caja(px + .075, py - .02, pz - .09, .042, .042, .24, .014); m.caja(px + .078, py - .20, pz + .0, .005, .34, .06, .002, .05); cinta(m); m.caja(px + .0815, py - .20, pz + .0, .004, .28, .045, .001, .05); }));
  ac.tomaMotor = mk(m => { m.dentro(0, E.yt(.92), .885); rojo(m); m.torno([[.001, -.03], [.30, -.03], [.325, -.012], [.325, .03]], 40, true); m.caja(-.10, -.335, -.25, .06, .004, .52, .0015); m.caja(.12, -.335, -.21, .06, .004, .44, .0015); cinta(m); m.caja(0, 0, -.034, .40, .085, .004, .001); m.estilo(0x7a120a, 2, .6); m.caja(0, .13, -.036, .14, .02, .02, .004); m.fuera(); m.dentro(0, E.yt(3.45), 3.55); rojo(m); m.torno([[.24, -.04], [.24, .02], [.001, .02]], 32, true); m.caja(0, -.32, .02, .06, .30, .004, .002); m.fuera(); });
  ac.calzos = mk(m => { for (const lado of [-1, 1]) { m.estilo(0xe0b010, 5, .8); for (const sz of [-1, 1]) { const z0 = e.pz + sz * e.pr * .78, P = [[z0, -S], [z0 + sz * .15, -S], [z0 + sz * .04, -S + .105]], x = lado * e.px; m.sup([0, 1], [0, 1, 2, 3], (u, k) => { const p = P[k % 3]; return [x + (u ? .11 : -.11), p[1], p[0]]; }, sz > 0); m.abanico([P[0], P[1], P[2], P[0]].map(p => [x - .11, p[1], p[0]]), sz > 0); m.abanico([P[0], P[1], P[2], P[0]].map(p => [x + .11, p[1], p[0]]), sz < 0); } m.estilo(0xc9a24b, 4, .95); m.cano([[lado * (e.px + .13), -S + .06, e.pz - e.pr], [lado * (e.px + .2), -S + .02, e.pz], [lado * (e.px + .13), -S + .06, e.pz + e.pr]], .007, 6); } });
  ac.barra = mk(m => { m.estilo(0xd2261a, 2, .45, .2); m.tubo([-.09, e.ny, e.nz], [-.02, e.ny + .06, e.nz - .42], .013); m.tubo([.09, e.ny, e.nz], [.02, e.ny + .06, e.nz - .42], .013); m.tubo([0, e.ny + .05, e.nz - .4], [0, e.ny + .42, e.nz - 1.95], .018); m.estilo(0x222222, 5, .9); m.tubo([-.24, e.ny + .42, e.nz - 1.95], [.24, e.ny + .42, e.nz - 1.95], .019); });
  const tapa = p => m => { m.estilo(0xb8372a, 2, .5); m.tubo([p[0], p[1] - .015, p[2]], [p[0], p[1] + .008, p[2]], .05, .046, 22); m.caja(p[0], p[1] + .012, p[2], .07, .012, .014, .004); }; ac.tapaI = mk(tapa(E.tapaI)); ac.tapaD = mk(tapa(E.tapaD)); o.puntos = { tapaI: E.tapaI, tapaD: E.tapaD, toma: [0, E.yt(.92), .9], escape: [0, E.yt(3.45), 3.6] };
}
// mueve superficies, tren, ventilador y paracaidas segun el modelo fisico
export function moverJet(o, a, dt) {
  const M = o.mov, s = a.sup, F = o.F, e = F.eje, w = a.ruedas, f = s.flap * RAD, t = N.min(1, s.flap / 15);
  for (const n of ['I', 'D']) { const k = M['flap' + n]; k.rotation.x = f; k.position.z = t * .10 + N.max(0, s.flap - 15) / 24 * .05; k.position.y = -t * .035; }
  M.ailD.rotation.x = -s.ail * RAD; M.ailI.rotation.x = s.ail * RAD; M.timD.rotation.x = (-s.ele + s.rud) * RAD; M.timI.rotation.x = (-s.ele - s.rud) * RAD;
  const x = a.ext, ce = suave(0, 1, x), pl = (1 - ce) * N.PI / 2; for (const [n, i] of [['I', 1], ['D', 2]]) { const T = o.tren[n]; T.g.rotation.z = -T.sg * pl; T.g.visible = x > .02; T.r.position.y = e.py - e.tp + clamp(w[i].comp, -.08, .12) * (x > .97 ? 1 : 0); T.r.rotation.x = -w[i].giro; }
  o.tren.N.g.rotation.x = pl * 1.08; o.tren.N.g.visible = x > .06; o.nariz.position.y = clamp(w[0].comp, -.07, .09) * (x > .97 ? 1 : 0); o.nariz.rotation.y = -(a.pre.barra ? (a.remolque?.ang ?? 0) : (a.angNariz ?? 0)) * (x > .97 ? 1 : 0); o.rN.rotation.x = -w[0].giro; o.pozos.visible = x > .04;
  o.fan.rotation.z = -a.motor.ang; if (a.caps > 0) paracaidas(o, a, dt); else if (o.canopia) o.canopia.visible = false;
}
function paracaidas(o, a, dt) {
  if (!o.canopia) { const m = new Malla(), R = 7.6, H = 4.6, n = 32; for (let k = 0; k < n; k++) { m.estilo(k % 4 < 2 ? 0xf2f0ea : 0xe2641c, 4, .9); const a0 = k / n * PI2, a1 = (k + 1) / n * PI2, pt = (u, v) => { const th = .10 + u * 1.42, an = a0 + (a1 - a0) * v, r = R * N.sin(th) * (1 + .035 * N.sin(v * N.PI) * u); return [N.cos(an) * r, H * N.cos(th) + 11, N.sin(an) * r]; }; m.sup(paso(0, 1, 10), [0, .5, 1], pt, false); m.sup(paso(0, 1, 10), [1, .5, 0], pt, false); } m.estilo(0xcfcac0, 4, .9); for (let k = 0; k < n; k++) { const an = k / n * PI2, r = R * N.sin(1.52); m.tubo([N.cos(an) * r, H * N.cos(1.52) + 11, N.sin(an) * r], [0, 3.4, 0], .014, .014, 4, false); } for (const [x, y, z] of [[-.4, .2, -2.7], [.4, .2, -2.7], [-.55, .62, .3], [.55, .62, .3]]) m.tubo([x, y, z], [0, 3.4, 0], .018, .018, 5, false); o.canopia = new THREE.Mesh(m.hacer(50), o.mA); o.canopia.castShadow = true; o.canopia.frustumCulled = false; o.g.add(o.canopia); }
  const ab = suave(.8, 5.5, a.caps), c = o.canopia; c.visible = a.caps > .5; c.quaternion.copy(o.g.quaternion).invert(); const v = a.vel, q = N.hypot(v.x, v.y, v.z) || 1; if (ab < 1 && q > 3) { const d = new THREE.Vector3(-v.x / q, -v.y / q, -v.z / q).lerp(new THREE.Vector3(0, 1, 0), ab).normalize(); c.quaternion.multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); } const k = .12 + .88 * ab, b = 1 + .03 * N.sin(a.t * 2.1); c.scale.set(k * b, .55 + .45 * ab, k * b);
}
