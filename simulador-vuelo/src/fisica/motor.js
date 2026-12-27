// Motor Lycoming de aspiracion normal + helice de paso fijo + arranque, magnetos, mezcla, cebador, aire caliente.
import { clamp, tabla, tender, suave } from './util.js';
export class Motor {
  constructor(def, r) {
    this.d = def; this.m = def.motor; this.h = def.helice; this.r = r;
    this.w = 0; this.ang = 0; this.anda = false; this.empuje = 0; this.torque = 0; this.potencia = 0;
    this.cebado = 0; this.ahogado = 0; this.hielo = 0; this.tAceite = 18; this.pAceite = 0; this.cht = 18;
    this.flujo = 0; this.arrancando = false; this.toses = 0; this.fallaBujia = 0; this.tMarcha = 0; this.egt = 0; this.phi = 0;
    const wn = this.m.rpm * Math.PI / 30; this.Qn = this.m.hp * 745.7 / wn; this.aceite = this.m.aceiteMax;
  }
  get rpm() { return this.w * 30 / Math.PI; }
  // e: {thr,mix,carb,mag(0 off,1 R,2 L,3 both),arranque(bool con tension),comb(bool),V,atm,humedad,cebar}
  paso(dt, e) {
    const m = this.m, rpm = this.rpm, D = this.h.D, n = this.w / (2 * Math.PI), rho = e.atm.rho, sig = e.atm.sigma;
    // --- helice
    const J = n > 0.8 ? clamp(e.V / (n * D), 0, 1.6) : (e.V > 5 ? 1.6 : 0), nn = Math.max(n, 0.8);
    const ct = tabla(this.h.CT, J), cp = tabla(this.h.CP, J);
    this.empuje = ct * rho * nn * nn * D ** 4 * (n < 1 ? n : 1); let Qh = cp * rho * nn * nn * D ** 5 / (2 * Math.PI) * (n < 1 ? n : 1);
    if (n < 1 && e.V > 20) { Qh = -0.02 * rho * e.V * e.V; this.empuje = -0.12 * rho * e.V * e.V * 0.5; }
    // --- mezcla: relacion aire/combustible (phi=1 estequiometrica)
    const mix = e.comb && e.mix > 0.06 ? 0.28 + 1.02 * e.mix : 0;
    const phi = this.phi = mix / Math.pow(sig, 0.55) * (e.carb ? 1.07 : 1);
    const kMix = tabla([[0, 0], [.5, 0], [.6, .45], [.72, .86], [.85, .97], [1, 1], [1.2, 1], [1.4, .94], [1.65, .8], [2, .3], [2.3, 0]], phi);
    // --- encendido
    const mags = e.mag === 3 ? 1 : e.mag > 0 ? 0.93 - 0.02 * (e.mag === 1) - this.fallaBujia * 0.1 : 0;
    // --- hielo de carburador
    const T = e.atm.T - 273.15, riesgo = e.humedad > .6 && T > -4 && T < 24 ? (e.humedad - .6) * 2.2 * (1 - e.thr * .85) : 0;
    this.hielo = clamp(this.hielo + dt * ((this.anda ? riesgo : 0) * 0.0045 - (e.carb ? 0.035 : 0.0004)), 0, 1);
    const mapa = (m.ralenti + (1 - m.ralenti) * Math.pow(e.thr, 0.85)) * (1 - 0.62 * this.hielo) * (e.carb ? 0.945 : 1);
    // --- arranque
    this.cebado = Math.max(0, this.cebado - dt * 0.012 - (this.anda ? dt * .4 : 0)); this.ahogado = Math.max(0, this.ahogado - dt * 0.02 * (1 + 3 * e.thr) - (this.anda ? 1 : 0));
    const frio = clamp((40 - this.cht) / 25, 0, 1), giro = this.m.fric * this.Qn * (0.85 + 0.35 * frio);
    let Q = 0; this.arrancando = false;
    if (e.arranque && rpm < 420) { this.arrancando = true; Q += clamp(190 * (1 - rpm / 290), 0, 190) * e.fuerzaArr; }
    if (!this.anda) {
      if (rpm > 55 && kMix > .4 && mags > 0) {
        const ceb = this.cebado, ideal = 1 - frio * clamp(1 - ceb / 2, 0, .93), ahog = clamp(1 - this.ahogado, 0.02, 1), gas = suave(0, .06, e.thr) * .7 + .3 - suave(.35, .9, e.thr) * .6;
        if (this.r() < dt * 1.7 * ideal * ahog * gas) { this.anda = true; this.tMarcha = 0; this.w = Math.max(this.w, 45); }
        else if (this.r() < dt * 2.2) { this.toses = 0.12; this.w += 4; }
      }
    } else if (kMix <= 0.02 || mags === 0 || rpm < 260) this.anda = false;
    this.toses = Math.max(0, this.toses - dt);
    const vueltas = clamp(rpm / m.rpm, 0, 1.3), Qf = giro * (0.62 + 0.38 * vueltas);
    let Qi = 0;
    if (this.anda) {
      this.tMarcha += dt;
      const curva = 1 - 0.10 * (vueltas - 0.85) ** 2 * 4; // leve caida lejos del regimen optimo
      Qi = (this.Qn + this.m.fric * this.Qn) * mapa * kMix * mags * sig * curva * clamp(this.tMarcha * 1.2, .55, 1);
      if (kMix < .8 && this.r() < dt * 6) Qi *= .3;
    }
    Q += Qi; const Qfr = rpm > 1 ? Qf : 0;
    let dw = (Q - Qfr - Qh) / (this.h.I + 0.25);
    const w0 = this.w; this.w = Math.max(0, this.w + dw * dt);
    if (!this.anda && !this.arrancando && this.w < 9 && e.V < 28) this.w = 0;
    this.ang = (this.ang + this.w * dt) % (2 * Math.PI);
    this.torque = Q - Qfr; this.potencia = Math.max(0, this.torque * w0); this.potPct = this.potencia / (m.hp * 745.7);
    const Pind = Qi * w0; this.flujo = this.anda ? (Pind / 1000 * m.bsfc * clamp(phi, .6, 1.6) / 1.12 + 1.2) : 0; // litros/h
    // --- temperaturas y presion de aceite
    const calor = this.anda ? 38 + 62 * clamp(this.potPct, 0, 1.1) + (phi < 1 ? 6 : 0) - e.V * .28 : 0;
    this.cht = tender(this.cht, T + calor * 1.9, 0.012, dt); this.tAceite = tender(this.tAceite, T + calor * .78 + (this.aceite < m.aceiteMin ? 25 : 0), 0.0042, dt);
    this.egt = tender(this.egt, this.anda ? 620 + 180 * this.potPct - Math.abs(phi - 1.02) * 380 : T, .6, dt);
    const pObj = rpm < 40 ? 0 : clamp(28 + rpm / 38 - (this.tAceite - 60) * .22, 8, 98) * suave(m.aceiteMin - 2.5, m.aceiteMin - .5, this.aceite);
    this.pAceite = tender(this.pAceite, pObj, .7, dt);
  }
  bombearCebador() { this.cebado = Math.min(6, this.cebado + 1); if (this.cebado > 4.5 || this.cht > 45) this.ahogado += .5; }
}
