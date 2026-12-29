// Mandos: teclado, mouse, joystick y lo que hace cada perilla de la cabina. Tambien "que lo haga el instructor" para cada renglon de la lista.
import { clamp, angDif, norm360, tender, RAD } from '../fisica/util.js'; import { resolverJet } from './jet.js';
const FREC = ['118.50', '121.80', '123.20', '118.60', '119.90', '118.85', '120.60', '123.50'];
const TOGLES = ['bat', 'alt', 'baliza', 'nav', 'estrobo', 'taxi', 'aterrizaje', 'pitot', 'tablero'];
export const AYUDA_MANDO = { gas: 'arrastrá o rueda', mezcla: 'arrastrá o rueda', compensador: 'rueda', kollsman: 'rueda · clic = QNH', giro: 'clic = igualar a la brújula', obs: 'rueda', llave: 'clic gira a la izquierda · clic derecho a la derecha · mantené para START', cebador: 'clic destraba y bombea · clic derecho traba', flap: 'clic baja un punto · clic derecho sube', selector: 'clic cambia', com: 'clic prende · rueda cambia frecuencia', navf: 'clic o rueda cambia el VOR', xpdr: 'clic cambia modo' };
export class Mandos {
  constructor(g) { this.g = g; this.t = {}; this.eje = { x: 0, y: 0, r: 0 }; this.m = { x: 0, y: 0 }; this.obj = { cab: null, alb: 0, rum: null }; this.arr = null; }
  // ---------------------------------------------------- clic / rueda / arrastre sobre un mando
  accion(id, boton = 0) {
    const g = this.g, a = g.a, s = a.sw, S = g.s, au = g.audio, d = boton === 2 ? -1 : 1; const clic = (t = 'clic') => au?.[t]?.(); if (a.def.jet && this.accionJet(id, d, clic)) return;
    if (TOGLES.includes(id)) { s[id] = !s[id]; if (id === 'bat' && !s.bat) s.alt = false; if (id === 'alt' && s.alt) s.bat = true; clic(); return; }
    switch (id) {
      case 'cebador': if (boton === 2) { s.cebadorTrabado = true; clic(); } else if (s.cebadorTrabado) { s.cebadorTrabado = false; clic(); } else { a.motor.bombearCebador(); S.bombeos++; g.cab.bombeo = 1; au?.bomba?.(); } break;
      case 'llave': if (boton === 2) { if (s.mag < 3) { s.mag++; clic('llave'); } else this.arranque = 'mouse'; } else if (s.mag > 0) { s.mag = Math.min(3, s.mag) - 1; clic('llave'); } break;
      case 'carb': s.carb = !s.carb; clic(); break;
      case 'flap': { const n = a.def.flaps.det.length - 1; s.flapSel = clamp(s.flapSel + d, 0, n); clic(); break; }
      case 'selector': { const n = a.def.comb.selector.length; s.selector = (s.selector + d + n) % n; clic('llave'); break; }
      case 'frenoMano': s.frenoMano = !s.frenoMano; clic('llave'); break;
      case 'kollsman': a.inst.kollsman = g.m.atm.qnh; clic(); break;
      case 'giro': a.giroErr = 0; clic(); break;
      case 'compensador': s.compensador = 0; clic(); break;
      case 'com': s.avionica = !s.avionica; clic(); break;
      case 'navf': this.vor(d); clic(); break;
      case 'xpdr': s.xpdr = (s.xpdr + 1) % 3; clic(); break;
      case 'puertas': s.puertas = !s.puertas; au?.puerta?.(); break;
      case 'cinturones': s.cinturones = !s.cinturones; clic('llave'); break;
      case 'traba': case 'yugo': if (!a.pre.traba && !a.enSuelo) break; a.pre.traba = !a.pre.traba; clic('llave'); break; // en vuelo solo se puede sacar
      case 'gas': case 'mezcla': case 'obs': break;
    }
  }
  // lo que en el jet funciona distinto
  accionJet(id, d, clic) {
    const g = this.g, a = g.a, s = a.sw, av = (t, m = 1) => g.ui?.aviso(t, m); switch (id) {
      case 'bat': s.bat = !s.bat; s.avionica = s.bat; if (!s.bat) s.alt = false; clic(); return true;
      case 'alt': s.alt = !s.alt; if (s.alt) s.bat = s.avionica = true; clic(); return true;
      case 'llave': s.mag = s.mag === 3 ? 0 : 3; clic('llave'); return true;
      case 'motI': case 'motD': s[id] = !s[id]; s.mag = s.motI || s.motD ? 3 : 0; clic('llave'); return true;
      case 'jfs': s.jfs = !s.jfs; if (s.jfs && a.volt < 18) { s.jfs = false; av('Sin batería no arranca el JFS', 0); } clic('llave'); return true;
      case 'aerofreno': s.aerofreno = !s.aerofreno; clic('llave'); return true;
      case 'arrI': case 'arrD': { const i = id === 'arrD' ? 1 : 0, q = a.motor.M[i]; clic(); if (q.anda || q.sec) return true; const run = i ? s.motD : s.motI, listo = a.def.jfs ? a.jfs > .95 : a.volt > 18; if (!a.motor.pulsar({ run, volt: listo }, i)) av(!run ? `Primero la llave del motor ${i ? 'derecho' : 'izquierdo'} en ${a.def.jfs ? 'ON' : 'RUN'}` : a.def.jfs ? 'Primero el JFS: esperá que quede listo' : 'Sin batería no hay arranque: conectá BAT', 0); return true; }
      case 'arranque': if (a.motor.bi) { const [x, y] = a.def.jfs ? ['D', 'I'] : ['I', 'D'], Q = { I: a.motor.I, D: a.motor.D }; return this.accionJet('arr' + (Q[x].anda || Q[x].sec ? y : x), d, clic); } { clic(); if (a.motor.anda || a.motor.sec) return true; if (!a.motor.pulsar({ run: s.mag === 3, volt: a.volt > 18 })) av(a.volt <= 18 ? 'Sin batería no hay arranque: conectá BAT' : 'Primero la perilla de motor en RUN', 0); return true; }
      case 'tren': if (a.enSuelo) { av('En tierra la palanca del tren está trabada', 0); return true; } if (a.pre.seguros) { av('El tren no sube: quedaron puestos los seguros de tierra', 1); return true; } s.tren = !s.tren; clic('llave'); if (!s.tren && a.inst.ias > a.def.V.vlr) av(`El tren se guarda por debajo de ${a.def.V.vlr} nudos`); if (s.tren && a.inst.ias > a.def.V.vle) av(`El tren se baja por debajo de ${a.def.V.vle} nudos`); return true;
      case 'caps': { if (a.def.eyecta) return this.eyectar(av); if (!a.def.j.caps) { av('Este avión no tiene paracaídas', 0); return true; } if (a.caps > 0) return true; if (a.enSuelo) { av('En tierra no: el paracaídas se usa volando', 0); return true; } const t = performance.now(); if (!this.tCaps || t - this.tCaps > 3500) { this.tCaps = t; av('¿Paracaídas? Tirá otra vez para confirmar'); g.audio?.aviso?.(); return true; } this.tCaps = 0; a.caps = .01; a.ctl.gas = 0; if (g.piloto) g.piloto = null; g.audio?.golpe?.(); g.sacud = 1; av('Paracaídas afuera. Perilla de motor en OFF y agarrate'); if (g.instruye) g.instruye('caps', 'Bien decidido. Motor en OFF, combustible en corte, cinturón ajustado y espalda contra el asiento.'); return true; }
      case 'com': [a.com.act, a.com.sby] = [a.com.sby ?? a.com.act, a.com.act]; clic(); return true;
      case 'carb': case 'cebador': case 'traba': case 'yugo': case 'mezcla': case 'obs': return true;
    } return false;
  }
  // F-15: dos tirones y el piloto sale con asiento y todo
  eyectar(av) { const g = this.g, a = g.a; if (g.eyec) return true; if (a.pre.seguros) { av('El asiento no sale: quedó puesto el seguro de tierra', 1); return true; } if (a.enSuelo && a.V < 3) { av('Detenido en tierra no hace falta: bajá por la escalera', 0); return true; } const t = performance.now(); if (!this.tCaps || t - this.tCaps > 3500) { this.tCaps = t; av('¿Eyectarte? Tirá otra vez para confirmar'); g.audio?.aviso?.(); return true; } this.tCaps = 0; g.eyectar(); return true; }
  vor(d) { const g = this.g, L = g.m.vores, i = L.findIndex(v => v.id === g.a.navId); g.a.navId = L[(i + d + L.length) % L.length].id; }
  rueda(id, d) {
    const g = this.g, a = g.a, s = a.sw; const k = d > 0 ? 1 : -1; switch (id) {
      case 'gas': a.ctl.gas = clamp(a.ctl.gas + k * .02, 0, 1); break; case 'mezcla': a.ctl.mezcla = clamp(a.ctl.mezcla + k * .03, 0, 1); break; case 'compensador': s.compensador = clamp(s.compensador - k * .025, -1, 1); break;
      case 'kollsman': a.inst.kollsman = clamp(a.inst.kollsman + k * .5, 950, 1050); break; case 'giro': a.giroErr += k * 1; break; case 'obs': s.obs = norm360((s.obs ?? 0) + k * 2); break; case 'flap': this.accion('flap', k > 0 ? 2 : 0); break;
      case 'com': { const i = FREC.indexOf(a.com.act); a.com.act = FREC[(i + k + FREC.length) % FREC.length]; break; } case 'navf': this.vor(k); break; case 'xpdr': s.xpdr = clamp(s.xpdr + k, 0, 2); break; case 'llave': this.accion('llave', k > 0 ? 2 : 0); break; default: return false;
    } if (id !== 'gas' && id !== 'mezcla') g.audio?.tic?.(); return true;
  }
  arrastrable(id) { return id === 'gas' || id === 'mezcla' || id === 'compensador' || id === 'obs' || id === 'kollsman'; }
  arrastrar(id, dx, dy) { const a = this.g.a; if (id === 'gas') a.ctl.gas = clamp(a.ctl.gas - dy * .006, 0, 1); else if (id === 'mezcla') a.ctl.mezcla = clamp(a.ctl.mezcla - dy * .006, 0, 1); else if (id === 'compensador') a.sw.compensador = clamp(a.sw.compensador + dy * .004, -1, 1); else if (id === 'obs') a.sw.obs = norm360((a.sw.obs ?? 0) + dx * .8); else if (id === 'kollsman') a.inst.kollsman = clamp(a.inst.kollsman + dx * .15, 950, 1050); }
  // ---------------------------------------------------- teclado y joystick en cada cuadro
  paso(dt) {
    const g = this.g, a = g.a, T = this.t, c = a.ctl, s = a.sw, au = g.auto; const op = g.op, k = (p, n) => (T[p] ? 1 : 0) - (T[n] ? 1 : 0);
    // potencia, mezcla, compensador, frenos
    if (!g.piloto) { c.gas = clamp(c.gas + k('KeyW', 'KeyS') * dt * .42 + k('PageUp', 'PageDown') * dt * .42, 0, 1); }
    c.mezcla = clamp(c.mezcla + k('Period', 'Comma') * dt * .45, 0, 1); s.compensador = clamp(s.compensador + k('KeyE', 'KeyQ') * dt * .13, -1, 1);
    if (a.def.jet) { if (T.KeyI && !this.iAnt) this.accion('arranque'); this.iAnt = T.KeyI; } else if (T.KeyI || this.arranque) { if (s.mag >= 3 || T.KeyI) s.mag = 4; } else if (s.mag === 4) s.mag = 3;
    if (g.piloto) return; if (T.KeyB && !this.bAnt && !a.enSuelo && a.def.aero.CDfreno) this.accion('aerofreno'); this.bAnt = T.KeyB; const fr = T.KeyB ? 1 : 0; let fI = fr, fD = fr, ex = k('ArrowRight', 'ArrowLeft'), ey = k('ArrowDown', 'ArrowUp'), er = k('KeyD', 'KeyA') || k('KeyX', 'KeyZ'), joy = false;
    // joystick
    const J = this.joy(); if (J) { if (Math.abs(J.x) + Math.abs(J.y) > .02) { ex = J.x; ey = J.y; joy = true; } if (Math.abs(J.r) > .03) er = J.r; if (J.gas !== null) { if (this.jg === undefined || Math.abs(J.gas - this.jg) > .01) { c.gas = J.gas; this.jg = J.gas; } } if (J.dg) c.gas = clamp(c.gas + J.dg * dt * .5, 0, 1); fI = Math.max(fI, J.f); fD = Math.max(fD, J.f); }
    if (g.yugoMouse && !joy) { ex = clamp(this.m.x * 1.5, -1, 1); ey = clamp(this.m.y * 1.5, -1, 1); joy = true; }
    c.frenoI = tender(c.frenoI, fI, 8, dt); c.frenoD = tender(c.frenoD, fD, 8, dt);
    const esc = op.nivel === 'escuela'; a.ayudaPedal = esc; const ias = a.inst.ias, v = a.def.id === 'f15' ? 1.6 : a.def.jet ? 1.15 : clamp(70 / Math.max(45, ias), .45, 1.3);
    // pedales
    if (esc && a.enSuelo && !er && a.V > 6 && !a.pre.calzos) { if (this.obj.rum === null) this.obj.rum = a.rumbo; if (Math.abs(angDif(this.obj.rum, a.rumbo)) > 12) this.obj.rum = a.rumbo; er = clamp(angDif(this.obj.rum, a.rumbo) * .09 - a.rr / RAD * .035, -1, 1); this.eje.r = tender(this.eje.r, er, 9, dt); } else { this.obj.rum = null; const kk = a.enSuelo ? clamp(9 / Math.max(6, a.V), .30, 1) : .7; this.eje.r = tender(this.eje.r, er * (Math.abs(er) > .99 && a.enSuelo && a.V < 3 ? 1 : kk) - (esc && a.enSuelo ? clamp(a.rr / RAD * .012, -.3, .3) : 0), er ? 3.2 : 5, dt); if (J?.r) this.eje.r = J.r; } c.rud = clamp(this.eje.r, -1, 1);
    // volante
    if (esc && !a.enSuelo && a.agl > 1.2 && !joy) { // ayuda: las flechas piden actitud y el instructor la sostiene
      const o = this.obj; if (o.cab === null) { o.cab = clamp(a.cabeceo, -8, 12); o.alb = a.alabeo; au.iP = c.ele; au.iB = 0; } o.cab = clamp(o.cab + ey * dt * 7.5, -14, 17); if (ex) o.alb = clamp(o.alb + ex * dt * 24, -35, 35); else if (Math.abs(o.alb) < 8) o.alb = tender(o.alb, 0, 1.6, dt); const rd = c.rud; au.cabecear(o.cab, dt); au.alabear(o.alb, dt); c.rud = clamp(c.rud + (er ? rd - c.rud : 0), -1, 1); this.eje.x = c.ail; this.eje.y = c.ele;
      if (a.perdida > .35 && o.cab > a.cabeceo) o.cab = a.cabeceo; return;
    }
    this.obj.cab = null; const vel = joy ? 14 : ex || ey ? 2.4 : 4.5, ky = joy ? 1 : a.enSuelo ? (ias < 25 ? 1 : .55) : .42 * v, kx = joy ? 1 : a.enSuelo ? 1 : .55 * v; this.eje.x = tender(this.eje.x, ex * kx, vel * 1.4, dt); this.eje.y = tender(this.eje.y, ey * ky, vel, dt); c.ail = clamp(this.eje.x, -1, 1); c.ele = clamp(this.eje.y, -1, 1); if (a.enSuelo && ias < 20 && !joy) { if (ex) c.ail = tender(c.ail, ex, 6, dt); }
  }
  joy() { let p = null; try { for (const q of navigator.getGamepads?.() ?? []) if (q?.connected && q.axes.length >= 2) { p = q; break; } } catch { return null; } if (!p) return null; const z = v => Math.abs(v) < .06 ? 0 : (v - Math.sign(v) * .06) / .94, op = this.g.op; const std = p.mapping === 'standard', o = { x: z(p.axes[0]), y: z(p.axes[1]), r: 0, gas: null, dg: 0, f: 0, id: p.id }; if (std) { o.r = z(p.axes[2] ?? 0); o.dg = (p.buttons[7]?.value ?? 0) - (p.buttons[6]?.value ?? 0); o.f = p.buttons[0]?.value ?? 0; } else { const e = +op.ejeGas, r = +op.ejeTimon; if (e >= 0 && p.axes[e] !== undefined) o.gas = clamp((op.invGas ? p.axes[e] + 1 : 1 - p.axes[e]) / 2, 0, 1); if (r >= 0 && p.axes[r] !== undefined) o.r = z(p.axes[r]); o.f = p.buttons[0]?.value ?? 0; } o.x = Math.sign(o.x) * Math.abs(o.x) ** 1.4; o.y = Math.sign(o.y) * Math.abs(o.y) ** 1.4; return o; }
  // ---------------------------------------------------- el instructor hace el renglon por vos
  resolver(l, x) {
    const g = this.g, a = g.a, s = a.sw, S = g.s, c = a.ctl, asegurar = l.id === 'asegurar', des = l.id === 'despues'; const q = this.cola ??= []; const mover = (o, e, v, t = 1.2) => q.push([o, e, v, t]);
    if (x.m && !['llave', 'gas'].includes(x.c)) { if (/POR RADIO/.test(x.r)) { const O = g.radio.opciones(); let k = l.id === 'llegada' ? O.findIndex(o => /^Llamar/.test(o.t)) : -1; if (k < 0) k = O.findIndex(o => !o.no); if (k >= 0) g.radio.elegir(k); if (S.voló || !/rodaje|despegar/i.test(x.t)) x.hecho = true; return; } if (x.c === 'mezcla') mover(c, 'mezcla', .8); x.hecho = true; g.confirmo(x); return; }
    if (a.def.jet && resolverJet(this, l, x, mover)) return true;
    switch (x.c) {
      case 'cinturones': s.cinturones = true; break; case 'traba': a.pre.traba = asegurar; break; case 'selector': s.selector = a.def.id === 'c152' ? 1 : 2; break; case 'avionica': s.avionica = false; if (asegurar) s.xpdr = 0; break; case 'com': s.avionica = true; break; case 'frenoMano': s.frenoMano = x.r === 'PUESTO'; break;
      case 'mezcla': mover(c, 'mezcla', /CORT/.test(x.r) ? 0 : /EMPO/.test(x.r) ? .8 : 1); break; case 'carb': if (/CAÍDA/.test(x.r)) { s.carb = true; g.luego(2.5, () => { s.carb = false; }); } else s.carb = x.r === 'CALIENTE'; break;
      case 'bat': s.bat = s.alt = !asegurar; if (asegurar) for (const n of TOGLES) s[n] = false; break; case 'baliza': s.baliza = true; break; case 'nav': s.nav = true; break; case 'aterrizaje': s.aterrizaje = true; break; case 'estrobo': if (des) s.estrobo = s.aterrizaje = false; else { s.estrobo = true; s.xpdr = 2; } break;
      case 'cebador': if (!S.bombeos && a.motor.cht < 40) { s.cebadorTrabado = false; for (let i = 0; i < 3; i++) g.luego(.5 + i * .7, () => { this.accion('cebador'); }); } g.luego(2.8, () => { s.cebadorTrabado = true; }); break;
      case 'gas': { if (/PULG/.test(x.r)) mover(c, 'gas', .11); else if (/FONDO/.test(x.r)) mover(c, 'gas', 1, 2.5); else this.rpmObj = [+(x.r.match(/\d{4}/)?.[0] ?? 2350), 12]; break; }
      case 'llave': if (/START/.test(x.r)) { s.mag = 3; this.arranque = 'inst'; g.luego(9, () => { if (this.arranque === 'inst') this.arranque = null; }); } else if (/OFF/.test(x.r)) s.mag = 0; else { s.mag = 2; g.luego(2, () => { s.mag = 3; }); g.luego(4, () => { s.mag = 1; }); g.luego(6, () => { s.mag = 3; }); } break;
      case 'flap': s.flapSel = l.id === 'aterrizaje' ? Math.min(2, s.flapSel + 1) : 0; break; case 'xpdr': s.xpdr = 1; break; case 'kollsman': a.inst.kollsman = g.m.atm.qnh; break; case 'giro': a.giroErr = 0; a.inst.kollsman = g.m.atm.qnh; break; case 'puertas': s.puertas = true; break; case 'compensador': mover(s, 'compensador', 0); break;
      default: if (/LIBRES/.test(x.r)) { S.comandos = true; this.prueba = 4; } else if (/PROBADOS/.test(x.r)) S.frenos = true; else return false;
    } g.audio?.clic?.(); return true;
  }
  animar(dt) { const a = this.g.a; if (this.cola?.length) this.cola = this.cola.filter(m => { const [o, e, v, t] = m, d = dt / t; o[e] = o[e] < v ? Math.min(v, o[e] + d) : Math.max(v, o[e] - d); return Math.abs(o[e] - v) > 1e-4; });
    if (this.rpmObj) { this.rpmObj[1] -= dt; const e = this.rpmObj[0] - a.motor.rpm; a.ctl.gas = clamp(a.ctl.gas + clamp(e * .0004, -.35, .35) * dt * 1.4, 0, 1); if (this.rpmObj[1] < 0 || this.t.KeyW || this.t.KeyS) this.rpmObj = null; }
    if (this.arranque === 'inst') { a.sw.mag = 4; if (a.motor.anda) { this.arranque = null; a.sw.mag = 3; } }
    if (this.prueba > 0) { this.prueba -= dt; const w = (4 - this.prueba) * Math.PI; a.ctl.ail = Math.sin(w); a.ctl.ele = Math.sin(w * .5); a.ctl.rud = Math.cos(w) * Math.min(1, this.prueba); } }
}
