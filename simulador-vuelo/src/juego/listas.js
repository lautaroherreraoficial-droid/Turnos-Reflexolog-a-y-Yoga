// Listas de chequeo de cada avion con deteccion automatica: cada renglon se tilda solo cuando el avion esta como corresponde.
// Orden y valores segun los manuales de operacion (POH) C152 1979 y C172N 1978. Material de juego: en un avion real se usa SU manual.
import { listasJet, EMERG_JET } from './jet.js';
const V = a => a.def.V, enVerde = a => a.motor.pAceite > 25;
const comb = a => a.def.id === 'c152' ? a.sw.selector === 1 : a.sw.selector === 2;
// t: renglon, r: respuesta, c: mando que se señala, ok(a, s, g): condicion, m: se confirma a mano (Enter), p: explicacion
export function listasDe(a) {
  if (a.def.jet) return listasJet(a);
  const c = a.def.id === 'c152', v = a.def.V, m = a.def.motor, sel = c ? 'ABIERTA' : 'EN AMBOS';
  return [
    { id: 'antes', titulo: 'Antes de arrancar', items: [
      { t: 'Inspección previa', r: 'COMPLETA', ok: (a, s) => s.inspeccion, m: true, p: 'La caminata alrededor del avión. Si arrancaste ya en la cabina, confirmala con Enter.' },
      { t: 'Cinturones y arneses', r: 'AJUSTADOS', c: 'cinturones', ok: a => a.sw.cinturones, p: 'Clic en la hebilla, sobre el asiento (mirá hacia abajo).' },
      { t: 'Traba de comandos', r: 'RETIRADA', c: 'traba', ok: a => !a.pre.traba, p: 'La banderita roja del volante. Con la traba puesta no hay comando de profundidad ni alabeo: es causa real de accidentes.' },
      { t: 'Selectora de combustible', r: sel, c: 'selector', ok: comb, p: c ? 'La llave del piso, entre los asientos. Clic para abrirla.' : 'En el piso, entre los asientos. AMBOS alimenta de los dos tanques.' },
      { t: 'Radios y equipos eléctricos', r: 'APAGADOS', c: 'avionica', ok: a => !a.sw.avionica, p: 'El arranque genera picos de tensión: la aviónica se prende después.' },
      { t: 'Freno de estacionamiento', r: 'PUESTO', c: 'frenoMano', ok: a => a.sw.frenoMano, p: 'Manija debajo del tablero a la izquierda, o tecla P.' },
      { t: 'Fusibles térmicos', r: 'ADENTRO', ok: () => false, m: true, p: 'Mirá la fila de botones negros: ninguno saltado. Confirmá con Enter.' }] },
    { id: 'arranque', titulo: 'Arranque del motor', items: [
      { t: 'Mezcla', r: 'RICA', c: 'mezcla', ok: a => a.ctl.mezcla > .97, p: 'Perilla roja, toda adentro. Rueda del mouse o tecla “.” (punto).' },
      { t: 'Aire caliente al carburador', r: 'FRÍO', c: 'carb', ok: a => !a.sw.carb, p: 'Perilla toda adentro.' },
      { t: 'Master (batería y alternador)', r: 'CONECTADO', c: 'bat', ok: a => a.sw.bat && a.sw.alt, p: 'Las dos teclas rojas.' },
      { t: 'Baliza', r: 'CONECTADA', c: 'baliza', ok: a => a.sw.baliza, p: 'Avisa a todos que la hélice va a girar.' },
      { t: 'Cebador', r: 'SEGÚN NECESIDAD · TRABADO', c: 'cebador', ok: (a, s) => (s.bombeos > 0 || a.motor.cht > 40) && a.sw.cebadorTrabado, p: 'Motor frío: 2 o 3 bombeos (clic) y volver a trabar (clic derecho). Más de 4 lo ahoga.' },
      { t: 'Acelerador', r: c ? 'ABIERTO 1/2 PULGADA' : 'ABIERTO 1/8 PULGADA', c: 'gas', ok: a => a.ctl.gas > .03 && a.ctl.gas < .30, p: 'Apenas adentro: entre 5 y 20 %. Teclas W y S.' },
      { t: 'Área de la hélice', r: '¡LIBRE!', ok: () => false, m: true, p: 'Mirá para los dos lados y gritá “¡Libre hélice!”. Enter para cantarlo.', voz: '¡Libre hélice!' },
      { t: 'Llave de magnetos', r: 'START', c: 'llave', ok: a => a.motor.anda, p: 'Mantené apretada la llave (o la tecla I) hasta que arranque y soltá. No más de 10 segundos seguidos.' },
      { t: 'Acelerador', r: '1000 RPM O MENOS', c: 'gas', ok: a => a.motor.anda && a.motor.rpm < 1150 && a.motor.rpm > 500, p: 'El motor frío no se exige.' },
      { t: 'Presión de aceite', r: 'EN VERDE', c: 'ins_oP', ok: a => a.motor.anda && enVerde(a), p: 'Tiene que subir en menos de 30 segundos. Si no sube, se corta el motor.' }] },
    { id: 'rodaje', titulo: 'Antes de rodar', items: [
      { t: 'Flaps', r: 'ARRIBA', c: 'flap', ok: a => a.sw.flapSel === 0 && a.sup.flap < 1, p: 'Palanca arriba del todo (tecla R).' },
      { t: 'Radios', r: 'CONECTADAS', c: 'com', ok: a => a.sw.avionica, p: 'Perilla COM del equipo de radio.' },
      { t: 'Transponder', r: 'STANDBY', c: 'xpdr', ok: a => a.sw.xpdr >= 1, p: 'Código 1200 para vuelo VFR.' },
      { t: 'Altímetro', r: 'QNH AJUSTADO', c: 'kollsman', ok: (a, s, g) => Math.abs(a.inst.kollsman - g.m.atm.qnh) < 1.6, p: 'Con el QNH en la ventanita, el altímetro marca la elevación del aeródromo. Tecla K: lo ajusta por vos.' },
      { t: 'Giro direccional', r: 'IGUAL A LA BRÚJULA', c: 'giro', ok: a => Math.abs(dif(a.inst.rumboGiro, a.rumboMag)) < 5 && a.inst.gyro > .5, p: 'Clic en la perilla del giro para sincronizarlo con la brújula. Necesita succión.' },
      { t: 'Luces de navegación', r: 'CONECTADAS', c: 'nav', ok: a => a.sw.nav, p: 'De noche son obligatorias; de día, buena costumbre.' },
      { t: 'Autorización o aviso de rodaje', r: 'POR RADIO', ok: (a, s) => s.rodajeOk, m: true, p: 'Tecla T: abrí la radio y pedí rodaje (con torre) o avisá en frecuencia (sin torre).' },
      { t: 'Freno de estacionamiento', r: 'LIBRE', c: 'frenoMano', ok: a => !a.sw.frenoMano, p: 'Tecla P.' },
      { t: 'Frenos', r: 'PROBADOS', ok: (a, s) => s.frenos, p: 'Apenas se mueva, tocá B: tiene que frenar parejo.' }] },
    { id: 'previo', titulo: 'Antes del despegue · punto de espera', items: [
      { t: 'Freno de estacionamiento', r: 'PUESTO', c: 'frenoMano', ok: a => a.sw.frenoMano && a.gs < 1, p: 'Frená antes de la pista, de cara al viento si se puede.' },
      { t: 'Puertas', r: 'CERRADAS Y TRABADAS', c: 'puertas', ok: a => a.sw.puertas, p: 'La manija del apoyabrazos izquierdo.' },
      { t: 'Comandos de vuelo', r: 'LIBRES Y CORRECTOS', ok: (a, s) => s.comandos, p: 'Llevá volante y pedales a los topes: flechas en las cuatro direcciones, Z y X.' },
      { t: 'Selectora de combustible', r: sel, c: 'selector', ok: comb },
      { t: 'Mezcla', r: 'RICA', c: 'mezcla', ok: a => a.ctl.mezcla > .97, p: 'Por debajo de 3000 pies siempre rica para despegar.' },
      { t: 'Compensador', r: 'DESPEGUE', c: 'compensador', ok: a => Math.abs(a.sw.compensador) < .08, p: 'Teclas Q y E, o la rueda de la consola.' },
      { t: 'Acelerador', r: m.rpmPrueba + ' RPM', c: 'gas', ok: a => Math.abs(a.motor.rpm - m.rpmPrueba) < 130, p: 'Es la prueba de motor. Freno puesto y W hasta 1700.' },
      { t: 'Magnetos', r: `CAÍDA MÁX ${m.caidaMag} · DIF ${m.difMag}`, c: 'llave', ok: (a, s) => s.magR !== null && s.magL !== null && a.sw.mag === 3, p: 'Clic izquierdo gira la llave atrás: BOTH → L → R. Mirá la caída, y volvé a BOTH con clic derecho.' },
      { t: 'Aire caliente', r: 'CAÍDA DE RPM · FRÍO', c: 'carb', ok: (a, s) => s.carbOk && !a.sw.carb, p: 'Sacalo: las RPM bajan un poco. Metelo de nuevo.' },
      { t: 'Instrumentos de motor y succión', r: 'EN VERDE', c: 'ins_vac', ok: a => a.vacio > 4.3 && enVerde(a) && a.motor.rpm > 1400, p: 'Aceite en verde, amperímetro sin descarga, succión entre 4,4 y 5,4.' },
      { t: 'Acelerador', r: '1000 RPM', c: 'gas', ok: a => a.motor.rpm < 1150, p: 'S para reducir.' },
      { t: 'Instrumentos de vuelo', r: 'AJUSTADOS', c: 'giro', ok: (a, s, g) => Math.abs(a.inst.kollsman - g.m.atm.qnh) < 1.6 && Math.abs(dif(a.inst.rumboGiro, a.rumboMag)) < 6 },
      { t: 'Luces y transponder', r: 'ESTROBO · ALT', c: 'estrobo', ok: a => a.sw.estrobo && a.sw.xpdr === 2, p: 'Estrobo conectado y transponder en ALT.' },
      { t: 'Flaps', r: c ? '0° A 10°' : 'ARRIBA', c: 'flap', ok: a => a.def.flaps.det[a.sw.flapSel] <= 10 },
      { t: 'Listo para despegar', r: 'POR RADIO', ok: (a, s) => s.despegueOk, m: true, p: 'Tecla T: con torre se pide autorización; sin torre se anuncia que entrás a pista.' },
      { t: 'Freno de estacionamiento', r: 'LIBRE', c: 'frenoMano', ok: a => !a.sw.frenoMano }] },
    { id: 'despegue', titulo: 'Despegue normal', items: [
      { t: 'Aire caliente', r: 'FRÍO', c: 'carb', ok: a => !a.sw.carb },
      { t: 'Alineado con el eje', r: 'RUMBO DE PISTA', ok: (a, s) => s.alineado, p: 'Entrá a la pista y apuntá al centro, con el giro en el rumbo de la pista.' },
      { t: 'Acelerador', r: 'A FONDO', c: 'gas', ok: a => a.ctl.gas > .97, p: 'Metelo parejo en 3 segundos y corregí con pedal derecho (D).' },
      { t: 'Rueda de nariz', r: `LEVANTAR A ${v.vr} KT`, ok: (a, s) => s.vr, p: 'Con la velocidad viva, tirá suave (flecha abajo) y esperá: el avión se va solo.' },
      { t: 'Ascenso inicial', r: `${v.subida[0]} A ${v.subida[1]} KT`, ok: (a, s) => !a.enSuelo && a.agl > 60 && a.inst.ias > v.subida[0] - 4 && a.inst.ias < v.subida[1] + 8, p: `Se regula con la nariz. Mejor régimen de ascenso: ${v.vy} nudos.` }] },
    { id: 'ascenso', titulo: 'Ascenso', items: [
      { t: 'Velocidad', r: `${v.vy} A ${v.vy + 13} KT`, ok: a => a.agl > 180 && a.inst.ias > v.vy - 5 && a.inst.ias < v.vy + 16 },
      { t: 'Acelerador', r: 'A FONDO', c: 'gas', ok: a => a.ctl.gas > .95 },
      { t: 'Flaps', r: 'ARRIBA', c: 'flap', ok: a => a.sw.flapSel === 0 },
      { t: 'Mezcla', r: 'RICA (< 3000 FT)', c: 'mezcla', ok: a => a.ctl.mezcla > .9 || a.inst.alt > 3000 }] },
    { id: 'crucero', titulo: 'Crucero', items: [
      { t: 'Nivelado', r: 'ALTURA ELEGIDA', ok: (a, s) => s.nivelado, p: 'Bajá la nariz, esperá que acelere y recién ahí reducí.' },
      { t: 'Potencia', r: c ? '1900 A 2550 RPM' : '2200 A 2700 RPM', c: 'gas', ok: a => a.motor.rpm > (c ? 1900 : 2200) && a.motor.rpm < (c ? 2550 : 2700) && a.ctl.gas < .95 },
      { t: 'Compensador', r: 'AJUSTADO', c: 'compensador', ok: (a, s) => s.nivelado && Math.abs(a.ctl.ele) < .12, p: 'Compensá hasta poder soltar el volante.' },
      { t: 'Mezcla', r: 'EMPOBRECER', c: 'mezcla', ok: a => a.ctl.mezcla < .97 && a.motor.phi > .85, m: true, p: 'Sacá de a poco la perilla roja hasta que el EGT haga pico y enriquecé un toque. Opcional en vuelos bajos: Enter para saltearlo.' }] },
    { id: 'llegada', titulo: 'Descenso y antes de aterrizar', items: [
      { t: 'Mezcla', r: 'RICA', c: 'mezcla', ok: a => a.ctl.mezcla > .95 },
      { t: 'Selectora de combustible', r: sel, c: 'selector', ok: comb },
      { t: 'Cinturones', r: 'AJUSTADOS', c: 'cinturones', ok: a => a.sw.cinturones },
      { t: 'Contacto con el aeródromo', r: 'POR RADIO', ok: (a, s) => s.llegadaOk, m: true, p: 'Tecla T a unos 10 km: posición, altura e intención.' },
      { t: 'Luz de aterrizaje', r: 'CONECTADA', c: 'aterrizaje', ok: a => a.sw.aterrizaje },
      { t: 'Aire caliente', r: 'CALIENTE', c: 'carb', ok: a => a.sw.carb, p: 'Antes de reducir: evita que se forme hielo en el carburador.' }] },
    { id: 'aterrizaje', titulo: 'Aterrizaje normal', items: [
      { t: 'Velocidad (flaps arriba)', r: '60 A 70 KT', ok: a => a.inst.ias < 74 && a.inst.ias > 56 && !a.enSuelo },
      { t: 'Flaps', r: `SEGÚN NECESIDAD (< ${v.vfe} KT)`, c: 'flap', ok: a => a.sw.flapSel >= 1, p: 'Tecla F, un punto por vez: viento en cola, básica y final.' },
      { t: 'Velocidad en final', r: `${v.aprox[0]} A ${v.aprox[1]} KT`, ok: a => a.sup.flap > 15 && a.inst.ias > v.aprox[0] - 3 && a.inst.ias < v.aprox[1] + 5 && a.agl < 200 },
      { t: 'Toque', r: 'RUEDAS PRINCIPALES PRIMERO', ok: (a, s) => s.toque, p: 'A unos 5 metros cortá potencia y sostené la nariz: que el avión se siente solo.' },
      { t: 'Frenado', r: 'EL MÍNIMO NECESARIO', ok: (a, s) => s.toque && a.gs < 12 }] },
    { id: 'despues', titulo: 'Después de aterrizar', items: [
      { t: 'Pista', r: 'LIBRE', ok: (a, s, g) => s.toque && !g.m.enPista(a.pos.x, a.pos.z, 8), p: 'Salí de la pista por la primera calle y recién ahí tocá el resto.' },
      { t: 'Flaps', r: 'ARRIBA', c: 'flap', ok: a => a.sw.flapSel === 0 },
      { t: 'Aire caliente', r: 'FRÍO', c: 'carb', ok: a => !a.sw.carb },
      { t: 'Estrobo y luz de aterrizaje', r: 'DESCONECTADAS', c: 'estrobo', ok: a => !a.sw.estrobo && !a.sw.aterrizaje },
      { t: 'Pista libre', r: 'POR RADIO', ok: (a, s) => s.libreOk, m: true }] },
    { id: 'asegurar', titulo: 'Asegurar el avión', items: [
      { t: 'Freno de estacionamiento', r: 'PUESTO', c: 'frenoMano', ok: a => a.sw.frenoMano && a.gs < 1 },
      { t: 'Radios y equipos eléctricos', r: 'APAGADOS', c: 'avionica', ok: a => !a.sw.avionica && a.sw.xpdr === 0 },
      { t: 'Mezcla', r: 'CORTADA', c: 'mezcla', ok: a => a.ctl.mezcla < .04, p: 'Se para cortando la mezcla, así no queda combustible en los cilindros.' },
      { t: 'Llave de magnetos', r: 'OFF', c: 'llave', ok: a => a.sw.mag === 0 && a.motor.rpm < 5 },
      { t: 'Master y luces', r: 'DESCONECTADO', c: 'bat', ok: a => !a.sw.bat && !a.sw.alt },
      { t: 'Traba de comandos', r: 'COLOCADA', c: 'traba', ok: a => a.pre.traba }] },
  ];
}
const dif = (a, b) => { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
export const EMERGENCIAS = a => a.def.jet ? EMERG_JET(a) : [
  { t: 'Falla de motor en la carrera', p: ['Acelerador: CORTADO', 'Frenos: APLICAR', 'Flaps: ARRIBA', 'Mezcla: CORTADA', 'Magnetos y master: OFF'] },
  { t: 'Falla de motor recién despegado', p: [`Nariz abajo YA: ${a.def.V.planeo} KT`, 'Aterrizá adelante, virajes de no más de 30°', 'NO vuelvas a la pista por debajo de 800 ft', 'Mezcla y selectora: CORTADAS', 'Magnetos: OFF · Flaps: según necesidad · Master: OFF'] },
  { t: 'Falla de motor en vuelo (intento de rearranque)', p: [`Planeo: ${a.def.V.planeo} KT y elegí un campo`, 'Aire caliente: CALIENTE', `Selectora: ${a.def.id === 'c152' ? 'ABIERTA' : 'AMBOS'}`, 'Mezcla: RICA', 'Magnetos: BOTH (START si la hélice paró)', 'Cebador: ADENTRO Y TRABADO'] },
  { t: 'Entrada en pérdida', p: ['Aflojá el volante (bajar la nariz)', 'Potencia a fondo', 'Alas niveladas con pedales', 'Salí suave del picado'] },
  { t: 'Barrena', p: ['Acelerador: REDUCIDO', 'Alerones: NEUTRALES', 'Pedal CONTRARIO a fondo', 'Volante adelante con decisión', 'Al parar el giro: pedales al centro y recuperar suave'] },
];
// Seguimiento de lo que el piloto va haciendo (pruebas de motor, topes de comandos, etc.)
export class Seguimiento {
  constructor() { Object.assign(this, { inspeccion: false, bombeos: 0, rodajeOk: false, frenos: false, comandos: false, magR: null, magL: null, carbOk: false, despegueOk: false, alineado: false, vr: false, nivelado: false, llegadaOk: false, toque: false, libreOk: false, ext: [0, 0, 0, 0, 0, 0], tn: 0, tm: 0, base: 0 }); }
  paso(a, dt, g) {
    a.gs = Math.hypot(a.vel.x, a.vel.z) / .514444; const c = a.ctl, s = this;
    if (a.enSuelo && !a.pre.traba) { [c.ele, -c.ele, c.ail, -c.ail, c.rud, -c.rud].forEach((v, i) => { if (v > .88) s.ext[i] = 1; }); if (s.ext.every(v => v)) s.comandos = true; }
    if (a.enSuelo && (c.frenoI > .5 || c.frenoD > .5) && a.gs > 1.5 && a.gs < 30) s.frenos = true;
    const r = a.motor.rpm; if (a.enSuelo && a.motor.anda && r > 1350) { if (a.sw.mag === 3 && !a.sw.carb) { s.base = s.base ? s.base + (r - s.base) * Math.min(1, dt * 1.5) : r; s.tm = 0; } else if (a.sw.mag === 1 || a.sw.mag === 2) { s.tm += dt; if (s.tm > 1.1 && s.base) s[a.sw.mag === 1 ? 'magR' : 'magL'] = Math.max(0, Math.round(s.base - r)); } if (a.sw.mag === 3 && a.sw.carb) { s.tc = (s.tc ?? 0) + dt; if (s.tc > .9) { s.carbOk = true; s.carbC = Math.max(0, Math.round(s.base - r)); } } }
    const p = g.m.enPista(a.pos.x, a.pos.z); if (p && a.enSuelo && g.sal && p.p === g.sal.p && Math.abs(dif(a.rumbo, g.sal.rumbo)) < 6 && Math.abs(p.t) < p.p.ancho * .28) s.alineado = true; if (a.enSuelo && a.inst.ias > a.def.V.vr - 6 && a.cabeceo > 2.5) s.vr = true; if (!a.enSuelo) s.vr = true;
    s.tn = !a.enSuelo && a.agl > 230 && Math.abs(a.inst.vsi) < 180 && a.inst.ias > (a.def.motores ? a.def.j.vmin[0] : a.def.V.vy) + 8 ? s.tn + dt : 0; if (s.tn > 6) s.nivelado = true;
  }
}
export class Listas {
  constructor(a) { this.a = a; this.L = listasDe(a); this.i = 0; this.L.forEach(l => l.items.forEach(x => { x.hecho = false; })); }
  get act() { return this.L[this.i]; }
  get item() { return this.act?.items.find(x => !x.hecho); }
  completa(l = this.act) { return l.items.every(x => x.hecho); }
  ir(id) { const k = this.L.findIndex(l => l.id === id); if (k >= 0) this.i = k; }
  // tilda solo; los de memoria se tildan en orden
  paso(s, g) { const l = this.act; if (!l) return null; let nuevo = null; for (const x of l.items) { if (x.hecho) continue; if (x.ok(this.a, s, g)) { x.hecho = true; nuevo = x; continue; } break; } return nuevo; }
  confirmar() { const x = this.item; if (x?.m) { x.hecho = true; return x; } return null; }
  puntaje() { let h = 0, t = 0; for (const l of this.L) for (const x of l.items) { t++; if (x.hecho && !x.salteado) h++; } return h / t; }
}
