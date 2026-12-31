// Version de prueba: las mismas pantallas y reglas que la real, pero sin servidor.
// Los datos quedan en el navegador de quien prueba.
import { accion, ahoraArg, aHora, estadoInicial, horariosLibres, publico, sumarDias, vistaPanel } from "./nucleo.js";
import { guardado } from "./comun.js";
import { montarCliente } from "./cliente.js";
import { montarPanel } from "./panel.js";

const LINK = "__LINK__";

function ejemplo() {
  const e = estadoInicial(), h = ahoraArg(), a = e.ajustes;
  Object.assign(a, { nombre: "Barbería de prueba", direccion: "Merlo, Buenos Aires", instagram: "", abierto: true });
  a.servicios.forEach((s, i) => (s.precio = [15000, 21000, 9000][i]));
  // Que siempre haya algo para probar, aunque sea domingo o de noche.
  for (let i = 0; i < 7; i++) a.horario[i] = [["09:00", "21:00"]];
  e.productos = [["Energizante", 3000, 4, 5], ["Gaseosa", 2000, 12, 4], ["Cera", 9000, 6, 3]].map(([nombre, precio, stock, minimo], i) => ({ id: "p" + i, nombre, precio, stock, minimo }));
  const gente = [["Lucas", "corte", "Degradé bajo, 1 a los costados"], ["Martín", "corte-barba", ""], ["Joaco", "corte", "Tijera arriba, no tocar el flequillo"], ["Fede", "barba", ""], ["Bruno", "corte", "Siempre 2 y 3"], ["Tomás", "corte-barba", ""]];
  gente.forEach(([nombre, , notas], i) => accion(e, "cliente.guardar", { tel: "110000000" + i, nombre, notas, puntos: [90, 40, 100, 20, 0, 60][i] }, h));
  for (let d = 6; d >= 1; d--) {
    const f = sumarDias(h.fecha, -d);
    for (let k = 0; k < 3 + (d % 3); k++) {
      const [nombre, servicioId] = gente[(d + k) % 6], hora = aHora(600 + k * 90), cuando = { fecha: f, hora };
      accion(e, "turno.crear", { nombre, tel: "110000000" + ((d + k) % 6), servicioId, fecha: f, hora }, cuando);
      const t = e.turnos.at(-1); t.origen = ["qr", "instagram", "panel", "qr"][(d + k) % 4];
      if (d === 4 && k === 1) accion(e, "turno.estado", { id: t.id, estado: "ausente" }, cuando);
      else accion(e, "cobrar", { turnoId: t.id, monto: t.precio, medio: ["Efectivo", "Transferencia", "QR"][(d + k) % 3] }, cuando);
    }
  }
  const dia = horariosLibres(e, h.fecha, 60, { ahora: h }).length > 3 ? h.fecha : sumarDias(h.fecha, 1);
  [0, 2, 5].forEach((salto, i) => { const l = horariosLibres(e, dia, 60, { ahora: h }); if (l[salto]) { accion(e, "turno.crear", { nombre: gente[i][0], tel: "110000000" + i, servicioId: gente[i][1], fecha: dia, hora: l[salto] }, h); e.turnos.at(-1).origen = i ? "instagram" : "qr"; } });
  return { version: 1, estado: e };
}

let datos = guardado.leer("barberiaPrueba", null) || ejemplo();
const copia = (x) => JSON.parse(JSON.stringify(x));
const aplicar = (fn) => { const n = copia(datos), r = fn(n.estado); n.version++; datos = n; guardado.poner("barberiaPrueba", datos); return copia(r ?? null); };
const conStatus = (fn) => async (...x) => fn(...x); // mismos avisos de error que el servidor
const panel = () => copia({ version: datos.version, ...vistaPanel(datos.estado) });

const apiPanel = {
  demo: true, link: LINK,
  leer: conStatus((v) => (v === datos.version ? { igual: true } : panel())),
  accion: conStatus((tipo, d) => { aplicar((e) => accion(e, tipo, copia(d))); return panel(); }),
  borrar() { guardado.poner("barberiaPrueba", null); guardado.poner("misTurnos", []); datos = ejemplo(); mostrar(); },
};
const apiCliente = {
  origen: "qr",
  publico: conStatus((tipo, d) => (["info", "libres", "ver"].includes(tipo) ? copia(publico(datos.estado, tipo, d)) : aplicar((e) => publico(e, tipo, d)))),
};

let parar;
function mostrar() {
  parar?.();
  const cliente = location.hash === "#turnos", raiz = document.createElement("div");
  document.getElementById("lugar").replaceChildren(raiz);
  document.body.classList.remove("quieto");
  for (const a of document.querySelectorAll(".prueba a")) a.toggleAttribute("aria-current", (a.hash === "#turnos") === cliente);
  parar = cliente ? montarCliente(raiz, apiCliente) : montarPanel(raiz, apiPanel);
  scrollTo(0, 0);
}
addEventListener("hashchange", mostrar);
mostrar();
