// Citation CJ3+: listas, emergencias, vuelta al avion e instructor. Resumidas para el juego con datos publicos; en un avion real se usa SU manual.
import { RAD } from '../fisica/util.js'; import { R, arranque, tanque, dren, aceite, giran, hallazgos, resolver as res } from './bimotor.js'; export { hallazgos };
export function listas(a) {
  const v = a.def.V, L = 'LEVANTAR A ' + v.vr + ' KT'; return [
    { id: 'antes', titulo: 'Antes de arrancar', items: [
      { ...R.inspeccion },
      { t: 'Puerta', r: 'CERRADA Y TRABADA', c: 'puertas', ok: a => a.sw.puertas, p: 'Es la escalera de entrada, atrás a tu izquierda. Barra espaciadora para verla.' },
      R.cinturones('Cinturones y arneses'), R.freno('Perilla debajo de las teclas, o tecla P.'),
      { t: 'Palanca del tren', r: 'ABAJO', c: 'tren', ok: a => a.sw.tren, p: 'La que termina en una ruedita blanca. En tierra no se mueve, pero siempre se mira.' },
      { t: 'Palancas de potencia', r: 'RALENTÍ', c: 'gas', ok: a => a.ctl.gas < .02, p: 'Las dos hacia atrás. Tecla S.' },
      { t: 'Combustible', r: 'ABIERTO', c: 'selector', ok: a => a.sw.selector === 1, p: 'La llave roja de la consola. Solo se cierra en una emergencia.' },
      R.llaves('Las dos llavecitas a la izquierda de tu pantalla.')] },
    { id: 'arranque', titulo: 'Arranque de los motores', items: [
      { t: 'Batería', r: 'CONECTADA', c: 'bat', ok: a => a.sw.bat, p: 'Tecla roja BAT. Las pantallas tardan unos segundos en despertar.' },
      { t: 'Voltaje', r: '24 V O MÁS', c: 'ins_mapa', ok: a => a.volt >= 23.5, p: 'Con la batería floja el arranque sale caliente.' }, { ...R.baliza },
      { t: 'Zona de los motores', r: '¡LIBRE!', ok: () => false, m: true, p: 'Nadie cerca de las tomas ni detrás. Enter para cantarlo.', voz: '¡Libres los motores!' },
      ...arranque(a, 'I', 'RUN', 'APRETAR', 'Primero el izquierdo: es el del lado de la puerta, así ves que no se acerque nadie.', 'Un toque al botón START de la izquierda (o tecla I). La computadora del motor hace el resto.'),
      ...arranque(a, 'D', 'RUN', 'APRETAR', 'Con el izquierdo ya estable, seguimos con el derecho.', 'El otro START (o tecla I de nuevo).'),
      { t: 'Generadores', r: 'CONECTADOS', c: 'alt', ok: a => a.sw.alt, p: 'Tecla roja GEN. La carga pasa a positiva.' }] },
    { id: 'rodaje', titulo: 'Antes de rodar', items: [{ ...R.xpdr }, { ...R.altimetro }, { ...R.nav }, { ...R.taxi }, { ...R.rodaje }, R.frenoLibre('Tecla P. Con un poquito de potencia arranca; después rueda solo en ralentí.'), { ...R.frenos }] },
    { id: 'previo', titulo: 'Antes del despegue · punto de espera', items: [
      { ...R.frenoQuieto }, R.comandos('Volante y pedales a los topes: flechas en las cuatro direcciones, Z y X.'),
      { t: 'Flaps', r: '15°', c: 'flap', ok: a => a.sw.flapSel === 1 && a.sup.flap > 14, p: 'Tecla F, un punto.' },
      { t: 'Aerofreno', r: 'GUARDADO', c: 'aerofreno', ok: a => !a.sw.aerofreno && a.sup.freno < .05, p: 'La palanquita detrás de las de potencia. Olvidárselo afuera alarga mucho la carrera.' }, { ...R.compensador },
      { t: 'Combustible', r: 'SUFICIENTE Y PAREJO', c: 'ins_comb', ok: a => a.comb.I + a.comb.D > 480 && Math.abs(a.comb.I - a.comb.D) < 110, p: 'Abajo gasta el doble que en altura: mirá galones y autonomía.' },
      { ...R.pitot }, { t: 'Motores', r: 'EN VERDE', c: 'ins_tac', ok: a => giran(a) && a.motor.pAceite > 30 && a.motor.itt < 800, p: 'Las dos agujas parejas.' }, { ...R.luces }, { ...R.avisos }, { ...R.pideDespegue }, R.frenoLibre()] },
    { id: 'despegue', titulo: 'Despegue', items: [
      { ...R.alineado }, { t: 'Potencia', r: 'DESPEGUE', c: 'gas', ok: a => a.ctl.gas > .97, p: 'Las dos palancas parejas, en 3 o 4 segundos.' }, { t: 'Motores', r: 'N1 ARRIBA DE 90 %, PAREJOS', c: 'ins_tac', ok: a => a.motor.I.n1 > 90 && a.motor.D.n1 > 90, p: 'Si uno falla antes de 98 nudos (V1), se frena. Después de V1, se despega con el otro.' },
      { t: 'Rueda de nariz', r: L, ok: (a, s) => s.vr, p: 'Tirá suave (flecha abajo) y buscá unos 10 grados de nariz arriba.' }, { ...R.positivo }] },
    { id: 'ascenso', titulo: 'Ascenso', items: [
      { t: 'Tren', r: 'ARRIBA', c: 'tren', ok: a => !a.sw.tren && a.ext < .03, p: `Con ascenso confirmado, tecla H. Por debajo de ${v.vlr} nudos.` }, { t: 'Flaps', r: '0° (120 KT O MÁS)', c: 'flap', ok: a => a.sw.flapSel === 0 && a.sup.flap < 1, p: 'Tecla R.' },
      { t: 'Potencia', r: 'MÁXIMA CONTINUA', c: 'gas', ok: a => a.ctl.gas > .78 && a.ctl.gas < .965, p: 'Una muesca atrás de despegue.' }, { t: 'Velocidad', r: `${v.subida[0]} A ${v.subida[1]} KT`, ok: a => a.agl > 180 && a.inst.ias > v.subida[0] - 8 && a.inst.ias < v.subida[1] + 30, p: 'Sube a más de 4.000 pies por minuto: la nariz va bien alta.' }, { ...R.lucesNo }] },
    { id: 'crucero', titulo: 'Crucero', items: [
      { t: 'Nivelado', r: 'ALTURA ELEGIDA', ok: (a, s) => s.nivelado, p: 'Empezá a bajar la nariz 500 pies antes.' }, { t: 'Velocidad', r: `MENOS DE ${v.vno} KT`, c: 'gas', ok: (a, s) => s.nivelado && a.inst.ias < v.vno && a.ctl.gas < .93, p: `La máxima es ${v.vne}. Reducí apenas nivelás.` }, { ...R.compensado }, { ...R.avisos }] },
    { id: 'llegada', titulo: 'Descenso y antes de aterrizar', items: [
      { ...R.contacto }, R.cinturones('Cinturones'), { ...R.luzAterr }, { t: 'Velocidad', r: 'MENOS DE 200 KT', c: 'gas', ok: a => a.inst.ias < 201, p: 'Si no frena, aerofreno: tecla B en el aire. Después guardalo.' },
      { t: 'Flaps', r: '15° (< 200 KT)', c: 'flap', ok: a => a.sw.flapSel >= 1, p: 'Tecla F.' }, { t: 'Tren', r: `ABAJO (< ${v.vle} KT)`, c: 'tren', ok: a => a.sw.tren && a.ext > .97, p: 'Tecla H. Esperá las tres luces verdes.' }] },
    { id: 'aterrizaje', titulo: 'Aterrizaje', items: [
      { ...R.verdes }, { t: 'Flaps', r: `35° (< ${v.vfe} KT)`, c: 'flap', ok: a => a.sw.flapSel === 2 }, { t: 'Aerofreno', r: 'GUARDADO', c: 'aerofreno', ok: a => !a.sw.aerofreno, p: 'Con flaps abajo y aerofreno afuera se hunde demasiado.' },
      { t: 'Velocidad en final', get r() { return `${a.apr[0]} A ${a.apr[1]} KT`; }, ok: a => a.sup.flap > 30 && a.inst.ias > a.apr[0] - 3 && a.inst.ias < a.apr[1] + 6 && a.agl < 260, p: 'Depende del peso: con mucho combustible, más rápido.' }, { t: 'Toque', r: 'RUEDAS PRINCIPALES PRIMERO', ok: (a, s) => s.toque, p: 'A 12 metros potencia a ralentí y nariz apenas arriba.' }, { t: 'Aerofreno', r: 'AFUERA', c: 'aerofreno', ok: (a, s) => s.toque && a.sw.aerofreno, p: 'Con las ruedas en el piso: clic en la palanquita. Apoya el avión sobre los frenos.' }, { t: 'Frenado', r: 'PAREJO', ok: (a, s) => s.toque && a.gs < 14, p: 'Tecla B, sostenida.' }] },
    { id: 'despues', titulo: 'Después de aterrizar', items: [{ ...R.pistaLibre }, { t: 'Aerofreno', r: 'GUARDADO', c: 'aerofreno', ok: a => !a.sw.aerofreno }, { t: 'Flaps', r: '0°', c: 'flap', ok: a => a.sw.flapSel === 0, p: 'Mirá bien qué palanca tocás: flaps, NO tren.' }, { ...R.pitotNo }, { ...R.estroboNo }, { ...R.libre }] },
    { id: 'asegurar', titulo: 'Asegurar el avión', items: [{ ...R.frenoQuieto }, { t: 'Palancas de potencia', r: 'RALENTÍ', c: 'gas', ok: a => a.ctl.gas < .02, p: 'En la vida real se dejan un par de minutos en ralentí para que se enfríen parejo.' }, R.llaves('Las dos en OFF.', true), { ...R.apagado }] },
  ];
}
export const emergencias = a => [
  { t: 'Falla un motor antes de V1 (98 kt)', p: ['Potencia: RALENTÍ las dos', 'Frenos: A FONDO · Aerofreno: AFUERA', 'Llave del motor que falló: OFF', 'Avisá por radio y salí de la pista'] },
  { t: 'Falla un motor después de V1', p: ['Seguí: con uno solo este avión despega y sube', 'Pedal hacia el motor BUENO para mantener el rumbo', `Rotá a ${a.def.V.vr} KT · con ascenso, tren ARRIBA`, 'A 400 pies: flaps 0° · 140 a 150 KT', 'Volvé a aterrizar, circuito amplio, flaps 15°'] },
  { t: 'Se apaga un motor en vuelo', p: ['Pedal hacia el motor BUENO', 'Combustible: ABIERTO · Llave: RUN', 'Botón START de ese motor: APRETAR', 'Si no arranca: llave en OFF y al aeródromo más cercano'] },
  { t: 'Se apagan los dos', p: [`Planeo: ${a.def.V.planeo} KT, tren y flaps ARRIBA`, 'Apuntá a la pista más cercana (segunda pantalla)', 'Llaves en RUN y START: primero uno, después el otro', 'Tren abajo recién con la pista asegurada'] },
  { t: 'Fuego en un motor', p: ['Potencia: RALENTÍ', 'Llave de ESE motor: OFF', 'NO intentes rearrancarlo', 'Aterrizá cuanto antes con el otro'] },
  { t: 'Entrada en pérdida', p: ['Nariz ABAJO', 'Potencia a fondo', 'Alas niveladas', 'Salí suave y recién ahí guardá flaps'] },
  { t: 'Exceso de velocidad', p: ['Potencia: RALENTÍ', 'Aerofreno: AFUERA', 'Levantá la nariz DE A POCO', `Máxima ${a.def.V.vne} KT · tren ${a.def.V.vle} · flaps 15° 200 · flaps 35° ${a.def.V.vfe}`] },
];
export const AYUDA = { motI: 'clic cambia OFF / RUN', motD: 'clic cambia OFF / RUN', arrI: 'un clic', arrD: 'un clic', aerofreno: 'clic saca o guarda (tecla B en el aire)' };
export function puntos(a, F, a3d) {
  const e = F.eje, A = F.ala, P = a3d.puntos, G = F.motores, ye = x => A.y + Math.tan(A.diedro * RAD) * x, zl = x => A.le + .12 * x, [px, py, pz] = F.pitot, g = v => Math.round(v / 3.785), J = 'Jet A';
  const motor = (k, s, extra = '') => () => { a.pre.tomaMotor = false; return { titulo: `Motor ${s}`, texto: `Tapas de la toma y del escape retiradas. Ventilador sin mellas, gira suave con la mano y no hay nada adentro.${extra}` }; };
  return [
    { id: 'cabina', p: [-.95, .1, -4.3], n: 'Cabina de mando', v: 'Revisar cabina y papeles', f: () => ({ titulo: 'Cabina', texto: `Palanca del tren ABAJO, llaves de motor en OFF, potencia en ralentí. Batería un momento: ${g(a.comb.I)} galones a la izquierda y ${g(a.comb.D)} a la derecha. Papeles, manual, matafuegos y chalecos a bordo.` }) },
    { id: 'pitotI', p: [-px - .1, py, pz], n: 'Tubos pitot', v: 'Quitar las fundas de los pitot', f: () => { a.pre.fundaPitot = false; return { titulo: 'Tubos pitot', texto: 'Fundas retiradas de los dos lados y orificios limpios. Con las fundas puestas, la velocidad queda clavada en cero en plena carrera.' }; } },
    { id: 'nariz', p: [0, e.ny + .25, e.nz], n: 'Tren de nariz', v: 'Revisar rueda, amortiguador y compuertas', f: () => ({ titulo: 'Tren de nariz', texto: 'Neumático inflado, amortiguador limpio y sin pérdidas, compuertas firmes. Esta rueda sí dobla con los pedales.' }) },
    { id: 'baul', p: [.62, -.25, -6.75], n: 'Bodega de nariz', v: 'Cerrar la bodega de equipaje', f: () => ({ titulo: 'Bodega de nariz', texto: 'Valijas atadas, tapa cerrada con las dos trabas a ras. Una tapa que se abre en el despegue asusta y distrae: mirala dos veces.' }) },
    { id: 'estatica', p: [.86, -.1, -4.0], n: 'Tomas estáticas', v: 'Verificar tomas estáticas', f: () => ({ titulo: 'Tomas estáticas', texto: 'Limpias de los dos lados. De ahí salen la altura, el variómetro y la velocidad.' }) },
    { id: 'drenD', p: [1.9, ye(1.9) - .15, .3], n: 'Drenaje derecho', v: 'Tomar muestra de combustible', f: dren(a, 'D', J) },
    { id: 'borde', p: [3.9, ye(3.9), zl(3.9)], n: 'Borde de ataque', v: 'Revisar el borde de ataque', f: () => ({ titulo: 'Borde de ataque', texto: 'Se calienta con aire de los motores para derretir el hielo. Tiene que estar liso, sin abolladuras ni bichos pegados.' }) },
    { id: 'tapaD', p: P.tapaD, n: 'Tanque derecho', v: 'Medir combustible y cerrar la tapa', f: () => tanque(a, 'D', J) },
    { id: 'aleronD', p: [6.0, ye(6), zl(6) + 1.05], n: 'Alerón y flap derechos', v: 'Mover alerón y revisar bisagras', f: () => { a3d.pruebaAl = 1; return { titulo: 'Alerón derecho', texto: 'Sube uno, baja el otro. Bisagras, guías de flap, paneles del aerofreno y descargadores de estática en orden.' }; } },
    { id: 'ruedaD', p: [e.px, e.py + .2, e.pz + .9], n: 'Tren derecho', v: 'Revisar neumático y freno', f: () => ({ titulo: 'Tren derecho', texto: 'Inflado parejo, sin telas a la vista. Disco sano y sin pérdidas: los frenos son lo que te para.' }) },
    { id: 'motorD', p: P.tomaD, n: 'Motor derecho', v: 'Quitar las tapas y mirar el ventilador', f: motor('D', 'derecho', ' Del otro lado, lo mismo.') },
    { id: 'escape', p: P.escD, n: 'Escape derecho', v: 'Mirar el escape', f: () => ({ titulo: 'Escape', texto: 'Sin aceite, sin álabes dañados, sin nada suelto. Si recién voló, NO se toca: quema.' }) },
    { id: 'cola', p: [.25, .9, F.deriva.le0 + 1.9], n: 'Cola en T', v: 'Revisar timón y profundor', f: () => ({ titulo: 'Cola en T', texto: 'El profundor va arriba de todo, lejos del chorro de los motores. Se mira desde el piso: libre, parejo y sin nada enganchado. El timón, hasta los topes.' }) },
    { id: 'aceite', p: [-G.x - .25, .1, 3.0], n: 'Aceite', v: 'Mirar los visores de aceite', f: aceite(a, 'El visor') },
    { id: 'motorI', p: P.tomaI, n: 'Motor izquierdo', v: 'Quitar las tapas y mirar el ventilador', f: motor('I', 'izquierdo') },
    { id: 'ruedaI', p: [-e.px, e.py + .2, e.pz + .9], n: 'Tren izquierdo y calzos', v: 'Revisar tren y sacar los calzos', f: () => { a.pre.calzos = false; return { titulo: 'Tren izquierdo', texto: 'Neumático y freno en orden. Calzos retirados de los dos lados: ahora puede rodar.' }; } },
    { id: 'aleronI', p: [-6.0, ye(6), zl(6) + 1.05], n: 'Alerón y flap izquierdos', v: 'Mover alerón y revisar bisagras', f: () => { a3d.pruebaAl = 1; return { titulo: 'Alerón izquierdo', texto: 'Libre y correcto.' }; } },
    { id: 'tapaI', p: P.tapaI, n: 'Tanque izquierdo', v: 'Medir combustible y cerrar la tapa', f: () => tanque(a, 'I', J) },
    { id: 'drenI', p: [-1.9, ye(1.9) - .15, .3], n: 'Drenaje izquierdo', v: 'Tomar muestra de combustible', f: dren(a, 'I', J) },
  ];
}
export const resolver = (M, l, x, mover) => res(M, l, x, mover, { mct: .93, lento: .20, crucero: .60, flap: ['0°', '15°', '35°'], lim: [200, 161], limpio: 118 });
