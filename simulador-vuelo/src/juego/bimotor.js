// Renglones que comparten las listas de los dos bimotores (Citation y F-15) y lo que hace el instructor con sus mandos.
export const sinRojos = (a, s, g) => !g.cab?.avisos || !g.cab.avisos(a).some(x => x[1] === 2);
export const LADO = { I: 'izquierdo', D: 'derecho' };
export const giran = a => a.motor.ambos;
// renglones repetidos: rodaje, radio, pista libre, luces
export const R = {
  inspeccion: { t: 'Inspección previa', r: 'COMPLETA', ok: (a, s) => s.inspeccion, m: true, p: 'La vuelta alrededor del avión. Si arrancaste ya en la cabina, confirmala con Enter.' },
  freno: p => ({ t: 'Freno de estacionamiento', r: 'PUESTO', c: 'frenoMano', ok: a => a.sw.frenoMano, p }),
  frenoQuieto: { t: 'Freno de estacionamiento', r: 'PUESTO', c: 'frenoMano', ok: a => a.sw.frenoMano && a.gs < 1 },
  frenoLibre: p => ({ t: 'Freno de estacionamiento', r: 'LIBRE', c: 'frenoMano', ok: a => !a.sw.frenoMano, p }),
  baliza: { t: 'Baliza', r: 'CONECTADA', c: 'baliza', ok: a => a.sw.baliza, p: 'Avisa a todos que los motores van a arrancar.' },
  xpdr: { t: 'Transponder', r: 'STANDBY', c: 'xpdr', ok: a => a.sw.xpdr >= 1, p: 'Código 1200 para vuelo VFR.' },
  altimetro: { t: 'Altímetro', r: 'QNH AJUSTADO', c: 'kollsman', ok: (a, s, g) => Math.abs(a.inst.kollsman - g.m.atm.qnh) < 1.6, p: 'Tecla K: lo ajusta por vos.' },
  nav: { t: 'Luces de navegación', r: 'CONECTADAS', c: 'nav', ok: a => a.sw.nav }, taxi: { t: 'Luz de rodaje', r: 'CONECTADA', c: 'taxi', ok: a => a.sw.taxi },
  rodaje: { t: 'Autorización o aviso de rodaje', r: 'POR RADIO', ok: (a, s) => s.rodajeOk, m: true, p: 'Tecla T: abrí la radio y pedí rodaje.' },
  frenos: { t: 'Frenos', r: 'PROBADOS', ok: (a, s) => s.frenos, p: 'Apenas se mueva, tocá B. La nariz dobla con los pedales (A y D).' },
  comandos: p => ({ t: 'Comandos de vuelo', r: 'LIBRES Y CORRECTOS', ok: (a, s) => s.comandos, p }),
  compensador: { t: 'Compensador', r: 'DESPEGUE', c: 'compensador', ok: a => Math.abs(a.sw.compensador) < .08, p: 'Al medio. Teclas Q y E, o un clic en la rueda.' },
  pitot: { t: 'Calefacción del pitot', r: 'CONECTADA', c: 'pitot', ok: a => a.sw.pitot, p: 'Siempre conectada para volar.' }, pitotNo: { t: 'Calefacción del pitot', r: 'DESCONECTADA', c: 'pitot', ok: a => !a.sw.pitot },
  luces: { t: 'Luces y transponder', r: 'ESTROBO · ALT', c: 'estrobo', ok: a => a.sw.estrobo && a.sw.xpdr === 2 },
  avisos: { t: 'Avisos', r: 'NINGUNO EN ROJO', c: 'ins_adi', ok: sinRojos, p: 'Con uno en rojo no se despega: leelo y resolvelo.' },
  pideDespegue: { t: 'Listo para despegar', r: 'POR RADIO', ok: (a, s) => s.despegueOk, m: true, p: 'Tecla T: pedí autorización.' },
  alineado: { t: 'Alineado con el eje', r: 'RUMBO DE PISTA', ok: (a, s) => s.alineado }, positivo: { t: 'Ascenso inicial', r: 'VARIÓMETRO POSITIVO', ok: a => !a.enSuelo && a.agl > 25 && a.inst.vsi > 200 },
  lucesNo: { t: 'Luces de rodaje y aterrizaje', r: 'DESCONECTADAS', c: 'taxi', ok: a => !a.sw.taxi && !a.sw.aterrizaje },
  compensado: { t: 'Compensador', r: 'AJUSTADO', c: 'compensador', ok: (a, s) => s.nivelado && Math.abs(a.ctl.ele) < .16 },
  contacto: { t: 'Contacto con el aeródromo', r: 'POR RADIO', ok: (a, s) => s.llegadaOk, m: true, p: 'Tecla T a unos 25 km: posición, altura e intención.' },
  cinturones: t => ({ t, r: 'AJUSTADOS', c: 'cinturones', ok: a => a.sw.cinturones, p: 'Clic en la hebilla, sobre el asiento.' }), luzAterr: { t: 'Luz de aterrizaje', r: 'CONECTADA', c: 'aterrizaje', ok: a => a.sw.aterrizaje },
  verdes: { t: 'Tren', r: 'TRES VERDES', c: 'tren', ok: a => a.sw.tren && a.ext > .97, p: 'Se vuelve a mirar en final. Siempre.' },
  pistaLibre: { t: 'Pista', r: 'LIBRE', ok: (a, s, g) => s.toque && !g.m.enPista(a.pos.x, a.pos.z, 8), p: 'Salí de la pista y recién ahí tocá el resto.' }, estroboNo: { t: 'Estrobo y luz de aterrizaje', r: 'DESCONECTADAS', c: 'estrobo', ok: a => !a.sw.estrobo && !a.sw.aterrizaje }, libre: { t: 'Pista libre', r: 'POR RADIO', ok: (a, s) => s.libreOk, m: true },
  llaves: (r, f) => ({ t: 'Llaves de los dos motores', r: 'OFF', c: 'motI', ok: a => !a.sw.motI && !a.sw.motD && (!f || !a.motor.anda), p: r }), apagado: { t: 'Batería, generadores y luces', r: 'DESCONECTADO', c: 'bat', ok: a => !a.sw.bat && !a.sw.alt },
};
// arranque de un motor: llave, boton, temperatura y vueltas
export const arranque = (a, k, on, boton, p1, p2) => { const M = a => a.motor[k], T = a.def.motor.ittMax, n = LADO[k]; return [
  { t: `Llave del motor ${n}`, r: on, c: 'mot' + k, ok: a => a.sw['mot' + k], p: p1 }, { t: `Arranque ${n}`, r: boton, c: 'arr' + k, ok: a => M(a).arrancando || M(a).sec > 0 || M(a).anda, p: p2 },
  { t: `Temperatura del ${n}`, r: `POR DEBAJO DE ${T} °C`, c: 'ins_tac', ok: a => M(a).anda && M(a).itt < T, p: `Mirala subir. Si se dispara, llave del motor en OFF.` }, { t: `Vueltas y aceite del ${n}`, r: 'ESTABLES', c: 'ins_tac', ok: a => M(a).anda && M(a).n1 > a.def.motor.ralenti * .93 && M(a).pAceite > 30, p: `Se queda solo en ralentí, cerca de ${a.def.motor.ralenti} %.` }]; };
