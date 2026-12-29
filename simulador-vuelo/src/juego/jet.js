// Todo lo propio del Vision Jet: listas, emergencias, vuelta al avion, instructor y piloto automatico.
// Las listas siguen el orden publico del avion, resumidas para el juego. En un avion real se usa SU manual.
import { clamp, angDif, norm360, tender, RAD, KT } from '../fisica/util.js'; import { Piloto, enEje } from './piloto.js'; import * as CIT from './citation.js'; import * as EAG from './f15.js';
const PROPIO = { cj3: CIT, f15: EAG };
const dif = (a, b) => angDif(a, b), sinRojos = (a, s, g) => !g.cab?.avisos || !g.cab.avisos(a).some(x => x[1] === 2);
export function listasJet(a) {
  const Q = PROPIO[a.def.id]; if (Q) return Q.listas(a);
  const v = a.def.V; return [
    { id: 'antes', titulo: 'Antes de arrancar', items: [
      { t: 'Inspección previa', r: 'COMPLETA', ok: (a, s) => s.inspeccion, m: true, p: 'La vuelta alrededor del avión. Si arrancaste ya en la cabina, confirmala con Enter.' },
      { t: 'Puerta', r: 'CERRADA Y TRABADA', c: 'puertas', ok: a => a.sw.puertas, p: 'Es una puerta de cabina presurizada. La manija está atrás a tu izquierda: barra espaciadora para verla.' },
      { t: 'Cinturones y arneses', r: 'AJUSTADOS', c: 'cinturones', ok: a => a.sw.cinturones, p: 'Clic en la hebilla, sobre el asiento.' },
      { t: 'Freno de estacionamiento', r: 'PUESTO', c: 'frenoMano', ok: a => a.sw.frenoMano, p: 'Perilla debajo de las teclas, o tecla P.' },
      { t: 'Palanca del tren', r: 'ABAJO', c: 'tren', ok: a => a.sw.tren, p: 'La que termina en una ruedita blanca. En tierra no se mueve, pero siempre se mira.' },
      { t: 'Palanca de potencia', r: 'RALENTÍ', c: 'gas', ok: a => a.ctl.gas < .02, p: 'Toda hacia atrás. Tecla S.' },
      { t: 'Combustible', r: 'ABIERTO', c: 'selector', ok: a => a.sw.selector === 1, p: 'La llave roja de la consola. Solo se cierra en una emergencia.' },
      { t: 'Perilla de motor', r: 'OFF', c: 'llave', ok: a => a.sw.mag === 0 }] },
    { id: 'arranque', titulo: 'Arranque del motor', items: [
      { t: 'Baterías', r: 'CONECTADAS', c: 'bat', ok: a => a.sw.bat, p: 'Tecla roja BAT. Las pantallas tardan unos segundos en despertar.' },
      { t: 'Voltaje', r: '24 V O MÁS', c: 'ins_mapa', ok: a => a.volt >= 23.5, p: 'Con batería floja el arranque sale caliente. Se lee en la columna de la izquierda de la segunda pantalla.' },
      { t: 'Baliza', r: 'CONECTADA', c: 'baliza', ok: a => a.sw.baliza, p: 'Avisa a todos que la turbina va a arrancar.' },
      { t: 'Zona de la turbina', r: '¡LIBRE!', ok: () => false, m: true, p: 'Nadie arriba, atrás ni cerca de la toma. Enter para cantarlo.', voz: '¡Libre turbina!' },
      { t: 'Perilla de motor', r: 'RUN', c: 'llave', ok: a => a.sw.mag === 3, p: 'A la izquierda de tu pantalla. Le da el mando a la computadora del motor (FADEC).' },
      { t: 'Botón ENGINE START', r: 'APRETAR', c: 'arranque', ok: a => a.motor.arrancando || a.motor.sec > 0 || a.motor.anda, p: 'Un solo toque (o tecla I). El FADEC hace todo: gira, mete combustible y chispa.' },
      { t: 'ITT', r: 'POR DEBAJO DE 850 °C', c: 'ins_tac', ok: a => a.motor.anda && a.motor.itt < 850, p: 'Es la temperatura de la turbina. Miralas subir: si se dispara, perilla en OFF.' },
      { t: 'N1 y presión de aceite', r: 'ESTABLES', c: 'ins_tac', ok: a => a.motor.anda && a.motor.n1 > 27 && a.motor.pAceite > 30, p: 'N1 cerca de 30 % y aceite en verde.' },
      { t: 'Generador', r: 'CONECTADO', c: 'alt', ok: a => a.sw.alt, p: 'Tecla roja GEN. La carga tiene que pasar a positiva.' }] },
    { id: 'rodaje', titulo: 'Antes de rodar', items: [
      { t: 'Transponder', r: 'STANDBY', c: 'xpdr', ok: a => a.sw.xpdr >= 1, p: 'La tercera pantalla táctil. Código 1200 para vuelo VFR.' },
      { t: 'Altímetro', r: 'QNH AJUSTADO', c: 'kollsman', ok: (a, s, g) => Math.abs(a.inst.kollsman - g.m.atm.qnh) < 1.6, p: 'Perilla BARO. Tecla K: lo ajusta por vos.' },
      { t: 'Luces de navegación', r: 'CONECTADAS', c: 'nav', ok: a => a.sw.nav },
      { t: 'Luz de rodaje', r: 'CONECTADA', c: 'taxi', ok: a => a.sw.taxi },
      { t: 'Autorización o aviso de rodaje', r: 'POR RADIO', ok: (a, s) => s.rodajeOk, m: true, p: 'Tecla T: abrí la radio y pedí rodaje.' },
      { t: 'Freno de estacionamiento', r: 'LIBRE', c: 'frenoMano', ok: a => !a.sw.frenoMano, p: 'Tecla P. Con 35 a 40 % de N1 empieza a moverse; después rueda solo en ralentí.' },
      { t: 'Frenos', r: 'PROBADOS', ok: (a, s) => s.frenos, p: 'Apenas se mueva, tocá B. La rueda de nariz va suelta: se dobla frenando de un lado.' }] },
    { id: 'previo', titulo: 'Antes del despegue · punto de espera', items: [
      { t: 'Freno de estacionamiento', r: 'PUESTO', c: 'frenoMano', ok: a => a.sw.frenoMano && a.gs < 1 },
      { t: 'Comandos de vuelo', r: 'LIBRES Y CORRECTOS', ok: (a, s) => s.comandos, p: 'Llevá el comando y los pedales a los topes: flechas en las cuatro direcciones, Z y X. En la cola en V las dos superficies hacen de timón y de profundor.' },
      { t: 'Flaps', r: '50 %', c: 'flap', ok: a => a.sw.flapSel === 1 && a.sup.flap > 14, p: 'Se despega con medio flap. Tecla F.' },
      { t: 'Compensador', r: 'DESPEGUE', c: 'compensador', ok: a => Math.abs(a.sw.compensador) < .08, p: 'La marquita blanca dentro de la franja verde. Teclas Q y E.' },
      { t: 'Combustible', r: 'SUFICIENTE Y PAREJO', c: 'ins_comb', ok: a => a.comb.I + a.comb.D > 150 && Math.abs(a.comb.I - a.comb.D) < 95, p: 'Una turbina abajo gasta mucho: mirá galones y autonomía.' },
      { t: 'Calefacción del pitot', r: 'CONECTADA', c: 'pitot', ok: a => a.sw.pitot, p: 'Siempre conectada para volar.' },
      { t: 'Motor', r: 'EN VERDE', c: 'ins_tac', ok: a => a.motor.anda && a.motor.pAceite > 30 && a.motor.itt < 800 },
      { t: 'Luces y transponder', r: 'ESTROBO · ALT', c: 'estrobo', ok: a => a.sw.estrobo && a.sw.xpdr === 2 },
      { t: 'Avisos en pantalla', r: 'NINGUNO EN ROJO', c: 'ins_adi', ok: sinRojos, p: 'Cuadro de abajo a la derecha en tu pantalla. En rojo no se despega.' },
      { t: 'Listo para despegar', r: 'POR RADIO', ok: (a, s) => s.despegueOk, m: true, p: 'Tecla T: pedí autorización.' },
      { t: 'Freno de estacionamiento', r: 'LIBRE', c: 'frenoMano', ok: a => !a.sw.frenoMano }] },
    { id: 'despegue', titulo: 'Despegue', items: [
      { t: 'Alineado con el eje', r: 'RUMBO DE PISTA', ok: (a, s) => s.alineado },
      { t: 'Potencia', r: 'DESPEGUE', c: 'gas', ok: a => a.ctl.gas > .97, p: 'Adelante parejo, en 3 o 4 segundos. La turbina tarda en responder: es normal.' },
      { t: 'Motor', r: 'N1 ARRIBA DE 90 %', c: 'ins_tac', ok: a => a.motor.n1 > 90 },
      { t: 'Rueda de nariz', r: `LEVANTAR A ${v.vr} KT`, ok: (a, s) => s.vr, p: 'Tirá suave (flecha abajo) y buscá unos 8 grados de nariz arriba.' },
      { t: 'Ascenso inicial', r: 'VARIÓMETRO POSITIVO', ok: a => !a.enSuelo && a.agl > 25 && a.inst.vsi > 200 }] },
    { id: 'ascenso', titulo: 'Ascenso', items: [
      { t: 'Tren', r: 'ARRIBA', c: 'tren', ok: a => !a.sw.tren && a.ext < .03, p: `Con ascenso confirmado, tecla H. Se guarda por debajo de ${v.vlr} nudos.` },
      { t: 'Flaps', r: '0 % (115 KT O MÁS)', c: 'flap', ok: a => a.sw.flapSel === 0 && a.sup.flap < 1, p: 'Tecla R.' },
      { t: 'Potencia', r: 'MÁXIMA CONTINUA', c: 'gas', ok: a => a.ctl.gas > .78 && a.ctl.gas < .965, p: 'Una muesca atrás de despegue: entre 80 y 96 %.' },
      { t: 'Velocidad', r: `${v.subida[0]} A ${v.subida[1]} KT`, ok: a => a.agl > 180 && a.inst.ias > v.subida[0] - 8 && a.inst.ias < v.subida[1] + 25 },
      { t: 'Luces de rodaje y aterrizaje', r: 'DESCONECTADAS', c: 'taxi', ok: a => !a.sw.taxi && !a.sw.aterrizaje }] },
    { id: 'crucero', titulo: 'Crucero', items: [
      { t: 'Nivelado', r: 'ALTURA ELEGIDA', ok: (a, s) => s.nivelado, p: 'Empezá a bajar la nariz 200 pies antes: este avión trepa rápido.' },
      { t: 'Velocidad', r: `MENOS DE ${v.vno} KT`, c: 'gas', ok: (a, s) => s.nivelado && a.inst.ias < v.vno && a.ctl.gas < .9, p: `La máxima es ${v.vne}. Abajo, con el aire denso, se pasa enseguida: reducí a tiempo.` },
      { t: 'Compensador', r: 'AJUSTADO', c: 'compensador', ok: (a, s) => s.nivelado && Math.abs(a.ctl.ele) < .16 },
      { t: 'Avisos en pantalla', r: 'NINGUNO EN ROJO', c: 'ins_adi', ok: sinRojos }] },
    { id: 'llegada', titulo: 'Descenso y antes de aterrizar', items: [
      { t: 'Contacto con el aeródromo', r: 'POR RADIO', ok: (a, s) => s.llegadaOk, m: true, p: 'Tecla T a unos 20 km: posición, altura e intención.' },
      { t: 'Cinturones', r: 'AJUSTADOS', c: 'cinturones', ok: a => a.sw.cinturones },
      { t: 'Luz de aterrizaje', r: 'CONECTADA', c: 'aterrizaje', ok: a => a.sw.aterrizaje },
      { t: 'Velocidad', r: 'MENOS DE 190 KT', c: 'gas', ok: a => a.inst.ias < 191, p: 'Un jet no frena solo: hay que reducir con 15 km de anticipación.' },
      { t: 'Flaps', r: '50 % (< 190 KT)', c: 'flap', ok: a => a.sw.flapSel >= 1, p: 'Tecla F.' },
      { t: 'Tren', r: `ABAJO (< ${v.vle} KT)`, c: 'tren', ok: a => a.sw.tren && a.ext > .97, p: 'Tecla H. Esperá las tres luces verdes.' }] },
    { id: 'aterrizaje', titulo: 'Aterrizaje', items: [
      { t: 'Tren', r: 'TRES VERDES', c: 'tren', ok: a => a.sw.tren && a.ext > .97, p: 'Se vuelve a mirar en final. Siempre.' },
      { t: 'Flaps', r: `100 % (< ${v.vfe} KT)`, c: 'flap', ok: a => a.sw.flapSel === 2 },
      { t: 'Velocidad en final', r: `${v.aprox[0]} A ${v.aprox[1]} KT`, ok: a => a.sup.flap > 30 && a.inst.ias > v.aprox[0] - 3 && a.inst.ias < v.aprox[1] + 6 && a.agl < 260 },
      { t: 'Toque', r: 'RUEDAS PRINCIPALES PRIMERO', ok: (a, s) => s.toque, p: 'A 10 metros potencia a ralentí y nariz apenas arriba. No flota mucho.' },
      { t: 'Frenado', r: 'PAREJO', ok: (a, s) => s.toque && a.gs < 14, p: 'No hay hélice que frene: se usan los frenos (B).' }] },
    { id: 'despues', titulo: 'Después de aterrizar', items: [
      { t: 'Pista', r: 'LIBRE', ok: (a, s, g) => s.toque && !g.m.enPista(a.pos.x, a.pos.z, 8), p: 'Salí de la pista y recién ahí tocá el resto.' },
      { t: 'Flaps', r: '0 %', c: 'flap', ok: a => a.sw.flapSel === 0, p: 'Mirá bien qué palanca tocás: flaps, NO tren.' },
      { t: 'Calefacción del pitot', r: 'DESCONECTADA', c: 'pitot', ok: a => !a.sw.pitot },
      { t: 'Estrobo y luz de aterrizaje', r: 'DESCONECTADAS', c: 'estrobo', ok: a => !a.sw.estrobo && !a.sw.aterrizaje },
      { t: 'Pista libre', r: 'POR RADIO', ok: (a, s) => s.libreOk, m: true }] },
    { id: 'asegurar', titulo: 'Asegurar el avión', items: [
      { t: 'Freno de estacionamiento', r: 'PUESTO', c: 'frenoMano', ok: a => a.sw.frenoMano && a.gs < 1 },
      { t: 'Palanca de potencia', r: 'RALENTÍ', c: 'gas', ok: a => a.ctl.gas < .02, p: 'En la vida real se la deja un par de minutos en ralentí para que se enfríe pareja.' },
      { t: 'Perilla de motor', r: 'OFF', c: 'llave', ok: a => a.sw.mag === 0 && !a.motor.anda },
      { t: 'Baterías, generador y luces', r: 'DESCONECTADO', c: 'bat', ok: a => !a.sw.bat && !a.sw.alt }] },
  ];
}
export const EMERG_JET = a => PROPIO[a.def.id]?.emergencias(a) ?? [
  { t: 'Falla de motor en la carrera', p: ['Potencia: RALENTÍ', 'Frenos: A FONDO', 'Perilla de motor: OFF', 'Combustible: CORTE', 'Baterías: OFF con el avión detenido'] },
  { t: 'Se apaga la turbina en vuelo', p: [`Planeo: ${a.def.V.planeo} KT, flaps 0 % y tren ARRIBA`, 'Apuntá al aeródromo más cercano (segunda pantalla)', 'Combustible: ABIERTO · Perilla: RUN', 'Botón ENGINE START: APRETAR', 'Si no arranca y no llegás a una pista: PARACAÍDAS'] },
  { t: 'Paracaídas del avión entero (CAPS)', p: ['Es para cuando ya no hay salida segura: falla de motor sin pista, pérdida de control, choque', 'Decidilo ALTO: abajo no alcanza a abrirse', 'Bajá la velocidad todo lo que puedas', 'Manija roja del techo: TIRAR (dos clics, o MAYÚS + P dos veces)', 'Perilla de motor: OFF · Combustible: CORTE · posición de impacto'] },
  { t: 'Fuego en el motor', p: ['Potencia: RALENTÍ', 'Perilla de motor: OFF', 'Combustible: CORTE', 'NO intentes rearrancar', `Planeo ${a.def.V.planeo} KT a una pista, o paracaídas`] },
  { t: 'Entrada en pérdida', p: ['Nariz ABAJO', 'Potencia a fondo (la turbina tarda unos segundos)', 'Alas niveladas', 'Salí suave y recién ahí guardá flaps'] },
  { t: 'Exceso de velocidad', p: ['Potencia: RALENTÍ', 'Alas niveladas', 'Levantá la nariz DE A POCO', `Máxima ${a.def.V.vne} KT · tren ${a.def.V.vle} · flaps 50 % 190 · flaps 100 % ${a.def.V.vfe}`] },
];
export const AYUDA_JET = { gas: 'arrastrá o rueda', compensador: 'rueda', kollsman: 'rueda · clic = QNH', giro: 'clic = igualar', llave: 'clic cambia OFF / RUN', arranque: 'un clic', flap: 'clic baja un punto · clic derecho sube', tren: 'clic sube o baja (tecla H)', caps: 'SOLO EMERGENCIA · dos clics', selector: 'clic cambia', com: 'clic pasa a activa · rueda cambia', navf: 'clic o rueda cambia el VOR', xpdr: 'clic cambia modo' };
export const ayudaJet = (def, id) => PROPIO[def.id]?.AYUDA[id] ?? AYUDA_JET[id];
export function hallazgosJet(a, r) { const Q = PROPIO[a.def.id]; if (Q) return Q.hallazgos(a, r); a.pre.aguaI = r() < .30 ? 1 : 0; a.pre.aguaD = r() < .30 ? 1 : 0; a.motor.aceite = r() < .3 ? 2.0 + r() * .4 : 3 + r() * .9; a.pre.tapaFloja = r() < .22 ? (r() < .5 ? 'I' : 'D') : null; }
export function puntosJet(a, F, a3d) {
  const Q = PROPIO[a.def.id]; if (Q) return Q.puntos(a, F, a3d);
  const E = a3d.E, e = F.eje, A = F.ala, P = a3d.puntos, q = a.def.motor, g = v => Math.round(v / 3.785), ye = x => A.y + Math.tan(A.diedro * RAD) * x; const [px, py, pz] = F.pitot;
  const tanque = k => { const fl = a.pre.tapaFloja === k; if (fl) a.pre.tapaFloja = null; return { tipo: 'nivel', titulo: `Tanque ${k === 'I' ? 'izquierdo' : 'derecho'}`, valor: a.comb[k] / (a.def.comb.usable / 2), texto: (fl ? 'La tapa estaba FLOJA: en vuelo se chupa el combustible por ahí. Quedó asegurada. ' : '') + `Hay ${g(a.comb[k])} galones de Jet A. Ojo con quien carga: nafta de avión en una turbina, o Jet A en un Cessna, termina mal.` }; };
  const dren = k => () => { const w = a.pre['agua' + k], o = { tipo: 'muestra', jet: true, titulo: `Muestra del tanque ${k === 'I' ? 'izquierdo' : 'derecho'}`, agua: w, texto: w ? 'Hay agua en el fondo del frasco. Tirala y volvé a drenar hasta que salga limpia.' : 'Color paja y transparente: Jet A limpio, sin agua ni basura.' }; if (w) { a.pre['agua' + k] = w > .5 ? .5 : 0; o.repetir = true; } return o; };
  return [
    { id: 'cabina', p: [-.85, .15, -1.0], n: 'Cabina', v: 'Revisar cabina y papeles', f: () => ({ titulo: 'Cabina', texto: `Palanca del tren ABAJO, perilla de motor en OFF, seguro de la manija del paracaídas RETIRADO. Baterías un momento: ${g(a.comb.I)} galones a la izquierda y ${g(a.comb.D)} a la derecha. Papeles, manual y matafuegos a bordo.` }) },
    { id: 'pitot', p: [-px - .1, py, pz], n: 'Tubos pitot', v: 'Quitar las fundas de los pitot', f: () => { a.pre.fundaPitot = false; return { titulo: 'Tubos pitot', texto: 'Las dos fundas retiradas y los orificios limpios. Con las fundas puestas, la velocidad queda clavada en cero en plena carrera.' }; } },
    { id: 'caps', p: [0, .22, -3.1], n: 'Tapa del paracaídas', v: 'Revisar la tapa del paracaídas', f: () => ({ titulo: 'Paracaídas (CAPS)', texto: 'El paracaídas viaja plegado en la nariz y sale con un cohete. La tapa tiene que estar pareja y sellada. No te apoyes ahí.' }) },
    { id: 'nariz', p: [0, e.ny + .25, e.nz], n: 'Tren de nariz', v: 'Revisar rueda, amortiguador y compuertas', f: () => ({ titulo: 'Tren de nariz', texto: 'Neumático inflado, amortiguador limpio y sin pérdidas, compuertas firmes. La rueda gira libre: no tiene dirección.' }) },
    { id: 'estatica', p: [.85, -.14, -.95], n: 'Toma estática derecha', v: 'Verificar toma estática', f: () => ({ titulo: 'Toma estática', texto: 'El agujerito está limpio. De ahí salen la altura, el variómetro y la velocidad.' }) },
    { id: 'tapaD', p: P.tapaD, n: 'Tanque derecho', v: 'Medir combustible y cerrar la tapa', f: () => tanque('D') },
    { id: 'drenD', p: [2.3, ye(2.3) - .15, -.2], n: 'Drenaje derecho', v: 'Tomar muestra de combustible', f: dren('D') },
    { id: 'botas', p: [3.1, ye(3.1), -.45], n: 'Borde de ataque', v: 'Revisar las botas antihielo', f: () => ({ titulo: 'Botas antihielo', texto: 'La goma negra del borde se infla en vuelo para romper el hielo. Sin tajos, parches ni burbujas.' }) },
    { id: 'aleronD', p: [4.4, ye(4.4), 1.25], n: 'Alerón y flap derechos', v: 'Mover alerón y revisar bisagras', f: () => { a3d.pruebaAl = 1; return { titulo: 'Alerón derecho', texto: 'Sube uno, baja el otro. Bisagras, guías de flap y descargadores de estática en orden.' }; } },
    { id: 'ruedaD', p: [e.px, e.py + .2, e.pz + .9], n: 'Tren derecho', v: 'Revisar neumático, freno y compuerta', f: () => ({ titulo: 'Tren derecho', texto: 'Inflado parejo, sin telas a la vista. Disco sano: en un jet los frenos trabajan de verdad.' }) },
    { id: 'cola', p: [.9, .9, 3.9], n: 'Cola en V', v: 'Mover y revisar la cola en V', f: () => ({ titulo: 'Cola en V', texto: 'Dos superficies hacen todo: juntas son profundor, opuestas son timón. Se mueven libres hasta el tope y sin juego.' }) },
    { id: 'escape', p: [0, 1.0, 3.7], n: 'Escape de la turbina', v: 'Mirar el escape', f: () => ({ titulo: 'Escape', texto: 'Sin aceite, sin álabes dañados, sin objetos sueltos. Si recién voló, NO se toca: quema.' }) },
    { id: 'toma', p: [0, 1.0, .75], n: 'Toma de aire de la turbina', v: 'Quitar la tapa y mirar el ventilador', f: () => { a.pre.tomaMotor = false; return { titulo: 'Toma de aire', texto: 'Tapas retiradas. Ventilador sin mellas, gira suave con la mano y no hay nada adentro. Un trapo olvidado ahí arruina la turbina entera.' }; } },
    { id: 'aceite', p: [-.4, 1.0, 1.9], n: 'Aceite', v: 'Mirar el visor de aceite', f: () => { const b = a.motor.aceite < q.aceiteMin; const o = { tipo: 'aceite', titulo: 'Nivel de aceite', valor: a.motor.aceite, min: q.aceiteMin, max: q.aceiteMax, texto: b ? `Marca ${a.motor.aceite.toFixed(1)} cuartos: por debajo del mínimo de ${q.aceiteMin}. Así NO se vuela.` : `Marca ${a.motor.aceite.toFixed(1)} cuartos. Mínimo ${q.aceiteMin}, máximo ${q.aceiteMax}. Bien.` }; if (b) { o.boton = 'Agregar 1,5 cuartos de aceite'; o.accion = () => { a.motor.aceite += 1.5; }; o.repetir = true; } return o; } },
    { id: 'ruedaI', p: [-e.px, e.py + .2, e.pz + .9], n: 'Tren izquierdo y calzos', v: 'Revisar tren y sacar los calzos', f: () => { a.pre.calzos = false; return { titulo: 'Tren izquierdo', texto: 'Neumático, freno y compuerta en orden. Calzos retirados de los dos lados: ahora puede rodar.' }; } },
    { id: 'aleronI', p: [-4.4, ye(4.4), 1.25], n: 'Alerón y flap izquierdos', v: 'Mover alerón y revisar bisagras', f: () => { a3d.pruebaAl = 1; return { titulo: 'Alerón izquierdo', texto: 'Libre y correcto.' }; } },
    { id: 'drenI', p: [-2.3, ye(2.3) - .15, -.2], n: 'Drenaje izquierdo', v: 'Tomar muestra de combustible', f: dren('I') },
    { id: 'tapaI', p: P.tapaI, n: 'Tanque izquierdo', v: 'Medir combustible y cerrar la tapa', f: () => tanque('I') },
  ];
}
// lo que cambia cuando el instructor resuelve un renglon. Devuelve true si lo tomo
export function resolverJet(M, l, x, mover) {
  const Q = PROPIO[M.g.a.def.id]; if (Q) return Q.resolver(M, l, x, mover);
  const g = M.g, a = g.a, s = a.sw, c = a.ctl, aseg = l.id === 'asegurar', des = l.id === 'despues', aire = !a.enSuelo, ias = a.inst.ias;
  switch (x.c) {
    case 'llave': s.mag = /RUN/.test(x.r) ? 3 : 0; break; case 'arranque': M.accion('arranque'); break; case 'tren': if (/ARRIBA/.test(x.r)) { if (aire && a.agl > 15) s.tren = false; } else if (!aire || ias < a.def.V.vle - 2) s.tren = true; else return true; break;
    case 'gas': if (/RALENTÍ/.test(x.r)) mover(c, 'gas', 0, 2); else if (/DESPEGUE/.test(x.r)) mover(c, 'gas', 1, 3); else if (/CONTINUA/.test(x.r)) mover(c, 'gas', .92, 3); else mover(c, 'gas', /190/.test(x.r) ? .22 : .60, 4); break;
    case 'flap': if (/^50/.test(x.r)) { if (!aire || ias < 188) s.flapSel = 1; } else if (/^100/.test(x.r)) { if (ias < a.def.V.vfe - 1) s.flapSel = 2; } else if (!aire || ias > 112) s.flapSel = 0; break;
    case 'bat': s.bat = !aseg; s.avionica = s.bat; if (aseg) { for (const n of ['alt', 'baliza', 'nav', 'estrobo', 'taxi', 'aterrizaje', 'pitot', 'tablero']) s[n] = false; s.xpdr = 0; } break; case 'alt': s.alt = true; break;
    case 'selector': s.selector = 1; break; case 'pitot': s.pitot = !des; break; case 'taxi': s.taxi = !/DESC/.test(x.r); if (!s.taxi) s.aterrizaje = false; break; case 'ins_mapa': case 'ins_tac': case 'ins_adi': case 'ins_comb': return true; default: return false;
  } g.audio?.clic?.(); return true;
}
// ---------------------------------------------------------------- piloto de los jets: los numeros salen de la ficha j de cada avion
export class PilotoJet extends Piloto {
  constructor(av, mundo, de, a) { super(av, mundo, de, a); const d = Math.hypot(de.x - a.x, de.z - a.z), J = this.J = av.def.j; this.D = J.D; this.hE = J.D * .054 / .3048 - 153; this.crucero = J.alt[d < 60000 ? 0 : 1] + a.elev; this.vc = J.vc[d < 60000 ? 0 : 1]; this.fz = av.def.id === 'f15'; }
  paso(dt) {
    const a = this.a, u = this.u, V = a.def.V, J = this.J, s = a.sw, ias = a.inst.ias, agl = a.agl / .3048, nF = a.def.flaps.det.length - 1; this.t += dt;
    switch (this.fase) {
      case 'carrera': { const e = enEje(this.sal, a.pos.x, a.pos.z), d = angDif(this.sal.rumbo - clamp(e.t * 1.0, -7, 7), a.rumbo); a.ctl.gas = Math.min(1, a.ctl.gas + dt / 3.5); a.ctl.rud = clamp(d * .10 - a.rr / RAD * .035, -1, 1); a.ctl.ail = clamp(-a.alabeo * .03, -1, 1); u.iP = .1; if (ias > V.vr - 2) { this.pr = Math.min(J.rota, (this.pr ?? a.cabeceo) + dt * 3); u.pitch = this.pr; u.cabecear(this.pr, dt); } else a.ctl.ele = .05; if (this.fz && !a.enSuelo && agl > 5) { a.ctl.gas = Math.min(a.ctl.gas, .8); if (a.vel.y > 1) s.tren = false; } if (agl > 45 && !a.enSuelo && a.vel.y > 1) { s.tren = false; this.fase = 'ascenso'; u.iB = 0; } break; }
      case 'ascenso': { const falta = this.crucero - a.pos.y / .3048, fr = clamp(a.inst.vsi * (this.fz ? .22 : .16), 80, this.fz ? 6000 : 700); if (a.ext < .03) a.ctl.gas = tender(a.ctl.gas, falta < (this.fz ? 3500 : 900) ? J.gas2 : J.gas, .8, dt); if (s.flapSel && ias > J.flapV && agl > 250) s.flapSel = 0; if (s.tren && a.agl > 15) s.tren = false; u.velocidad(s.flapSel ? J.v0 : J.sube, dt); if (agl < 500) u.virar(this.sal.rumbo, dt, 10); else u.virar(this.haciaFinal(), dt, J.giro); if (falta < fr) { this.fase = 'crucero'; u.iV = J.au.iV; u.pI = clamp(a.cabeceo - 2, -3, this.fz ? 14 : 6); u.pitch = a.cabeceo; } break; }
      case 'crucero': { const r = this.haciaFinal(), P = this.punto, d = Math.hypot(a.pos.x - P.x, a.pos.z - P.z), eB = this.lle.ap.elev + this.hE, [vl, vm, vb] = J.patron, k = J.D / 13000; if (d < 24000 * k) this.baja = true; u.altura(this.baja ? Math.max(eB, Math.min(this.crucero, eB + Math.max(0, d - 6000) * .055 / .3048)) : this.crucero, dt, this.fz ? 3500 : 1500); const cerca = d < 9000 * k; if (s.tren && !cerca && a.agl > 60) s.tren = false; if (s.flapSel && !cerca && ias > J.vmin[0]) s.flapSel = 0; if (cerca && ias < J.flap1) s.flapSel = Math.max(1, s.flapSel); if (cerca && d < 5000 && ias < V.vle - 30) s.tren = true; const vt = d < 5000 ? vb : cerca ? vm : d < 22000 * k ? Math.min(this.vc, vl) : this.vc; u.potencia(vt, dt); if (a.def.aero.CDfreno) s.aerofreno = ias > vt + (s.aerofreno ? 6 : 28); u.virar(r, dt, J.giro); const e = enEje(this.lle, a.pos.x, a.pos.z); if (d < 1700 * k || Math.abs(e.t) < 500 && e.s < this.lle.desp - 7500 && e.s > this.lle.desp - this.D - 3000 && Math.abs(angDif(this.lle.rumbo, a.rumbo)) < 40) this.fase = 'final'; break; }
      case 'final': case 'corta': { const e = enEje(this.lle, a.pos.x, a.pos.z), x = e.s - this.lle.desp, vref = a.apr[1] - 3; const gp = this.lle.ap.elev + Math.max(0, 200 - x) * .0540 / .3048 + 2; if (this.sPrev !== undefined) this.vt = (e.t - this.tPrev) / dt; this.sPrev = x; this.tPrev = e.t; u.virar(this.rumboEje(e.t, agl > 900 ? .05 : .075, dt), dt, agl < 120 ? 12 : 25);
        if (x > -14500 && ias < J.tren) s.tren = true; if (ias < J.flap1 && s.flapSel < 1) s.flapSel = 1; if (x > -7000 && ias < J.flap2) s.flapSel = Math.min(2, nF); if (a.pos.y / .3048 > gp - 20 || this.enGP) { this.enGP = true; u.vs(clamp(-Math.hypot(a.vel.x, a.vel.z) * .054 / .00508 + (gp - a.pos.y / .3048) * 5, this.fz ? -2000 : -1500, 200), dt); } else u.altura(this.lle.ap.elev + this.hE, dt, 900); const vt = x > -5200 ? vref : x > -8000 ? Math.max(vref, J.media) : J.patron[2]; u.potencia(vt, dt); if (a.def.aero.CDfreno) s.aerofreno = ias > vt + (s.aerofreno ? 4 : 20) && agl > 400; if (agl < J.recoge) { this.fase = 'recogida'; this.pf = a.cabeceo; this.p0 = undefined; } break; }
      case 'recogida': { const e = enEje(this.lle, a.pos.x, a.pos.z), h = Math.max(0, agl - 4); a.ctl.gas = Math.max(0, a.ctl.gas - dt * .20); const vs = a.vel.y / .00508, vsT = -clamp(70 + h * (this.fz ? 19 : 16), 90, 560), er = clamp(vsT - vs, -400, 400); this.p0 = clamp((this.p0 ?? a.cabeceo) + er * dt * .010 + dt * .2, -3, J.cab - .5); this.pf = clamp(this.p0 + er * .009, -3, J.cab); u.cabecear(this.pf, dt); this.vt = (e.t - this.tPrev) / dt; this.tPrev = e.t; this.crab ??= clamp(angDif(a.rumbo, this.lle.rumbo), -14, 14); const kc = clamp((h - 3) / 9, 0, 1), d = angDif(this.lle.rumbo + this.crab * kc, a.rumbo); u.alabear(clamp(-(e.t * .6 + this.vt * 2.6), -6, 6), dt); a.ctl.rud = clamp(d * .10 - a.rr / RAD * .05, -1, 1); if (a.enSuelo) this.fase = 'frenado'; break; }
      // el F-15 frena primero con el aire: nariz arriba hasta 112 nudos y recien despues la baja y usa los frenos
      case 'frenado': { const e = enEje(this.lle, a.pos.x, a.pos.z), d = angDif(this.lle.rumbo - clamp(e.t * (a.def.motores ? .8 : 1.2), -7, 7), a.rumbo), aero = this.fz && ias > 112; a.ctl.gas = 0; if (a.def.aero.CDfreno) s.aerofreno = true; if (a.ruedas[0].enSuelo && !aero) a.ctl.ele = tender(a.ctl.ele, 0, 2, dt); else { this.pb = aero ? tender(this.pb ?? a.cabeceo, 10.5, .8, dt) : Math.max(-1, (this.pb ?? a.cabeceo) - dt * (a.def.motores ? 3 : 1.6)); u.cabecear(this.pb, dt); } const vt = (e.t - this.tPrev) / dt; this.tPrev = e.t; if (a.def.motores && !a.enSuelo) u.alabear(clamp(-(e.t * .6 + vt * 2.6), -4, 4), dt); else a.ctl.ail = clamp(-a.alabeo * .04, -1, 1); a.ctl.rud = a.def.motores ? clamp(d * .15 - a.rr / RAD * .16, -1, 1) : clamp(d * .08 - a.rr / RAD * .04, -1, 1); a.ctl.frenoI = a.ctl.frenoD = a.ruedas[0].enSuelo && !aero ? this.fz ? .8 : .55 : 0; if (Math.hypot(a.vel.x, a.vel.z) < 1 && a.enSuelo) { this.fin = true; s.aerofreno = false; } break; }
    }
  }
  // punto de entrada a la final; si se viene de frente, primero un tramo paralelo a la pista
  haciaFinal() { const r = this.lle, a = this.a, D = this.D, W = this.J.lado; this.punto = { x: r.x + r.ux * (r.desp - D), z: r.z + r.uz * (r.desp - D) }; const e = enEje(r, a.pos.x, a.pos.z), s0 = r.desp - D; let P = this.punto; if (this.lado === undefined && Math.abs(e.t) > 800) this.lado = Math.sign(e.t); if (e.s > s0 + 2500) { const T = (this.lado ?? 1) * W, q = (s, t) => ({ x: r.x + r.ux * s - r.uz * t, z: r.z + r.uz * s + r.ux * t }); P = e.s > s0 + 6500 || Math.abs(e.t) < W / 2 ? q(Math.max(s0 - 500, e.s - 6000), T) : q(s0 - 200, T * .45); } return norm360(Math.atan2(P.x - a.pos.x, -(P.z - a.pos.z)) / RAD); }
}
