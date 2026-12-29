// Turbofan con FADEC: N1, N2, ITT, arranque automatico y empuje segun altura y Mach. Sirve para el FJ33 y el FJ44, y con posquemador para el F100.
// Mismas propiedades que Motor para que el resto del juego no tenga que preguntar que motor es.
import { clamp, tender, suave, tabla } from './util.js';
export class Turbina {
  constructor(def, r) {
    this.d = def; this.m = def.motor; this.r = r; this.jet = true;
    this.n1 = 0; this.n2 = 0; this.itt = 18; this.anda = false; this.sec = 0; this.tSec = 0; this.fallo = '';
    this.empuje = 0; this.torque = 0; this.potencia = 0; this.potPct = 0; this.ang = 0; this.flujo = 0; this.arrancando = false; this.toses = 0; this.tMarcha = 0;
    this.cebado = this.ahogado = this.hielo = 0; this.tAceite = this.cht = this.egt = 18; this.pAceite = 0; this.phi = 1; this.aceite = this.m.aceiteMax; this.pc = 0; // pc: posquemador 0..1
  }
  // regimen equivalente: solo para lo que el juego comparte con el motor a piston
  get rpm() { return this.n1 * 30; }
  get w() { return this.n1 * Math.PI; }
  set w(v) { this.n1 = v / Math.PI; if (v < 5) this.n2 = Math.min(this.n2, this.n1 * 2); }
  // deja el motor en marcha y estabilizado
  listo(gas = 0) { const m = this.m, [n0, n9] = m.n2 ?? [58, 98]; gas = Math.min(1, gas / (m.mil ?? 1)); this.n1 = m.ralenti + (m.n1Max - m.ralenti) * gas; this.n2 = n0 + (n9 - n0) * gas; this.pc = 0; this.anda = true; this.sec = 0; this.tMarcha = 300; this.itt = 520; this.tAceite = 62; this.pAceite = 48; this.fallo = ''; }
  // boton ENGINE START: el FADEC hace toda la secuencia solo
  pulsar(e) { if (this.anda || this.sec) return false; if (!e.run || !e.volt) return false; this.sec = 1; this.tSec = 0; this.fallo = ''; return true; }
  cortar() { this.sec = 0; }
  paso(dt, e) {
    const m = this.m, sig = e.atm.sigma, M = e.V / Math.sqrt(1.4 * 287.05 * e.atm.T), T = e.atm.T - 273.15, run = e.mag > 0, [n20, n29] = m.n2 ?? [58, 98], mil = m.mil ?? 1, ag = m.agil ?? 1; this.arrancando = false;
    if (this.sec) {
      this.tSec += dt; if (!run || !e.fuerzaArr) { this.sec = 0; this.fallo = 'cortado'; }
      if (this.sec === 1) { this.arrancando = true; this.n2 += dt * (this.n2 < 12 ? 4.2 : 2.2) * e.fuerzaArr; if (this.n2 > 14) { if (e.comb && !e.tapado) { this.sec = 2; } else if (this.tSec > 14) { this.sec = 0; this.fallo = e.comb ? 'toma' : 'combustible'; } } }
      else if (this.sec === 2) { this.arrancando = this.n2 < 45; this.n2 += dt * (2.2 + suave(16, 40, this.n2) * 3.2) * (.6 + .4 * e.fuerzaArr); if (this.n2 >= n20 - .5) { this.sec = 0; this.anda = true; this.tMarcha = 0; } if (!e.comb) { this.sec = 0; this.fallo = 'combustible'; } }
    }
    if (this.anda && (!run || !e.comb)) { this.anda = false; this.itt = Math.min(this.itt, 500); }
    const prende = this.anda || this.sec === 2, molino = clamp(e.V * .16, 0, 24);
    if (this.anda) {
      this.tMarcha += dt; const obj = m.ralenti + (m.n1Max - m.ralenti) * clamp(e.thr / mil, 0, 1), x = Math.max(0, this.n1 - m.ralenti);
      const v = clamp((obj - this.n1) * 1.6, -(6 + x * .22) * ag, (5 + x * .25) * ag); this.n1 += v * dt; this.n2 = tender(this.n2, n20 + (n29 - n20) * (this.n1 - m.ralenti) / (m.n1Max - m.ralenti), 1.6, dt);
      // posquemador: enciende en cinco etapas, solo con el motor casi a pleno
      if (m.pc) { const p = e.thr > mil + .02 && this.n1 > m.n1Max - 9 ? Math.ceil(clamp((e.thr - mil) / (1 - mil), 0, 1) * 5) / 5 : 0; this.pc = tender(this.pc, p, p > this.pc ? 2.2 : 5, dt); if (this.pc < .004) this.pc = 0; }
    } else if (this.sec) this.n1 = tender(this.n1, Math.max(molino, suave(18, n20, this.n2) * m.ralenti), 1.5, dt);
    else { this.n1 = tender(this.n1, molino, .16, dt); this.n2 = tender(this.n2, molino * .6, .2, dt); if (this.n1 < .4 && e.V < 5) this.n1 = 0; if (this.n2 < .4) this.n2 = 0; }
    // empuje: abajo manda el limite de regimen, arriba manda el aire que queda
    const k = Math.pow(clamp(this.n1, 0, 101) / 100, 2.4), disp = m.pc ? Math.pow(sig, .72) * (1 - .28 * M + .28 * M * M) : Math.min(1 - (m.ram ?? 1) * M, (m.alto ?? 1.25) * Math.pow(sig, m.expo ?? .75) * (1 - .9 * M + .9 * M * M));
    if (!this.anda) this.pc = 0; const conPc = this.pc ? m.pc * k * Math.pow(sig, .72) * Math.min(2.35, 1 - .1 * M + .37 * M * M) : 0; this.empuje = this.anda ? m.empuje * k * disp * (1 - this.pc) + conPc * this.pc : this.sec ? m.empuje * k * .6 : -.5 * e.atm.rho * e.V * e.V * (m.molino ?? .035);
    this.potPct = this.anda ? k : 0; this.potencia = Math.max(0, this.empuje * e.V); this.ang = (this.ang + this.n1 * 3.4 * dt) % 6.28318;
    const lbf = Math.max(0, this.empuje) / 4.448, [f0, f1, f2] = m.ff ?? [130, .44, 0]; this.flujo = this.anda ? (f0 * (.35 + .65 * sig) + (f1 + ((f2 ?? 0) - f1) * this.pc) * lbf * (1 + (m.pc ? .2 : .85) * M)) * .45359 / .80 : this.sec === 2 ? 60 : 0; // litros/h
    const ob = this.anda ? (m.itt?.[0] ?? 480) + (m.itt?.[1] ?? 340) * Math.pow(k, .7) + (15 - T) * -.8 : this.sec === 2 ? 700 : T; this.itt = tender(this.itt, ob, this.anda ? .9 : this.sec ? .22 : .035, dt); this.egt = this.itt; this.cht = this.itt * .3;
    this.tAceite = tender(this.tAceite, prende ? 58 + 34 * k : T, .02, dt); this.pAceite = tender(this.pAceite, tabla([[0, 0], [8, 2], [30, 28], [58, 45], [100, 68]], this.n2), 1.4, dt); this.toses = 0;
  }
  bombearCebador() {}
}
// Dos motores vistos como uno: suma empujes y consumos. asim es la diferencia (izquierdo menos derecho), que hace guiñar si falla uno.
export class Bimotor {
  constructor(def, r) { this.d = def; this.m = def.motor; this.M = [new Turbina(def, r), new Turbina(def, r)]; this.jet = true; this.bi = true; this.toses = this.torque = 0; this.asim = 0; }
  get I() { return this.M[0]; }
  get D() { return this.M[1]; }
  may(k) { return Math.max(this.M[0][k], this.M[1][k]); }
  get anda() { return this.M[0].anda || this.M[1].anda; }
  set anda(v) { for (const q of this.M) q.anda = v; }
  get ambos() { return this.M[0].anda && this.M[1].anda; }
  get sec() { return this.may('sec'); }
  get arrancando() { return this.M[0].arrancando || this.M[1].arrancando; }
  get rpm() { return this.may('n1') * 30; }
  get w() { return this.may('n1') * Math.PI; }
  set w(v) { const k = this.w > 1 ? v / this.w : 0; for (const q of this.M) q.w = q.w * k; }
  get n1() { return (this.M[0].n1 + this.M[1].n1) / 2; }
  set n1(v) { for (const q of this.M) q.n1 = v; }
  get n2() { return (this.M[0].n2 + this.M[1].n2) / 2; }
  set n2(v) { for (const q of this.M) q.n2 = v; }
  get itt() { return this.may('itt'); }
  set itt(v) { for (const q of this.M) q.itt = v; }
  get pc() { return (this.M[0].pc + this.M[1].pc) / 2; }
  get potPct() { return (this.M[0].potPct + this.M[1].potPct) / 2; }
  get empuje() { return this.M[0].empuje + this.M[1].empuje; }
  get flujo() { return this.M[0].flujo + this.M[1].flujo; }
  get tMarcha() { return Math.max(...this.M.map(q => q.anda ? q.tMarcha : 0)); }
  set tMarcha(v) { for (const q of this.M) q.tMarcha = v; }
  // la peor presion entre los que estan en marcha
  get pAceite() { const L = this.M.filter(q => q.anda); return L.length ? Math.min(...L.map(q => q.pAceite)) : this.may('pAceite'); }
  set pAceite(v) { for (const q of this.M) q.pAceite = v; }
  get tAceite() { return this.may('tAceite'); }
  set tAceite(v) { for (const q of this.M) q.tAceite = v; }
  get cht() { return this.may('cht'); }
  set cht(v) { for (const q of this.M) q.cht = v; }
  get aceite() { return Math.min(this.M[0].aceite, this.M[1].aceite); }
  set aceite(v) { for (const q of this.M) q.aceite = Math.max(q.aceite, v); }
  listo(gas) { for (const q of this.M) q.listo(gas); }
  pulsar(e, i) { return this.M[i].pulsar({ run: e.run, volt: e.volt }); }
  paso(dt, e) { this.M[0].paso(dt, { ...e, mag: e.magI ? 3 : 0 }); this.M[1].paso(dt, { ...e, mag: e.magD ? 3 : 0 }); this.asim = this.M[0].empuje - this.M[1].empuje; }
  bombearCebador() {}
}
