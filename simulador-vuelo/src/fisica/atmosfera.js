// Atmosfera estandar (ISA) + clima: viento por altura, rafagas, termicas.
import { clamp, azar } from './util.js';
export class Atmosfera {
  constructor(c = {}) {
    this.dT = c.dT ?? 5;            // desvio respecto de ISA (C)
    this.qnh = c.qnh ?? 1013.25;    // hPa
    this.dir = c.dir ?? 0;          // de donde viene el viento (grados verdaderos)
    this.kt = c.kt ?? 0;
    this.racha = c.racha ?? 0;      // 0..1 turbulencia
    this.humedad = c.humedad ?? 0.5;
    this.baseNubes = c.baseNubes ?? 1200; this.cobertura = c.cobertura ?? 0;
    this.termicas = c.termicas ?? 0;
    this.r = azar(1234); this.g = [0, 0, 0, 0]; this.t = 0;
  }
  // temperatura K, presion Pa, densidad
  en(h) {
    const Ti = 288.15 - 0.0065 * h, p = (this.qnh * 100) * Math.pow(Ti / 288.15, 5.25588), T = Ti + this.dT;
    return { T, p, rho: p / (287.05 * T), sigma: p / (287.05 * T) / 1.225 };
  }
  altPresion(p) { return (1 - Math.pow(p / 101325, 0.190263)) * 44330.8; }
  // viento en ejes mundo (x este, y arriba, z sur). agl en metros
  viento(agl, dt, out, x = 0, z = 0) {
    this.t += dt;
    const perfil = agl < 1 ? 0.55 : clamp(Math.pow(agl / 10, 0.16), 0.55, 1.75);
    const v = this.kt * 0.514444 * perfil, d = (this.dir + clamp(agl / 60, 0, 22)) * Math.PI / 180;
    const s = this.racha * (0.7 + 0.075 * v * 3) * clamp(0.35 + agl / 120, 0.35, 1) * (agl > this.baseNubes + 500 ? 0.35 : 1);
    const L = [1.6, 1.6, 0.75, 0.5], A = [1.5, 1.5, 1.25, 1];
    for (let i = 0; i < 4; i++) { const a = Math.exp(-dt / L[i]); this.g[i] = this.g[i] * a + Math.sqrt(1 - a * a) * A[i] * (this.r() + this.r() + this.r() - 1.5) * 1.8; }
    let w = this.g[2] * s;
    if (this.termicas > 0 && agl > 40 && agl < this.baseNubes + 200) {
      const k = Math.sin(x / 830 + Math.sin(z / 1310) * 1.7) * Math.cos(z / 910 + Math.sin(x / 1150) * 1.4);
      w += this.termicas * (k * k * k * 2.6 - 0.15) * clamp(agl / 300, 0, 1);
    }
    out.x = -Math.sin(d) * v + this.g[0] * s; out.z = Math.cos(d) * v + this.g[1] * s; out.y = w; out.roll = this.g[3] * s * 0.045;
    return out;
  }
}
