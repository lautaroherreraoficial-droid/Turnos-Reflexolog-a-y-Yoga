// Pagina de los clientes: elegir servicio, dia y hora; despues, seguir el turno.
import { esc, fechaLarga, guardado, linkWsp, mayus, partes, plata } from "./comun.js";

export function montarCliente(raiz, api) {
  const s = { info: null, servicioId: null, fecha: null, hora: null, horas: null, mios: guardado.leer("misTurnos", []), turnos: [], viendo: null, error: "", enviando: false };
  const datos = guardado.leer("misDatos", { nombre: "", tel: "" });
  let consulta = 0, reloj;
  const $ = (q) => raiz.querySelector(q);

  async function arrancar() {
    try {
      s.info = await api.publico("info");
    } catch (err) {
      raiz.innerHTML = `<div class="cargando"><p>${esc(err.message)}</p><button class="btn" data-a="reintentar">Probar de nuevo</button></div>`;
      return;
    }
    document.title = s.info.nombre ? `Turnos · ${s.info.nombre}` : "Sacá tu turno";
    armar();
    await verMios();
    s.viendo = s.turnos.find((t) => ["reservado", "llego"].includes(t.estado) && t.fecha >= s.info.hoy)?.id || null;
    pintar();
    reloj = setInterval(async () => { if (!document.hidden && s.turnos.length) { await verMios(); if (s.viendo) pintar(); } }, 20000);
  }

  function armar() {
    const i = s.info;
    raiz.innerHTML = `<div class="cli">
      <header class="portada"><div class="titulo"><h1>${esc(i.nombre || "Barbería")}</h1><p>Tu próximo corte, en un minuto.</p></div>
        <div class="escena"><canvas aria-label="El local en 3D. Arrastrá para girarlo."></canvas></div></header>
      <main id="flujo"></main>
      <footer>${pie(i)}</footer></div>`;
    portada();
  }
  function pie(i) {
    const semana = [1, 2, 3, 4, 5, 6, 0].filter((d) => i.horario[d]?.length)
      .map((d) => `<li><span>${mayus(["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][d])}</span><span>${i.horario[d].map((b) => b.join(" a ")).join(" y ")}</span></li>`).join("");
    return `${semana ? `<h2>Horarios</h2><ul class="horarios">${semana}</ul>` : ""}${i.direccion ? `<p>${esc(i.direccion)}</p>` : ""}<p class="links">
      ${i.whatsapp ? `<a href="${linkWsp(i.whatsapp, "Hola! Te consulto por un turno")}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
      ${i.instagram ? `<a href="https://instagram.com/${esc(i.instagram)}" target="_blank" rel="noopener">@${esc(i.instagram)}</a>` : ""}
      ${i.direccion ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(i.direccion)}" target="_blank" rel="noopener">Cómo llegar</a>` : ""}</p>`;
  }
  // El 3D se carga despues que lo importante, y si falla queda el fondo liso.
  async function portada() {
    const caja = $(".portada");
    try {
      if (!window.THREE) await new Promise((ok, mal) => {
        const x = document.createElement("script");
        x.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"; x.onload = ok; x.onerror = mal;
        document.head.append(x);
      });
      const { montarLocal } = await cargarLocal();
      if (caja.isConnected) montarLocal(caja.querySelector(".escena"), caja.querySelector("canvas"));
      caja.classList.add("con3d");
    } catch (err) { console.warn("Sin portada 3D:", err); caja.classList.add("sin3d"); }
  }
  const cargarLocal = () => (api.local3d ? Promise.resolve({ montarLocal: api.local3d }) : import("./local3d.js"));

  async function verMios() {
    const r = await Promise.all(s.mios.map((m) => api.publico("ver", m).catch((err) => (err.status === 404 ? null : s.turnos.find((t) => t.id === m.id) || undefined))));
    s.mios = s.mios.filter((_, i) => r[i] !== null);
    s.turnos = r.filter(Boolean).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    guardado.poner("misTurnos", s.mios);
  }
  async function buscarHoras() {
    const n = ++consulta;
    s.horas = null; s.hora = null; s.error = "";
    pintar();
    try {
      const { horas } = await api.publico("libres", { servicioId: s.servicioId, fecha: s.fecha });
      if (n === consulta) s.horas = horas;
    } catch (err) { if (n === consulta) { s.horas = []; s.error = err.message; } }
    if (n === consulta) pintar();
  }

  function pintar() {
    const f = $("#flujo");
    if (!f) return;
    const nombre = $("#nombre")?.value ?? datos.nombre, tel = $("#tel")?.value ?? datos.tel;
    const t = s.turnos.find((x) => x.id === s.viendo);
    if (t) { f.innerHTML = ticket(t); return; }
    if (!s.info.abierto) {
      f.innerHTML = `<section class="aviso"><h2>Por ahora no se reserva por acá</h2><p>${s.info.whatsapp ? "Escribile a la barbería y te dan un turno." : "Volvé a entrar en un rato."}</p>
        ${s.info.whatsapp ? `<a class="btn principal" href="${linkWsp(s.info.whatsapp, "Hola! Quiero un turno")}" target="_blank" rel="noopener">Escribir por WhatsApp</a>` : ""}</section>`;
      return;
    }
    const serv = s.info.servicios.find((x) => x.id === s.servicioId), corrida = f.querySelector(".dias")?.scrollLeft || 0, foco = document.activeElement?.id;
    const proximos = s.turnos.filter((x) => ["reservado", "llego"].includes(x.estado) && x.fecha >= s.info.hoy);
    f.innerHTML = `
      ${proximos.map((x) => `<button class="mio" data-a="ver" data-id="${x.id}"><span>Tu turno: ${partes(x.fecha).dia} ${partes(x.fecha).n} a las ${x.hora}</span><b>Ver</b></button>`).join("")}
      <section><h2>Servicio. <span>¿Qué te hacés?</span></h2><div class="servicios">${s.info.servicios.map((x) => `
        <button data-a="servicio" data-id="${esc(x.id)}" aria-pressed="${x.id === s.servicioId}"><b>${esc(x.nombre)}</b><span>${x.dur} min</span>${x.precio == null ? "" : `<em>${plata(x.precio)}</em>`}</button>`).join("")}</div></section>
      ${serv ? `<section><h2>Día. <span>¿Cuándo te queda bien?</span></h2><div class="dias">${s.info.dias.map((d) => { const p = partes(d.fecha); return `
        <button data-a="dia" data-f="${d.fecha}" aria-pressed="${d.fecha === s.fecha}" ${d.atiende ? "" : "disabled"} aria-label="${fechaLarga(d.fecha)}${d.atiende ? "" : ", cerrado"}"><span>${d.fecha === s.info.hoy ? "Hoy" : mayus(p.corto)}</span><b>${p.n}</b></button>`; }).join("")}</div></section>` : ""}
      ${s.fecha ? `<section><h2>Hora. <span>Elegí la que prefieras.</span></h2>${s.horas === null ? `<p class="suave">Buscando horarios…</p>` : s.horas.length ? `<div class="horas">${s.horas.map((h) => `<button data-a="hora" data-h="${h}" aria-pressed="${h === s.hora}">${h}</button>`).join("")}</div>` : `<p class="suave">No quedan horarios el ${fechaLarga(s.fecha)}. Probá otro día.</p>`}</section>` : ""}
      ${s.hora ? `<section><h2>Tus datos. <span>Y listo.</span></h2><form id="reserva" novalidate>
        <label>Nombre<input id="nombre" name="nombre" autocomplete="name" maxlength="60" value="${esc(nombre)}"></label>
        <label>Celular<input id="tel" name="tel" type="tel" inputmode="tel" autocomplete="tel" maxlength="25" placeholder="11 5555 1234" value="${esc(tel)}"></label>
        <button class="btn principal" ${s.enviando ? "disabled" : ""}>${s.enviando ? "Reservando…" : `Reservar ${esc(partes(s.fecha).dia)} ${s.hora}`}</button></form></section>` : ""}
      ${s.error ? `<p class="error" role="alert">${esc(s.error)}</p>` : ""}`;
    const dias = f.querySelector(".dias"); if (dias) dias.scrollLeft = corrida;
    if (foco && ["nombre", "tel"].includes(foco)) $("#" + foco)?.focus();
  }

  function ticket(t) {
    const activo = ["reservado", "llego"].includes(t.estado), i = s.info;
    const estado = { reservado: "Reservado", llego: "Ya avisaste que llegaste", hecho: "¡Gracias por venir!", ausente: "No viniste a este turno", cancelado: "Turno cancelado" }[t.estado];
    const cuando = t.fecha.replaceAll("-", ""), hm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + String(m % 60).padStart(2, "0") + "00", ini = Number(t.hora.slice(0, 2)) * 60 + Number(t.hora.slice(3));
    const cal = "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: `${t.servicio} en ${i.nombre}`, dates: `${cuando}T${hm(ini)}/${cuando}T${hm(ini + t.dur)}`, ctz: "America/Argentina/Buenos_Aires", location: i.direccion });
    return `<section class="ticket ${activo ? "" : "cerrado"}"><p class="estado">${estado}</p>
      <p class="hora">${t.hora}</p><p class="fecha">${t.esHoy ? "Hoy, " : ""}${fechaLarga(t.fecha)}</p>
      <div class="pase"><p><span>Servicio</span><b>${esc(t.servicio)}</b></p><p><span>A nombre de</span><b>${esc(t.nombre)}</b></p>${t.precio == null ? "" : `<p><span>Precio</span><b>${plata(t.precio)}</b></p>`}<p><span>Duración</span><b>${t.dur} min</b></p></div>
      ${activo && t.esHoy ? `<p class="fila"><b>${t.antes || "Nadie"}</b> ${t.antes ? (t.antes === 1 ? "persona antes que vos" : "personas antes que vos") : "antes que vos: sos el próximo"}</p>` : ""}
      ${t.puntos != null && i.puntosPremio ? `<div class="puntos"><p><b>${t.puntos}</b> de ${i.puntosPremio} puntos</p><div class="barra"><i style="width:${Math.min(100, t.puntos / i.puntosPremio * 100)}%"></i></div><p>${t.puntos >= i.puntosPremio ? "Tenés un servicio gratis. Avisale al barbero." : "Al llegar a la meta tenés un servicio gratis."}</p></div>` : ""}
      ${t.estado === "reservado" && t.esHoy ? `<button class="btn principal" data-a="llegue">Ya llegué</button>` : ""}
      ${activo ? `<a class="btn" href="${esc(cal)}" target="_blank" rel="noopener">Agregar a mi calendario</a>` : ""}
      ${t.estado === "reservado" ? `<button class="btn plano" data-a="cancelar">${s.seguro ? "Sí, cancelar mi turno" : "No puedo ir"}</button>` : ""}
      ${s.error ? `<p class="error" role="alert">${esc(s.error)}</p>` : ""}</section>
      <button class="btn otro" data-a="otro">Sacar otro turno</button>`;
  }

  raiz.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-a]"); if (!b) return;
    const a = b.dataset.a;
    if (a === "reintentar") { raiz.innerHTML = `<p class="cargando">Abriendo la agenda…</p>`; return arrancar(); }
    if (a === "servicio") { s.servicioId = b.dataset.id; if (!s.fecha) s.fecha = s.info.dias.find((d) => d.atiende)?.fecha || null; if (s.fecha) buscarHoras(); else pintar(); }
    if (a === "dia") { s.fecha = b.dataset.f; buscarHoras(); }
    if (a === "hora") { s.hora = b.dataset.h; s.error = ""; pintar(); $("#reserva").scrollIntoView({ block: "center", behavior: "smooth" }); }
    if (a === "ver") { s.viendo = b.dataset.id; s.seguro = false; pintar(); }
    if (a === "otro") { Object.assign(s, { viendo: null, servicioId: null, fecha: null, hora: null, error: "", seguro: false }); pintar(); }
    if (a === "llegue" || a === "cancelar") {
      if (a === "cancelar" && !s.seguro) { s.seguro = true; return pintar(); }
      b.disabled = true; s.error = "";
      try { const t = await api.publico(a, s.mios.find((m) => m.id === s.viendo)); s.turnos = s.turnos.map((x) => (x.id === t.id ? t : x)); }
      catch (err) { s.error = err.message; }
      s.seguro = false; pintar();
    }
  });
  raiz.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (s.enviando) return;
    Object.assign(datos, { nombre: $("#nombre").value, tel: $("#tel").value });
    s.enviando = true; s.error = ""; pintar();
    try {
      const t = await api.publico("reservar", { servicioId: s.servicioId, fecha: s.fecha, hora: s.hora, ...datos, origen: api.origen });
      guardado.poner("misDatos", datos);
      s.mios.push({ id: t.id, token: t.token }); s.mios = s.mios.slice(-10);
      guardado.poner("misTurnos", s.mios);
      s.turnos.push(t); s.viendo = t.id; s.hora = null; s.seguro = false; s.enviando = false;
      pintar(); $("#flujo").scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      s.enviando = false;
      if (err.status === 409) await buscarHoras();
      s.error = err.message; pintar();
    }
  });
  arrancar();
  return () => clearInterval(reloj);
}
