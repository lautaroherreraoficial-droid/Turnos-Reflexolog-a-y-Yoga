// Las reglas de la barberia: turnos, caja, clientes, stock y puntos.
// No sabe nada de internet ni de base de datos: recibe el estado, lo modifica y devuelve la respuesta.
// Por eso el mismo archivo corre en el servidor (servidor.js) y en la version de prueba (demo).

export class ErrorBarberia extends Error {
  constructor(mensaje, status = 400) { super(mensaje); this.status = status; }
}
const falla = (m, s) => { throw new ErrorBarberia(m, s); };

export const MEDIOS = ["Efectivo", "Transferencia", "QR", "Tarjeta"];
const ESTADOS = ["reservado", "llego", "hecho", "ausente", "cancelado"];
const OCUPAN = new Set(["reservado", "llego", "hecho"]);

export function estadoInicial() {
  return {
    ajustes: {
      nombre: "", direccion: "", whatsapp: "", instagram: "",
      // Arranca cerrado: no se puede reservar hasta que el barbero revise horarios y precios.
      abierto: false,
      // 0 = domingo ... 6 = sabado. Cada dia es una lista de bloques [desde, hasta].
      horario: { 0: [], 1: [["10:00", "20:00"]], 2: [["10:00", "20:00"]], 3: [["10:00", "20:00"]], 4: [["10:00", "20:00"]], 5: [["10:00", "20:00"]], 6: [["10:00", "20:00"]] },
      cerrados: [], intervalo: 30, diasAdelante: 14, puntosPorServicio: 10, puntosPremio: 100,
      servicios: [
        { id: "corte", nombre: "Corte", dur: 30, precio: null },
        { id: "corte-barba", nombre: "Corte + barba", dur: 60, precio: null },
        { id: "barba", nombre: "Barba", dur: 30, precio: null },
      ],
    },
    turnos: [], movimientos: [], productos: [], clientes: {},
  };
}

