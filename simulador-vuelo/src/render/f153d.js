// F-15C modelado por codigo: radomo, burbuja, tomas inclinadas, ala en flecha, dos derivas, estabilizadores enteros, toberas que abren y fuego de posquemador.
import * as THREE from 'three'; import { U } from './glsl.js';
import { Malla, paso } from './malla.js'; import { fuselaje, alar, rueda } from './avion3d.js'; import { RAD, clamp, tabla, suave, tender } from '../fisica/util.js';
import { pintada, hacerMovil, bisagras, espejada, PI2 } from './jet3d.js'; import { calzo, tractor } from './citation3d.js';
const N = Math, pot = (v, e) => N.sign(v) * N.pow(N.abs(v), e), acero = m => m.estilo(0x9a9ea3, 2, .36, .9), pulido = m => m.estilo(0xd9dcdf, 2, .14, 1), blanco = m => m.estilo(0xe4e4de, 2, .4, .1), negro = m => m.estilo(0x101113, 2, .7), titanio = m => m.estilo(0x77706a, 2, .42, .85);
// conducto de cada lado: z, centro x, centro y, medio ancho, medio alto, exponente (caja -> circulo)
const DUC = [[-2.95, 1.20, -.19, .50, .625, 9], [-2.0, 1.19, -.19, .54, .65, 8], [-.8, 1.12, -.18, .62, .67, 7], [.8, 1.02, -.17, .72, .66, 6.5], [2.4, .92, -.15, .80, .63, 6], [4.0, .80, -.12, .80, .60, 4.5], [5.2, .70, -.10, .72, .585, 3], [6.05, .645, -.10, .615, .575, 2.1]];
const duc = z => [1, 2, 3, 4, 5].map(i => tabla(DUC.map(d => [d[0], d[i]]), z));
export function construir(F) {
  const f = fuselaje(F), A = F.ala, S = F.fus, m = new Malla(), mf = new Malla(), mov = {}, tan = N.tan(A.diedro * RAD), pz = {}, G = F.motores, D = F.deriva, C = F.cola;
  const zs = []; for (let i = 0; i < S.length - 1; i++) { const L = S[i + 1][0] - S[i][0], n = N.max(1, N.ceil(L / (S[i][0] < -3 ? .10 : .3))); for (let k = 0; k < n; k++) zs.push(S[i][0] + L * k / n); } zs.push(S.at(-1)[0]);
  mf.estilo(0xffffff, 0, .5, 0); mf.sup(zs, paso(0, 1, 72), (z, t) => f(z, t), true); m.estilo(0xffffff, 1, .5, 0, 0); m.abanico(paso(0, 1, 20).map(t => f(S.at(-1)[0], t)), false);
  acero(m); m.tubo([0, 0, -10.38], [0, 0, -10.72], .012, .005, 10);
  const sec = x => { const k = clamp(x / A.semi, 0, 1); return { p: [x, A.y + tan * x, A.le + A.barr * k], c: A.raiz + (A.punta - A.raiz) * k, e: A.esp - .02 * k }; }, B = A.bis;
  const eD = y => { const k = (y - D.y0) / (D.y1 - D.y0); return { p: [1.70 + .035 * k, y, D.le0 + (D.le1 - D.le0) * k], c: D.c0 + (D.c1 - D.c0) * k, e: .05 }; };
  m.espejo(m => {
    // --- lomo ancho: tapa las dos turbinas y llega a las derivas
    pintada(m, 0); m.sup(paso(-2.1, 6.05, 34), paso(0, 1, 34), (z, t) => { const [cx, cy, w, h, n] = duc(z), a = t * PI2; return [cx + pot(N.sin(a), 2 / n) * w, cy - pot(N.cos(a), 2 / n) * h, z]; }, true);
    // toma de aire: labio de arriba mas adelantado que el de abajo, conducto oscuro y rampas
    const [cx, cy, w, h] = duc(-2.95), bz = y => -2.55 - 1.25 * (y - (cy - h)) / (2 * h); const ring = (t, k) => { const a = t * PI2, x = cx + pot(N.sin(a), 2 / 11) * (w - k), y = cy - pot(N.cos(a), 2 / 11) * (h - k); return [x, y]; };
    m.sup([0, 1], paso(0, 1, 44), (u, t) => { const [x, y] = ring(t, 0), z0 = bz(y), [c2, d2, w2, h2, n2] = duc(-2.1), a = t * PI2; const X = c2 + pot(N.sin(a), 2 / n2) * w2, Y = d2 - pot(N.cos(a), 2 / n2) * h2; return u ? [X, Y, -2.1] : [x, y, z0]; }, true);
    m.sup([0, 1], paso(0, 1, 44), (u, t) => { const [x, y] = ring(t, u ? .045 : 0); return [x, y, bz(y) + (u ? .015 : 0)]; }, false);
    m.estilo(0xb9bcbc, 2, .6); m.sup(paso(0, 1, 5), paso(0, 1, 44), (u, t) => { const [x, y] = ring(t, .045 + .05 * u); return [x + (cx - x) * .1 * u, y + (cy - y) * .1 * u, bz(y) + .015 + (1.2 - bz(y)) * .55 * u]; }, false); m.estilo(0x050506, 2, .95); m.caja(cx, cy, -.75, w * 1.9, h * 1.9, .02);
    m.estilo(0x9da1a2, 2, .55); m.sup([0, 1], [0, 1], (u, v) => [cx + (v - .5) * 2 * (w - .05), cy + h - .05 - .42 * u, -3.55 + 1.9 * u], false);
    // pared entre toma y fuselaje (separador de capa limite)
    pintada(m, 0); m.caja(.66, -.18, -2.3, .10, 1.08, 1.6, .02);
    // --- guante y ala
    pintada(m, 0); m.sup(paso(0, 1, 12), paso(0, 1, 8), (u, v) => { const z = -2.45 + 6.9 * u, x0 = .58, x1 = 1.75; return [x0 + (x1 - x0) * v, .455 + .02 * N.sin(v * 3.14) - .015 * v - .10 * suave(.75, 1, u), z]; }, false);
    pintada(m, 1); alar(m, sec(1.55), sec(A.flap[0]), { tA: false, cam: 0, n: 18 }); alar(m, sec(A.flap[0]), sec(A.aleron[1]), { x1: B, cam: 0, tA: false, tB: false, tramos: 6, n: 20 }); const w0 = sec(A.aleron[1]), w1 = sec(A.semi); alar(m, w0, { p: [w1.p[0], w1.p[1], w1.p[2] + .62], c: w1.c - .62, e: .03 }, { cam: 0, tB: true, n: 14 });
    // --- viga de cola: sostiene deriva y estabilizador
    pintada(m, 0); m.sup(paso(0, 1, 22), paso(0, 1, 20), (u, t) => { const z = 2.9 + 5.35 * u, k = N.sin(N.PI * N.min(1, .10 + .62 * u)) ** .5 * (1 - .80 * suave(.55, 1, u)), a = t * PI2; return [1.63 + pot(N.sin(a), .55) * .27 * k + .06 * u, .02 - pot(N.cos(a), .55) * .34 * k, z]; }, true);
    // deriva con timon, y la barra de contrapeso de la punta
    pintada(m, 0); alar(m, eD(D.y0 + .53), eD(D.y1 - .33), { x1: D.bis, dir: 'x', cam: 0, tramos: 5, n: 16, tA: false, tB: false }); alar(m, eD(D.y0 - .15), eD(D.y0 + .53), { dir: 'x', cam: 0, n: 16 }); alar(m, eD(D.y1 - .33), eD(D.y1), { dir: 'x', cam: 0, n: 16 }); m.sup(paso(0, 1, 18), paso(0, 1, 12), (u, t) => { const k = N.sin(N.PI * N.min(1, .03 + u)) ** .55, a = t * PI2; return [1.735 + N.sin(a) * .06 * k, D.y1 + .02 - N.cos(a) * .065 * k, 6.05 + 1.62 * u]; }, true);
    // --- tobera: anillo fijo de titanio (los petalos son moviles)
    titanio(m); m.sup(paso(0, 1, 5), paso(0, 1, 40), (u, t) => { const a = t * PI2, r = .585 - .015 * u; return [G.x + N.sin(a) * r, G.y - N.cos(a) * r, 6.03 + .42 * u]; }, true);
    m.estilo(0x1a1613, 2, .85, .3); m.sup(paso(0, 1, 4), paso(0, 1, 32), (u, t) => { const a = t * PI2, r = .53; return [G.x + N.sin(a) * r, G.y - N.cos(a) * r, 5.2 + 1.3 * u]; }, false);
    // panza: tapa entre las turbinas, aletas y antenas
    pintada(m, 0); m.caja(.16, -.52, 2.2, .34, .30, 5.2, .08);
    m.estilo(0x6a7278, 2, .5); for (const z of [-1.4, -.9]) m.caja(1.58, .30, z, .30, .03, .10, .01);
    // canon y rejillas de ventilacion del lomo
    m.estilo(0x2c3034, 2, .7); for (let i = 0; i < 6; i++) m.caja(1.0, .478, .3 + i * .11, .42, .008, .05, .002);
    // tiras luminosas de formacion
    m.estilo(0xaebf6a, 2, .5); m.caja(.592, .18, -7.35, .008, .05, .55, .002); m.caja(1.775, 2.2, 6.35, .006, .5, .06, .002, .5);
  });
  // tapa trasera entre las toberas y gancho
  pintada(m, 0); m.sup(paso(5.4, 7.45, 10), paso(0, 1, 18), (z, t) => { const a = t * PI2, k = 1 - .82 * suave(5.6, 7.45, z); return [pot(N.sin(a), .8) * .24 * k, -.02 - N.cos(a) * .36 * k, z]; }, true); acero(m); m.tubo([0, -.62, 4.2], [0, -.50, 6.7], .035, .03, 10); m.caja(0, -.52, 6.75, .14, .06, .16, .02);
  // marco de la cupula, espejos y sonda del costado
  m.estilo(0x5f666b, 2, .5); for (const s of [-1, 1]) m.cano(paso(0, 1, 16).map(k => { const p = f(-5.90 + .0 * k, .5 - s * .0 + s * (.5 - k * .5) * .43); return [p[0] * 1.012, p[1] + .008, -5.90]; }), .022, 8); m.estilo(0x3a4044, 2, .5); m.espejo(m => m.cano([[.588, .60, -6.95], [.604, .605, -5.9], [.604, .615, -4.6], [.60, .63, -3.75]], .018, 8, 26));
  const [px, py, pzt] = F.pitot; m.espejo(m => { acero(m); m.cano([[px - .05, py, pzt + .12], [px + .06, py - .01, pzt + .08], [px + .085, py - .01, pzt - .02], [px + .085, py - .01, pzt - .30]], .012, 8); });
  m.estilo(0x7a0f0a, 2, .2); m.esfera(0, .64, -1.6, .05, 1, .8, 1.3, 14); m.esfera(0, -.74, -.2, .05, 1, .8, 1.3, 14); m.estilo(0x5c6266, 2, .5); m.dentro(0, -.76, -6.1, N.PI); alar(m, { p: [0, 0, -.2], c: .26, e: .10 }, { p: [0, .16, -.12], c: .15, e: .09 }, { dir: 'x', cam: 0, n: 8 }); m.fuera();
  // --- superficies moviles
  const movil = hacerMovil(mov), enAla = (x, x0) => { const s = sec(x); return [x, s.p[1], s.p[2] + x0 * s.c]; };
  movil('flap', enAla(A.flap[0] + .02, B + .02), enAla(A.flap[1] - .01, B + .02), g => { pintada(g, 0); alar(g, sec(A.flap[0] + .015), sec(A.flap[1] - .012), { x0: B + .006, cam: 0, n: 7, tramos: 3 }); });
  movil('ail', enAla(A.aleron[0], B + .01), enAla(A.aleron[1], B + .01), g => { pintada(g, 0); alar(g, sec(A.aleron[0] + .012), sec(A.aleron[1] - .012), { x0: B + .006, cam: 0, n: 7, tramos: 3 }); });
  // estabilizador entero, con diente de perro
  const eC = x => { const k = (x - C.x) / (C.semi - C.x); return { p: [x, C.y - .035 * (x - C.x), C.le + C.flecha * k - (x > 2.52 ? .24 : 0)], c: C.raiz + (C.punta - C.raiz) * k + (x > 2.52 ? .24 : 0), e: .045 }; };
  movil('estab', [C.x, C.y, 7.05], [C.x + 1, C.y - .035, 7.05], g => { pintada(g, 0); alar(g, { p: [C.x + .06, C.y, C.le + .05], c: C.raiz - .05, e: .045 }, eC(2.51), { cam: 0, n: 16, tramos: 2 }); alar(g, eC(2.53), eC(C.semi), { cam: 0, n: 16, tramos: 4 }); });
  { const y0 = D.y0 + .55, y1 = D.y1 - .35, zc = y => { const s = eD(y); return s.p[2] + D.bis * s.c; }; movil('timon', [eD(y0).p[0], y0, zc(y0)], [eD(y1).p[0], y1, zc(y1)], g => { pintada(g, 0); alar(g, eD(y0), eD(y1), { x0: D.bis + .008, dir: 'x', cam: 0, n: 7, tramos: 3 }); }); }
  // aerofreno del lomo: sube hasta 45 grados
  { const q = new Malla(); pintada(q, 0); const L = 2.5; for (const d of [.0, .035]) q.sup(paso(0, 1, 6), paso(-1, 1, 10), (u, v) => [v * (.42 - .05 * u), .085 - .05 * v * v - .045 * u + d, .02 + L * u], d === 0); q.sup([0, 1], [0, 1], (u, v) => [(v - .5) * .74, .035 + .035 * u, L + .02], true); q.estilo(0xd8d8d2, 2, .6); q.caja(0, .05, 1.2, .5, .02, 1.7, .004); mov.freno = { m: q, piv: [0, .60, -2.35] }; }
  // --- tren: pata, rueda y pozos
  const e = F.eje, pata = new Malla(), nar = new Malla(), mrn = new Malla(), mrp = new Malla(), yR = e.py - e.tp, yN = e.ny - e.tn; rueda(mrn, e.nr, .17); rueda(mrp, e.pr, .25);
  blanco(pata); pata.tubo([0, .12, 0], [0, yR + .40, 0], .075, .068, 16); pulido(pata); pata.tubo([0, yR + .42, 0], [0, yR + .02, 0], .048, .048, 14); blanco(pata); pata.tubo([-.05, yR, 0], [.14, yR, 0], .05, .05, 14); pata.cano([[0, yR + .46, .07], [0, yR + .26, .19], [0, yR + .05, .07]], .022, 8); pata.tubo([0, -.10, 0], [-.42, .22, .05], .034, .030, 12); pata.tubo([0, -.16, -.04], [0, .20, -.72], .030, .026, 12); negro(pata); pata.cano([[.05, .0, .06], [.07, yR + .5, .08], [.05, yR + .05, .06]], .008, 6); pintada(pata, 0); pata.caja(.14, -.32, -.02, .022, .72, .62, .008, 0, 0, .06);
  blanco(nar); nar.tubo([0, .12, 0], [0, yN + .58, 0], .062, .058, 16); pulido(nar); nar.tubo([0, yN + .60, 0], [0, yN + e.nr + .06, 0], .038, .038, 14); blanco(nar); nar.caja(0, yN + e.nr + .05, 0, .22, .06, .09, .015); for (const s of [-1, 1]) nar.caja(s * .11, yN + e.nr * .5, 0, .018, e.nr + .08, .07, .006); acero(nar); nar.tubo([-.13, yN, 0], [.13, yN, 0], .017); nar.cano([[0, yN + .62, .05], [0, yN + .5, .16], [0, yN + e.nr + .08, .06]], .013, 6); blanco(nar); nar.tubo([0, -.05, 0], [0, .15, .75], .028, .024, 12); m.d = [2, .6, 0, 0];
  const mp = new Malla(); negro(mp); mp.espejo(m => m.caja(1.18, -.845, e.pz - .35, .62, .012, 1.9, .004)); mp.caja(0, -.752, e.nz + .45, .36, .012, 1.5, .004); pintada(mp, 0); mp.espejo(m => { m.caja(1.56, -1.13, e.pz - .55, .022, .56, 1.45, .006, 0, 0, .22); m.caja(.20, -.95, e.nz + .55, .016, .36, 1.2, .005, 0, 0, .16); });
  // bocas de carga de combustible (una sola, del lado izquierdo) y varilla del otro lado
  const p1 = [-.72, -.35, -5.0]; pz.tapaI = [-1.72, -.30, -1.6]; pz.tapaD = [1.72, -.30, -1.6]; void p1;
  const q = sec(A.semi), luces = { navI: [-(A.semi - .02), q.p[1], q.p[2] + .75], navD: [A.semi - .02, q.p[1], q.p[2] + .75], navC: [-1.735, D.y1 + .02, 7.70], baliza: [0, .69, -1.6], aterr: [-.10, -1.10, e.nz - .10], taxi: [.10, -1.22, e.nz - .10] };
  m.estilo(0xb00d08, 2, .1); m.esfera(...luces.navI, .045, .7, .6, 2.4, 12); m.estilo(0x0a9a3a, 2, .1); m.esfera(...luces.navD, .045, .7, .6, 2.4, 12); m.estilo(0xe8e8e8, 2, .1); m.esfera(...luces.navC, .028); nar.estilo(0xcfd6da, 2, .08, .9); nar.esfera(-.10, -1.10 - e.tn, -.09, .07, 1, 1, .5); nar.esfera(.10, -1.22 - e.tn, -.09, .06, 1, 1, .5);
  return Object.assign(pz, { m, mf, mov, luces, sec, tan, f, pata, nar, mrn, mrp, mp });
}
// petalos de la tobera: r0 fijo, r1 segun apertura
const NP = 15;
function petalos() { const m = new Malla(); for (let i = 0; i < NP; i++) { m.dentro(0, 0, 0, 0, 0, i / NP * PI2); const L = .80, w = .118; titanio(m); m.color(i % 2 ? 0x6d655e : 0x7d756d); m.sup(paso(0, 1, 5), [-1, 0, 1], (u, v) => [v * w * (1 - .16 * u), .565 + .012 * (1 - v * v) + .02 * N.sin(u * 3), L * u], true); m.estilo(0x2a2420, 2, .7, .5); m.sup(paso(0, 1, 4), [-1, 1], (u, v) => [v * w * .98 * (1 - .16 * u), .545, L * u], false); m.estilo(0x3b3632, 2, .5, .7); m.caja(w, .575, L * .45, .016, .022, L * .86, .004); m.fuera(); } return m; }
export function armar(o, malla) {
  bisagras(o); const F = o.F, E = o.E, e = F.eje, G = F.motores, mA = o.mA; o.tren = {};
  for (const [n, sg] of [['I', -1], ['D', 1]]) { const g = new THREE.Group(); g.position.set(sg * e.px, e.tp, e.pz); g.rotation.order = 'YXZ'; o.g.add(g); malla(sg < 0 ? espejada(E.pata) : E.pata, mA, g); const r = malla(E.mrp, mA, g); r.position.set(sg * .13, e.py - e.tp, 0); o.tren[n] = { g, r, sg }; }
  const g = new THREE.Group(); g.position.set(0, e.tn, e.nz); o.g.add(g); o.nariz = new THREE.Group(); g.add(o.nariz); malla(E.nar, mA, o.nariz); o.rN = malla(E.mrn, mA, o.nariz); o.rN.position.y = e.ny - e.tn; o.tren.N = { g }; o.pozos = malla(E.mp); o.pozos.castShadow = false;
  // toberas: cada petalo se arrima al eje (se escala el anillo con un grupo por petalo seria caro: se deforma en el shader)
  const gp = petalos().hacer(30); o.uTob = [{ value: .5 }, { value: .5 }]; o.tob = [-1, 1].map((s, i) => { const mt = mA.clone(); mt.onBeforeCompile = (sh, r) => { mA.onBeforeCompile(sh, r); sh.uniforms.uCie = o.uTob[i]; sh.vertexShader = 'uniform float uCie;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float k=clamp(position.z/.80,0.,1.), rr=length(position.xy); transformed.xy*=1.-uCie*k*(1.-.25*k)*.52; }'); }; mt.customProgramCacheKey = () => 'tobera'; const x = new THREE.Mesh(gp, mt); x.position.set(s * G.x, G.y, 6.42); x.castShadow = true; o.g.add(x); return x; });
  // fuego del posquemador: conos aditivos con diamantes de choque, y el resplandor de adentro
  const gf = new THREE.CylinderGeometry(1, 1, 1, 28, 40, true); gf.rotateX(N.PI / 2); gf.translate(0, 0, .5); o.uF = [0, 1].map(() => ({ ...U, uPc: { value: 0 }, uTt: { value: 0 }, uR: { value: .4 } }));
  const vs = '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 q; varying float vF; uniform float uPc,uTt,uR; void main(){ float z=position.z; float l=mix(2.2,7.2,uPc); float r=uR*(.93+.10*sin(z*l*4.2-.6)*(1.-z))*mix(1.,.25,smoothstep(.15,1.,z)); r*=1.+.05*sin(uTt*61.+z*9.); vec3 p=vec3(position.xy*r,z*l); q=vec3(position.xy,z); vec4 mv=modelViewMatrix*vec4(p,1.); vec3 n=normalize(normalMatrix*vec3(position.xy,.0)); vF=abs(dot(n,normalize(-mv.xyz))); gl_Position=projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n }';
  const fs = '#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec3 q; varying float vF; uniform float uPc,uTt,uNoche; void main(){ float z=q.z,l=mix(2.2,7.2,uPc),s=z*l; float d=pow(max(0.,sin(s*4.2-.9)),6.)*exp(-s*.42)*smoothstep(.15,.5,s); float a=exp(-z*3.4)*(1.-smoothstep(.75,1.,z)); a*=.86+.14*sin(uTt*47.+z*23.+atan(q.y,q.x)*3.); float nu=pow(vF,1.7); vec3 c=mix(vec3(.30,.36,1.),vec3(1.,.36,.10),smoothstep(.02,.42,z))*a*1.7+vec3(1.,.78,.55)*d*3.4+vec3(1.,.72,.42)*exp(-s*2.2)*1.6; gl_FragColor=vec4(c*nu*uPc*mix(1.15,2.4,uNoche),1.);\n#include <logdepthbuf_fragment>\n }';
  o.fuego = [-1, 1].map((s, i) => { const x = new THREE.Mesh(gf, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: o.uF[i], vertexShader: vs, fragmentShader: fs })); x.position.set(s * G.x, G.y, 7.05); x.renderOrder = 65; x.frustumCulled = false; o.g.add(x); return x; });
  o.brasa = [-1, 1].map(s => { const x = new THREE.Mesh(new THREE.CircleGeometry(.50, 30), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })); x.position.set(s * G.x, G.y, 6.0); o.g.add(x); return x; });
  o.luzPc = new THREE.PointLight(0xff9a50, 0, 60, 1.6); o.luzPc.position.set(0, .2, 9.4); o.g.add(o.luzPc);
}
export function accesorios(o) {
  const F = o.F, E = o.E, e = F.eje, S = -o.def.tren.der.y, G = F.motores, ac = o.acc = {}, mk = f => { const m = new Malla(); f(m); const x = new THREE.Mesh(m.hacer(), o.mA); x.castShadow = x.receiveShadow = true; o.g.add(x); return x; }, rojo = m => m.estilo(0xc21f12, 4, .9), cinta = m => m.estilo(0xf4f4f0, 4, .9), [px, py, pz] = F.pitot;
  ac.fundaPitot = mk(m => m.espejo(m => { rojo(m); m.caja(px + .085, py - .01, pz - .20, .045, .045, .34, .014); m.caja(px + .088, py - .22, pz - .1, .005, .40, .07, .002, .05); cinta(m); m.caja(px + .0915, py - .22, pz - .1, .004, .33, .05, .001, .05); }));
  const [cx, cy, w, h] = duc(-2.95); ac.tomaMotor = mk(m => m.espejo(m => { rojo(m); m.dentro(cx, cy, -3.16, N.atan2(1.25, 2 * h)); m.caja(0, 0, 0, w * 1.86, N.hypot(1.25, 2 * h) * .95, .05, .02); cinta(m); m.caja(0, .1, -.03, .62, .12, .01, .002); m.fuera(); rojo(m); m.caja(cx, cy - h - .15, -2.62, .07, .36, .005, .002); m.dentro(G.x, G.y, 7.2); m.torno([[.40, -.05], [.40, .02], [.001, .02]], 30, true); m.caja(0, -.42, .02, .06, .34, .004, .002); m.fuera(); }));
  ac.calzos = mk(m => { for (const l of [-1, 1]) calzo(m, l * (e.px + .13), -S, e.pz, e.pr); }); ac.barra = mk(m => tractor(m, e, S));
  // seguros de tierra: pasadores con banderines en el tren
  ac.seguros = mk(m => { m.espejo(m => { acero(m); m.tubo([e.px - .10, e.tp - .42, e.pz + .05], [e.px + .18, e.tp - .42, e.pz + .05], .012); rojo(m); m.caja(e.px + .20, e.tp - .66, e.pz + .05, .005, .46, .07, .002); }); rojo(m); m.caja(.09, e.tn - .52, e.nz + .04, .005, .42, .06, .002); });
  // escalera de acceso a la cabina
  ac.escalera = mk(m => { m.estilo(0xe0b010, 2, .5, .2); const z = -4.95; for (const s of [-.2, .2]) m.tubo([-.66, .62, z + s], [-1.55, -S, z + s], .022, .022, 8); for (let i = 1; i < 9; i++) { const k = i / 9; m.tubo([-.66 - .89 * k, .62 - (.62 + S) * k, z - .2], [-.66 - .89 * k, .62 - (.62 + S) * k, z + .2], .016, .016, 8); } m.tubo([-.66, .62, z - .2], [-.60, .72, z - .2], .02); m.tubo([-.66, .62, z + .2], [-.60, .72, z + .2], .02); });
  o.puntos = { tomaI: [-cx, cy, -3.2], tomaD: [cx, cy, -3.2], escI: [-G.x, G.y, 7.2], escD: [G.x, G.y, 7.2], tapaI: E.tapaI, tapaD: E.tapaD };
}
export function mover(o, a, dt) {
  const M = o.mov, s = a.sup, F = o.F, e = F.eje, w = a.ruedas, fr = s.freno ?? 0, x = a.ext, abajo = x > .97 ? 1 : 0;
  const dif = s.ail * .22; for (const n of ['I', 'D']) { const sg = n === 'D' ? 1 : -1; M['flap' + n].rotation.x = s.flap * RAD; M['ail' + n].rotation.x = -sg * s.ail * RAD; M['estab' + n].rotation.x = -(s.ele + sg * dif) * RAD; M['timon' + n].rotation.x = sg * s.rud * RAD; } M.freno.rotation.x = -fr * 45 * RAD;
  const ce = suave(0, 1, x), pl = 1 - ce; for (const [n, i] of [['I', 1], ['D', 2]]) { const T = o.tren[n]; T.g.rotation.x = pl * 1.62; T.g.rotation.y = 0; T.g.visible = x > .03; T.r.position.y = e.py - e.tp + clamp(w[i].comp, -.12, .20) * abajo; T.r.rotation.x = -w[i].giro; }
  o.tren.N.g.rotation.x = pl * 1.6; o.tren.N.g.visible = x > .05; o.nariz.position.y = clamp(w[0].comp, -.12, .16) * abajo; o.nariz.rotation.y = -(a.pre.barra ? (a.remolque?.ang ?? 0) : (a.angNariz ?? 0)) * abajo; o.rN.rotation.x = -w[0].giro; o.pozos.visible = x > .04;
  o.acc.seguros.visible = !!a.pre.seguros; o.acc.escalera.visible = !!a.pre.escalera;
  // toberas: abiertas en marcha lenta, cerradas en militar, abiertas del todo con posquemador
  [a.motor.I, a.motor.D].forEach((q, i) => { const k = q.pc > .02 ? .10 - .10 * q.pc : q.anda ? clamp(.25 + 1.0 * (q.potPct ?? 0), 0, 1) : .55; o.uTob[i].value = tender(o.uTob[i].value, k, 3, dt); const v = q.pc, u = o.uF[i]; u.uPc.value = v; u.uTt.value += dt; u.uR.value = .56 * (1 - o.uTob[i].value * .40); o.fuego[i].visible = v > .02; const b = q.anda ? .10 + .5 * (q.potPct ?? 0) ** 3 + v * 5 : 0; o.brasa[i].material.color.setRGB(b, b * .34, b * .10); });
  const v = a.motor.pc; o.luzPc.intensity = v > .02 ? v * (90 + 500 * U.uNoche.value) * (.92 + .08 * N.sin(a.t * 53)) : 0; o.luzPc.visible = v > .02;
}
