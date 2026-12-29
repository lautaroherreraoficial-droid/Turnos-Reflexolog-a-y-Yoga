// F-15C: listas, emergencias, vuelta al avion e instructor. Version simplificada para jugar, sin armamento; ordenada segun manuales publicos de otros simuladores.
import { R, arranque, tanque, dren, aceite, giran, hallazgos as hall, resolver as res } from './bimotor.js';
export function listas(a) {
  const v = a.def.V; return [
    { id: 'antes', titulo: 'Antes de arrancar', items: [
      { ...R.inspeccion }, { t: 'Seguros de tierra', r: 'RETIRADOS', ok: a => !a.pre.seguros, m: true, p: 'Los banderines rojos del tren y del asiento. Sin sacarlos, ni el tren sube ni el asiento sale.' }, R.cinturones('Arneses y máscara'),
      { t: 'Cúpula', r: 'CERRADA Y TRABADA', c: 'puertas', ok: a => a.sw.puertas, p: 'La palanca amarilla del costado derecho.' }, R.freno('La manija amarilla abajo del tablero, o tecla P.'),
      { t: 'Palanca del tren', r: 'ABAJO', c: 'tren', ok: a => a.sw.tren, p: 'La de la rueda roja, abajo a la izquierda del tablero.' }, { t: 'Palancas de potencia', r: 'RALENTÍ', c: 'gas', ok: a => a.ctl.gas < .02, p: 'En la consola izquierda, las dos atrás. Tecla S.' },
      { t: 'Combustible', r: 'ABIERTO', c: 'selector', ok: a => a.sw.selector === 1, p: 'Llave roja, consola izquierda atrás.' }, R.llaves('Consola derecha, adelante.')] },
    { id: 'arranque', titulo: 'Arranque de los motores', items: [
      { t: 'Batería', r: 'CONECTADA', c: 'bat', ok: a => a.sw.bat, p: 'Llave roja de la consola derecha. Se prenden el tablero y el HUD, el vidrio con los números verdes.' }, { ...R.baliza },
      { t: 'Zona de los motores', r: '¡LIBRE!', ok: () => false, m: true, p: 'Nadie adelante de las tomas ni atrás de las toberas. Enter para cantarlo.', voz: '¡Libres los motores!' },
      { t: 'JFS (arrancador)', r: 'CONECTADO', c: 'jfs', ok: a => a.sw.jfs || a.jfs > .5 || a.motor.ambos, p: 'Es una turbina chiquita que hace girar a las grandes. Manija de la consola derecha.' }, { t: 'JFS', r: 'LISTO', c: 'jfs', ok: a => a.jfs > .95 || a.motor.ambos, p: 'Tarda unos 8 segundos en tomar vueltas.' },
      ...arranque(a, 'D', 'ON', 'GATILLO', 'En este avión se arranca primero el derecho.', 'El gatillo al frente de la palanca derecha (o tecla I).'), ...arranque(a, 'I', 'ON', 'GATILLO', 'Con el derecho estable, ahora el izquierdo.', 'El otro gatillo (o tecla I de nuevo). Al terminar, el JFS se apaga solo.'),
      { t: 'Generadores', r: 'CONECTADOS', c: 'alt', ok: a => a.sw.alt, p: 'Llave roja GEN, al lado de la batería.' }] },
    { id: 'rodaje', titulo: 'Antes de rodar', items: [{ ...R.xpdr }, { ...R.altimetro }, { ...R.nav }, { ...R.taxi }, { ...R.rodaje }, R.frenoLibre('Tecla P. Pesa veinte toneladas pero empuja muchísimo: en ralentí ya rueda.'), { ...R.frenos }] },
    { id: 'previo', titulo: 'Antes del despegue · punto de espera', items: [
      { ...R.frenoQuieto }, R.comandos('Palanca y pedales a los topes: flechas, Z y X. Atrás se mueven los estabilizadores enteros.'),
      { t: 'Flaps', r: 'ABAJO', c: 'flap', ok: a => a.sw.flapSel === 1 && a.sup.flap > 26, p: 'Tecla F.' }, { t: 'Aerofreno', r: 'GUARDADO', c: 'aerofreno', ok: a => !a.sw.aerofreno && a.sup.freno < .05, p: 'La tabla grande del lomo.' }, { ...R.compensador },
      { t: 'Combustible', r: 'SUFICIENTE', c: 'ins_comb', ok: a => a.comb.I + a.comb.D > 1500, p: 'Con posquemador se va en minutos: usalo con ganas pero mirá el reloj de abajo.' }, { ...R.pitot },
      { t: 'Motores', r: 'EN VERDE', c: 'ins_tac', ok: a => giran(a) && a.motor.pAceite > 30, p: 'Las dos columnas de relojes, parejas.' }, { ...R.luces }, { ...R.avisos }, { ...R.pideDespegue }, R.frenoLibre()] },
    { id: 'despegue', titulo: 'Despegue', items: [
      { ...R.alineado }, { t: 'Potencia', r: 'A FONDO', c: 'gas', ok: a => a.ctl.gas > .97, p: 'Hasta 80 % es potencia militar. De ahí en adelante entra el posquemador.' }, { t: 'Posquemadores', r: 'LOS DOS ENCENDIDOS', c: 'ins_tac', ok: a => a.motor.pc > .5, p: 'Sentís la patada. En cinco segundos vas a 100 nudos.' },
      { t: 'Rueda de nariz', r: `LEVANTAR A ${v.vr} KT`, ok: (a, s) => s.vr, p: 'Suave: con unos 10 grados se va solo.' }, { ...R.positivo }] },
    { id: 'ascenso', titulo: 'Ascenso', items: [
      { t: 'Tren', r: 'ARRIBA', c: 'tren', ok: a => !a.sw.tren && a.ext < .03, p: `Tecla H, YA: con posquemador pasás los ${v.vlr} nudos en segundos.` }, { t: 'Flaps', r: 'ARRIBA', c: 'flap', ok: a => a.sw.flapSel === 0 && a.sup.flap < 1, p: `Tecla R, antes de ${v.vfe} nudos.` },
      { t: 'Posquemador', r: 'CORTADO', c: 'gas', ok: a => a.ctl.gas < .82 && a.ctl.gas > .3, p: 'Bajá a 80 %, potencia militar. Gasta la mitad y sigue sobrando.' }, { t: 'Velocidad', r: `${v.subida[0]} A ${v.subida[1]} KT`, ok: a => a.agl > 180 && a.inst.ias > v.subida[0] - 15 && a.inst.ias < v.subida[1] + 40, p: 'Se regula con la nariz: subí hasta que la velocidad se quede quieta.' }, { ...R.lucesNo }] },
    { id: 'crucero', titulo: 'Crucero', items: [
      { t: 'Nivelado', r: 'ALTURA ELEGIDA', ok: (a, s) => s.nivelado, p: 'Empezá a nivelar 2.000 pies antes: sube a más de 100 metros por segundo.' }, { t: 'Velocidad', r: 'MENOS DE MACH 0,95', c: 'gas', ok: (a, s) => s.nivelado && a.mach < .95, p: 'Romper la barrera del sonido sobre la ciudad rompe vidrios: hacelo alto o sobre el río.' }, { ...R.compensado }, { ...R.avisos }] },
    { id: 'llegada', titulo: 'Descenso y antes de aterrizar', items: [
      { ...R.contacto }, R.cinturones('Arneses'), { ...R.luzAterr }, { t: 'Velocidad', r: 'MENOS DE 250 KT', c: 'gas', ok: a => a.inst.ias < 251, p: 'Potencia atrás y aerofreno (tecla B). Un viraje apretado también frena.' },
      { t: 'Tren', r: `ABAJO (< ${v.vle} KT)`, c: 'tren', ok: a => a.sw.tren && a.ext > .97, p: 'Tecla H. Tres luces verdes al lado de la palanca.' }, { t: 'Flaps', r: `ABAJO (< ${v.vfe} KT)`, c: 'flap', ok: a => a.sw.flapSel === 1, p: 'Tecla F.' }] },
    { id: 'aterrizaje', titulo: 'Aterrizaje', items: [
      { ...R.verdes }, { t: 'Velocidad en final', get r() { return `${a.apr[0]} A ${a.apr[1]} KT`; }, ok: a => a.sup.flap > 26 && a.inst.ias > a.apr[0] - 4 && a.inst.ias < a.apr[1] + 8 && a.agl < 300, p: 'El circulito con alas del HUD marca adónde vas: ponelo en la cabecera.' }, { t: 'Toque', r: 'RUEDAS PRINCIPALES PRIMERO', ok: (a, s) => s.toque, p: 'Potencia a ralentí recién sobre la pista y nariz apenas arriba.' },
      { t: 'Nariz', r: 'ARRIBA HASTA 110 KT', ok: (a, s) => s.toque && a.inst.ias < 114, p: 'El ala entera hace de freno. Sostenela a unos 10 grados y después bajala despacio.' }, { t: 'Aerofreno', r: 'AFUERA', c: 'aerofreno', ok: (a, s) => s.toque && (a.sw.aerofreno || a.gs < 40), p: 'Clic en la llave de la consola izquierda.' }, { t: 'Frenado', r: 'PAREJO', ok: (a, s) => s.toque && a.gs < 16, p: 'Tecla B, sostenida.' }] },
    { id: 'despues', titulo: 'Después de aterrizar', items: [{ ...R.pistaLibre }, { t: 'Aerofreno', r: 'GUARDADO', c: 'aerofreno', ok: a => !a.sw.aerofreno }, { t: 'Flaps', r: 'ARRIBA', c: 'flap', ok: a => a.sw.flapSel === 0 }, { ...R.pitotNo }, { ...R.estroboNo }, { ...R.libre }] },
    { id: 'asegurar', titulo: 'Asegurar el avión', items: [{ ...R.frenoQuieto }, { t: 'Palancas de potencia', r: 'RALENTÍ', c: 'gas', ok: a => a.ctl.gas < .02 }, R.llaves('Las dos en OFF. Las toberas se abren solas al apagarse.', true), { ...R.apagado }] },
  ];
}
export const emergencias = a => [
  { t: 'Eyección', p: ['Es para cuando el avión ya no se puede salvar: pérdida de control, los dos motores y sin pista, choque', 'Alas niveladas y nariz arriba si podés: el asiento sale mejor', 'Decidilo ANTES de los 2.000 pies si caés sin control', 'Espalda y cabeza contra el asiento', 'Manija rayada entre las piernas: TIRAR (dos clics, o MAYÚS + P dos veces)'] },
  { t: 'Falla de motor en la carrera', p: ['Potencia: RALENTÍ las dos', 'Aerofreno: AFUERA · Frenos: A FONDO', 'Llave del motor que falló: OFF', 'Si ya estás en el aire: seguí, con uno solo sobra empuje'] },
  { t: 'Se apaga un motor en vuelo', p: ['Los motores están pegados: apenas tira de costado', 'Potencia de ese motor: RALENTÍ', 'Llave: ON · Gatillo de arranque: APRETAR (arriba de 250 KT gira solo; si no, JFS)', 'Aterrizá con el otro'] },
  { t: 'Se apagan los dos', p: [`Nariz abajo: ${a.def.V.planeo} a 350 KT para que sigan girando`, 'Combustible: ABIERTO · Llaves: ON', 'JFS: CONECTADO y gatillo derecho', 'Abajo de 2.000 pies sin motor: EYECCIÓN'] },
  { t: 'Fuego en un motor', p: ['Potencia: RALENTÍ', 'Llave de ESE motor: OFF', 'Si sigue el fuego: EYECCIÓN'] },
  { t: 'Pérdida o tirabuzón', p: ['Palanca ADELANTE y al medio', 'Potencia: RALENTÍ hasta que baje la nariz', 'Pedal contrario al giro', 'Con 200 KT, salí tirando suave', 'Si a 10.000 pies seguís girando: EYECCIÓN'] },
  { t: 'Visión negra por las G', p: ['Aflojá la palanca', 'A más de 7 G la sangre no llega a los ojos', 'Límite del avión: 9 G · más, se dobla'] },
];
export const AYUDA = { motI: 'clic cambia OFF / ON', motD: 'clic cambia OFF / ON', arrI: 'un clic', arrD: 'un clic', jfs: 'clic conecta', aerofreno: 'clic saca o guarda (tecla B en el aire)', caps: 'SOLO EMERGENCIA · dos clics', gas: 'arrastrá o rueda · más de 80 % = posquemador' };
export function hallazgos(a, r) { hall(a, r); a.pre.seguros = a.pre.escalera = true; }
export function puntos(a, F, a3d) {
  const e = F.eje, P = a3d.puntos, [px, py, pz] = F.pitot, J = 'JP-8', lib = v => Math.round(v * .8 * 2.2046 / 100) * 100;
  const toma = s => () => { a.pre.tomaMotor = false; return { titulo: `Toma ${s}`, texto: 'Tapa roja retirada. El conducto mide más de tres metros: se ilumina con linterna hasta ver el motor. Ni un tornillo suelto: esto aspira todo.' }; };
  return [
    { id: 'asiento', p: [-1.0, .3, -4.95], n: 'Cabina y asiento', v: 'Subir la escalera y revisar el asiento', f: () => ({ titulo: 'Asiento eyectable', texto: `Seguro del asiento PUESTO hasta sentarte. Llaves de motor en OFF, tren ABAJO, batería apagada. El reloj de combustible marca ${lib(a.comb.I + a.comb.D).toLocaleString('es-AR')} libras.` }) },
    { id: 'pitot', p: [-px - .1, py, pz - .1], n: 'Sondas de aire', v: 'Quitar las fundas de los pitot', f: () => { a.pre.fundaPitot = false; return { titulo: 'Sondas de aire', texto: 'Fundas retiradas de los dos lados. De acá salen la velocidad, el Mach y el ángulo de ataque del HUD.' }; } },
    { id: 'radomo', p: [.2, -.1, -10.1], n: 'Radomo', v: 'Revisar la punta', f: () => ({ titulo: 'Radomo', texto: 'La nariz es una tapa para el radar. Sin rajaduras y con las trabas a ras.' }) },
    { id: 'nariz', p: [0, e.ny + .3, e.nz], n: 'Tren de nariz', v: 'Revisar rueda y amortiguador', f: () => ({ titulo: 'Tren de nariz', texto: 'Neumático sano, amortiguador brillante y sin pérdidas, luces de rodaje y aterrizaje enteras.' }) },
    { id: 'tomaD', p: P.tomaD, n: 'Toma derecha', v: 'Quitar la tapa y mirar el conducto', f: toma('derecha') },
    { id: 'tapaD', p: [1.9, P.tapaD[1], P.tapaD[2]], n: 'Combustible derecho', v: 'Medir el combustible', f: () => tanque(a, 'D', J) },
    { id: 'drenD', p: [2.0, -.35, .2], n: 'Drenaje derecho', v: 'Tomar muestra de combustible', f: dren(a, 'D', J) },
    { id: 'alaD', p: [5.4, .15, 1.4], n: 'Ala derecha', v: 'Mover alerón y flap', f: () => { a3d.pruebaAl = 1; return { titulo: 'Ala derecha', texto: 'Alerón y flap libres, borde de ataque sin golpes, punta y luces enteras.' }; } },
    { id: 'ruedaD', p: [e.px + .2, e.py + .3, e.pz], n: 'Tren derecho', v: 'Sacar el seguro y revisar', f: () => { a.pre.seguros = false; return { titulo: 'Tren y seguros', texto: 'Pasadores de tierra retirados de las tres patas y contados: tienen que ser tres. Neumático y freno en orden.' }; } },
    { id: 'estabD', p: [3.4, -.1, 7.2], n: 'Estabilizador derecho', v: 'Revisar el estabilizador', f: () => ({ titulo: 'Estabilizador', texto: 'Se mueve entero, no solo la parte de atrás: a velocidad supersónica es lo único que funciona. Sin juego.' }) },
    { id: 'toberas', p: [P.escD[0], P.escD[1], P.escD[2] + .3], n: 'Toberas', v: 'Mirar las toberas y el posquemador', f: () => ({ titulo: 'Toberas', texto: 'Los pétalos se abren y se cierran según la potencia. Adentro se ve el anillo del posquemador: entero, sin grietas ni manchas.' }) },
    { id: 'aceite', p: [-1.2, -.6, 4.6], n: 'Aceite e hidráulico', v: 'Revisar niveles', f: aceite(a, 'El visor') },
    { id: 'derivas', p: [-1.9, .5, 6.3], n: 'Derivas y gancho', v: 'Revisar timones y gancho', f: () => ({ titulo: 'Derivas', texto: 'Dos timones que se mueven juntos. El gancho de abajo es para frenar con un cable en pistas militares: guardado y con su traba.' }) },
    { id: 'ruedaI', p: [-e.px - .2, e.py + .3, e.pz], n: 'Tren izquierdo y calzos', v: 'Revisar tren y sacar los calzos', f: () => { a.pre.calzos = false; a.pre.seguros = false; return { titulo: 'Tren izquierdo', texto: 'Neumático y freno en orden. Calzos retirados de los dos lados: ahora puede rodar.' }; } },
    { id: 'alaI', p: [-5.4, .15, 1.4], n: 'Ala izquierda', v: 'Mover alerón y flap', f: () => { a3d.pruebaAl = 1; return { titulo: 'Ala izquierda', texto: 'Libre y correcta.' }; } },
    { id: 'drenI', p: [-2.0, -.35, .2], n: 'Drenaje izquierdo', v: 'Tomar muestra de combustible', f: dren(a, 'I', J) },
    { id: 'tapaI', p: [-1.9, P.tapaI[1], P.tapaI[2]], n: 'Combustible izquierdo', v: 'Medir el combustible', f: () => tanque(a, 'I', J) },
    { id: 'tomaI', p: P.tomaI, n: 'Toma izquierda', v: 'Quitar la tapa y mirar el conducto', f: toma('izquierda') },
  ];
}
export const resolver = (M, l, x, mover) => res(M, l, x, mover, { mct: .80, lento: .12, crucero: .45, flap: ['ARRIBA', 'ABAJO'], lim: [250], limpio: 170 });
