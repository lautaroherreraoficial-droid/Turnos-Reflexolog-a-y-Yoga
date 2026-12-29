// Modelo de vuelo de 6 grados de libertad. Ejes del modelo 3D: X derecha, Y arriba, Z atras.
// Ejes aerodinamicos: u adelante, v derecha, w abajo; p alabeo, q cabeceo, r guiñada.
import { clamp, tabla, tablaInv, tender, acercar, suave, G, RAD, KT, azar, norm360, angDif } from './util.js';
import { Motor } from './motor.js';
import { Turbina, Bimotor } from './turbina.js';

export const DECLINACION = -9.5; // grados, zona Buenos Aires (oeste)
const VW = { x: 0, y: 0, z: 0, roll: 0 };

export class Avion {
  constructor(def, mundo, semilla = 7) {
    this.def = def; this.mundo = mundo; this.r = azar(semilla); this.motor = def.motores === 2 ? new Bimotor(def, this.r) : def.jet ? new Turbina(def, this.r) : new Motor(def, this.r);
    this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 }; this.q = { x: 0, y: 0, z: 0, w: 1 };
    this.p = 0; this.qq = 0; this.rr = 0; this.R = new Float64Array(9);
    // mandos del piloto (-1..1 / 0..1)
    this.ctl = { ele: 0, ail: 0, rud: 0, gas: 0, mezcla: 0, frenoI: 0, frenoD: 0 };
    this.sup = { ele: 0, ail: 0, rud: 0, flap: 0 }; // posicion real de las superficies (grados)
    this.sw = { bat: false, alt: false, avionica: false, mag: 0, baliza: false, nav: false, estrobo: false, taxi: false, aterrizaje: false, pitot: false, tablero: false, selector: 0, carb: false, frenoMano: true, flapSel: 0, compensador: 0, cebadorTrabado: true, friccion: false, cinturones: false, puertas: false, ventana: true, radioCOM: false, xpdr: 0, estAlt: false };
    this.pre = { traba: true, fundaPitot: true, amarreI: true, amarreD: true, amarreC: true, calzos: true, barra: false, aguaI: 0, aguaD: 0, tapaI: true, tapaD: true };
    this.comb = { I: 0, D: 0 }; this.carga = { piloto: def.piloto, acomp: 0 };
    this.bat = 1; this.volt = 0; this.amp = 0; this.vacio = 0; this.hobbs = 3412.6 + this.r() * 900; this.tach = this.hobbs * .82;
    this.inst = { ias: 0, alt: 0, vsi: 0, cabeceo: 0, alabeo: 0, rumboGiro: 0, brujula: 0, giro: 0, bola: 0, g: 1, combI: 0, combD: 0, kollsman: 1013.25, gyro: 0 };
    this.giroErr = 0; this.pAlt = null; this.ruedas = [0, 1, 2].map(() => ({ comp: 0, ant: 0, bx: 0, by: 0, enSuelo: false, giro: 0, vel: 0, derrape: 0, N: 0 }));
    this.enSuelo = true; this.estado = 'ok'; this.motivo = ''; this.eventos = []; this.alfa = 0; this.beta = 0; this.V = 0; this.perdida = 0; this.alfaP = 0; this.ax = 0; this.ay = 0; this.az = G;
    this.cas = this.tas = 0; this.remolque = null; this.ayudaPedal = false; this.t = 0; this.toque = null; this.roseSuelo = 0; this.crab = 0; this.sobreV = 0;
    this.sup.freno = 0; this.jfs = 0; this.mach = 0; this.fuera = false; // aerofreno 0..1, arrancador auxiliar 0..1, numero de Mach, piloto eyectado
    this.ext = 1; this.caps = 0; // tren: 1 abajo y trabado, 0 adentro. caps: 0 guardado, >0 segundos desde que se tiro la manija
    if (def.jet) { Object.assign(this.sw, { selector: 1, tren: true, motI: false, motD: false, aerofreno: false, jfs: false }); Object.assign(this.pre, { traba: false, amarreI: false, amarreD: false, amarreC: false, tomaMotor: true, seguros: !!def.eyecta, escalera: !!def.eyecta }); this.ctl.mezcla = 1; }
    this.nubes = 0; this.act();
  }
  get masa() { return this.def.masaVacia + this.carga.piloto + this.carga.acomp + (this.comb.I + this.comb.D) * (this.def.comb.dens ?? 0.72); }
  cargar(fraccion) { const u = this.def.comb.usable / 2; this.comb.I = u * fraccion; this.comb.D = u * fraccion; }
  // coloca el avion apoyado sobre las ruedas
  ubicar(x, z, rumbo, alt = null, kt = 0) {
    const h = -rumbo * RAD; this.q = { x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) }; this.p = this.qq = this.rr = 0;
    this.pos.x = x; this.pos.z = z; const s = this.mundo.suelo(x, z); this.act();
    const v = kt * KT; this.vel.x = -this.R[2] * v; this.vel.z = -this.R[8] * v; this.vel.y = 0;
    const est = this.masa * G, t = this.def.tren; this.pos.y = alt === null ? s - t.der.y - est * .37 / t.kP : alt; this.enSuelo = alt === null;
    this.inst.rumboGiro = norm360(rumbo - DECLINACION); this.giroErr = 0; this.pAlt = null; this.alfa = this.alfaP = 0; this.inst.ias = kt; this.inst.vsi = 0;
    this.ruedas.forEach(w => { w.bx = w.by = 0; w.ant = 0; });
  }
  act() {
    const { x, y, z, w } = this.q, R = this.R;
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w);
    R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w);
    R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y);
  }
  aMundo(px, py, pz, o) { const R = this.R, p = this.pos; o.x = p.x + R[0] * px + R[1] * py + R[2] * pz; o.y = p.y + R[3] * px + R[4] * py + R[5] * pz; o.z = p.z + R[6] * px + R[7] * py + R[8] * pz; return o; }
  get rumbo() { return norm360(Math.atan2(-this.R[2], this.R[8]) / RAD); }     // verdadero
  get cabeceo() { return Math.asin(clamp(-this.R[5], -1, 1)) / RAD; }
  get alabeo() { return Math.atan2(-this.R[3], this.R[4]) / RAD; } // + a la derecha
  // velocidad de aproximacion para el peso que hay ahora
  get apr() { const f = this.def.mRef ? clamp(Math.sqrt(this.masa / this.def.mRef), .93, 1.25) : 1; return this.def.V.aprox.map(v => Math.round(v * f)); }
  get agl() { return this.pos.y + this.def.tren.der.y - this.mundo.suelo(this.pos.x, this.pos.z); }
  evento(t, d = {}) { this.eventos.push({ t, ...d }); }
  bajoCaps() { this.estado = 'paracaidas'; this.motivo = 'Bajaste colgado del paracaídas. El avión no vuela más, pero todos salieron caminando.'; this.motor.anda = false; this.evento('accidente', { m: this.motivo, caps: true }); }
  accidente(m) { if (this.estado === 'ok') { if (this.caps > 4.8) { this.bajoCaps(); return; } this.estado = 'accidente'; this.motivo = m; this.motor.anda = false; this.evento('accidente', { m }); } }

  avanzar(dt) {
    const N = Math.max(1, Math.round(dt * 240)), h = dt / N;
    this.mandos(dt); for (let i = 0; i < N; i++) this.paso(h); this.sistemas(dt); this.instrumentos(dt); this.t += dt;
  }
  mandos(dt) {
    const c = this.ctl, d = this.def.defl, s = this.sup, tr = this.pre.traba && !this.def.jet && this.V < 60;
    // fuerzas en el comando: con velocidad las superficies cuestan mas
    const e = tr ? 4 : c.ele > 0 ? c.ele * d.eleArr : c.ele * d.eleAb; // + = tirar (nariz arriba)
    const vel = 90 * dt, vd = d.duro ?? 105, k = this.def.jet ? clamp((vd / Math.max(vd, this.cas)) ** 2, .10, 1) : 1; // en el jet el mando se endurece con la velocidad
    let g1 = 1; if (this.def.gMax && !this.enSuelo) { const nz = this.nz ?? 1, dn = this.dNz = tender(this.dNz ?? 0, (nz - (this.nzA ?? nz)) / dt, 20, dt); this.nzA = nz; const n = nz + dn * .13; g1 = e > 0 ? clamp((this.def.gMax + .2 - n) / 2, -.5, 1) : clamp((n + 3.2) / 1.5, -.3, 1); } // el F-15 no deja pasar de 9 g
    s.ele = acercar(s.ele, e * k * g1, vel); s.ail = acercar(s.ail, tr ? 0 : c.ail * d.ail * Math.sqrt(k), vel); s.rud = acercar(s.rud, c.rud * d.rud * (this.enSuelo ? 1 : k), vel);
    if (this.def.tren.escamotea) { const o = this.sw.tren || this.enSuelo || this.pre.seguros ? 1 : 0; if (this.volt > 18 || o) this.ext = acercar(this.ext, o, dt / this.def.tren.tiempo); if (this.caps) this.caps += dt; }
    if (this.def.aero.CDfreno) s.freno = acercar(s.freno, this.sw.aerofreno && this.volt > 18 ? 1 : 0, dt / 1.8); const f = this.def.flaps, obj = f.det[this.sw.flapSel]; if (this.volt > 18) s.flap = acercar(s.flap, obj, f.vel * dt); this.flapMueve = this.volt > 18 && Math.abs(s.flap - obj) > .05;
  }
  paso(dt) {
    const D = this.def, A = D.aero, R = this.R, pos = this.pos, vel = this.vel, m = this.masa, atm = this.mundo.atm;
    const suelo = this.mundo.suelo(pos.x, pos.z), agl = pos.y - suelo, at = this.atm = atm.en(pos.y);
    atm.viento(Math.max(0, agl), dt, VW, pos.x, pos.z); this.viento = VW;
    const rx = vel.x - VW.x, ry = vel.y - VW.y, rz = vel.z - VW.z;
    const u = -(R[2] * rx + R[5] * ry + R[8] * rz), v = R[0] * rx + R[3] * ry + R[6] * rz, w = -(R[1] * rx + R[4] * ry + R[7] * rz);
    const V = this.V = Math.sqrt(u * u + v * v + w * w), Vs = Math.max(V, 6);
    let alfa = Math.atan2(w, Math.max(u, .01) + (u < 0 ? -u : 0)); if (V < 3) alfa *= V / 3; alfa = clamp(alfa, -1.4, 1.4);
    const beta = V > 1 ? Math.asin(clamp(v / V, -1, 1)) : 0; this.alfa = alfa; this.beta = beta;
    this.alfaP = this.alfaP * .97 + .03 * clamp((alfa - (this.alfaAnt ?? alfa)) / dt, -4, 4); this.alfaAnt = alfa;
    const qbar = .5 * at.rho * V * V, S = D.S, b = D.b, c = D.c; this.qbar = qbar; this.mach = V / Math.sqrt(1.4 * 287.05 * at.T);
    // --- motor
    const M = this.motor, sw = this.sw, hayComb = this.pasoComb;
    M.paso(dt, { thr: this.ctl.gas, mix: this.ctl.mezcla, carb: sw.carb, mag: sw.mag === 4 ? 3 : sw.mag, magI: sw.motI, magD: sw.motD, arranque: sw.mag === 4 && this.volt > 17, fuerzaArr: D.jfs ? this.jfs > .95 ? 1.1 : 0 : clamp((this.volt - 16) / 6, 0, 1), comb: hayComb, V: Math.max(0, u), atm: at, humedad: atm.humedad, tapado: this.pre.tomaMotor });
    const T = M.empuje, jet = D.jet, qh = jet ? 0 : Math.max(0, T) / (Math.PI * D.helice.D ** 2 / 4);
    // --- alas por franjas: cada semiala ve su propio angulo de ataque (sale sola la barrena)
    const fl = this.sup.flap, dCLf = tabla(A.flapCL, fl), yR = A.yR * b, P = this.p + VW.roll, Rr = this.rr;
    const ge = clamp((agl + 1) / b, .08, 1.2), kge = (16 * ge) ** 2 / (1 + (16 * ge) ** 2), kgl = 1 + .10 * Math.exp(-5.5 * ge);
    const ala = (sg) => {
      const Vi = Math.max(1, V - sg * Rr * yR), ai = alfa + sg * P * yR / Vs;
      const aStall = (A.CLmax - A.CL0) / A.CLa + .035 - fl * .0009, lin = A.CL0 + A.CLa * ai + dCLf;
      const tope = A.CLmax + dCLf, s = suave(aStall - .03, aStall + .12, ai) + suave(.22, .34, -ai);
      let cl = lin > tope - .16 ? tope - .16 + .16 * Math.tanh((lin - tope + .16) / .16) : lin; if (lin < -1) cl = -1 + .2 * Math.tanh((lin + 1) / .2);
      const placa = 1.15 * Math.sin(2 * ai) * .95; cl = cl * (1 - s) + placa * s;
      return { cl: cl * (Vi / Vs) ** 2 * (V > 6 ? 1 : (V / 6) ** 2 ), s };
    };
    const wi = ala(-1), wd = ala(1), CLw = (wi.cl + wd.cl) / 2 * kgl; this.perdida = Math.max(wi.s, wd.s);
    const cv = c / (2 * Vs), bv = b / (2 * Vs), de = -(this.sup.ele + sw.compensador * 11) * RAD, da = this.sup.ail * RAD, dr = this.sup.rud * RAD;
    const CL = CLw + A.CLq * this.qq * cv + A.CLad * this.alfaP * cv + A.CLde * de;
    const CD = (A.CD0 + tabla(A.flapCD, fl) + A.K * CLw * CLw * kge + A.CDb * beta * beta + .06 * Math.abs(de) + this.perdida * (.12 + 1.1 * Math.sin(alfa) ** 2)) + (sw.puertas ? 0 : .002) + (jet ? A.CDtren * this.ext + (A.CDfreno ?? 0) * this.sup.freno + (A.CDmach ? tabla(A.CDmach, this.mach) : 0) : 0);
    const CY = A.CYb * beta + (A.CYp * P + A.CYr * Rr) * bv + A.CYdr * dr * (1 + .3 * qh / (qbar + 60));
    const sa = Math.sin(alfa), ca = Math.cos(alfa), L = CL * qbar * S, Dg = CD * qbar * S;
    let Fu = L * sa - Dg * ca + T, Fw = -L * ca - Dg * sa, Fv = CY * qbar * S - Dg * Math.sin(beta) * .3;
    const qe = qbar + .24 * qh, qr = qbar + .34 * qh, ef = 1 - .45 * this.perdida;
    let Ml = (wi.cl - wd.cl) / 2 * qbar * S * yR + qbar * S * b * (A.Clb * beta * (1 + .4 * CLw) - .06 * P * bv * this.perdida + A.Clda * da * ef) + A.Cldr * dr * qr * S * b - M.torque * .42 + (jet ? 0 : qbar * S * b * .0004);
    let Mm = qbar * S * c * (A.Cm0 + A.Cma * alfa + tabla(A.flapCm, fl) - this.perdida * .16 * (alfa < 0 ? -1 : 1) + (A.Cmq * this.qq + A.Cmad * this.alfaP) * cv) + A.Cmde * de * qe * S * c + A.Cmq * this.qq * .35 * c * c * S * .5 * at.rho * Math.sqrt(2 * qh / at.rho + 1) * .5 - (jet ? T * D.motor.brazo : 0);
    let Mn = qbar * S * b * (A.Cnb * beta * (1 - .5 * this.perdida) + (A.Cnp * P * CLw * 1.6 + A.Cnr * Rr) * bv + A.Cnda * da * CLw * 1.6) - A.Cndr * dr * qr * S * b + (M.bi ? M.asim * D.motor.lado : 0);
    // estela helicoidal + factor P: el avion quiere irse a la izquierda con potencia
    const guin = jet ? 0 : -Math.max(0, T) * (.125 / (1 + (V / 30) ** 2) + .16 * clamp(alfa, 0, .3)) - this.rr * qh * S * .12 * b * .12; Mn += guin;
    if (this.ayudaPedal && !this.enSuelo) Mn += -guin * .9 - qbar * S * b * A.Cnda * da * CLw * 1.4 + qbar * S * b * .10 * beta;
    this.guin = guin;
    // --- suma en ejes modelo
    let Fx = Fv, Fy = -Fw, Fz = -Fu, Mx = Mm, My = -Mn, Mz = -Ml;
    // --- contacto con el suelo
    this.enSuelo = false; let carga = 0;
    const tr = D.tren;
    for (let i = 0; i < 3; i++) {
      const rd = this.ruedas[i], gx = i === 0 ? 0 : (i === 1 ? -tr.der.x : tr.der.x), gy = i === 0 ? tr.nariz.y : tr.der.y, gz = i === 0 ? tr.nariz.z : tr.der.z;
      const wx = pos.x + R[0] * gx + R[1] * gy + R[2] * gz, wy = pos.y + R[3] * gx + R[4] * gy + R[5] * gz, wz = pos.z + R[6] * gx + R[7] * gy + R[8] * gz;
      const sf = this.mundo.superficie(wx, wz); let hs = this.mundo.suelo(wx, wz); if (sf.rug > 0) hs += sf.rug * (Math.sin(wx * 1.9 + wz * .7) * Math.sin(wz * 2.3 - wx * .6) + .5 * Math.sin(wx * 5.1 - wz * 3.7));
      const comp = this.ext > .97 ? hs - wy : -1; rd.ant = rd.comp; rd.comp = comp; rd.enSuelo = comp > 0;
      // velocidad del punto en ejes modelo
      const oX = this.qq, oY = -this.rr, oZ = -this.p;
      const vmx = R[0] * vel.x + R[3] * vel.y + R[6] * vel.z + oY * gz - oZ * gy, vmy = R[1] * vel.x + R[4] * vel.y + R[7] * vel.z + oZ * gx - oX * gz, vmz = R[2] * vel.x + R[5] * vel.y + R[8] * vel.z + oX * gy - oY * gx;
      if (comp <= 0) { rd.bx *= .9; rd.by *= .9; rd.N = 0; rd.derrape = 0; rd.vel *= 1 - dt * .4; rd.giro += rd.vel * dt; continue; }
      if (sf.agua) { this.accidente('Amerizaste: el avión cayó al agua.'); return; }
      const vwy = R[3] * vmx + R[4] * vmy + R[5] * vmz; // velocidad vertical en el mundo
      if (!rd.ya) { rd.ya = true; if (i > 0 && this.tAire > 2) this.evento('toque', { vs: -vwy / .00508, kt: V / KT, i, x: pos.x, z: pos.z }); if (this.tAire > 2 && i === 0 && !this.ruedas[1].enSuelo && !this.ruedas[2].enSuelo && vwy < -1) this.evento('toqueNariz', { vs: -vwy / .00508 }); if (this.tAire > .5) rd.polvo = 1; }
      const k = i === 0 ? tr.kN : tr.kP, cc = i === 0 ? tr.cN : tr.cP;
      let N = Math.max(0, k * comp * (1 + comp * 2.5) - cc * vwy); rd.N = N; this.enSuelo = true; carga += N;
      if (comp > .42 || -vwy > 4.6) { this.accidente(i === 0 ? 'Golpeaste con la rueda de nariz y cedió el tren.' : `Toque durísimo (${Math.round(-vwy / .00508)} ft/min): cedió el tren principal.`); }
      // direccion de rodadura (la de nariz gira con los pedales)
      const ang = i === 0 ? this.angNariz ?? 0 : 0, ch = Math.cos(ang), sh = Math.sin(ang);
      const vl = -vmz * ch + vmx * sh, vt = vmx * ch + vmz * sh; // longitudinal / lateral
      const fr = i === 0 ? 0 : Math.max(sw.frenoMano ? 1 : 0, i === 1 ? this.ctl.frenoI : this.ctl.frenoD), trabada = this.pre.calzos && i > 0;
      const limL = N * (sf.rod * (1 + (i === 0 ? .4 : 0)) + (trabada ? 3 : fr * tr.freno * sf.mu)), limT = N * sf.mu * (trabada ? 3 : .9);
      const kb = 90000, cb = 2600;
      rd.bx = clamp(rd.bx + vl * dt, -limL / kb, limL / kb); rd.by = clamp(rd.by + (vt - Math.abs(vl) / .35 * rd.by) * dt, -limT / kb, limT / kb);
      let fL = -clamp(kb * rd.bx + cb * vl * (limL / (N * .5 + 1)), -limL, limL), fT = -clamp(kb * rd.by + cb * vt / (1 + Math.abs(vl) * .8), -limT, limT);
      rd.derrape = Math.abs(vt) > .5 ? Math.abs(vt) : 0; const vr = fr > .8 && Math.abs(vl) > 1 && fr * tr.freno > .5 ? vl * .75 : vl; rd.chirrido = Math.max(0, Math.abs(rd.vel * (i ? tr.radioP : tr.radioN) - vl)) * (N > 500 ? 1 : 0);
      rd.vel = tender(rd.vel, vr / (i ? tr.radioP : tr.radioN), 18, dt); rd.giro += rd.vel * dt;
      const fmx = fT * ch + fL * sh, fmz = -fL * ch + fT * sh;
      // normal: vertical del mundo llevada al modelo
      const nx = R[3] * N, ny = R[4] * N, nz = R[5] * N, FX = fmx + nx, FY = ny, FZ = fmz + nz;
      Fx += FX; Fy += FY; Fz += FZ; Mx += gy * FZ - gz * FY; My += gz * FX - gx * FZ; Mz += gx * FY - gy * FX;
    }
    if (!this.enSuelo) this.ruedas.forEach(r => r.ya = false);
    this.tAire = this.enSuelo && carga > m * G * .3 ? 0 : (this.tAire ?? 0) + dt;
    const lim = 1.15 / (1 + (V / 7) ** 2); this.angNariz = acercar(this.angNariz ?? 0, (this.ctl.rud * D.tren.viraje * RAD * 2.2) * lim, dt * 2.2);
    if (this.pre.barra) this.angNariz = this.remolque?.ang ?? 0;
    // --- estructura
    const e = D.dim.envergadura / 2, pts = D.puntos ?? [[0, .1, D.dim.largo * .62, 'cola'], [-e, .72, .1, 'ala'], [e, .72, .1, 'ala'], [0, D.helice.y - D.helice.D / 2, D.helice.z, 'helice'], [0, .95, .2, 'techo']];
    for (const [gx, gy, gz, n] of pts) {
      const wx = pos.x + R[0] * gx + R[1] * gy + R[2] * gz, wy = pos.y + R[3] * gx + R[4] * gy + R[5] * gz, wz = pos.z + R[6] * gx + R[7] * gy + R[8] * gz, hs = this.mundo.suelo(wx, wz);
      if (wy < hs) {
        if (n === 'cola' && V < (jet ? D.colaV ?? 70 : 45) && vel.y > -4) { const F = (hs - wy) * 60000; const FY = F * R[4], FZ = F * R[5], FX = F * R[3]; Fx += FX; Fy += FY; Fz += FZ; Mx += gy * FZ - gz * FY; My += gz * FX - gx * FZ; Mz += gx * FY - gy * FX; if (!this.golpeCola) { this.golpeCola = true; this.evento('cola'); } }
        else this.accidente({ cola: 'La cola pegó contra el suelo.', ala: 'Una punta de ala tocó el suelo.', helice: 'La hélice pegó contra el suelo.', techo: 'El avión capotó.', nariz: 'La nariz pegó contra el suelo.', panza: this.ext > .97 ? 'La panza pegó contra el suelo.' : 'Aterrizaste con el tren arriba.' }[n]);
      } else if (this.mundo.choca && vel.x * vel.x + vel.y * vel.y + vel.z * vel.z > .01 && this.mundo.choca(wx, wy, wz)) { if (Math.hypot(vel.x, vel.y, vel.z) > 3) this.accidente('Chocaste contra una construcción.'); else { vel.x *= -.2; vel.z *= -.2; } }
    }
    // --- remolque a mano / amarres
    if (this.remolque) { const t = this.remolque; const gz = tr.nariz.z - .6, f = 1; Fx += t.fx * f; Fz += t.fz * f; My += gz * t.fx * f; }
    if (this.pre.amarreI || this.pre.amarreD || this.pre.amarreC) { const v2 = Math.hypot(vel.x, vel.z); if (v2 > 0) { Fx -= (R[0] * vel.x + R[6] * vel.z) * 30000; Fz -= (R[2] * vel.x + R[8] * vel.z) * 30000; } }
    // --- paracaidas del avion entero (CAPS): se abre de a poco y frena sin pasar de 3 g
    if (this.caps > 0) {
      const ab = suave(.8, 5.5, this.caps), cds = 14 + 590 * ab * ab, F = Math.min(.5 * at.rho * V * V * cds * suave(0, .8, this.caps), m * G * 3), kv = V > .5 ? F / V : 0, py = 2.2, pz = .9 * (1 - ab);
      const cx = -(R[0] * rx + R[3] * ry + R[6] * rz) * kv, cy = -(R[1] * rx + R[4] * ry + R[7] * rz) * kv, cz = -(R[2] * rx + R[5] * ry + R[8] * rz) * kv; Fx += cx; Fy += cy; Fz += cz; Mx += py * cz - pz * cy; My += pz * cx; Mz += -py * cx;
      const am = 9000 * ab + 1500; Mx -= this.qq * am * 3; My += this.rr * am * 3; Mz += this.p * am * 3;
      if (agl < 2 && this.caps > 1 && (this.enSuelo || agl < 1.2)) { if (ab > .8) this.bajoCaps(); else this.accidente('El paracaídas no llegó a abrirse: se tiró demasiado bajo.'); return; }
    }
    // --- integracion
    const gX = -G * R[3] * m, gY = -G * R[4] * m, gZ = -G * R[5] * m; this.nz = Fy / (m * G); this.ny = Fx / (m * G); this.nx = -Fz / (m * G);
    const aX = (Fx + gX) / m, aY = (Fy + gY) / m, aZ = (Fz + gZ) / m;
    vel.x += (R[0] * aX + R[1] * aY + R[2] * aZ) * dt; vel.y += (R[3] * aX + R[4] * aY + R[5] * aZ) * dt; vel.z += (R[6] * aX + R[7] * aY + R[8] * aZ) * dt;
    pos.x += vel.x * dt; pos.y += vel.y * dt; pos.z += vel.z * dt;
    const I = D.I, Ix = I.y, Iy = I.z, Iz = I.x; let ox = this.qq, oy = -this.rr, oz = -this.p; // modelo: X cabeceo, Y guiñada, Z alabeo
    ox += (Mx - (Iz - Iy) * oy * oz) / Ix * dt; oy += (My - (Ix - Iz) * oz * ox) / Iy * dt; oz += (Mz - (Iy - Ix) * ox * oy) / Iz * dt;
    if (this.enSuelo && V < 2.5) { const f = Math.exp(-dt * 1.5); ox *= f; oz *= f; }
    this.qq = clamp(ox, -5, 5); this.rr = clamp(-oy, -5, 5); this.p = clamp(-oz, -6, 6);
    const q = this.q, hx = ox * dt / 2, hy = oy * dt / 2, hz = oz * dt / 2, { x, y, z, w: ww } = q;
    q.x = x + ww * hx + y * hz - z * hy; q.y = y + ww * hy + z * hx - x * hz; q.z = z + ww * hz + x * hy - y * hx; q.w = ww - x * hx - y * hy - z * hz;
    const nn = 1 / Math.hypot(q.x, q.y, q.z, q.w); q.x *= nn; q.y *= nn; q.z *= nn; q.w *= nn; this.act();
    if (pos.y < suelo - 1.5) this.accidente('Impacto contra el terreno.');
  }
  sistemas(dt) {
    const s = this.sw, M = this.motor, C = this.comb, def = this.def;
    // combustible
    const lh = M.flujo / 3600 * dt, sel = def.comb.selector[s.selector]; let hay = false;
    const saca = (k, q) => { C[k] = Math.max(0, C[k] - q); };
    if (sel === 'ABIERTO' || sel === 'AMBOS') { hay = C.I + C.D > .2; if (C.I > .1 && C.D > .1) { saca('I', lh * .5); saca('D', lh * .5); } else saca(C.I > C.D ? 'I' : 'D', lh); }
    else if (sel === 'IZQUIERDO') { hay = C.I > .1; saca('I', lh); } else if (sel === 'DERECHO') { hay = C.D > .1; saca('D', lh); }
    const agua = this.pre.aguaI + this.pre.aguaD; // agua en el combustible: el motor ratea si no se dreno
    if (agua > 0 && M.anda && this.t > 0 && M.tMarcha > 45 && this.r() < dt * .25 * agua) this.fallaAgua = 2.5;
    if (this.fallaAgua > 0) { this.fallaAgua -= dt; if (this.r() < .6) hay = false; }
    this.carbLinea = hay ? Math.min(1, (this.carbLinea ?? 1) + dt * .5) : Math.max(0, (this.carbLinea ?? 1) - dt / (M.anda ? 18 : 1e9)); if (this.fallaAgua > 0 && !hay) this.carbLinea = 0;
    this.pasoComb = this.carbLinea > .02;
    // electrico
    const arr = M.arrancando && (def.jet || s.mag === 4), altOK = s.alt && s.bat && M.rpm > (def.motores ? def.motor.ralenti * 26 : 750), cons = (s.bat ? 1.5 : 0) + (s.baliza ? 5 : 0) + (s.nav ? 4 : 0) + (s.estrobo ? 3 : 0) + (s.taxi ? 6 : 0) + (s.aterrizaje ? 8 : 0) + (s.pitot ? 5 : 0) + (s.avionica ? 5 : 0) + (this.flapMueve ? 12 : 0) + (arr && !def.jfs ? 140 : 0);
    const vBat = 21 + 4 * Math.pow(this.bat, .6) - (arr && !def.jfs ? 4.5 : cons * .02); this.volt = !s.bat ? 0 : altOK ? 28 : this.bat > 0 ? vBat : 0;
    this.amp = !s.bat ? 0 : altOK ? clamp((1 - this.bat) * 60, 1, 30) : -Math.min(60, cons); this.bat = clamp(this.bat + this.amp * dt / 3600 / 14, 0, 1); this.bajoVolt = s.bat && this.volt < 25.5;
    this.vacio = tender(this.vacio, def.jet ? (s.avionica && this.volt > 18 ? 5.1 : 0) : clamp(M.rpm / 1500, 0, 1) * 5.1, 1.2, dt); // en el jet los giroscopos son electronicos
    if (M.rpm > 200) { this.hobbs += dt / 3600; this.tach += dt / 3600 * M.rpm / def.motor.rpm; }
    if (def.jfs) { if (M.ambos) s.jfs = false; this.jfs = acercar(this.jfs, s.jfs && (this.volt > 18 || this.jfs > .5) ? 1 : 0, dt / (s.jfs ? 8 : 4)); }
    // limites estructurales
    const ias = this.inst.ias, V = def.V;
    if (this.estado === 'ok') {
      if (ias > V.vne) { this.sobreV += dt * (ias - V.vne) / (def.jet ? 25 : 6); if (!this.avisoVne) { this.avisoVne = true; this.evento('vne'); } if (this.sobreV > 6) this.accidente('Superaste la VNE: falla estructural en vuelo.'); } else { this.sobreV = Math.max(0, this.sobreV - dt * .2); if (ias < V.vne - 5) this.avisoVne = false; }
      const lf = def.flaps.lim ? tabla(def.flaps.lim, this.sup.flap) : V.vfe + (this.sup.flap < 11 ? 25 : 0); if (this.sup.flap > 2 && ias > lf + 4) { if (!this.avisoVfe) { this.avisoVfe = true; this.evento('vfe'); } } else if (ias < lf) this.avisoVfe = false;
      if (V.vle) { if (this.ext > .02 && ias > (this.ext < .98 && !s.tren ? V.vlr : V.vle) + 5) { if (!this.avisoVle) { this.avisoVle = true; this.evento('vle'); } } else this.avisoVle = false; }
      const [gMax, gMin] = def.gRompe ?? [5.6, -2.6]; if (this.nz > gMax || this.nz < gMin) if (this.V > 30 && !this.enSuelo) { this.sobreG = (this.sobreG ?? 0) + dt; if (this.sobreG > .25) this.accidente('Excediste los factores de carga: se rompió la estructura.'); }
    }
    // alarma de perdida: caña neumatica, suena 5 a 10 kt antes
    const A = def.aero, aS = (A.CLmax - A.CL0) / A.CLa - .035; this.alarmaPerdida = !this.enSuelo || this.V > 18 ? suave(aS - .035, aS + .05, this.alfa) * (this.V > 13 ? 1 : 0) : 0;
  }
  instrumentos(dt) {
    const I = this.inst, atm = this.mundo.atm, at = this.atm ?? atm.en(this.pos.y), s = this.sw;
    // pitot: tapado = no marca. Congelado no se simula en zona templada.
    const vcas = Math.sqrt(Math.max(0, 2 * (this.qbar ?? 0) * Math.max(0, Math.cos(this.beta)) ** 2 / 1.225)) / KT, ias = this.pre.fundaPitot ? 0 : tablaInv(this.def.posError, vcas);
    I.ias = tender(I.ias, Math.max(0, ias), 6, dt); this.cas = vcas; this.tas = this.V / KT;
    const T0 = 288.15, pr = at.p / 100, alt = (T0 / .0065) * (1 - Math.pow(pr / I.kollsman, .190263)) / .3048;
    if (this.pAlt === null) { this.pAlt = alt; I.alt = alt; I.vsi = 0; }
    I.alt = tender(I.alt, alt, 8, dt); const vs = (alt - this.pAlt) / dt * 60; this.pAlt = alt; const lv = this.def.vsiMax ?? (this.def.jet ? 9000 : 2500); I.vsi = tender(I.vsi, clamp(vs, -lv, lv), this.def.jet ? 1.6 : .75, dt);
    // giroscopos de vacio
    const gy = I.gyro = tender(I.gyro, suave(2.2, 4.4, this.vacio), .22, dt), caida = 1 - gy;
    I.cabeceo = this.cabeceo * gy - 14 * caida * (1 - .5 * gy); I.alabeo = this.alabeo * gy + 28 * caida;
    const magR = norm360(this.rumbo - DECLINACION); this.rumboMag = magR;
    this.giroErr = this.def.jet ? 0 : this.giroErr + dt * (3.2 / 900 + (gy < .5 ? .6 * caida : 0)); I.rumboGiro = norm360(magR + this.giroErr);
    // brujula: oscila con la aceleracion y los virajes
    const err = clamp(this.alabeo, -40, 40) * .28 * Math.cos(magR * RAD) + clamp((this.nx ?? 0) * 10, -8, 8) * Math.sin(magR * RAD) * -1; this.brV = (this.brV ?? 0); const df = angDif(magR + err, I.brujula); this.brV += (df * 5 - this.brV * 1.7) * dt; I.brujula = norm360(I.brujula + this.brV * dt * 1.6);
    const elec = s.bat && this.volt > 18; this.tcRPM = tender(this.tcRPM ?? 0, elec ? 1 : 0, .5, dt);
    I.giro = tender(I.giro, (this.rr * Math.cos(this.alabeo * RAD) + this.p * .5) / RAD * this.tcRPM, 3, dt);
    I.bola = tender(I.bola, clamp(-(this.ny ?? 0) / Math.max(.3, this.nz ?? 1) * 7, -1, 1), 3.5, dt); I.g = tender(I.g, this.nz ?? 1, 8, dt);
    const u = this.def.comb.usable / 2, mov = this.enSuelo ? 0 : Math.sin(this.t * 1.7) * .012; I.combI = tender(I.combI, elec ? this.comb.I / u + mov : 0, 1.4, dt); I.combD = tender(I.combD, elec ? this.comb.D / u - mov : 0, 1.4, dt);
  }
}
