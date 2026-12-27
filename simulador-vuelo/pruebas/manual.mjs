// Prueba el modelo de vuelo contra los numeros publicados del manual de cada avion.
import { AVIONES } from '../src/datos/aviones.js'; import { Avion } from '../src/fisica/vuelo.js'; import { Atmosfera } from '../src/fisica/atmosfera.js'; import { clamp, KT, FPM, PIE } from '../src/fisica/util.js';
const pista = { mu: .8, rod: .018, rug: 0 };
function nuevo(id, masa = 'max', alt = null, kt = 0) {
  const atm = new Atmosfera({ dT: 0 }), a = new Avion(AVIONES[id], { suelo: () => 0, superficie: () => pista, atm });
  a.cargar(1); a.carga.acomp = Math.max(0, a.def.masaMax - a.def.masaVacia - a.carga.piloto - (a.comb.I + a.comb.D) * .72);
  Object.assign(a.pre, { traba: false, fundaPitot: false, amarreI: false, amarreD: false, amarreC: false, calzos: false });
  Object.assign(a.sw, { bat: true, alt: true, mag: 3, selector: id === 'c172' ? 2 : 1, puertas: true, frenoMano: false }); a.ctl.mezcla = 1; a.ayudaPedal = true;
  a.pasoComb = true; a.motor.anda = true; a.motor.w = 240 * (kt ? 1 : .3); a.motor.cht = 90; a.motor.tAceite = 80; a.motor.tMarcha = 9; a.ubicar(0, 0, 0, alt, kt); return a;
}
// piloto automatico simple para medir: mantiene velocidad con cabeceo, o altura
function vuela(a, seg, { ias, alt, gas, flap = 0, mezcla }) { const h = 1 / 60; let ie = 0, th = null, vsA = 0, n = 0; if (flap) { a.sw.flapSel = a.def.flaps.det.indexOf(flap); a.sup.flap = flap; }
  for (let t = 0; t < seg; t += h) { if (gas !== undefined) a.ctl.gas = gas; if (mezcla) a.ctl.mezcla = mezcla; const pit = a.cabeceo; if (th === null) th = pit; let obj;
    if (alt !== undefined) { const e = clamp((alt - a.pos.y) * .12, -4, 4) - a.vel.y; ie = clamp(ie + e * h * .5, -14, 14); obj = e * 1.2 + ie; } else { const e = a.cas - ias; ie = clamp(ie + e * h * .12, -14, 16); obj = e * .9 + ie; }
    th += clamp(obj - th, -6 * h, 6 * h); a.ctl.ele = clamp((th - pit) * .09 - a.qq * .9 + .0, -1, 1); a.ctl.ail = clamp(-a.alabeo * .04 - a.p * .4, -1, 1); a.ctl.rud = 0; a.avanzar(h); if (t > seg * .7) { vsA += a.vel.y; n++; } }
  return { vs: vsA / n / FPM, tas: a.tas, cas: a.cas, rpm: a.motor.rpm, pct: a.motor.potPct * 100, alfa: a.alfa * 57.3, alt: a.pos.y, lh: a.motor.flujo, el: a.ctl.ele, dir: a.rumbo }; }
