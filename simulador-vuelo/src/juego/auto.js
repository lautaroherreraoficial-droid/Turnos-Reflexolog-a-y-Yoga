// Piloto automatico: mantiene rumbo, altura y velocidad. Se usa como ayuda de crucero y para probar el avion de punta a punta.
import { clamp, angDif, norm360, RAD, tender } from '../fisica/util.js';
export class Auto {
  constructor(a) { this.a = a; this.on = false; this.iP = 0; this.iV = 0; this.iB = 0; this.rumbo = 0; this.alt = 1500; this.vel = null; this.modo = 'nivel'; this.pitch = 0; }
  activar(rumbo, alt) { this.on = true; this.rumbo = rumbo; this.alt = alt; this.iP = this.a.ctl.ele; this.iV = 0; this.pitch = this.a.cabeceo; }
  // cabeceo deseado (grados) -> profundor
  cabecear(p, dt) { const a = this.a, e = p - a.cabeceo, q = a.qq / RAD, J = a.def.j?.au, k = J ? clamp(J.v / Math.max(60, a.inst.ias), J.e[0], J.e[1]) * J.e[2] : clamp(70 / Math.max(35, a.inst.ias), .5, 1.6); this.iP = clamp(this.iP + e * dt * .05 * k, -.8, .8); a.ctl.ele = clamp(e * .055 * k - q * .030 * k + this.iP, -1, 1); }
  alabear(b, dt) { const a = this.a, J = a.def.j?.au, k = J ? clamp(J.v / Math.max(60, a.inst.ias), J.a[0], J.a[1]) * J.a[2] : clamp(75 / Math.max(35, a.inst.ias), .5, 1.8), e = b - a.alabeo; this.iB = clamp(this.iB + e * dt * .004, -.2, .2); a.ctl.ail = clamp(e * .022 * k - a.p / RAD * .012 * k + this.iB, -1, 1);
    // pedales: coordina el viraje y amortigua la guinada (sin esto la cola va y viene con viento)
    const rc = 9.81 / Math.max(25, a.V) * Math.sin(a.alabeo * RAD); a.ctl.rud = clamp(tender(a.ctl.rud, clamp(a.beta / RAD * .03 - (a.rr - rc) / RAD * .05, -.5, .5), 8, dt), -1, 1); }
  virar(r, dt, max = 20) { this.alabear(clamp(angDif(r, this.a.rumbo) * 1.1, -max, max), dt); }
  // altura por cabeceo (limita segun velocidad)
  altura(alt, dt, vsMax = 700) { this.vs(clamp((alt - this.a.pos.y / .3048) * 4, -vsMax, vsMax), dt); }
  vs(vsT, dt) { const a = this.a, vs = this.vsF = tender(this.vsF ?? a.inst.vsi, a.vel.y / .00508, 3, dt), e = clamp(vsT - vs, -500, 500); const J = a.def.j, kv = a.def.id === 'f15' ? clamp(230 / Math.max(120, a.inst.ias), .4, 1.4) : 1, tp = a.def.id === 'f15' ? 14 : 8; this.pI = clamp((this.pI ?? a.cabeceo) + e * dt * .0012 * kv, -8, tp); this.pitch += clamp(clamp(this.pI + e * .0032 * kv, -9, tp + 1) - this.pitch, -3 * dt, 3 * dt); const vmin = J ? J.vmin[a.sup.flap > 20 ? 2 : a.sup.flap > 2 ? 1 : 0] : a.sup.flap > 2 || a.ctl.gas < .3 ? a.def.V.vs0 + 14 : a.def.V.vy - 8; if (a.inst.ias < vmin) this.pitch = Math.min(this.pitch, a.cabeceo - (vmin - a.inst.ias) * .35); this.cabecear(this.pitch, dt); }
  // velocidad por cabeceo (ascenso)
  velocidad(v, dt) { const a = this.a, d = (a.inst.ias - (this.vA ?? a.inst.ias)) / Math.max(dt, .001); this.vA = a.inst.ias; this.dV = tender(this.dV ?? 0, d, 2, dt); this.pitch = clamp(this.pitch + ((a.inst.ias - v) * (a.def.jet ? .055 : .10) + this.dV * .55) * dt, -8, a.def.id === 'f15' ? 38 : a.def.jet ? 16 : 13); this.cabecear(this.pitch, dt); }
  potencia(v, dt) { const a = this.a; if (a.def.jet) { const d = (a.inst.ias - (this.vB ?? a.inst.ias)) / Math.max(dt, .001); this.vB = a.inst.ias; this.dB = tender(this.dB ?? 0, d, 1.2, dt); const er = v - a.inst.ias, { iV, max } = a.def.j.au, f = a.def.id === 'f15' ? .5 : 1; this.iV = Math.abs(er) > 9 / f ? tender(this.iV, iV, 1, dt) : clamp(this.iV + er * dt * .004 * f, a.def.id === 'f15' ? .08 : .2, max); a.ctl.gas = tender(a.ctl.gas, clamp(this.iV + (v - a.inst.ias) * .022 * f - this.dB * .10 * f, 0, max), 2.5, dt); return; } this.iV = clamp(this.iV + (v - a.inst.ias) * dt * .012, 0, 1); a.ctl.gas = clamp(this.iV + (v - a.inst.ias) * .03, 0, 1); }
  paso(dt) { if (!this.on) return; this.virar(this.rumbo, dt); this.altura(this.alt, dt); }
}
