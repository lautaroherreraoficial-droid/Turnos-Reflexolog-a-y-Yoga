// Citation CJ3+ modelado por codigo: tubo con siete ventanillas, ala recta, dos turbinas en la cola, empenaje en T, aerofrenos y tren que se guarda.
import * as THREE from 'three';
import { Malla, paso } from './malla.js'; import { fuselaje, alar } from './avion3d.js'; import { RAD, clamp, tabla, suave } from '../fisica/util.js';
import { pintada, hacerMovil, trenBrazo, bisagras, trenJet, ventilador, PI2 } from './jet3d.js';
const N = Math, naca = (x, e) => 5 * e * (.2969 * N.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4);
const acero = m => m.estilo(0x9a9ea3, 2, .36, .9), pulido = m => m.estilo(0xd9dcdf, 2, .14, 1), blanco = m => m.estilo(0xe9e9e4, 2, .4, .1);
const RT = [[2.12, .345], [2.18, .385], [2.32, .415], [2.7, .435], [3.2, .430], [3.7, .385], [4.1, .315], [4.42, .245]];
export function construir(F) {
  const f = fuselaje(F), A = F.ala, S = F.fus, m = new Malla(), mf = new Malla(), mov = {}, tan = N.tan(A.diedro * RAD), pz = {}, G = F.motores;
  const zs = []; for (let i = 0; i < S.length - 1; i++) { const L = S[i + 1][0] - S[i][0], n = N.max(1, N.ceil(L / .11)); for (let k = 0; k < n; k++) zs.push(S[i][0] + L * k / n); } zs.push(S.at(-1)[0]);
  mf.estilo(0xffffff, 0, .4, 0); mf.sup(zs, paso(0, 1, 72), (z, t) => f(z, t), true); m.estilo(0xffffff, 0, .4, 0); m.abanico(paso(0, 1, 36).map(t => f(S[0][0], t)), true); m.abanico(paso(0, 1, 24).map(t => f(S.at(-1)[0], t)), false);
  // carenado entre ala y panza
  pintada(m); m.color(0x9aa0a8); m.sup(paso(0, 1, 40), paso(0, 1, 28), (u, v) => { const z = -1.75 + 4.6 * u, k = N.sin(N.PI * clamp(u, 0, 1)) ** .5, a = v * N.PI, c = N.cos(a), s = N.sin(a); return [N.sign(c) * N.abs(c) ** .7 * 1.02 * k, -.58 - .33 * k * N.abs(s) ** .6, z]; }, false);
  const sec = x => { const k = clamp(x / A.semi, 0, 1); return { p: [x, A.y + tan * x, A.le + A.barr * k], c: A.raiz + (A.punta - A.raiz) * k, e: A.esp - .02 * k }; }, xt = A.semi - .24, B = A.bis;
  const eT = x => { const T = F.estab, k = x / T.semi; return { p: [x, T.y + .01 * x, T.le + T.flecha * k], c: T.raiz + (T.punta - T.raiz) * k, e: .09 }; }, D = F.deriva, eD = y => { const k = (y - D.y0) / (D.y1 - D.y0); return { p: [0, y, D.le0 + (D.le1 - D.le0) * k], c: D.c0 + (D.c1 - D.c0) * k, e: .10 }; };
  m.espejo(m => {
    pintada(m, 1); alar(m, sec(.75), sec(A.flap[0]), { tA: false }); alar(m, sec(A.flap[0]), sec(A.aleron[1]), { x1: B, tA: false, tB: false, tramos: 6, n: 18 }); alar(m, sec(A.aleron[1]), sec(xt), { tB: false });
    const w = sec(xt); m.sup(paso(0, 1, 10), paso(-1, 1, 28), (u, v) => { const x = v * v, sg = v < 0 ? -1 : 1, kk = N.sqrt(1 - u * u * .985), c = w.c * (1 - .3 * u * u), t = naca(x, w.e) * c * kk, cam = x < .4 ? .125 * (.8 * x - x * x) : .0556 * (.2 + .8 * x - x * x); return [w.p[0] + .24 * N.sin(u * N.PI / 2), w.p[1] + cam * w.c + sg * t + .03 * u * u, w.p[2] + .22 * u * u * w.c + x * c]; }, true);
    // borde de ataque pulido (deshielo por aire caliente)
    pulido(m); for (const [a, b] of [[.92, 4.2], [4.24, A.aleron[1]]]) { const p = sec(a), q = sec(b); m.sup(paso(0, 1, 5), paso(-1, 1, 14), (u, v) => { const c = p.c + (q.c - p.c) * u, x = v * v * .062, e = p.e + (q.e - p.e) * u, sg = v < 0 ? -1 : 1; return [p.p[0] + (q.p[0] - p.p[0]) * u, p.p[1] + (q.p[1] - p.p[1]) * u + sg * (naca(x, e) * c + .003) + .1 * x * c, p.p[2] + (q.p[2] - p.p[2]) * u + x * c - .004]; }, true); }
    acero(m); for (const x of [5.2, 6.1, 7.0, 7.7]) { const s = sec(x); m.tubo([x, s.p[1] + .01, s.p[2] + s.c * .99], [x, s.p[1] - .005, s.p[2] + s.c + .11], .003, .002, 6); }
    pintada(m); for (const x of [1.75, 2.95, 4.1]) { const s = sec(x); m.sup(paso(0, 1, 12), paso(0, 1, 12), (u, v) => { const r = .06 * N.sin(N.PI * u) ** .6, a = v * PI2; return [x + N.cos(a) * r * .5, s.p[1] - .055 * s.c * .9 - .02 + N.sin(a) * r, s.p[2] + s.c * (.5 + .62 * u)]; }, false); }
    // --- turbinas: gondola, labio, conducto, escape y pilon
    const r = z => tabla(RT, z); pintada(m, 3); m.sup(paso(2.16, G.z1, 30), paso(0, 1, 44), (z, t) => { const a = t * PI2, q = r(z); return [G.x + N.sin(a) * q, G.y - N.cos(a) * q, z]; }, true);
    pulido(m); m.dentro(G.x, G.y, 0); m.torno([[.285, 2.26], [.288, 2.19], [.300, 2.145], [.322, 2.115], [.345, 2.12], [.366, 2.145], [.386, 2.20]].reverse(), 44, true); m.estilo(0x2b2e32, 2, .5, .4); m.sup(paso(2.22, 2.75, 5), paso(0, 1, 34), (z, t) => { const a = t * PI2, q = .287 - .012 * (z - 2.2); return [N.sin(a) * q, -N.cos(a) * q, z]; }, false); m.estilo(0x060607, 2, .9); m.torno([[.28, 2.75], [.001, 2.75]], 26);
    acero(m); m.torno([[.248, 4.36], [.250, 4.50], [.236, 4.51], [.230, 4.40]], 36, true); m.estilo(0x1a1512, 2, .8, .3); m.sup(paso(4.1, 4.5, 4), paso(0, 1, 30), (z, t) => { const a = t * PI2; return [N.sin(a) * .232, -N.cos(a) * .232, z]; }, false); m.torno([[.23, 4.12], [.001, 4.12]].reverse(), 22, true); m.estilo(0x5a4a3e, 2, .4, .9); m.torno([[.125, 4.14], [.11, 4.38], [.05, 4.56], [.001, 4.61]], 24, true); m.fuera();
    pintada(m, 0); m.sup(paso(0, 1, 8), paso(-1, 1, 24), (u, v) => { const x = v * v, sg = v < 0 ? -1 : 1, z = 2.55 + 1.95 * x, xi = f(z, .36)[0] - .05, xo = G.x - r(N.min(z, G.z1)) + .05, t = naca(x, .11) * 1.75; return [xi + (xo - xi) * u, .40 + .05 * (1 - u) + sg * t, z]; }, true);
    // plano horizontal
    pintada(m, 0); alar(m, eT(.0), eT(F.estab.semi), { x1: F.estab.bis, cam: 0, tramos: 3, tA: false }); m.sup(paso(0, 1, 5), paso(-1, 1, 16), (u, v) => { const w = eT(F.estab.semi), x = v * v * F.estab.bis, t = naca(x, .09) * w.c * N.sqrt(1 - u * u * .98) * N.sign(v || 1); return [w.p[0] + .05 * N.sin(u * 1.57), w.p[1] + t, w.p[2] + .04 * u * u + x * w.c]; }, true);
    pulido(m); { const p = eT(.12), q = eT(F.estab.semi); m.sup([0, 1], paso(-1, 1, 12), (u, v) => { const c = p.c + (q.c - p.c) * u, x = v * v * .06; return [p.p[0] + (q.p[0] - p.p[0]) * u, p.p[1] + (q.p[1] - p.p[1]) * u + N.sign(v || 1) * (naca(x, .09) * c + .003), p.p[2] + (q.p[2] - p.p[2]) * u + x * c - .004]; }, true); }
  });
  // deriva, carenado dorsal y bala de union
  pintada(m, 2); alar(m, eD(D.y0 + .14), eD(D.y1 - .08), { x1: D.bis, dir: 'x', cam: 0, tramos: 5, n: 16, tA: false, tB: false }); alar(m, eD(D.y0 - .1), eD(D.y0 + .14), { dir: 'x', cam: 0, n: 16 }); alar(m, eD(D.y1 - .08), eD(D.y1), { dir: 'x', cam: 0, n: 16 }); m.sup(paso(0, 1, 16), paso(-1, 1, 12), (u, v) => { const z = D.dorsal + (D.le0 + .5 - D.dorsal) * u, y0 = f(z, .5)[1] - .02, h = .02 + .50 * u ** 2.4 + .05 * u, w = .015 + .06 * u, a = v * N.PI / 2; return [N.sin(a) * w * (1 + .8 * N.abs(N.sin(a)) ** 3), y0 + h * N.cos(a), z]; });
  pintada(m, 0); m.sup(paso(0, 1, 24), paso(0, 1, 20), (u, v) => { const z = 6.02 + 1.86 * u, k = N.sin(N.PI * N.min(1, .03 + u * .97)) ** .6, a = v * PI2; return [N.sin(a) * .085 * k, 3.06 - N.cos(a) * .125 * k, z]; }, true);
  // antenas, baliza, parabrisas partido
  blanco(m); for (const z of [-3.9, -.4]) { m.dentro(0, .83, z); alar(m, { p: [0, 0, 0], c: .26, e: .10 }, { p: [0, .22, .11], c: .15, e: .09 }, { dir: 'x', cam: 0, n: 8 }); m.fuera(); } m.caja(0, .845, -2.0, .12, .018, .2, .008); m.dentro(0, -.80, 2.7, N.PI); alar(m, { p: [0, 0, -.2], c: .26, e: .10 }, { p: [0, .2, -.12], c: .15, e: .09 }, { dir: 'x', cam: 0, n: 8 }); m.fuera();
  m.estilo(0x7a0f0a, 2, .2); m.esfera(0, -.93, .9, .05, 1, .8, 1.3, 14); m.estilo(0x1b1c1e, 5, .8); m.sup(paso(-5.42, -4.62, 14), [-1, 0, 1], (z, v) => { const p = f(z, .5 + v * .006); return [p[0], p[1] + .006, z]; }, false);
  const [px, py, pzt] = F.pitot; m.espejo(m => { acero(m); m.cano([[px - .03, py, pzt + .10], [px + .055, py - .02, pzt + .07], [px + .075, py - .02, pzt - .02], [px + .075, py - .02, pzt - .17]], .011, 8); });
  // escalerilla plegada: marco de la puerta y manija
  acero(m); m.caja(-.823, .05, -3.26, .012, .03, .13, .004);
  // --- superficies moviles
  const movil = hacerMovil(mov), enAla = (x, x0) => { const s = sec(x); return [x, s.p[1] + .012, s.p[2] + x0 * s.c]; };
  movil('flap', enAla(A.flap[0] + .01, B + .02), enAla(A.flap[1] - .01, B + .02), g => { pintada(g, 1.3); alar(g, sec(A.flap[0] + .012), sec(A.flap[1] - .012), { x0: B + .008, n: 8, tramos: 4 }); });
  movil('ail', enAla(A.aleron[0], B + .01), enAla(A.aleron[1], B + .01), g => { pintada(g, 1.3); alar(g, sec(A.aleron[0] + .012), sec(A.aleron[1] - .012), { x0: B + .008, n: 8, tramos: 4 }); });
  movil('ele', [.12, F.estab.y, eT(.12).p[2] + F.estab.bis * eT(.12).c], [F.estab.semi, eT(F.estab.semi).p[1], eT(F.estab.semi).p[2] + F.estab.bis * eT(F.estab.semi).c], g => { pintada(g, 0); alar(g, eT(.12), eT(F.estab.semi + .04), { x0: F.estab.bis + .012, cam: 0, n: 8, tramos: 3 }); });
  // aerofrenos: una paleta arriba y otra abajo de cada ala
  const pal = (id, sy) => movil(id, [2.3, sec(2.3).p[1] + sy * .085, sec(2.3).p[2] + .60 * sec(2.3).c], [3.7, sec(3.7).p[1] + sy * .078, sec(3.7).p[2] + .60 * sec(3.7).c], g => { g.estilo(0xdfdfdb, 2, .4, .1); const a = sec(2.32), b = sec(3.68), q = (s, k, d) => [s.p[0], s.p[1] + sy * (naca(k, s.e) * s.c + d) + .1 * k * s.c * .5, s.p[2] + k * s.c]; for (const d of [.002, .012]) g.sup([0, 1], [.60, .73], (u, k) => { const p = q(a, k, d), r = q(b, k, d); return p.map((v, i) => v + (r[i] - v) * u); }, (d > .01) === (sy > 0)); g.estilo(0xc21f12, 2, .6); });
  pal('frenA', 1); pal('frenB', -1);
  { const y0 = D.y0 + .16, y1 = D.y1 - .10, zc = y => { const s = eD(y); return s.p[2] + D.bis * s.c; }, q = new Malla(), ang = N.atan2(zc(y1) - zc(y0), y1 - y0); pintada(q, 2); alar(q, eD(y0), eD(y1), { x0: D.bis + .012, dir: 'x', cam: 0, n: 8, tramos: 4 }); mov.timon = { m: q, piv: [0, y0, zc(y0)], ang, mundo: true }; }
  // --- tren
  const e = F.eje, { pata, nar, mrn, mrp } = trenBrazo(e, tan); m.d = [2, .6, 0, 0]; const mp = new Malla(); mp.estilo(0x101113, 2, .9); mp.espejo(m => { const s = sec(2.12); m.caja(2.12, s.p[1] - .105, e.pz - .02, .86, .012, .58, .004, 0, 0, tan); }); mp.caja(0, -.79, e.nz - .32, .28, .012, .86, .004, .05); pintada(mp); mp.espejo(m => m.caja(.15, -.87, e.nz - .30, .010, .16, .72, .004, .05, 0, .16));
  for (const s of [-1, 1]) { const q = sec(F.tapa[0]), p = [F.tapa[0] * s, q.p[1] + q.e * q.c * .56 + .010, q.p[2] + F.tapa[1] * q.c]; pz[s < 0 ? 'tapaI' : 'tapaD'] = p; m.dentro(...p); m.estilo(0x2a2a2a, 2, .6); m.tubo([0, -.03, 0], [0, -.004, 0], .045, .045, 20); m.fuera(); }
  const q = sec(A.semi - .02), ql = sec(1.5), luces = { navI: [-(A.semi - .05), q.p[1] + .02, q.p[2] + .10], navD: [A.semi - .05, q.p[1] + .02, q.p[2] + .10], navC: [0, 3.06, 7.90], baliza: [0, -.98, .9], aterr: [-1.5, ql.p[1] + .01, ql.p[2] - .012], taxi: [1.5, ql.p[1] + .01, ql.p[2] - .012] };
  m.estilo(0xb00d08, 2, .1); m.esfera(...luces.navI, .045, .7, .6, 1.9, 12); m.estilo(0x0a9a3a, 2, .1); m.esfera(...luces.navD, .045, .7, .6, 1.9, 12); m.estilo(0xe8e8e8, 2, .1); m.esfera(...luces.navC, .028); m.estilo(0xcfd6da, 2, .08, .9); m.esfera(...luces.aterr, .055, 1.4, .8, .5); m.esfera(...luces.taxi, .055, 1.4, .8, .5);
  return Object.assign(pz, { m, mf, mov, luces, sec, tan, f, pata, nar, mrn, mrp, mp });
}
export function armar(o, malla) { bisagras(o); trenJet(o, malla); const G = o.F.motores; o.fans = [-1, 1].map(s => ventilador(o, malla, s * G.x, G.y, 2.50, .94)); }
export function accesorios(o) {
  const F = o.F, E = o.E, e = F.eje, S = -o.def.tren.der.y, G = F.motores, ac = o.acc = {}, mk = f => { const m = new Malla(); f(m); const x = new THREE.Mesh(m.hacer(), o.mA); x.castShadow = x.receiveShadow = true; o.g.add(x); return x; }, rojo = m => m.estilo(0xc21f12, 4, .9), cinta = m => m.estilo(0xf4f4f0, 4, .9), [px, py, pz] = F.pitot;
  ac.fundaPitot = mk(m => m.espejo(m => { rojo(m); m.caja(px + .075, py - .02, pz - .09, .042, .042, .24, .014); m.caja(px + .078, py - .20, pz, .005, .34, .06, .002, .05); cinta(m); m.caja(px + .0815, py - .20, pz, .004, .28, .045, .001, .05); }));
  ac.tomaMotor = mk(m => m.espejo(m => { m.dentro(G.x, G.y, 2.095); rojo(m); m.torno([[.001, -.03], [.29, -.03], [.312, -.012], [.312, .03]], 36, true); m.caja(-.08, -.32, -.02, .06, .34, .004, .0015); m.caja(.10, -.30, -.02, .06, .28, .004, .0015); cinta(m); m.caja(0, 0, -.034, .36, .08, .004, .001); m.fuera(); m.dentro(G.x, G.y, 4.55); rojo(m); m.torno([[.25, -.04], [.25, .02], [.001, .02]], 30, true); m.fuera(); }));
  ac.calzos = mk(m => { for (const lado of [-1, 1]) calzo(m, lado * e.px, -S, e.pz, e.pr); });
  ac.barra = mk(m => tractor(m, e, S)); const tapa = p => m => { m.estilo(0xb8372a, 2, .5); m.tubo([p[0], p[1] - .015, p[2]], [p[0], p[1] + .008, p[2]], .05, .046, 22); m.caja(p[0], p[1] + .012, p[2], .07, .012, .014, .004); }; ac.tapaI = mk(tapa(E.tapaI)); ac.tapaD = mk(tapa(E.tapaD)); o.puntos = { tapaI: E.tapaI, tapaD: E.tapaD, tomaI: [-G.x, G.y, 2.1], tomaD: [G.x, G.y, 2.1], escI: [-G.x, G.y, 4.6], escD: [G.x, G.y, 4.6] };
}
// calzo doble con soga
export function calzo(m, x, y, z, r) { m.estilo(0xe0b010, 5, .8); for (const sz of [-1, 1]) { const z0 = z + sz * r * .78, P = [[z0, y], [z0 + sz * .17, y], [z0 + sz * .04, y + .12]]; m.sup([0, 1], [0, 1, 2, 3], (u, k) => { const p = P[k % 3]; return [x + (u ? .13 : -.13), p[1], p[0]]; }, sz > 0); m.abanico([P[0], P[1], P[2], P[0]].map(p => [x - .13, p[1], p[0]]), sz > 0); m.abanico([P[0], P[1], P[2], P[0]].map(p => [x + .13, p[1], p[0]]), sz < 0); } const l = N.sign(x) || 1; m.estilo(0xc9a24b, 4, .95); m.cano([[x + l * .15, y + .06, z - r], [x + l * .22, y + .02, z], [x + l * .15, y + .06, z + r]], .007, 6); }
// tractor electrico de remolque con su barra; va adelante de la rueda de nariz
export function tractor(m, e, S) {
  const y = -S, z = e.nz; m.estilo(0xd2261a, 2, .45, .2); m.tubo([-.12, e.ny, z], [-.03, y + .34, z - .55], .018); m.tubo([.12, e.ny, z], [.03, y + .34, z - .55], .018); m.tubo([0, y + .34, z - .5], [0, y + .36, z - 1.9], .028); const c = z - 2.95;
  m.estilo(0xe6b422, 2, .5, .1); m.caja(0, y + .46, c, 1.25, .34, 1.95, .05); m.caja(0, y + .70, c - .55, 1.15, .18, .75, .05); m.estilo(0x202224, 2, .7); m.caja(0, y + .26, c, 1.05, .16, 1.75, .03); m.caja(0, y + .66, c + .98, 1.0, .10, .04, .01); m.estilo(0x15161a, 4, .9); m.caja(-.28, y + .78, c + .30, .44, .12, .46, .04); m.caja(-.28, y + 1.02, c + .50, .44, .42, .10, .04, -.12); m.caja(.28, y + .78, c + .30, .44, .12, .46, .04); m.caja(.28, y + 1.02, c + .50, .44, .42, .10, .04, -.12);
  m.estilo(0x1c1d20, 2, .5); m.tubo([-.28, y + .78, c - .22], [-.28, y + 1.02, c - .10], .018); m.toro(-.28, y + 1.03, c - .09, .17, .016, -1.15); m.estilo(0x141414, 5, .9); for (const sx of [-1, 1]) for (const q of [-.62, .62]) { m.dentro(sx * .56, y + .24, c + q, 0, N.PI / 2); m.torno([[.10, -.09], [.22, -.10], [.24, -.06], [.24, .06], [.22, .10], [.10, .09]], 22, true); m.fuera(); }
  m.estilo(0xff8c10, 2, .3); m.tubo([.45, y + .79, c - .75], [.45, y + .92, c - .75], .05, .045, 12);
}
export function mover(o, a, dt) {
  const M = o.mov, s = a.sup, e = o.F.eje, w = a.ruedas, f = s.flap * RAD, t = N.min(1, s.flap / 15), fr = s.freno ?? 0;
  for (const n of ['I', 'D']) { const k = M['flap' + n]; k.rotation.x = f; k.position.z = t * .14 + N.max(0, s.flap - 15) / 20 * .05; k.position.y = -t * .035; M['ele' + n].rotation.x = -s.ele * RAD; M['frenA' + n].rotation.x = -fr * 58 * RAD; M['frenB' + n].rotation.x = fr * 58 * RAD; M['frenA' + n].visible = M['frenB' + n].visible = fr > .01; }
  M.ailD.rotation.x = -s.ail * RAD; M.ailI.rotation.x = s.ail * RAD; M.timon.rotation.y = s.rud * RAD; trenMueve(o, a, w, e); o.fans[0].rotation.z = -a.motor.I.ang; o.fans[1].rotation.z = -a.motor.D.ang;
}
export function trenMueve(o, a, w, e) {
  const x = a.ext, ce = suave(0, 1, x), pl = (1 - ce) * N.PI / 2; for (const [n, i] of [['I', 1], ['D', 2]]) { const T = o.tren[n]; T.g.rotation.z = -T.sg * pl; T.g.visible = x > .02; T.r.position.y = e.py - e.tp + clamp(w[i].comp, -.08, .12) * (x > .97 ? 1 : 0); T.r.rotation.x = -w[i].giro; }
  o.tren.N.g.rotation.x = pl * 1.08; o.tren.N.g.visible = x > .06; o.nariz.position.y = clamp(w[0].comp, -.07, .09) * (x > .97 ? 1 : 0); o.nariz.rotation.y = -(a.pre.barra ? (a.remolque?.ang ?? 0) : (a.angNariz ?? 0)) * (x > .97 ? 1 : 0); o.rN.rotation.x = -w[0].giro; o.pozos.visible = x > .04;
}