const f = (x, d = 0) => (+x).toFixed(d); let malas = 0;
const ok = (n, v, ref, tol) => { const b = Math.abs(v - ref) <= tol; if (!b) malas++; console.log(`  ${b ? 'OK ' : 'MAL'} ${n.padEnd(34)} ${f(v).padStart(6)}   manual ${ref} (±${tol})`); };
const M = { c152: { est: [2330, 60], tod: [725, 130], vy: 67, roc: [715, 70], max: [110, 4], cr: [107, 5], s1: [48, 3], s0: [43, 3], gl: 65 }, c172: { est: [2340, 65], tod: [805, 140], vy: 73, roc: [770, 80], max: [125, 4], cr: [122, 5], s1: [50, 3], s0: [44, 3], gl: 65 } };
for (const id of ['c152', 'c172']) { const m = M[id]; console.log(AVIONES[id].nombre);
  let a = nuevo(id); a.ctl.frenoI = a.ctl.frenoD = 1; a.sw.frenoMano = true; a.ctl.gas = 1; for (let i = 0; i < 480; i++) a.avanzar(1 / 60); ok('RPM estatica a fondo', a.motor.rpm, ...m.est); const cre = Math.hypot(a.pos.x, a.pos.z); console.log('     deslizamiento con freno a fondo', f(cre, 2), 'm');
  a.sw.frenoMano = false; a.ctl.gas = 0; for (let i = 0; i < 600; i++) a.avanzar(1 / 60); console.log('     ralenti', f(a.motor.rpm));
  a.ctl.frenoI = a.ctl.frenoD = .6; a.ctl.gas = clamp(.33, 0, 1); for (let g = .2; g < .7; g += .01) { a.ctl.gas = g; for (let i = 0; i < 90; i++) a.avanzar(1 / 60); if (a.motor.rpm >= 1700) break; } const r0 = a.motor.rpm; a.sw.mag = 1; for (let i = 0; i < 240; i++) a.avanzar(1 / 60); const r1 = a.motor.rpm; a.sw.mag = 3; for (let i = 0; i < 240; i++) a.avanzar(1 / 60); a.sw.carb = true; for (let i = 0; i < 240; i++) a.avanzar(1 / 60); console.log('     prueba de motor', f(r0), 'gas', f(a.ctl.gas, 2), 'caida magneto', f(r0 - r1), 'caida aire caliente', f(r0 - a.motor.rpm));
  // despegue
  a = nuevo(id); a.ctl.gas = 1; const z0 = a.pos.z; let rod = 0, t = 0, sal15 = 0; for (; t < 60; t += 1 / 60) { const vr = a.def.V.vr - 5; /* rota un poco antes: el manual despega cerca de Vr */ a.ctl.ele = a.inst.ias > vr ? clamp((12 - a.cabeceo) * .12 - a.qq * .7, -1, 1) : .06; a.ctl.rud = clamp(-(a.rumbo > 180 ? a.rumbo - 360 : a.rumbo) * .05 - a.rr * .4, -1, 1); a.ctl.ail = clamp(-a.alabeo * .04, -1, 1); a.avanzar(1 / 60); if (process.env.DBG && Math.abs(t % 1.5) < .01) console.log(f(t,1), 'ias', f(a.inst.ias), 'dist', f(z0-a.pos.z), 'cab', f(a.cabeceo,1), 'ele', f(a.ctl.ele,2), 'T', f(a.motor.empuje), 'rpm', f(a.motor.rpm), 'nx', f(a.nx,3), 'alfa', f(a.alfa*57.3,1), 'r', a.ruedas.map(w=>f(w.N)).join('|')); if (!rod && !a.enSuelo && a.agl > .05) rod = z0 - a.pos.z; if (a.agl > 15 && !sal15) sal15 = z0 - a.pos.z; if (sal15) break; }
  ok('Carrera de despegue (ft)', rod / PIE, ...m.tod); console.log('     distancia a 50 ft', f(sal15 / PIE), 'tiempo', f(t, 1), a.estado, a.motivo);
  a = nuevo(id, 'max', 60, m.vy); let r = vuela(a, 60, { ias: m.vy, gas: 1 }); ok('Ascenso a Vy (ft/min)', r.vs, ...m.roc); console.log('    ', 'rpm', f(r.rpm), 'cas', f(r.cas), 'alfa', f(r.alfa, 1), 'alt', f(r.alt));
  a = nuevo(id, 'max', 60, 100); r = vuela(a, 90, { alt: 60, gas: 1 }); ok('Vel. maxima nivel del mar (kt)', r.tas, ...m.max); console.log('     rpm', f(r.rpm), '%', f(r.pct), 'elev', f(r.el, 2));
  a = nuevo(id, 'max', 2438, 100); r = vuela(a, 100, { alt: 2438, gas: 1, mezcla: .72 }); ok('Crucero 8000 ft (kt)', r.tas, ...m.cr); console.log('     rpm', f(r.rpm), '%', f(r.pct), 'l/h', f(r.lh, 1));
  a = nuevo(id, 'max', 900, 70); r = vuela(a, 60, { ias: m.gl, gas: 0 }); console.log('     planeo', f(r.cas * 101.27 / -r.vs, 1), ':1  vs', f(r.vs), 'rpm', f(r.rpm));
  for (const [fl, k] of [[0, 's1'], [a.def.flaps.det.at(-1), 's0']]) { a = nuevo(id, 'max', 1500, 60); vuela(a, 15, { ias: 60, gas: .12, flap: fl }); let vm = 99, h = 1 / 60, alt0 = a.pos.y, th = a.cabeceo; a.ctl.gas = .05; for (let t = 0; t < 60; t += h) { th += h * .35; const e = (th - a.cabeceo) * .1 - a.qq * .9; a.ctl.ele = clamp((a.ielev = clamp((a.ielev ?? a.ctl.ele) + (th - a.cabeceo) * h * .05, -1, 1)) + e, -1, 1); a.ctl.ail = clamp(-a.alabeo * .03, -.4, .4); a.avanzar(h); vm = Math.min(vm, a.cas); if (a.perdida > .5) break; } ok(`Perdida flaps ${fl} (KCAS)`, vm, ...m[k]); }
}
console.log(malas ? `\n${malas} fuera de tolerancia` : '\nTodo dentro de tolerancia'); process.exit(malas ? 1 : 0);
