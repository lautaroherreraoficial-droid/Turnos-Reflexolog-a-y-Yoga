// Panel del barbero: agenda, caja, clientes, stock y ajustes. Pensado para usar con una mano.
import { MEDIOS, aHora, aMin, choque, diaSemana, horariosLibres, sumarDias } from "./nucleo.js";
import { esc, fechaLarga, linkWsp, mayus, partes, plata, telLindo } from "./comun.js";
import qrcode from "./vendor/qrcode.mjs";

const SOLAPAS = [["hoy", "Agenda", "M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"], ["caja", "Caja", "M3 7h18v11H3zM12 15a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M6 10v5M18 10v5"], ["clientes", "Clientes", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 7M18 15c2.5.7 4 2.7 4 6"], ["stock", "Stock", "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9"], ["mas", "QR y ajustes", "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-4v-2"]];
const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const ROTULO = { reservado: "", llego: "Llegó", hecho: "Cobrado", ausente: "No vino", cancelado: "Cancelado" };

export function montarPanel(raiz, api) {
  const s = { d: null, version: 0, solapa: "hoy", fecha: null, periodo: "hoy", busca: "", hoja: null, conocidos: null };
  const $ = (q) => raiz.querySelector(q);
  const activo = (t) => ["reservado", "llego"].includes(t.estado);

  /* ---------- Datos ---------- */
  function recibir(r) {
    if (r.igual) return;
    const primera = !s.d, hoyAntes = s.d?.ahora.fecha;
    s.d = r; s.version = r.version;
    if (!s.fecha || s.fecha === hoyAntes) s.fecha = r.ahora.fecha;
    const nuevos = s.conocidos && r.turnos.filter((t) => !s.conocidos.has(t.id) && t.origen !== "panel" && t.estado === "reservado");
    const llegaron = s.llegados && r.turnos.filter((t) => t.estado === "llego" && !s.llegados.has(t.id));
    s.conocidos = new Set(r.turnos.map((t) => t.id)); s.llegados = new Set(r.turnos.filter((t) => t.estado === "llego").map((t) => t.id));
    if (primera) armar();
    pintar();
    if (nuevos?.length) cartel(`Turno nuevo: ${nuevos[0].nombre}, ${partes(nuevos[0].fecha).dia} ${nuevos[0].hora}`);
    else if (llegaron?.length && !s.propio) cartel(`Llegó ${llegaron[0].nombre}`);
  }
  async function actualizar() {
    if (document.hidden || !s.d || s.ocupado) return;
    try { const r = await api.leer(s.version); if (!s.ocupado) recibir(r); $(".sinred")?.setAttribute("hidden", ""); }
    catch (err) { if (err.status === 401) entrada(err.message); else $(".sinred")?.removeAttribute("hidden"); }
  }
  async function hacer(tipo, d, listo) {
    if (s.ocupado) return false;
    s.ocupado = s.propio = true;
    try {
      const r = await api.accion(tipo, d);
      if (s.hoja) cerrarHoja();
      recibir(r);
      if (listo) cartel(listo);
      return true;
    } catch (err) {
      if (err.status === 401) entrada(err.message);
      else { const e = $(".hoja .error"); if (e) { e.textContent = err.message; e.hidden = false; e.scrollIntoView({ block: "nearest" }); } else cartel(err.message); }
      return false;
    } finally { s.ocupado = s.propio = false; }
  }
  let tCartel;
  function cartel(m) { const c = $(".cartel"); if (!c) return; c.textContent = m; c.hidden = false; clearTimeout(tCartel); tCartel = setTimeout(() => (c.hidden = true), 4500); }

  /* ---------- Entrada ---------- */
  function entrada(error = "") {
    s.d = null; s.version = 0; s.hoja = null; s.conocidos = s.llegados = null;
    raiz.innerHTML = `<form class="entrada" id="entrar"><h1>Mi barbería</h1><p>Entrás una vez y este celular o compu queda conectado.</p>
      <label>Contraseña<input id="clave" type="password" autocomplete="current-password" required></label><p class="error" role="alert" ${error ? "" : "hidden"}>${esc(error)}</p><button class="btn principal">Entrar</button></form>`;
  }
  async function arrancar() {
    try { recibir(await api.leer(0)); }
    catch (err) {
      if (err.status === 401) entrada();
      else raiz.innerHTML = `<div class="cargando"><p>${esc(err.message)}</p><button class="btn" data-a="reintentar">Probar de nuevo</button></div>`;
    }
  }

  /* ---------- Pantallas ---------- */
  function armar() {
    raiz.innerHTML = `<div class="pan"><nav aria-label="Secciones">${SOLAPAS.map(([id, n, p]) => `<button data-a="solapa" data-id="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg><span>${n}</span></button>`).join("")}</nav>
      <main id="vista"></main><div class="fondo" hidden></div><div class="hoja" role="dialog" aria-modal="true" hidden></div>
      <p class="sinred" hidden>Sin conexión: lo que ves puede estar viejo.</p><p class="cartel" role="status" hidden></p></div>`;
  }
  function pintar() {
    const v = $("#vista"); if (!v) return;
    // Si esta escribiendo en los ajustes no se le pisa lo que tiene a medio cargar.
    if (s.solapa === "mas" && v.dataset.s === "mas" && s.tocado) return;
    const dentro = v.contains(document.activeElement) ? document.activeElement : null, foco = dentro?.id, pos = dentro?.selectionStart, y = v.dataset.s === s.solapa ? scrollY : 0;
    for (const b of raiz.querySelectorAll("nav button")) b.toggleAttribute("aria-current", b.dataset.id === s.solapa);
    v.dataset.s = s.solapa;
    v.innerHTML = { hoy: agenda, caja, clientes, stock, mas }[s.solapa]();
    if (s.solapa === "mas") cartelQR();
    if (foco) { const e = v.querySelector("#" + foco); e?.focus(); try { e?.setSelectionRange(pos, pos); } catch { /* no es texto */ } }
    scrollTo(0, y);
  }

  function agenda() {
    const { ajustes: a, ahora, turnos } = s.d, f = s.fecha, p = partes(f), hoy = f === ahora.fecha;
    const del = turnos.filter((t) => t.fecha === f).sort((x, y) => x.hora.localeCompare(y.hora));
    const vivos = del.filter((t) => t.estado !== "cancelado" && t.estado !== "ausente"), sig = hoy && del.find(activo);
    // Huecos: lo que queda libre del horario entre turno y turno.
    const filas = del.map((t) => ({ h: t.hora, t }));
    if (f >= ahora.fecha && !a.cerrados.includes(f)) for (const [d1, h1] of a.horario[diaSemana(f)] || []) {
      let m = aMin(d1); if (hoy) m = Math.max(m, Math.ceil(aMin(ahora.hora) / a.intervalo) * a.intervalo);
      const fin = aMin(h1);
      for (const t of vivos.filter((t) => aMin(t.hora) < fin && aMin(t.hora) + t.dur > m)) { if (aMin(t.hora) > m) filas.push({ h: aHora(m), hasta: t.hora }); m = Math.max(m, aMin(t.hora) + t.dur); }
      if (m < fin) filas.push({ h: aHora(m), hasta: h1 });
    }
    filas.sort((x, y) => x.h.localeCompare(y.h));
    const falta = !a.abierto ? `<button class="aviso" data-a="solapa" data-id="mas"><b>Tus clientes todavía no pueden reservar</b><span>Completá tus datos, precios y horarios, y abrí los turnos. Tocá acá.</span></button>` : "";
    return `${falta}<header class="cab dia"><button class="flecha" data-a="dia" data-n="-1" aria-label="Día anterior">‹</button>
      <label class="fechon"><span>${hoy ? "Hoy" : mayus(p.dia)}</span><small>${hoy ? mayus(p.dia) + " " : ""}${p.n} de ${p.mes}</small><input type="date" id="irfecha" value="${f}" aria-label="Ir a una fecha"></label>
      <button class="flecha" data-a="dia" data-n="1" aria-label="Día siguiente">›</button>${hoy ? "" : `<button class="btn chico" data-a="hoy">Hoy</button>`}</header>
      ${sig ? `<section class="ahora"><p>${sig.estado === "llego" ? "Ya está en el local" : sig.hora <= ahora.hora ? "Tendría que estar llegando" : "El próximo"}</p><h2>${sig.hora} ${esc(sig.nombre)}</h2><p>${esc(sig.servicio)}${notas(sig.tel)}</p>
        <div class="fila2">${sig.estado === "reservado" ? `<button class="btn" data-a="estado" data-id="${sig.id}" data-e="llego">Llegó</button>` : ""}<button class="btn principal" data-a="cobrar" data-id="${sig.id}">Cobrar</button></div></section>` : ""}
      <p class="resumen">${vivos.length} ${vivos.length === 1 ? "turno" : "turnos"}${vivos.length ? ` · ${vivos.filter((t) => t.estado === "hecho").length} cobrados` : ""}</p>
      <ul class="lista">${filas.map(({ h, hasta, t }) => t ? `<li><button class="turno ${t.estado}" data-a="turno" data-id="${t.id}"><time>${t.hora}</time><span><b>${esc(t.nombre)}</b><small>${esc(t.servicio)} · ${t.dur} min</small></span><em>${ROTULO[t.estado]}</em></button></li>`
        : `<li><button class="libre" data-a="nuevo" data-h="${h}"><time>${h}</time><span>Libre hasta las ${hasta}</span><i>+</i></button></li>`).join("") || `<li class="vacio">${f < ahora.fecha ? "No hubo turnos." : "Ese día no atendés."}</li>`}</ul>
      <div class="acciones"><button class="btn" data-a="cobrar">Cobrar sin turno</button><button class="btn principal" data-a="nuevo">+ Turno</button></div>`;
  }
  const notas = (tel) => { const c = s.d.clientes[tel]; return c?.notas ? `<br><i>${esc(c.notas)}</i>` : ""; };

  function rango() {
    const h = s.d.ahora.fecha;
    return s.periodo === "hoy" ? h : s.periodo === "semana" ? sumarDias(h, -((diaSemana(h) + 6) % 7)) : h.slice(0, 8) + "01";
  }
  function caja() {
    const desde = rango(), hoy = s.d.ahora.fecha, m = s.d.movimientos.filter((x) => x.fecha >= desde), suma = (l) => l.reduce((n, x) => n + x.monto, 0);
    const entro = m.filter((x) => x.tipo === "ingreso"), salio = m.filter((x) => x.tipo === "gasto"), total = suma(entro);
    const t = s.d.turnos.filter((x) => x.fecha >= desde && x.fecha <= hoy), org = [["qr", "QR"], ["instagram", "Instagram"], ["web", "Link"], ["panel", "Anotados por vos"]].map(([k, n]) => [n, t.filter((x) => x.origen === k).length]).filter((x) => x[1]);
    const barras = (l, max, f) => `<ul class="barras">${l.map(([n, v]) => `<li><span>${n}</span><b>${f(v)}</b><div class="barra"><i style="width:${max ? v / max * 100 : 0}%"></i></div></li>`).join("")}</ul>`;
    return `<header class="cab"><h1>Caja</h1><div class="chips">${[["hoy", "Hoy"], ["semana", "Semana"], ["mes", "Mes"]].map(([k, n]) => `<button data-a="periodo" data-id="${k}" aria-pressed="${s.periodo === k}">${n}</button>`).join("")}</div></header>
      <section class="total"><p>Te quedó</p><h2>${plata(total - suma(salio))}</h2><p>Entraron ${plata(total)} · Gastaste ${plata(suma(salio))}</p></section>
      <div class="dos"><section><h3>Cómo te pagaron</h3>${total ? barras(MEDIOS.map((k) => [k, suma(entro.filter((x) => x.medio === k))]).filter((x) => x[1]), total, plata) : `<p class="suave">Todavía no hay cobros.</p>`}</section>
      <section><h3>De dónde salieron los turnos</h3>${org.length ? barras(org, t.length, String) : `<p class="suave">Todavía no hay turnos.</p>`}<p class="suave">${t.filter((x) => x.estado === "ausente").length} no vinieron</p></section></div>
      <h3>Movimientos</h3><ul class="lista">${m.slice().reverse().map((x) => `<li><button class="mov ${x.tipo}" data-a="mov" data-id="${x.id}"><span><b>${esc(x.concepto)}</b><small>${x.fecha === hoy ? "Hoy" : partes(x.fecha).n + " de " + partes(x.fecha).mes} ${x.hora} · ${x.medio}${x.nombre ? " · " + esc(x.nombre) : ""}</small></span><em>${x.tipo === "gasto" ? "−" : ""}${plata(x.monto)}</em></button></li>`).join("") || `<li class="vacio">Cuando cobres, aparece acá.</li>`}</ul>
      <div class="acciones"><button class="btn" data-a="gasto">Anotar gasto</button><button class="btn principal" data-a="cobrar">Cobrar</button></div>`;
  }
  function filasClientes() {
    const q = s.busca.toLowerCase().trim(), n = q.replace(/\D/g, ""), hoy = s.d.ahora.fecha, corte = sumarDias(hoy, -35);
    const l = Object.entries(s.d.clientes).filter(([t, c]) => !q || c.nombre.toLowerCase().includes(q) || (n && t.includes(n))).sort((a, b) => (b[1].ultima || "").localeCompare(a[1].ultima || "") || a[1].nombre.localeCompare(b[1].nombre));
    return l.slice(0, 200).map(([t, c]) => `<li><button class="cliente" data-a="cliente" data-id="${t}"><span><b>${esc(c.nombre)}</b><small>${c.ultima ? `Vino el ${partes(c.ultima).n} de ${partes(c.ultima).mes} · ${c.visitas} ${c.visitas === 1 ? "visita" : "visitas"}` : "Todavía no vino"}</small></span><em>${c.ultima && c.ultima < corte ? "Hace rato" : c.puntos ? c.puntos + " pts" : ""}</em></button></li>`).join("") || `<li class="vacio">${q ? "No encontré a nadie." : "Se cargan solos cuando reservan o cobrás."}</li>`;
  }
  const clientes = () => `<header class="cab"><h1>Clientes</h1></header><input id="busca" type="search" placeholder="Buscar por nombre o celular" aria-label="Buscar cliente" value="${esc(s.busca)}"><ul class="lista" id="lclientes">${filasClientes()}</ul><div class="acciones"><button class="btn principal" data-a="cliente">+ Cliente</button></div>`;
  function stock() {
    const l = s.d.productos.slice().sort((a, b) => (b.stock <= b.minimo) - (a.stock <= a.minimo) || a.nombre.localeCompare(b.nombre));
    return `<header class="cab"><h1>Stock</h1></header><ul class="lista">${l.map((p) => `<li class="prod ${p.stock <= p.minimo ? "poco" : ""}"><button data-a="producto" data-id="${p.id}"><b>${esc(p.nombre)}</b><small>${plata(p.precio)}${p.stock <= p.minimo ? " · Hay que reponer" : ""}</small></button><div class="cuenta"><button data-a="sumar" data-id="${p.id}" data-n="-1" aria-label="Sacar uno de ${esc(p.nombre)}" ${p.stock ? "" : "disabled"}>−</button><b>${p.stock}</b><button data-a="sumar" data-id="${p.id}" data-n="1" aria-label="Sumar uno a ${esc(p.nombre)}">+</button></div></li>`).join("") || `<li class="vacio">Cargá las bebidas y productos que vendés. Al cobrarlos se descuentan solos.</li>`}</ul><div class="acciones"><button class="btn principal" data-a="producto">+ Producto</button></div>`;
  }

  /* ---------- QR y ajustes ---------- */
  function mas() {
    const a = s.d.ajustes, link = api.link + (api.demo ? "" : "?o=instagram");
    return `<header class="cab"><h1>QR y ajustes</h1></header>
      <section class="caja abre ${a.abierto ? "si" : ""}"><div><h2>${a.abierto ? "Tus clientes pueden reservar" : "Los turnos online están cerrados"}</h2><p>${a.abierto ? "Si te vas de vacaciones, cerralos desde acá." : "Revisá los datos de abajo, guardá y abrilos."}</p></div><button class="btn ${a.abierto ? "" : "principal"}" data-a="abrir">${a.abierto ? "Cerrar" : "Abrir turnos"}</button></section>
      <div class="dos"><section class="caja"><h2>Para poner en el local</h2><p>${api.demo ? "Muestra: no la imprimas todavía." : "Imprimila o ponela en historias de Instagram. Mantené apretada la imagen para guardarla."}</p>
        <div class="chips" id="formatos"><button data-a="formato" data-id="post" aria-pressed="${s.formato !== "historia"}">Cartel y post</button><button data-a="formato" data-id="historia" aria-pressed="${s.formato === "historia"}">Historia</button></div>
        <img id="cartelqr" alt="Cartel con el código QR para sacar turno">${api.demo ? "" : `<button class="btn" data-a="bajar">Guardar imagen</button>`}</section>
      <section class="caja"><h2>Link para Instagram</h2><p>Pegalo en tu perfil: Editar perfil, Enlaces.</p><input id="link" readonly value="${esc(link)}" aria-label="Link para clientes"><button class="btn principal" data-a="copiar">Copiar link</button>
        <a class="btn" href="https://wa.me/?text=${encodeURIComponent("Sacá tu turno acá: " + api.link)}" target="_blank" rel="noopener">Mandar por WhatsApp</a></section></div>
      <form id="ajustes" novalidate><section class="caja"><h2>Tu barbería</h2><div class="campos">
        <label>Nombre<input id="a-nombre" value="${esc(a.nombre)}" maxlength="50"></label><label>Dirección<input id="a-direccion" value="${esc(a.direccion)}" maxlength="100"></label>
        <label>Tu WhatsApp<input id="a-whatsapp" type="tel" placeholder="11 5555 1234" value="${esc(telLindo(a.whatsapp))}"></label><label>Tu Instagram<input id="a-instagram" placeholder="@tubarberia" autocapitalize="none" value="${esc(a.instagram && "@" + a.instagram)}"></label></div></section>
      <section class="caja"><h2>Servicios y precios</h2><div id="servicios">${a.servicios.map(filaServicio).join("")}</div><button type="button" class="btn" data-a="masservicio">+ Servicio</button></section>
      <section class="caja"><h2>Horarios</h2>${[1, 2, 3, 4, 5, 6, 0].map((d) => { const h = a.horario[d] || [], c = h[1]; return `<fieldset class="jornada" data-d="${d}"><label class="tilde"><input type="checkbox" class="atiende" id="h${d}" ${h.length ? "checked" : ""}>${DIAS[d]}</label>
        <div class="tramos" ${h.length ? "" : "hidden"}><span><input type="time" id="h${d}a" aria-label="${DIAS[d]} abre" value="${h[0]?.[0] || "10:00"}"> a <input type="time" id="h${d}b" aria-label="${DIAS[d]} cierra" value="${h[0]?.[1] || "20:00"}"></span>
        <span class="tarde" ${c ? "" : "hidden"}>y <input type="time" id="h${d}c" aria-label="${DIAS[d]} reabre" value="${c?.[0] || "16:00"}"> a <input type="time" id="h${d}d" aria-label="${DIAS[d]} cierra a la tarde" value="${c?.[1] || "20:00"}"></span>
        <button type="button" class="btn plano chico" data-a="corte">${c ? "Sacar corte" : "Cierro al mediodía"}</button></div></fieldset>`; }).join("")}
        <label>Días que no atendés (feriados, vacaciones)<span class="junto"><input type="date" id="nuevocerrado" min="${s.d.ahora.fecha}"><button type="button" class="btn" data-a="mascerrado">Agregar</button></span></label><div class="chips" id="cerrados">${a.cerrados.filter((f) => f >= s.d.ahora.fecha).map(chipCerrado).join("")}</div></section>
      <section class="caja"><h2>Reglas</h2><div class="campos"><label>Un turno puede arrancar cada<select id="a-intervalo">${[...new Set([15, 20, 30, 45, 60, a.intervalo])].sort((x, y) => x - y).map((n) => `<option value="${n}" ${n === a.intervalo ? "selected" : ""}>${n} minutos</option>`).join("")}</select></label>
        <label>Se reserva hasta (días antes)<input id="a-diasAdelante" type="number" inputmode="numeric" value="${a.diasAdelante}"></label><label>Puntos por cada servicio<input id="a-puntosPorServicio" type="number" inputmode="numeric" value="${a.puntosPorServicio}"></label><label>Puntos para uno gratis (0 = sin premio)<input id="a-puntosPremio" type="number" inputmode="numeric" value="${a.puntosPremio}"></label></div></section>
      <p class="error" role="alert" hidden></p><button class="btn principal ancho">Guardar cambios</button></form>
      <section class="caja"><h2>Copia de seguridad</h2><p>Guarda turnos, caja, clientes y stock en un archivo.</p><div class="fila2">${api.demo ? `<button class="btn" data-a="borrardemo">Borrar los datos de prueba</button>` : `<button class="btn" data-a="copia">Guardar copia</button><label class="btn">Recuperar copia<input type="file" id="archivo" accept="application/json,.json" hidden></label>`}</div></section>
      ${api.demo ? "" : `<button class="btn plano ancho" data-a="salir">Salir de este dispositivo</button>`}`;
  }
  const filaServicio = (x) => `<div class="servicio" data-id="${esc(x.id || "")}"><input class="s-nombre" aria-label="Servicio" placeholder="Nombre" maxlength="40" value="${esc(x.nombre || "")}"><span><input class="s-dur" type="number" inputmode="numeric" aria-label="Minutos" value="${x.dur || 30}"> min</span><span>$ <input class="s-precio" type="number" inputmode="numeric" aria-label="Precio" placeholder="Precio" value="${x.precio ?? ""}"></span><button type="button" class="sacar" data-a="sacarservicio" aria-label="Sacar servicio">×</button></div>`;
  const chipCerrado = (f) => `<button type="button" data-a="sacarcerrado" data-f="${f}">${fechaLarga(f)} ×</button>`;
  function leerAjustes() {
    const v = (id) => $("#" + id).value, horario = {};
    for (const j of raiz.querySelectorAll(".jornada")) { const d = j.dataset.d; horario[d] = !$(`#h${d}`).checked ? [] : [[v(`h${d}a`), v(`h${d}b`)], ...(j.querySelector(".tarde").hidden ? [] : [[v(`h${d}c`), v(`h${d}d`)]])]; }
    const r = { horario, cerrados: [...raiz.querySelectorAll("#cerrados [data-f]")].map((b) => b.dataset.f), servicios: [...raiz.querySelectorAll(".servicio")].map((f) => ({ id: f.dataset.id, nombre: f.querySelector(".s-nombre").value, dur: f.querySelector(".s-dur").value, precio: f.querySelector(".s-precio").value })) };
    for (const k of ["nombre", "direccion", "whatsapp", "instagram", "intervalo", "diasAdelante", "puntosPorServicio", "puntosPremio"]) r[k] = v("a-" + k);
    return r;
  }
  async function guardarAjustes(extra = {}, listo = "Guardado") {
    const d = { ...leerAjustes(), ...extra }, e = $("#ajustes .error"); e.hidden = true;
    if (s.ocupado) return;
    s.ocupado = true;
    try { const r = await api.accion("ajustes.guardar", d); s.tocado = false; recibir(r); cartel(listo); }
    catch (err) { if (err.status === 401) return entrada(err.message); e.textContent = err.message; e.hidden = false; e.scrollIntoView({ block: "center" }); }
    finally { s.ocupado = false; }
  }

  async function cartelQR() {
    const img = $("#cartelqr"), a = s.d.ajustes, historia = s.formato === "historia", W = 1080, H = historia ? 1920 : 1350;
    try { await Promise.all([document.fonts.load('700 100px "Barlow Condensed"'), document.fonts.load('600 76px "Barlow Condensed"'), document.fonts.load('500 40px "Barlow"')]); } catch { /* sale con la letra del sistema */ }
    if (!img?.isConnected) return;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), D = '"Barlow Condensed","Arial Narrow",sans-serif', B = "Barlow,sans-serif";
    const letra = (t, y, px, peso, fam, color) => { do { g.font = `${peso} ${px}px ${fam}`; px -= 4; } while (g.measureText(t).width > W - 140 && px > 20); g.fillStyle = color; g.fillText(t, W / 2, y); };
    g.fillStyle = "#111318"; g.fillRect(0, 0, W, H);
    // Franja de poste de barbero arriba y abajo.
    for (const y of [0, H - 44]) { g.save(); g.beginPath(); g.rect(0, y, W, 44); g.clip(); g.fillStyle = "#ecebe6"; g.fillRect(0, y, W, 44); for (let x = -60, i = 0; x < W + 60; x += 60, i++) { g.fillStyle = i % 2 ? "#3a7bd5" : "#d81e4f"; g.beginPath(); g.moveTo(x, y + 44); g.lineTo(x + 44, y); g.lineTo(x + 74, y); g.lineTo(x + 30, y + 44); g.fill(); } g.restore(); }
    g.textAlign = "center";
    const o = historia ? 250 : 0;
    letra(a.nombre || "Tu barbería", 190 + o, 120, 700, D, "#ecebe6");
    letra("Sacá tu turno", 290 + o, 76, 600, D, "#d6a84c");
    const q = qrcode(0, "M"); q.addData(api.link + (api.demo ? "" : "?o=qr")); q.make();
    const n = q.getModuleCount(), celda = Math.floor(680 / (n + 8)), lado = celda * (n + 8), x0 = (W - lado) / 2, y0 = 345 + o;
    g.fillStyle = "#fff"; g.fillRect(x0, y0, lado, lado); g.fillStyle = "#111318";
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(x0 + (k + 4) * celda, y0 + (r + 4) * celda, celda, celda);
    letra("Apuntá la cámara y elegí tu horario", y0 + lado + 85, 46, 500, B, "#ecebe6");
    letra(api.demo ? "MUESTRA: todavía no imprimir" : a.instagram ? "@" + a.instagram : api.link.replace(/^https?:\/\/|\/$/g, ""), y0 + lado + 155, 40, 500, B, "#9aa0ab");
    img.src = c.toDataURL("image/png");
  }
  async function bajar(nombre, blob) {
    const f = new File([blob], nombre, { type: blob.type });
    // En el celular abre el menu de compartir (guardar en fotos, Instagram...); en la compu, descarga.
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (err) { if (err.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* ---------- Hojas (lo que se abre desde abajo) ---------- */
  let volver;
  function abrirHoja(html, datos) {
    if (!s.hoja) volver = document.activeElement;
    s.hoja = datos;
    const h = $(".hoja"); h.innerHTML = `<button class="cerrar" data-a="cerrar" aria-label="Cerrar">×</button>${html}`;
    h.hidden = $(".fondo").hidden = false; h.scrollTop = 0; document.body.classList.add("quieto");
    h.querySelector("h2")?.setAttribute("tabindex", "-1"); h.querySelector("h2")?.focus();
  }
  function cerrarHoja() { s.hoja = null; $(".hoja").hidden = $(".fondo").hidden = true; document.body.classList.remove("quieto"); if (volver?.isConnected) volver.focus(); }
  const ERR = `<p class="error" role="alert" hidden></p>`;
  const listaClientes = () => `<datalist id="conocidos">${Object.entries(s.d.clientes).map(([t, c]) => `<option value="${esc(c.nombre)}">${telLindo(t)}</option>`).join("")}</datalist>`;
  const selServicio = (vacio) => `<label>Servicio<select id="h-servicio">${vacio ? `<option value="">Solo productos</option>` : ""}${s.d.ajustes.servicios.map((x, i) => `<option value="${esc(x.id)}" ${i ? "" : "selected"}>${esc(x.nombre)}${x.precio == null ? "" : " · " + plata(x.precio)}</option>`).join("")}</select></label>`;

  function hojaTurno(id) {
    const t = s.d.turnos.find((x) => x.id === id); if (!t) return;
    const a = s.d.ajustes, p = partes(t.fecha), c = s.d.clientes[t.tel];
    const cuando = t.fecha === s.d.ahora.fecha ? "hoy" : t.fecha === sumarDias(s.d.ahora.fecha, 1) ? "mañana" : `el ${p.dia} ${p.n}`;
    const msj = `Hola ${t.nombre.split(" ")[0]}! Te recuerdo tu turno ${cuando} a las ${t.hora} (${t.servicio})${a.nombre ? " en " + a.nombre : ""}. ¿Venís?`;
    abrirHoja(`<h2>${esc(t.nombre)}</h2><p class="suave">${mayus(fechaLarga(t.fecha))}, ${t.hora} · ${esc(t.servicio)}${t.tel ? " · " + telLindo(t.tel) : ""}</p>${c ? `<p>${c.visitas} visitas · ${c.puntos} puntos${c.ultimoServicio ? ` · Último: ${esc(c.ultimoServicio)}` : ""}</p>${c.notas ? `<p class="nota">${esc(c.notas)}</p>` : ""}` : ""}
      <div class="grilla">${activo(t) ? `<button class="btn principal" data-a="cobrar" data-id="${id}">Cobrar</button>${t.estado === "reservado" ? `<button class="btn" data-a="estado" data-id="${id}" data-e="llego">Llegó</button>` : ""}` : ""}
      ${t.tel ? `<a class="btn" href="${esc(linkWsp(t.tel, msj))}" target="_blank" rel="noopener">Recordar por WhatsApp</a><button class="btn" data-a="cliente" data-id="${t.tel}">Ver ficha</button>` : ""}
      ${activo(t) ? `<button class="btn" data-a="mover" data-id="${id}">Cambiar horario</button><button class="btn" data-a="estado" data-id="${id}" data-e="ausente">No vino</button><button class="btn peligro" data-a="estado" data-id="${id}" data-e="cancelado">Cancelar turno</button>`
        : t.estado !== "hecho" ? `<button class="btn" data-a="estado" data-id="${id}" data-e="reservado">Volver a activarlo</button>` : ""}</div>${ERR}`, { tipo: "turno" });
  }
  function hojaNuevo({ hora = "", mover } = {}) {
    const t = mover && s.d.turnos.find((x) => x.id === mover);
    const f = t ? t.fecha : s.fecha < s.d.ahora.fecha ? s.d.ahora.fecha : s.fecha;
    abrirHoja(`<h2>${t ? `Cambiar el turno de ${esc(t.nombre)}` : "Turno nuevo"}</h2><form id="f-turno" novalidate>${t ? "" : `<label>Nombre<input id="h-nombre" list="conocidos" autocomplete="off" maxlength="60"></label>${listaClientes()}<label>Celular (si querés)<input id="h-tel" type="tel" inputmode="tel" autocomplete="off"></label>${selServicio()}`}
      <div class="campos"><label>Día<input id="h-fecha" type="date" value="${f}"></label><label>Hora<input id="h-hora" type="time" value="${hora || t?.hora || ""}"></label></div>
      <div class="horas" id="h-libres"></div>${ERR}<button class="btn principal ancho">${t ? "Cambiar" : "Anotar turno"}</button></form>`, { tipo: "nuevo", mover, dur: t?.dur });
    pintarLibres();
  }
  function pintarLibres() {
    const caja = $("#h-libres"); if (!caja) return;
    const e = s.d, dur = s.hoja.dur || e.ajustes.servicios.find((x) => x.id === $("#h-servicio").value).dur, f = $("#h-fecha").value, h = $("#h-hora").value;
    const l = f ? horariosLibres(e, f, dur, { ahora: e.ahora, salvo: s.hoja.mover }) : [], c = f && h && choque(e, f, h, dur, s.hoja.mover);
    caja.innerHTML = (c ? `<p class="error">Se pisa con ${esc(c.nombre)} (${c.hora}).</p>` : "") + (l.map((x) => `<button type="button" data-a="eligehora" data-h="${x}" aria-pressed="${x === h}">${x}</button>`).join("") || `<p class="suave">No quedan horarios libres ese día. Igual podés poner una hora a mano.</p>`);
  }
  function hojaCobro(id) {
    const t = id && s.d.turnos.find((x) => x.id === id), c = t && s.d.clientes[t.tel], a = s.d.ajustes, premio = a.puntosPremio;
    abrirHoja(`<h2>${t ? `Cobrar a ${esc(t.nombre)}` : "Cobrar sin turno"}</h2>${t ? `<p class="suave">${esc(t.servicio)}${t.precio == null ? "" : " · " + plata(t.precio)}</p>` : ""}<form id="f-cobro" novalidate>
      ${t ? "" : `${selServicio(true)}<div class="campos"><label>Nombre (si querés)<input id="h-nombre" list="conocidos" autocomplete="off" maxlength="60"></label><label>Celular (suma puntos)<input id="h-tel" type="tel" inputmode="tel" autocomplete="off"></label></div>${listaClientes()}`}
      ${s.d.productos.length ? `<h3>¿Se llevó algo?</h3><ul class="suma">${s.d.productos.map((p) => `<li data-id="${p.id}"><span>${esc(p.nombre)}<small>${plata(p.precio)} · quedan ${p.stock}</small></span><div class="cuenta"><button type="button" data-a="item" data-n="-1" aria-label="Menos ${esc(p.nombre)}">−</button><b>0</b><button type="button" data-a="item" data-n="1" aria-label="Más ${esc(p.nombre)}">+</button></div></li>`).join("")}</ul>` : ""}
      ${t && premio && c?.puntos >= premio ? `<label class="tilde"><input type="checkbox" id="h-canje">Usar ${premio} puntos: servicio gratis</label>` : ""}
      <label class="monto">Total a cobrar<input id="h-monto" type="number" inputmode="numeric" placeholder="0"></label><h3>¿Cómo paga?</h3><div class="medios">${MEDIOS.map((m) => `<label><input type="radio" name="medio" value="${m}" ${m === "Efectivo" ? "checked" : ""}><span>${m}</span></label>`).join("")}</div>
      ${ERR}<button class="btn principal ancho">Listo, cobrado</button></form>`, { tipo: "cobro", turno: t, items: {} });
    sumarCobro();
  }
  function sumarCobro() {
    const h = s.hoja, serv = h.turno || s.d.ajustes.servicios.find((x) => x.id === $("#h-servicio")?.value);
    const n = ($("#h-canje")?.checked ? 0 : serv?.precio || 0) + Object.entries(h.items).reduce((t, [id, c]) => t + c * (s.d.productos.find((p) => p.id === id)?.precio || 0), 0);
    // Sin precio cargado se deja vacio, para que nadie cobre $0 sin darse cuenta.
    $("#h-monto").value = n || ($("#h-canje")?.checked ? 0 : "");
  }
  const hojaGasto = () => abrirHoja(`<h2>Anotar gasto</h2><form id="f-gasto" novalidate><label>¿En qué?<input id="h-concepto" maxlength="80" placeholder="Cuchillas, alquiler, bebidas…"></label><label class="monto">¿Cuánto?<input id="h-monto" type="number" inputmode="numeric" placeholder="0"></label><div class="medios">${MEDIOS.map((m, i) => `<label><input type="radio" name="medio" value="${m}" ${i ? "" : "checked"}><span>${m}</span></label>`).join("")}</div>${ERR}<button class="btn principal ancho">Anotar</button></form>`, { tipo: "gasto" });
  function hojaMov(id) {
    const m = s.d.movimientos.find((x) => x.id === id);
    abrirHoja(`<h2>${esc(m.concepto)}</h2><p>${mayus(fechaLarga(m.fecha))}, ${m.hora} · ${m.medio} · <b>${plata(m.monto)}</b></p>${m.nombre ? `<p>${esc(m.nombre)}${m.puntos ? ` · ${m.puntos > 0 ? "+" : ""}${m.puntos} puntos` : ""}</p>` : ""}<p class="suave">${m.tipo === "gasto" ? "Si te equivocaste, borralo." : "Si te equivocaste, anulalo: vuelven el stock y los puntos, y el turno queda sin cobrar."}</p>${ERR}<button class="btn peligro ancho" data-a="anular" data-id="${id}">${m.tipo === "gasto" ? "Borrar gasto" : "Anular cobro"}</button>`, { tipo: "mov" });
  }
  function hojaCliente(tel) {
    const c = s.d.clientes[tel], a = s.d.ajustes;
    const h = c ? s.d.turnos.filter((t) => t.tel === tel).sort((x, y) => (y.fecha + y.hora).localeCompare(x.fecha + x.hora)).slice(0, 6) : [];
    abrirHoja(`<h2>${c ? esc(c.nombre) : "Cliente nuevo"}</h2><form id="f-cliente" novalidate><label>Nombre<input id="h-nombre" maxlength="60" value="${esc(c?.nombre || "")}"></label><label>Celular<input id="h-tel" type="tel" inputmode="tel" ${c ? "readonly" : ""} value="${telLindo(tel)}"></label>
      <label>Cómo se corta<textarea id="h-notas" rows="3" maxlength="500" placeholder="Ej.: 2 a los costados, tijera arriba">${esc(c?.notas || "")}</textarea></label>${c ? `<label>Puntos<input id="h-puntos" type="number" inputmode="numeric" value="${c.puntos}"></label>` : ""}${ERR}<button class="btn principal ancho">Guardar</button></form>
      ${c ? `<a class="btn ancho" href="${esc(linkWsp(tel, `Hola ${c.nombre.split(" ")[0]}! ¿Te toca corte? Sacá tu turno acá: ${api.link}`))}" target="_blank" rel="noopener">Invitarlo a volver por WhatsApp</a>` : ""}${h.length ? `<h3>Sus turnos</h3><ul class="simple">${h.map((t) => `<li>${partes(t.fecha).n} de ${partes(t.fecha).mes}, ${t.hora} · ${esc(t.servicio)} ${ROTULO[t.estado] ? `(${ROTULO[t.estado].toLowerCase()})` : ""}</li>`).join("")}</ul>` : ""}`, { tipo: "cliente", tel });
  }
  function hojaProducto(id) {
    const p = s.d.productos.find((x) => x.id === id);
    abrirHoja(`<h2>${p ? esc(p.nombre) : "Producto nuevo"}</h2><form id="f-producto" novalidate><label>Nombre<input id="h-nombre" maxlength="50" value="${esc(p?.nombre || "")}"></label><div class="campos"><label>Precio de venta<input id="h-precio" type="number" inputmode="numeric" value="${p?.precio ?? ""}"></label><label>Cuántos tenés<input id="h-stock" type="number" inputmode="numeric" value="${p?.stock ?? ""}"></label><label>Avisame cuando queden<input id="h-minimo" type="number" inputmode="numeric" value="${p?.minimo ?? 3}"></label></div>${ERR}<button class="btn principal ancho">Guardar</button></form>${p ? `<button class="btn peligro ancho" data-a="borrarproducto" data-id="${id}">Borrar producto</button>` : ""}`, { tipo: "producto", id });
  }

  /* ---------- Toques ---------- */
  // Lo que no tiene vuelta atras pide un segundo toque en el mismo boton.
  const seguro = (b, texto) => { if (b.dataset.seguro) return true; b.dataset.seguro = 1; b.textContent = texto; return false; };
  const CLICK = {
    reintentar: arrancar, cerrar: cerrarHoja,
    solapa(b) { s.tocado = false; s.solapa = b.dataset.id; pintar(); scrollTo(0, 0); },
    dia(b) { s.fecha = sumarDias(s.fecha, Number(b.dataset.n)); pintar(); }, hoy() { s.fecha = s.d.ahora.fecha; pintar(); },
    turno: (b) => hojaTurno(b.dataset.id), nuevo: (b) => hojaNuevo({ hora: b.dataset.h }), mover: (b) => hojaNuevo({ mover: b.dataset.id }), cobrar: (b) => hojaCobro(b.dataset.id),
    estado(b) { const { id, e } = b.dataset; if (e === "cancelado" && !seguro(b, "¿Seguro? Tocá de nuevo")) return; hacer("turno.estado", { id, estado: e }, { llego: "Anotado: llegó", ausente: "Anotado: no vino", cancelado: "Turno cancelado", reservado: "Turno activo de nuevo" }[e]); },
    eligehora(b) { $("#h-hora").value = b.dataset.h; pintarLibres(); },
    item(b) { const li = b.closest("li"), id = li.dataset.id, max = s.d.productos.find((p) => p.id === id).stock; s.hoja.items[id] = Math.min(max, Math.max(0, (s.hoja.items[id] || 0) + Number(b.dataset.n))); li.querySelector("b").textContent = s.hoja.items[id]; sumarCobro(); },
    periodo(b) { s.periodo = b.dataset.id; pintar(); }, gasto: hojaGasto, mov: (b) => hojaMov(b.dataset.id),
    anular(b) { if (seguro(b, "¿Seguro? Tocá de nuevo")) hacer("movimiento.anular", { id: b.dataset.id }, "Listo, deshecho"); },
    cliente: (b) => hojaCliente(b.dataset.id), producto: (b) => hojaProducto(b.dataset.id),
    sumar: (b) => hacer("producto.sumar", { id: b.dataset.id, cant: Number(b.dataset.n) }),
    borrarproducto(b) { if (seguro(b, "¿Seguro? Tocá de nuevo")) hacer("producto.borrar", { id: b.dataset.id }, "Producto borrado"); },
    abrir() { const ab = !s.d.ajustes.abierto; guardarAjustes({ abierto: ab }, ab ? "¡Listo! Ya pueden reservar" : "Turnos online cerrados"); },
    formato(b) { s.formato = b.dataset.id; for (const x of raiz.querySelectorAll("#formatos button")) x.setAttribute("aria-pressed", x === b); cartelQR(); },
    async bajar() { const r = atob($("#cartelqr").src.split(",")[1]); bajar("turnos-qr.png", new Blob([Uint8Array.from(r, (c) => c.charCodeAt(0))], { type: "image/png" })); },
    async copiar() { const i = $("#link"); try { await navigator.clipboard.writeText(i.value); cartel("Link copiado"); } catch { i.focus(); i.select(); cartel("Mantené apretado el link y copialo"); } },
    masservicio() { $("#servicios").insertAdjacentHTML("beforeend", filaServicio({})); s.tocado = true; $("#servicios").lastElementChild.querySelector("input").focus(); },
    sacarservicio(b) { b.closest(".servicio").remove(); s.tocado = true; },
    corte(b) { const t = b.parentElement.querySelector(".tarde"), d = b.closest("fieldset").dataset.d; t.hidden = !t.hidden; s.tocado = true; b.textContent = t.hidden ? "Cierro al mediodía" : "Sacar corte"; if (!t.hidden && $(`#h${d}b`).value > $(`#h${d}c`).value) { $(`#h${d}d`).value = $(`#h${d}b`).value; $(`#h${d}b`).value = "13:00"; } },
    mascerrado() { const i = $("#nuevocerrado"); if (i.value && !$(`#cerrados [data-f="${i.value}"]`)) $("#cerrados").insertAdjacentHTML("beforeend", chipCerrado(i.value)); i.value = ""; s.tocado = true; },
    sacarcerrado(b) { b.remove(); s.tocado = true; },
    async copia() { try { await bajar(`copia-barberia-${s.d.ahora.fecha}.json`, new Blob([JSON.stringify(await api.copia())], { type: "application/json" })); } catch (err) { cartel(err.message); } },
    borrardemo(b) { if (seguro(b, "¿Seguro? Tocá de nuevo")) api.borrar(); },
    async salir() { try { await api.salir(); entrada(); } catch (err) { cartel(err.message); } },
  };
  raiz.addEventListener("click", (ev) => {
    if (ev.target.classList.contains("fondo")) return cerrarHoja();
    const b = ev.target.closest("[data-a]"); if (b && CLICK[b.dataset.a]) CLICK[b.dataset.a](b);
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && s.hoja) cerrarHoja(); });
  raiz.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.id === "busca") { s.busca = t.value; $("#lclientes").innerHTML = filasClientes(); }
    if (t.closest("#ajustes")) s.tocado = true;
    // Al elegir un cliente conocido, se completa el celular solo.
    if (t.id === "h-nombre" && $("#h-tel") && s.hoja?.tipo !== "cliente") { const c = Object.entries(s.d.clientes).filter(([, x]) => x.nombre === t.value); if (c.length === 1) $("#h-tel").value = telLindo(c[0][0]); }
  });
  raiz.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.id === "irfecha" && t.value) { s.fecha = t.value; pintar(); }
    if (s.hoja?.tipo === "nuevo" && ["h-servicio", "h-fecha", "h-hora"].includes(t.id)) pintarLibres();
    if (s.hoja?.tipo === "cobro" && ["h-servicio", "h-canje"].includes(t.id)) sumarCobro();
    if (t.classList.contains("atiende")) t.closest("fieldset").querySelector(".tramos").hidden = !t.checked;
    if (t.id === "archivo" && t.files[0]) t.files[0].text().then((x) => { s.pendiente = JSON.parse(x); abrirHoja(`<h2>¿Recuperar esta copia?</h2><p>Reemplaza todo lo que hay ahora: turnos, caja, clientes y stock.</p>${ERR}<button class="btn peligro ancho" data-a="restaurar">Sí, reemplazar todo</button>`, { tipo: "copia" }); }).catch(() => cartel("Ese archivo no es una copia de la barbería."));
  });
  CLICK.restaurar = () => { s.tocado = false; hacer("copia.restaurar", { copia: s.pendiente }, "Copia recuperada"); };
  raiz.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const v = (id) => $("#" + id)?.value, medio = raiz.querySelector("[name=medio]:checked")?.value, h = s.hoja;
    if (ev.target.id === "entrar") { try { await api.entrar(v("clave")); await arrancar(); } catch (err) { const e = $(".error"); e.textContent = err.message; e.hidden = false; } return; }
    if (ev.target.id === "ajustes") return guardarAjustes();
    if (ev.target.id === "f-turno") { const d = { fecha: v("h-fecha"), hora: v("h-hora") }; if (h.mover ? await hacer("turno.mover", { id: h.mover, ...d }, "Horario cambiado") : await hacer("turno.crear", { ...d, nombre: v("h-nombre"), tel: v("h-tel"), servicioId: v("h-servicio") }, "Turno anotado")) { s.fecha = d.fecha; pintar(); } }
    if (ev.target.id === "f-cobro") hacer("cobrar", { turnoId: h.turno?.id, servicioId: v("h-servicio"), nombre: v("h-nombre"), tel: v("h-tel"), monto: v("h-monto"), medio, canje: !!$("#h-canje")?.checked, items: Object.entries(h.items).filter((x) => x[1]).map(([id, cant]) => ({ id, cant })) }, "Cobrado");
    if (ev.target.id === "f-gasto") hacer("gasto", { concepto: v("h-concepto"), monto: v("h-monto"), medio }, "Gasto anotado");
    if (ev.target.id === "f-cliente") hacer("cliente.guardar", { tel: h.tel || v("h-tel"), nuevo: !h.tel, nombre: v("h-nombre"), notas: v("h-notas"), puntos: v("h-puntos") }, "Cliente guardado");
    if (ev.target.id === "f-producto") hacer("producto.guardar", { id: h.id, nombre: v("h-nombre"), precio: v("h-precio"), stock: v("h-stock"), minimo: v("h-minimo") }, "Producto guardado");
  });
  const reloj = setInterval(actualizar, 12000);
  document.addEventListener("visibilitychange", actualizar);
  arrancar();
  return () => { clearInterval(reloj); document.removeEventListener("visibilitychange", actualizar); };
}