export const tanque = (a, k, jet) => { const fl = a.pre.tapaFloja === k, g = v => Math.round(v / 3.785); if (fl) a.pre.tapaFloja = null; return { tipo: 'nivel', titulo: `Tanque ${LADO[k]}`, valor: a.comb[k] / (a.def.comb.usable / 2), texto: (fl ? 'La tapa estaba FLOJA: en vuelo se chupa el combustible por ahí. Quedó asegurada. ' : '') + `Hay ${g(a.comb[k])} galones de ${jet}.` }; };
export const dren = (a, k, jet) => () => { const w = a.pre['agua' + k], o = { tipo: 'muestra', jet: true, titulo: `Muestra del tanque ${LADO[k]}`, agua: w, texto: w ? 'Hay agua en el fondo del frasco. Tirala y volvé a drenar hasta que salga limpia.' : `Color paja y transparente: ${jet} limpio, sin agua ni basura.` }; if (w) { a.pre['agua' + k] = w > .5 ? .5 : 0; o.repetir = true; } return o; };
export const aceite = (a, donde) => () => { const q = a.def.motor, n = a.motor.aceite, b = n < q.aceiteMin, o = { tipo: 'aceite', titulo: 'Nivel de aceite', valor: n, min: q.aceiteMin, max: q.aceiteMax, texto: b ? `${donde} marca ${n.toFixed(1)}: por debajo del mínimo de ${q.aceiteMin}. Así NO se vuela.` : `${donde} marca ${n.toFixed(1)}. Mínimo ${q.aceiteMin}, máximo ${q.aceiteMax}. Bien.` }; if (b) { o.boton = 'Agregar 1,5 cuartos de aceite'; o.accion = () => { a.motor.aceite = n + 1.5; }; o.repetir = true; } return o; };
export function hallazgos(a, r) { a.pre.aguaI = r() < .28 ? 1 : 0; a.pre.aguaD = r() < .28 ? 1 : 0; a.motor.aceite = r() < .28 ? 2.0 + r() * .4 : 3 + r() * .9; a.pre.tapaFloja = r() < .2 ? (r() < .5 ? 'I' : 'D') : null; }
// el instructor resuelve un renglon. K: numeros propios de cada avion
export function resolver(M, l, x, mover, K) {
  const g = M.g, a = g.a, s = a.sw, c = a.ctl, V = a.def.V, fin = l.id === 'asegurar', aire = !a.enSuelo, ias = a.inst.ias;
  switch (x.c) {
    case 'motI': case 'motD': if (x.r === 'OFF') { s.motI = s.motD = false; s.mag = 0; } else { s[x.c] = true; s.mag = 3; } break;
    case 'arrI': case 'arrD': M.accion(x.c); break; case 'jfs': s.jfs = /CONECTADO/.test(x.r) || a.jfs > 0 && /LISTO/.test(x.r) ? a.volt > 18 : false; break;
    case 'aerofreno': s.aerofreno = /AFUERA/.test(x.r); break;
    case 'tren': if (/ARRIBA/.test(x.r)) { if (aire && a.agl > 8) s.tren = false; } else if (!aire || ias < V.vle - 2) s.tren = true; else return true; break;
    case 'gas': { const q = /RALENTÍ/.test(x.r) ? [0, 2] : /CONTINUA|CORTADO/.test(x.r) ? [K.mct, 2] : /DESPEGUE|FONDO/.test(x.r) ? [1, 3] : [/MENOS DE/.test(x.r) && l.id === 'llegada' ? K.lento : K.crucero, 4]; mover(c, 'gas', ...q); break; }
    case 'flap': { const n = K.flap.findIndex(q => x.r.startsWith(q)), lim = [1e9, ...K.lim][n]; if (n > 0 ? !aire || ias < lim - 2 : !aire || ias > K.limpio) s.flapSel = Math.max(0, n); break; }
    case 'bat': s.bat = !fin; s.avionica = s.bat; if (fin) { for (const n of ['alt', 'baliza', 'nav', 'estrobo', 'taxi', 'aterrizaje', 'pitot', 'tablero', 'jfs']) s[n] = false; s.xpdr = 0; } break;
    case 'alt': s.alt = s.bat = s.avionica = true; break; case 'selector': s.selector = 1; break; case 'pitot': s.pitot = !/DESC/.test(x.r); break; case 'taxi': s.taxi = !/DESC/.test(x.r); if (!s.taxi) s.aterrizaje = false; break;
    case 'ins_mapa': case 'ins_tac': case 'ins_adi': case 'ins_comb': case 'ins_g': case 'ins_ias': return true; default: return false;
  } g.audio?.clic?.(); return true;
}
