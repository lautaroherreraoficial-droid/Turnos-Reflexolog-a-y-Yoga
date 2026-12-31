// Servidor de la barberia: "/" es la pagina de los clientes y "/panel" la del barbero.
import crypto from "crypto";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { crearAlmacen } from "./almacen.js";
import { ErrorBarberia, accion, publico, vistaPanel } from "./nucleo.js";

const aca = path.dirname(fileURLToPath(import.meta.url));
const CLAVE = process.env.PANEL_CLAVE || "";
const SECRETO = process.env.SECRETO || crypto.randomBytes(32).toString("hex");
const almacen = crearAlmacen();
const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");

/* ---------- Sesion del barbero: entra una vez y queda 180 dias ---------- */
const DIAS = 180;
const firmar = (vence) => crypto.createHmac("sha256", SECRETO).update(`panel|${vence}|${CLAVE}`).digest("hex");
const iguales = (a, b) => crypto.timingSafeEqual(crypto.createHash("sha256").update(a).digest(), crypto.createHash("sha256").update(b).digest());
function sesionValida(req) {
  const m = /(?:^|;\s*)panel=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(req.get("cookie") || "");
  return !!CLAVE && !!m && Number(m[1]) > Date.now() && iguales(m[2], firmar(m[1]));
}
const galleta = (req, valor, segundos) => `panel=${valor}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${segundos}${req.secure ? "; Secure" : ""}`;

/* ---------- Freno contra abusos, por conexion ---------- */
function freno(maximo, ventanaMs) {
  const m = new Map();
  const vivos = (ip) => (m.get(ip) || []).filter((t) => Date.now() - t < ventanaMs);
  return { lleno: (ip) => vivos(ip).length >= maximo, anotar(ip) { if (m.size > 5000) m.clear(); m.set(ip, [...vivos(ip), Date.now()]); } };
}
const intentos = freno(8, 15 * 60e3), reservas = freno(8, 60 * 60e3);

const ruta = (fn) => (req, res) => fn(req, res).catch((err) => {
  if (err instanceof ErrorBarberia) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Algo falló de nuestro lado. Probá de nuevo en un momento." });
});

app.use("/api", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
app.use("/api/panel", express.json({ limit: "20mb" }));
app.use("/api", express.json({ limit: "20kb" }));
app.get("/api/salud", ruta(async (_req, res) => { await almacen.version(); res.json({ ok: true }); }));

/* ---------- Clientes ---------- */
app.post("/api/publico/:tipo", ruta(async (req, res) => {
  const { tipo } = req.params, d = req.body && typeof req.body === "object" ? req.body : {};
  if (["info", "libres", "ver"].includes(tipo)) return res.json(publico((await almacen.leer()).estado, tipo, d));
  if (tipo === "reservar" && reservas.lleno(req.ip)) throw new ErrorBarberia("Se hicieron muchas reservas desde esta conexión. Probá más tarde.", 429);
  const { resultado } = await almacen.cambiar((e) => publico(e, tipo, d));
  if (tipo === "reservar") reservas.anotar(req.ip);
  res.json(resultado);
}));

/* ---------- Barbero ---------- */
app.post("/api/entrar", ruta(async (req, res) => {
  if (!CLAVE) throw new ErrorBarberia("Falta cargar PANEL_CLAVE en el servidor.", 503);
  if (intentos.lleno(req.ip)) throw new ErrorBarberia("Muchos intentos. Esperá 15 minutos.", 429);
  if (!iguales(String(req.body?.clave || ""), CLAVE)) { intentos.anotar(req.ip); throw new ErrorBarberia("Esa contraseña no es.", 401); }
  const vence = Date.now() + DIAS * 864e5;
  res.set("Set-Cookie", galleta(req, `${vence}.${firmar(vence)}`, DIAS * 86400)).json({ ok: true });
}));
app.post("/api/salir", (req, res) => res.set("Set-Cookie", galleta(req, "", 0)).json({ ok: true }));
app.use("/api/panel", (req, res, next) => (sesionValida(req) ? next() : res.status(401).json({ error: "Entrá de nuevo con tu contraseña." })));
app.get("/api/panel", ruta(async (req, res) => {
  if (Number(req.query.version) === (await almacen.version())) return res.json({ igual: true });
  const { version, estado } = await almacen.leer();
  res.json({ version, ...vistaPanel(estado) });
}));
app.get("/api/panel/copia", ruta(async (_req, res) => res.json((await almacen.leer()).estado)));
app.post("/api/panel/:tipo", ruta(async (req, res) => {
  const { version, estado } = await almacen.cambiar((e) => accion(e, req.params.tipo, req.body || {}));
  res.json({ version, ...vistaPanel(estado) });
}));
app.use("/api", (_req, res) => res.status(404).json({ error: "No existe." }));

/* ---------- Paginas ---------- */
app.get("/nucleo.js", (_req, res) => res.sendFile(path.join(aca, "nucleo.js")));
app.get("/panel", (_req, res) => res.sendFile(path.join(aca, "web", "panel.html")));
app.use(express.static(path.join(aca, "web")));

// Un pedido mal armado (JSON roto, muy grande) no tiene que mostrar detalles internos.
app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: "No pude leer ese pedido." }));

const puerto = process.env.PORT || 3100;
app.listen(puerto, () => console.log(`Barberia en http://localhost:${puerto}  (panel en /panel)`));
