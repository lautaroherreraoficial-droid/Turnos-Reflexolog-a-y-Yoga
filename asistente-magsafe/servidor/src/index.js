// Servidor del asistente. Tres puertas:
//   POST /xiaozhi/ota/          el aparato pregunta al prender a donde conectarse
//   POST /xiaozhi/ota/activate  (no usamos codigo de activacion: responde "listo")
//   WS   /xiaozhi/v1/           la charla en si: audio y mensajes
// Mas /uso (cuanto se gasto, con PANEL_TOKEN) y / (para ver que esta vivo).
import http from "http";
import crypto from "crypto";
import express from "express";
import { WebSocketServer } from "ws";
import { CONFIG } from "./config.js";
import { SesionDispositivo } from "./sesion.js";
import { resumenDeUso } from "./uso.js";

// Token de cada aparato: una firma de su MAC con el secreto del servidor.
// Asi no hace falta guardar nada: el servidor puede verificarlo siempre.
function tokenPara(idAparato) {
  return crypto.createHmac("sha256", CONFIG.secretoDispositivos).update(idAparato.toLowerCase()).digest("hex");
}

function tokenValido(idAparato, token) {
  const esperado = Buffer.from(tokenPara(idAparato));
  const recibido = Buffer.from(String(token || ""));
  return esperado.length === recibido.length && crypto.timingSafeEqual(esperado, recibido);
}

function aparatoPermitido(idAparato) {
  if (!idAparato) return false;
  if (!CONFIG.dispositivosPermitidos.length) return true;
  return CONFIG.dispositivosPermitidos.includes(idAparato.toLowerCase());
}

function urlBase(req) {
  if (CONFIG.urlPublica) return CONFIG.urlPublica;
  const proto = (req.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
  return `${proto}://${req.headers.host}`;
}

function minutosDeZona() {
  // Diferencia con UTC en minutos (Argentina: -180).
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: CONFIG.zonaHoraria, timeZoneName: "longOffset" })
    .formatToParts(new Date())
    .find((p) => p.type === "timeZoneName")?.value;
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(partes || "");
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

const app = express();
app.use(express.json({ limit: "64kb" }));

app.get("/", (_req, res) => {
  res.type("text").send("Asistente MagSafe: servidor funcionando.");
});

app.get("/xiaozhi/ota/", (_req, res) => {
  res.type("text").send("OTA del asistente: el aparato tiene que usar POST.");
});

app.post("/xiaozhi/ota/", (req, res) => {
  const idAparato = String(req.get("Device-Id") || "").toLowerCase();
  const version = req.body?.application?.version || "?";
  if (!aparatoPermitido(idAparato)) {
    console.warn(`[ota] aparato no permitido: ${idAparato || "(sin id)"}`);
    return res.status(403).json({ error: "Aparato no habilitado" });
  }
  console.log(`[ota] ${idAparato} firmware ${version}`);
  const base = urlBase(req).replace(/^http/, "ws");
  res.json({
    websocket: { url: `${base}/xiaozhi/v1/`, token: tokenPara(idAparato) },
    server_time: { timestamp: Date.now(), timezone_offset: minutosDeZona() },
    // Sin actualizacion de firmware por ahora: devolvemos la misma version.
    firmware: { version, url: "" },
  });
});

app.post("/xiaozhi/ota/activate", (_req, res) => {
  res.json({ message: "Device activated" });
});

app.get("/uso", (req, res) => {
  const token = process.env.PANEL_TOKEN;
  if (!token || req.get("Authorization") !== `Bearer ${token}`) return res.status(401).json({ error: "No autorizado" });
  res.json(resumenDeUso());
});

const servidor = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });

servidor.on("upgrade", (req, socket, cabeza) => {
  const ruta = new URL(req.url, "http://x").pathname.replace(/\/?$/, "/");
  const idAparato = String(req.headers["device-id"] || "").toLowerCase();
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (ruta !== "/xiaozhi/v1/" || !aparatoPermitido(idAparato) || !tokenValido(idAparato, token)) {
    console.warn(`[ws] conexion rechazada: ${idAparato || "(sin id)"}`);
    socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, cabeza, (ws) => {
    new SesionDispositivo(ws, { idAparato, idCliente: String(req.headers["client-id"] || "") });
  });
});

servidor.listen(CONFIG.puerto, () => {
  console.log(`Asistente escuchando en el puerto ${CONFIG.puerto} (proveedores: ${CONFIG.proveedores}, cerebro: ${CONFIG.cerebro})`);
});

export { servidor, tokenPara };
