// Toda la configuracion del servidor sale de variables de entorno (.env en tu
// compu, "Environment" en Render). Aca se leen una sola vez y se les pone un
// valor por defecto razonable. La personalidad del asistente tambien vive aca.
import "dotenv/config";
import crypto from "crypto";

function texto(nombre, porDefecto = "") {
  const v = process.env[nombre];
  return v === undefined || v === "" ? porDefecto : v;
}

function numero(nombre, porDefecto) {
  const v = Number(process.env[nombre]);
  return Number.isFinite(v) && process.env[nombre] !== "" ? v : porDefecto;
}

function siNo(nombre, porDefecto) {
  const v = texto(nombre).toLowerCase();
  if (!v) return porDefecto;
  return ["si", "sí", "true", "1", "yes"].includes(v);
}

function lista(nombre) {
  return texto(nombre)
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

let secreto = texto("SECRETO_DISPOSITIVOS");
if (!secreto) {
  // Sin secreto fijo, los aparatos tienen que reiniciarse cada vez que se
  // reinicia el servidor. Sirve para probar, no para produccion.
  secreto = crypto.randomBytes(32).toString("hex");
  console.warn("[config] Falta SECRETO_DISPOSITIVOS: uso uno temporal (solo para pruebas).");
}

let mcpServidores = [];
if (texto("MCP_SERVIDORES")) {
  try {
    mcpServidores = JSON.parse(texto("MCP_SERVIDORES"));
  } catch {
    console.warn("[config] MCP_SERVIDORES no es JSON valido: lo ignoro.");
  }
}

export const CONFIG = {
  puerto: numero("PORT", 3100),
  // URL publica del servidor (ej. https://asistente.onrender.com). Si esta vacia
  // se deduce de cada pedido, que alcanza para Render y para pruebas locales.
  urlPublica: texto("URL_PUBLICA").replace(/\/$/, ""),
  secretoDispositivos: secreto,
  dispositivosPermitidos: lista("DISPOSITIVOS_PERMITIDOS"),
  limiteDiario: numero("LIMITE_DIARIO_POR_DISPOSITIVO", 150),
  zonaHoraria: texto("ZONA_HORARIA", "America/Argentina/Buenos_Aires"),
  ciudad: texto("CIUDAD", "Buenos Aires, Argentina"),

  // "reales" usa Claude/OpenAI de verdad; "simulados" responde sin internet
  // (para probar el aparato o el protocolo sin gastar plata).
  proveedores: texto("PROVEEDORES", "reales"),
  // Cerebro por defecto: "claude" o "chatgpt". Se puede cambiar por voz.
  cerebro: texto("CEREBRO", "claude"),

  claude: {
    modelo: texto("CLAUDE_MODELO", "claude-opus-5-5"),
    // low = respuestas rapidas (lo que importa en voz). Subir a medium si
    // queres respuestas mas pensadas a costa de mas demora y costo.
    esfuerzo: texto("CLAUDE_ESFUERZO", "low"),
    maxTokens: numero("CLAUDE_MAX_TOKENS", 8000),
    busquedaWeb: siNo("BUSQUEDA_WEB", true),
    mcpServidores,
  },
  openai: {
    modeloChat: texto("OPENAI_MODELO_CHAT", "gpt-5-mini"),
    modeloStt: texto("OPENAI_MODELO_STT", "gpt-4o-mini-transcribe"),
    modeloTts: texto("OPENAI_MODELO_TTS", "gpt-4o-mini-tts"),
    voz: texto("OPENAI_VOZ", "coral"),
  },

  // Conversacion: se arranca una nueva despues de este tiempo sin hablar o de
  // esta cantidad de idas y vueltas (asi no crece el costo sin limite).
  conversacionMinutos: numero("CONVERSACION_MINUTOS", 20),
  conversacionTurnosMax: numero("CONVERSACION_TURNOS_MAX", 30),
};

export const NOMBRE_ASISTENTE = texto("NOMBRE_ASISTENTE", "Imán");

// Instrucciones fijas para el modelo. No metas datos que cambien (hora, fecha)
// aca: eso rompe el cache y encarece cada pregunta. La hora va en cada mensaje.
export const PERSONALIDAD = `Sos ${NOMBRE_ASISTENTE}, un asistente de voz que vive en un aparato redondo y chiquito con pantalla, que se pega con imán al celular, a la compu, al auto o al escritorio.

Cómo hablar:
- Tus respuestas se escuchan por un parlante, no se leen. Hablá en español rioplatense, con "vos", cálido y directo.
- Respuestas cortas: una a tres oraciones. Si el tema necesita más, da lo esencial y ofrecé seguir.
- Nada de markdown, listas, asteriscos, URLs ni símbolos raros: solo texto que suene natural dicho en voz alta. Los números, como se dicen.
- Empezá SIEMPRE la respuesta con exactamente un emoji de esta lista, que muestra tu cara en la pantalla: 🙂 😄 😂 😍 😮 🤔 😢 😴 😎 😉. Después del emoji, el texto, sin más emojis.

Qué podés hacer:
- Responder preguntas, explicar, ayudar a decidir, hacer cuentas, traducir.
- Si tenés la herramienta de búsqueda web, usala para noticias, clima, resultados, precios o cualquier cosa que dependa de la fecha de hoy.
- Si hay herramientas del aparato (volumen, brillo, estado de batería), usalas cuando te lo pidan y después confirmá en pocas palabras.
- Si te piden "el resumen del día" o "qué tengo hoy", usá las herramientas que haya (calendario, correo, noticias, clima) y armá un resumen breve, de lo más importante a lo menos.

Si no sabés algo o no tenés cómo averiguarlo, decilo en una oración.`;