/* ---------- Fechas. Argentina es UTC-3 todo el anio, sin horario de verano ---------- */
export function ahoraArg(ms = Date.now()) {
  const s = new Date(ms - 3 * 3600e3).toISOString();
  return { fecha: s.slice(0, 10), hora: s.slice(11, 16) };
}
export const sumarDias = (f, n) => new Date(Date.parse(f + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const diaSemana = (f) => new Date(f + "T12:00:00Z").getUTCDay();
export const aMin = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
export const aHora = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const esFecha = (f) => /^\d{4}-\d\d-\d\d$/.test(f) && !isNaN(Date.parse(f + "T12:00:00Z")) && sumarDias(f, 0) === f;
const esHora = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

/* ---------- Validaciones ---------- */
const texto = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const nota = (v, max) => String(v ?? "").trim().slice(0, max);
function numero(v, nombre, { min = 0, max = 1e9 } = {}) {
  const n = Number(v);
  if (v === "" || v == null || !Number.isFinite(n) || n < min || n > max) falla(`Revisá ${nombre}.`);
  return Math.round(n);
}
// Deja el celular en 10 digitos (codigo de area + numero), sin 54, 9, 0 ni 15.
export function normalizarTel(v) {
  let d = String(v ?? "").replace(/\D/g, "").replace(/^00/, "");
  if (d.length > 10 && d.startsWith("54")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("9")) d = d.slice(1);
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length === 12) for (const area of [2, 3, 4]) if (d.slice(area, area + 2) === "15") { d = d.slice(0, area) + d.slice(area + 2); break; }
  if (d.length === 10 && d.startsWith("15")) d = "11" + d.slice(2);
  if (d.length === 8) d = "11" + d;
  return d.length === 10 ? d : null;
}
const nuevoId = () => crypto.randomUUID();

/* ---------- Agenda ---------- */
export function choque(e, fecha, hora, dur, salvo) {
  const a = aMin(hora), b = a + dur;
  return e.turnos.find((t) => t.fecha === fecha && t.id !== salvo && OCUPAN.has(t.estado) && aMin(t.hora) < b && aMin(t.hora) + t.dur > a);
}
export function horariosLibres(e, fecha, dur, { ahora = ahoraArg(), margen = 0, salvo } = {}) {
  const { horario, cerrados, intervalo } = e.ajustes;
  if (fecha < ahora.fecha || cerrados.includes(fecha)) return [];
  const minimo = fecha === ahora.fecha ? aMin(ahora.hora) + margen : -1;
  const libres = [];
  for (const [desde, hasta] of horario[diaSemana(fecha)] || []) {
    for (let m = aMin(desde); m + dur <= aMin(hasta); m += intervalo) {
      if (m >= minimo && !choque(e, fecha, aHora(m), dur, salvo)) libres.push(aHora(m));
    }
  }
  return libres;
}
const servicioDe = (e, id) => e.ajustes.servicios.find((s) => s.id === id) || falla("Ese servicio ya no está disponible.");
const turnoDe = (e, id) => e.turnos.find((t) => t.id === id) || falla("No encontré ese turno.", 404);

function anotarCliente(e, tel, nombre) {
  if (!tel) return null;
  const c = (e.clientes[tel] ??= { nombre, notas: "", puntos: 0, visitas: 0, ultima: null, ultimoServicio: "" });
  if (nombre && !c.nombre) c.nombre = nombre;
  return c;
}
function crearTurno(e, d, extra) {
  const s = servicioDe(e, d.servicioId);
  const t = {
    id: nuevoId(), token: nuevoId(), fecha: d.fecha, hora: d.hora, dur: s.dur, servicioId: s.id, servicio: s.nombre, precio: s.precio,
    nombre: texto(d.nombre, 60), tel: null, estado: "reservado", creado: new Date().toISOString(), ...extra,
  };
  e.turnos.push(t);
  anotarCliente(e, t.tel, t.nombre);
  return t;
}

/* ---------- Lo que puede hacer un cliente (sin contrasena) ---------- */
function vistaCliente(e, t, ahora) {
  const activo = t.estado === "reservado" || t.estado === "llego";
  return {
    id: t.id, token: t.token, fecha: t.fecha, hora: t.hora, dur: t.dur, servicio: t.servicio, precio: t.precio, nombre: t.nombre, estado: t.estado,
    esHoy: t.fecha === ahora.fecha,
    antes: activo ? e.turnos.filter((o) => o.fecha === t.fecha && o.hora < t.hora && (o.estado === "reservado" || o.estado === "llego")).length : 0,
    // Los puntos se muestran recien despues de atenderse: asi nadie los espia poniendo un celular ajeno.
    puntos: t.estado === "hecho" && t.tel ? e.clientes[t.tel]?.puntos ?? 0 : null,
  };
}
export function publico(e, tipo, d = {}, ahora = ahoraArg()) {
  const a = e.ajustes;
  if (tipo === "info") {
    return {
      nombre: a.nombre, direccion: a.direccion, whatsapp: a.whatsapp, instagram: a.instagram, abierto: a.abierto, horario: a.horario,
      servicios: a.servicios, puntosPorServicio: a.puntosPorServicio, puntosPremio: a.puntosPremio, hoy: ahora.fecha,
      dias: Array.from({ length: a.diasAdelante }, (_, i) => sumarDias(ahora.fecha, i)).map((f) => ({ fecha: f, atiende: !a.cerrados.includes(f) && !!a.horario[diaSemana(f)]?.length })),
    };
  }
  if (tipo === "libres") {
    if (!a.abierto) return { horas: [] };
    if (!esFecha(d.fecha) || d.fecha > sumarDias(ahora.fecha, a.diasAdelante - 1)) falla("Elegí otro día.");
    return { horas: horariosLibres(e, d.fecha, servicioDe(e, d.servicioId).dur, { ahora, margen: 20 }) };
  }
  if (tipo === "reservar") {
    if (!a.abierto) falla("La barbería no está tomando turnos por acá en este momento.");
    const nombre = texto(d.nombre, 60), tel = normalizarTel(d.tel);
    if (nombre.length < 2) falla("Escribí tu nombre.");
    if (!tel) falla("Escribí tu celular con código de área, por ejemplo 11 5555 1234.");
    if (!publico(e, "libres", d, ahora).horas.includes(d.hora)) falla("Ese horario se acaba de ocupar. Elegí otro.", 409);
    const futuros = e.turnos.filter((t) => t.tel === tel && t.estado === "reservado" && t.fecha >= ahora.fecha);
    if (futuros.length >= 2) falla("Ya tenés 2 turnos reservados con ese celular. Cancelá uno para sacar otro.");
    const origen = ["qr", "instagram"].includes(d.origen) ? d.origen : "web";
    return vistaCliente(e, crearTurno(e, { ...d, nombre }, { tel, origen }), ahora);
  }
  // De aca para abajo hace falta el turno y su token, que solo tiene el celular que reservo.
  const t = e.turnos.find((x) => x.id === d.id && x.token === d.token) || falla("No encontré ese turno.", 404);
  if (tipo === "llegue") {
    if (t.estado !== "reservado" || t.fecha !== ahora.fecha) falla("Solo podés avisar que llegaste el día del turno.");
    t.estado = "llego"; t.llego = ahora.hora;
  } else if (tipo === "cancelar") {
    if (t.estado !== "reservado") falla("Este turno ya no se puede cancelar.");
    if (t.fecha + t.hora <= ahora.fecha + ahora.hora) falla("Ese turno ya pasó.");
    t.estado = "cancelado";
  } else if (tipo !== "ver") falla("No sé hacer eso.", 404);
  return vistaCliente(e, t, ahora);
}

/* ---------- Lo que hace el barbero ---------- */
export function vistaPanel(e, ahora = ahoraArg()) {
  // Se mandan los ultimos 62 dias: alcanza para la caja del mes y no pesa en el celular.
  const desde = sumarDias(ahora.fecha, -62);
  return {
    ajustes: e.ajustes, productos: e.productos, clientes: e.clientes, ahora,
    turnos: e.turnos.filter((t) => t.fecha >= desde).map(({ token, ...t }) => t),
    movimientos: e.movimientos.filter((m) => m.fecha >= desde),
  };
}

const ACCIONES = {
  "turno.crear"(e, d) {
    const s = servicioDe(e, d.servicioId), nombre = texto(d.nombre, 60);
    if (!nombre) falla("Escribí el nombre del cliente.");
    if (!esFecha(d.fecha) || !esHora(d.hora)) falla("Elegí día y hora.");
    const tel = d.tel ? normalizarTel(d.tel) || falla("Ese celular no parece completo. Podés dejarlo vacío.") : null;
    const c = choque(e, d.fecha, d.hora, s.dur);
    if (c) falla(`Se pisa con ${c.nombre} (${c.hora}).`, 409);
    crearTurno(e, { ...d, nombre }, { tel, origen: "panel" });
  },
  "turno.mover"(e, d) {
    const t = turnoDe(e, d.id);
    if (t.estado === "hecho") falla("Ese turno ya está cobrado.");
    if (!esFecha(d.fecha) || !esHora(d.hora)) falla("Elegí día y hora.");
    const c = choque(e, d.fecha, d.hora, t.dur, t.id);
    if (c) falla(`Se pisa con ${c.nombre} (${c.hora}).`, 409);
    Object.assign(t, { fecha: d.fecha, hora: d.hora, estado: "reservado" });
  },
  "turno.estado"(e, d, ahora) {
    const t = turnoDe(e, d.id);
    if (t.estado === "hecho") falla("Ese turno ya está cobrado. Para cambiarlo, anulá el cobro en Caja.");
    if (!ESTADOS.includes(d.estado) || d.estado === "hecho") falla("No sé hacer eso.");
    if (OCUPAN.has(d.estado) && !OCUPAN.has(t.estado)) {
      const c = choque(e, t.fecha, t.hora, t.dur, t.id);
      if (c) falla(`Ese horario ya lo ocupó ${c.nombre}.`, 409);
    }
    t.estado = d.estado;
    if (d.estado === "llego") t.llego = ahora.hora;
  },
  // Cobra un turno, o a alguien que entro sin turno (sin turnoId). Descuenta stock y suma puntos.
  cobrar(e, d, ahora) {
    const t = d.turnoId ? turnoDe(e, d.turnoId) : null;
    if (t?.estado === "hecho") falla("Ese turno ya estaba cobrado.", 409);
    if (t && !OCUPAN.has(t.estado)) falla("Ese turno está cancelado o ausente.");
    if (!MEDIOS.includes(d.medio)) falla("Elegí cómo pagó.");
    const monto = numero(d.monto, "el monto");
    const s = t ? { nombre: t.servicio } : d.servicioId ? servicioDe(e, d.servicioId) : null;
    const pedidos = {};
    for (const i of (Array.isArray(d.items) ? d.items : []).slice(0, 50)) pedidos[i.id] = (pedidos[i.id] || 0) + numero(i.cant, "la cantidad", { min: 1, max: 99 });
    const items = Object.entries(pedidos).map(([id, cant]) => {
      const p = e.productos.find((x) => x.id === id) || falla("Ese producto ya no existe.");
      if (p.stock < cant) falla(`De ${p.nombre} quedan ${p.stock}.`);
      return { p, id, cant, nombre: p.nombre };
    });
    if (!s && !items.length) falla("Elegí un servicio o un producto.");
    const tel = t ? t.tel : d.tel ? normalizarTel(d.tel) || falla("Ese celular no parece completo. Podés dejarlo vacío.") : null;
    const nombre = t ? t.nombre : texto(d.nombre, 60);
    const c = tel ? anotarCliente(e, tel, nombre || "Cliente") : null;
    let puntos = 0;
    if (c && s) {
      const { puntosPorServicio: suma, puntosPremio: premio } = e.ajustes;
      if (d.canje) {
        if (!premio || c.puntos < premio) falla("Todavía no le alcanzan los puntos.");
        puntos = -premio;
      } else puntos = suma;
      c.puntos += puntos;
    }
    const antes = c && s ? { ultima: c.ultima, ultimoServicio: c.ultimoServicio } : null;
    if (c && s) Object.assign(c, { visitas: c.visitas + 1, ultima: ahora.fecha, ultimoServicio: s.nombre });
    for (const i of items) i.p.stock -= i.cant;
    const estadoAntes = t?.estado;
    if (t) t.estado = "hecho";
    e.movimientos.push({
      id: nuevoId(), tipo: "ingreso", fecha: ahora.fecha, hora: ahora.hora, monto, medio: d.medio, nombre,
      concepto: [s && s.nombre + (d.canje ? " (premio)" : ""), ...items.map((i) => (i.cant > 1 ? i.cant + " " : "") + i.nombre)].filter(Boolean).join(" + "),
      turnoId: t?.id || null, estadoAntes, tel, puntos, antes, conServicio: !!s, items: items.map(({ id, cant }) => ({ id, cant })),
    });
  },
  gasto(e, d, ahora) {
    const concepto = texto(d.concepto, 80) || falla("Escribí en qué gastaste.");
    if (!MEDIOS.includes(d.medio)) falla("Elegí cómo pagaste.");
    e.movimientos.push({ id: nuevoId(), tipo: "gasto", fecha: ahora.fecha, hora: ahora.hora, monto: numero(d.monto, "el monto", { min: 1 }), medio: d.medio, concepto, items: [] });
  },
  // Deshace todo lo que hizo el cobro: stock, puntos, visita y estado del turno.
  "movimiento.anular"(e, d) {
    const i = e.movimientos.findIndex((m) => m.id === d.id);
    if (i < 0) falla("No encontré ese movimiento.", 404);
    const [m] = e.movimientos.splice(i, 1);
    for (const it of m.items || []) { const p = e.productos.find((x) => x.id === it.id); if (p) p.stock += it.cant; }
    const c = m.tel && e.clientes[m.tel];
    if (c && m.conServicio) {
      c.puntos = Math.max(0, c.puntos - m.puntos);
      c.visitas = Math.max(0, c.visitas - 1);
      if (m.antes && !e.movimientos.some((o) => o.tel === m.tel && o.conServicio && o.fecha + o.hora >= m.fecha + m.hora)) Object.assign(c, m.antes);
    }
    const t = m.turnoId && e.turnos.find((x) => x.id === m.turnoId);
    if (t) t.estado = m.estadoAntes || "llego";
  },
  "producto.guardar"(e, d) {
    const p = { nombre: texto(d.nombre, 50) || falla("Escribí el nombre."), precio: numero(d.precio, "el precio"), stock: numero(d.stock, "la cantidad", { max: 99999 }), minimo: numero(d.minimo || 0, "el aviso", { max: 99999 }) };
    if (d.id) Object.assign(e.productos.find((x) => x.id === d.id) || falla("Ese producto ya no existe.", 404), p);
    else e.productos.push({ id: nuevoId(), ...p });
  },
  "producto.sumar"(e, d) {
    const p = e.productos.find((x) => x.id === d.id) || falla("Ese producto ya no existe.", 404);
    p.stock = Math.max(0, p.stock + numero(d.cant, "la cantidad", { min: -999, max: 999 }));
  },
  "producto.borrar"(e, d) { e.productos = e.productos.filter((p) => p.id !== d.id); },
  "cliente.guardar"(e, d) {
    const tel = normalizarTel(d.tel) || falla("Escribí el celular con código de área.");
    const nombre = texto(d.nombre, 60) || falla("Escribí el nombre.");
    if (d.nuevo && e.clientes[tel]) falla(`Ese celular ya es de ${e.clientes[tel].nombre}.`, 409);
    const c = anotarCliente(e, tel, nombre);
    c.nombre = nombre; c.notas = nota(d.notas, 500);
    if (d.puntos != null) c.puntos = numero(d.puntos, "los puntos", { max: 99999 });
  },
  "ajustes.guardar"(e, d) {
    const a = structuredClone(e.ajustes);
    for (const [k, max] of [["nombre", 50], ["direccion", 100]]) if (k in d) a[k] = texto(d[k], max);
    if ("instagram" in d) a.instagram = texto(d.instagram, 200).replace(/^.*instagram\.com\//, "").replace(/[^A-Za-z0-9._]/g, "").slice(0, 30);
    if ("whatsapp" in d) a.whatsapp = d.whatsapp ? normalizarTel(d.whatsapp) || falla("Revisá tu WhatsApp: va con código de área.") : "";
    if ("intervalo" in d) a.intervalo = numero(d.intervalo, "cada cuánto arranca un turno", { min: 5, max: 120 });
    if ("diasAdelante" in d) a.diasAdelante = numero(d.diasAdelante, "los días para adelante", { min: 1, max: 60 });
    if ("puntosPorServicio" in d) a.puntosPorServicio = numero(d.puntosPorServicio, "los puntos", { max: 1000 });
    if ("puntosPremio" in d) a.puntosPremio = numero(d.puntosPremio, "los puntos del premio", { max: 99999 });
    if ("cerrados" in d) a.cerrados = [...new Set(d.cerrados)].filter(esFecha).sort().slice(-100);
    if ("horario" in d) {
      for (let i = 0; i < 7; i++) {
        let fin = -1;
        a.horario[i] = (d.horario[i] || []).slice(0, 2).map(([x, y]) => {
          if (!esHora(x) || !esHora(y) || aMin(x) >= aMin(y) || aMin(x) < fin) falla("Revisá los horarios: la hora de cierre tiene que ser después de la de apertura.");
          fin = aMin(y);
          return [x, y];
        });
      }
    }
    if ("servicios" in d) {
      a.servicios = d.servicios.slice(0, 30).map((s) => ({
        id: texto(s.id, 40) || nuevoId(), nombre: texto(s.nombre, 40) || falla("Hay un servicio sin nombre."),
        dur: numero(s.dur, "la duración", { min: 5, max: 480 }), precio: s.precio === "" || s.precio == null ? null : numero(s.precio, "el precio"),
      }));
      if (!a.servicios.length) falla("Dejá al menos un servicio.");
    }
    if ("abierto" in d) a.abierto = !!d.abierto;
    if (a.abierto && !a.nombre) falla("Antes de abrir los turnos, poné el nombre de la barbería.");
    e.ajustes = a;
  },
  "copia.restaurar"(e, d) {
    const c = d.copia;
    if (!c?.ajustes?.servicios?.length || !c.ajustes.horario || !Array.isArray(c.turnos) || !Array.isArray(c.movimientos) || !Array.isArray(c.productos) || typeof c.clientes !== "object") falla("Ese archivo no es una copia de la barbería.");
    for (const k of ["ajustes", "turnos", "movimientos", "productos", "clientes"]) e[k] = c[k];
  },
};
export function accion(e, tipo, d = {}, ahora = ahoraArg()) {
  if (!Object.hasOwn(ACCIONES, tipo)) falla("No sé hacer eso.", 404);
  ACCIONES[tipo](e, d, ahora);
}
