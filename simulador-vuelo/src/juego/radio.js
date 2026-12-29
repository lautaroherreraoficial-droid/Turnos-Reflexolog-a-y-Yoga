// Radio: dialogo con las torres y autoinformacion en los campos sin control. Texto en pantalla y voz del sistema.
import { norm360, KT } from '../fisica/util.js'; import { DECLINACION } from '../fisica/vuelo.js';
const DIG = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'], ICAO = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Eco', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Yuliet', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'Noviembre', O: 'Óscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Víctor', W: 'Whiskey', X: 'Equis Ray', Y: 'Yanqui', Z: 'Zulú' };
export const decir = t => t.replace(/LV-([A-Z]{3})/g, (_, m) => 'Lima Víctor ' + [...m].map(c => ICAO[c]).join(' ')).replace(/pista (\d)(\d)/gi, (_, a, b) => `pista ${DIG[a]} ${DIG[b]}`).replace(/QNH (\d+)/g, (_, n) => 'Q N H ' + [...n].map(c => DIG[c]).join(' ')).replace(/(\d{3}) grados/g, (_, n) => [...n].map(c => DIG[c]).join(' ') + ' grados').replace(/(\d{3})\.(\d+)/g, (_, a, b) => [...a].map(c => DIG[c]).join(' ') + ' decimal ' + [...b].map(c => DIG[c]).join(' '));
const pad = n => String(Math.round(n)).padStart(3, '0');
export class Radio {
  constructor(g) { this.g = g; this.cola = []; this.log = []; this.est = 'plataforma'; this.lle = 'lejos'; this.voz = true; this.voces = []; try { const f = () => { this.voces = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang)); this.voces.sort((a, b) => /AR/.test(b.lang) - /AR/.test(a.lang) || /MX|US|419/.test(b.lang) - /MX|US|419/.test(a.lang)); }; f(); speechSynthesis.addEventListener?.('voiceschanged', f); } catch { /* sin voz */ } }
  get mat() { const d = this.g.a.def; return d.llamada ?? d.matricula; }
  viento() { const t = this.g.m.atm, d = norm360(Math.round((t.dir - DECLINACION) / 10) * 10) || 360; return t.kt < 3 ? 'viento calmo' : `viento ${pad(d)} grados, ${Math.round(t.kt)} nudos`; }
  hablar(t, quien) { if (!this.voz) return; try { const u = new SpeechSynthesisUtterance(decir(t)); const v = this.voces; u.lang = 'es-AR'; if (v.length) u.voice = v[quien === 'yo' ? 0 : quien === 'torre' ? v.length > 1 ? 1 : 0 : v.length > 2 ? 2 : 0]; u.rate = quien === 'torre' ? 1.13 : 1.03; u.pitch = quien === 'torre' ? .85 : quien === 'yo' ? 1.05 : 1; u.volume = this.g.vol?.voz ?? .9; speechSynthesis.speak(u); } catch { /* sin voz */ } }
  // agrega un mensaje: de = 'yo' | 'torre' | 'instructor' | 'otro'
  msj(de, nombre, t) { this.log.push({ de, nombre, t }); this.g.ui?.radio(de, nombre, t); if (de !== 'instructor') this.g.audio?.radio(); this.hablar(t, de); }
  luego(s, fn) { this.cola.push([s, fn]); }
  paso(dt) { for (const c of this.cola) c[0] -= dt; const l = this.cola.filter(c => c[0] <= 0); if (l.length) { this.cola = this.cola.filter(c => c[0] > 0); l.forEach(c => c[1]()); } }
  frec(ap, tipo) { return ap.frec[tipo] ?? ap.frec.TWR ?? ap.frec.AFIS; }
  ok() { const a = this.g.a; return a.sw.avionica && a.volt > 16; }
  decirYo(ap, t, tipo) { const a = this.g.a; a.com.act = this.frec(ap, tipo); a.tx = true; this.luego(2.2, () => { a.tx = false; }); this.msj('yo', this.mat, t); }
  torre(ap, t, fn, s = 3.4) { this.ocup = true; this.luego(s, () => { this.ocup = false; this.msj('torre', ap.torre, t); fn?.(); }); }
  opciones() {
    const g = this.g, a = g.a, m = this.mat, S = g.s, o = [], sal = g.salAp, lle = g.lleAp, d = Math.hypot(a.pos.x - lle.x, a.pos.z - lle.z) / 1000, ds = Math.hypot(a.pos.x - sal.x, a.pos.z - sal.z) / 1000; if (!this.ok()) return [{ t: a.def.jet ? 'La radio está apagada: conectá las baterías' : 'La radio está apagada: conectá Master y la perilla COM', no: true }]; if (this.ocup) return [{ t: 'Esperá: la torre está respondiendo…', no: true }];
    const add = (t, f) => o.push({ t, f }), qnh = `QNH ${Math.round(g.m.atm.qnh)}`, alt = Math.round(a.inst.alt / 100) * 100;
    // en circuito local la misma torre ya sabe que volves: no hace falta llamar de nuevo al llegar
    const local = sal === lle, quedar = () => { if (local) { this.salio = true; this.lle = 'circuito'; S.llegadaOk = true; g.mostrarSenda(); } };
    if (!S.voló) {
      const p = g.sal.id; if (sal.tipo === 'torre') {
        if (this.est === 'plataforma') add('Pedir autorización de rodaje', () => { this.decirYo(sal, `${sal.nombre} superficie, ${m}, en plataforma, listo para rodar, ${local ? 'para circuitos de pista' : 'vuelo visual a ' + lle.nombre}.`, 'GND'); this.torre(sal, `${m}, ${sal.nombre} superficie, ruede a punto de espera pista ${p}, ${this.viento()}, ${qnh}, notifique listo.`, () => { this.est = 'rodando'; S.rodajeOk = true; g.trazarRodaje(); }); });
        if (this.est === 'rodando') add(`Notificar listo en punto de espera ${p}`, () => { this.decirYo(sal, `${m}, en punto de espera pista ${p}, listo.`, 'TWR'); this.torre(sal, `${m}, ${this.viento()}, pista ${p}, autorizado a despegar${local ? ', permanezca en circuito y notifique final' : ''}.`, () => { this.est = 'autorizado'; S.despegueOk = true; g.mostrarEntrada(); quedar(); setTimeout(() => this.msj('yo', m, `Autorizado a despegar pista ${p}, ${m}.`), 2600); }); });
        if (this.est !== 'plataforma') add('Repetir información', () => { this.decirYo(sal, `${m}, repita, por favor.`, 'TWR'); this.torre(sal, `${m}, pista en uso ${p}, ${this.viento()}, ${qnh}.`); });
      } else {
        if (this.est === 'plataforma') add('Avisar que iniciás el rodaje', () => { this.decirYo(sal, `${sal.nombre} tránsito, ${m}, ${a.def.j ? a.def.j.nom : 'Cessna ' + a.def.corto.slice(2)}, inicia rodaje desde hangares a cabecera ${p}.`); this.est = 'rodando'; S.rodajeOk = true; g.trazarRodaje(); });
        if (this.est === 'rodando') add(`Avisar que entrás a pista ${p}`, () => { this.decirYo(sal, `${sal.nombre} tránsito, ${m}, ingresa y despega pista ${p}, ${local ? 'permanece en circuito' : 'sale con rumbo ' + lle.nombre}.`); this.est = 'autorizado'; S.despegueOk = true; g.mostrarEntrada(); quedar(); });
      }
    } else if (!S.toque || !a.enSuelo) {
      if (!this.salio && ds < 25 && ds <= d) add('Notificar en el aire y rumbo', () => { this.salio = true; this.decirYo(sal, `${sal.tipo === 'torre' ? sal.torre : sal.nombre + ' tránsito'}, ${m}, en el aire, para ${alt} pies, rumbo ${lle.nombre}.`); if (sal.tipo === 'torre') this.torre(sal, `${m}, recibido, notifique abandonando la zona. Buen vuelo.`); });
      if (d < 32) { const p = g.lle.id, km = Math.max(1, Math.round(d)), sec = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'][Math.round(norm360(Math.atan2(a.pos.x - lle.x, -(a.pos.z - lle.z)) * 57.3) / 45) % 8];
        if (this.lle === 'lejos') add(`Llamar a ${lle.nombre}: posición e intención`, () => { if (lle.tipo === 'torre') { this.decirYo(lle, `${lle.torre}, ${m}, ${km} kilómetros al ${sec}, ${alt} pies, visual, para aterrizar.`, 'TWR'); this.torre(lle, `${m}, ${lle.torre}, ingrese a circuito pista ${p}, ${this.viento()}, ${qnh}, notifique final.`, () => { this.lle = 'circuito'; S.llegadaOk = true; g.mostrarSenda(); }); } else { this.decirYo(lle, `${lle.nombre} tránsito, ${m}, ${km} kilómetros al ${sec}, ${alt} pies, ingresa a circuito pista ${p}.`); this.lle = 'circuito'; S.llegadaOk = true; g.mostrarSenda(); } });
        else if (this.lle === 'circuito') add(`Notificar en final pista ${p}`, () => { if (lle.tipo === 'torre') { this.decirYo(lle, `${m}, en final pista ${p}.`, 'TWR'); this.torre(lle, `${m}, ${this.viento()}, pista ${p}, autorizado a aterrizar.`, () => { this.lle = 'autorizado'; S.aterrizajeOk = true; }, 2.4); } else { this.decirYo(lle, `${lle.nombre} tránsito, ${m}, en final pista ${p}.`); this.lle = 'autorizado'; S.aterrizajeOk = true; } });
        if (this.lle !== 'lejos') add('Hacer motor y al aire', () => { this.lle = 'circuito'; S.aterrizajeOk = false; this.decirYo(lle, `${m}, motor y al aire.`, 'TWR'); if (lle.tipo === 'torre') this.torre(lle, `${m}, recibido, ingrese a viento en cola pista ${p}, notifique final.`); }); }
      if (!o.length) add('Avisar posición en ruta', () => this.decirYo({ frec: { TWR: '123.50' }, torre: 'Tránsito' }, `A todos en la frecuencia, ${m}, ${alt} pies, en ruta de ${sal.nombre} a ${lle.nombre}.`));
    } else if (!S.libreOk) { const q = g.apAct ?? lle; add('Notificar pista libre', () => { if (q.tipo === 'torre') { this.decirYo(q, `${m}, pista libre.`, 'TWR'); this.torre(q, `${m}, recibido, ruede a plataforma. Bienvenido a ${q.nombre}.`, () => { S.libreOk = true; }); } else { this.decirYo(q, `${q.nombre} tránsito, ${m}, pista libre.`); S.libreOk = true; } }); } else o.push({ t: 'Nada más para informar', no: true });
    return o;
  }
  elegir(i) { const o = this.opciones()[i]; if (o && !o.no) { o.f(); return true; } return false; }
}
