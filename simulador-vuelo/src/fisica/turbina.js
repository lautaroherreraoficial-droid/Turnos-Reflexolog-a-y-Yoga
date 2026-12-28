// Turbofan chico con FADEC (tipo Williams FJ33): N1, N2, ITT, arranque automatico y empuje segun altura y Mach.
// Mismas propiedades que Motor para que el resto del juego no tenga que preguntar que motor es.
import { clamp, tender, suave, tabla } from './util.js';
export class Turbina {
  constructor(def, r) {
    this.d = def; this.m = def.motor; this.r = r; this.jet = true;
    this.n1 = 0; this.n2 = 0; this.itt = 18; this.anda = false; this.sec = 0; this.tSec = 0; this.fallo = '';
    this.empuje = 0; this.torque = 0; this.potencia = 0; this.potPct = 0; this.ang = 0; this.flujo = 0; this.arrancando = false; this.toses = 0; this.tMarcha = 0;
    this.cebado = this.ahogado = this.hielo = 0; this.tAceite = this.cht = this.egt = 18; this.pAceite = 0; this.phi = 1; this.aceite = this.m.aceiteMax;
  }
  // regimen equivalente: solo para lo que el juego comparte con el motor a piston
  get rpm() { return this.n1 * 30; }
  get w() { return this.n1 * Math.PI; }
  set w(v) { this.n1 = v / Math.PI; if (v < 5) this.n2 = Math.min(this.n2, this.n1 * 2); }
  // deja el motor en marcha y estabilizado
  listo(gas = 0) { this.n1 = this.m.ralenti + (this.m.n1Max - this.m.ralenti) * gas; this.n2 = 58 + 40 * gas; this.anda = true; this.sec = 0; this.tMarcha = 300; this.itt = 520; this.tAceite = 62; this.pAceite = 48; this.fallo = ''; }
  // boton ENGINE START: el FADEC hace toda la secuencia solo
  pulsar(e) { if (this.anda || this.sec) return false; if (!e.run || !e.volt) return false; this.sec = 1; this.tSec = 0; this.fallo = ''; return true; }
  cortar() { this.sec = 0; }
  paso(dt, e) {
    const m = this.m, sig = e.atm.sigma, M = e.V / Math.sqrt(1.4 * 287.05 * e.atm.T), T = e.atm.T - 273.15, run = e.mag > 0; this.arrancando = false;
    if (this.sec) {
      this.tSec += dt; if (!run || !e.fuerzaArr) { this.sec = 0; this.fallo = 'cortado'; }
      if (this.sec === 1) { this.arrancando = true; this.n2 += dt * (this.n2 < 12 ? 4.2 : 2.2) * e.fuerzaArr; if (this.n2 > 14) { if (e.comb && !e.tapado) { this.sec = 2; } else if (this.tSec > 14) { this.sec = 0; this.fallo = e.comb ? 'toma' : 'combustible'; } } }
      else if (this.sec === 2) { this.arrancando = this.n2 < 45; this.n2 += dt * (2.2 + suave(16, 40, this.n2) * 3.2) * (.6 + .4 * e.fuerzaArr); if (this.n2 >= 57.5) { this.sec = 0; this.anda = true; this.tMarcha = 0; } if (!e.comb) { this.sec = 0; this.fallo = 'combustible'; } }
    }
    if (this.anda && (!run || !e.comb)) { this.anda = false; this.itt = Math.min(this.itt, 500); }
    const prende = this.anda || this.sec === 2, molino = clamp(e.V * .16, 0, 24);
    if (this.anda) {
      this.tMarcha += dt; const obj = m.ralenti + (m.n1Max - m.ralenti) * clamp(e.thr, 0, 1), x = Math.max(0, this.n1 - m.ralenti);
      const v = clamp((obj - this.n1) * 1.6, -(6 + x * .22), 5 + x * .25); this.n1 += v * dt; this.n2 = tender(this.n2, 58 + 40 * (this.n1 - m.ralenti) / (m.n1Max - m.ralenti), 1.6, dt);
    } else if (this.sec) this.n1 = tender(this.n1, Math.max(molino, suave(18, 58, this.n2) * m.ralenti), 1.5, dt);
    else { this.n1 = tender(this.n1, molino, .16, dt); this.n2 = tender(this.n2, molino * .6, .2, dt); if (this.n1 < .4 && e.V < 5) this.n1 = 0; if (this.n2 < .4) this.n2 = 0; }
    // empuje: abajo manda el limite de regimen, arriba manda el aire que queda
    const k = Math.pow(clamp(this.n1, 0, 101) / 100, 2.4), disp = Math.min(1 - M, 1.25 * Math.pow(sig, .75) * (1 - .9 * M + .9 * M * M));
    this.empuje = this.anda ? m.empuje * k * disp : this.sec ? m.empuje * k * .6 : -.5 * e.atm.rho * e.V * e.V * .035;
    this.potPct = this.anda ? k : 0; this.potencia = Math.max(0, this.empuje * e.V); this.ang = (this.ang + this.n1 * 3.4 * dt) % 6.28318;
    const lbf = Math.max(0, this.empuje) / 4.448; this.flujo = this.anda ? (130 * (.35 + .65 * sig) + .44 * lbf * (1 + .85 * M)) * .45359 / .80 : this.sec === 2 ? 60 : 0; // litros/h
    const ob = this.anda ? 480 + 340 * Math.pow(k, .7) + (15 - T) * -.8 : this.sec === 2 ? 700 : T; this.itt = tender(this.itt, ob, this.anda ? .9 : this.sec ? .22 : .035, dt); this.egt = this.itt; this.cht = this.itt * .3;
    this.tAceite = tender(this.tAceite, prende ? 58 + 34 * k : T, .02, dt); this.pAceite = tender(this.pAceite, tabla([[0, 0], [8, 2], [30, 28], [58, 45], [100, 68]], this.n2), 1.4, dt); this.toses = 0;
  }
  bombearCebador() {}
}
