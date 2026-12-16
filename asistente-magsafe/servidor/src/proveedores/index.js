// Elige que proveedores usar segun PROVEEDORES (reales o simulados) y ofrece
// una sola forma de pedir STT, TTS y respuesta, sea Claude o ChatGPT.
import { CONFIG } from "../config.js";
import * as real from "./openai.js";
import { responderConClaude } from "./claude.js";
import * as simulado from "./simulados.js";

const simulando = CONFIG.proveedores === "simulados";

export const vozATexto = simulando ? simulado.vozATexto : real.vozATexto;
export const textoAVoz = simulando ? simulado.textoAVoz : real.textoAVoz;

export const NOMBRES = { claude: "Claude", chatgpt: "ChatGPT" };

export function responder(cerebro, opciones) {
  if (simulando) return simulado.responderSimulado({ ...opciones, nombre: NOMBRES[cerebro] });
  if (cerebro === "chatgpt") return real.responderConChatGPT(opciones);
  return responderConClaude(opciones);
}

// Detecta pedidos como "preguntale a ChatGPT ..." (solo esta pregunta) o
// "pasate a Claude" / "usa ChatGPT" (cambia el cerebro de ahi en adelante).
export function interpretarPedidoDeCerebro(texto) {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[¿?¡!.]/g, "").trim();
  const cual = /chat\s?gpt|openai/.test(t) ? "chatgpt" : /\b(claude|clod)\b/.test(t) ? "claude" : null;
  if (!cual) return null;
  if (/^(pasate|cambiate|cambia|usa|usemos|pasa|volve)\b/.test(t) && t.split(/\s+/).length <= 5) {
    return { cerebro: cual, permanente: true, resto: "" };
  }
  if (/^(preguntale|pregunta|preguntemosle|consultale|consulta|decile|que dice)\b/.test(t)) {
    // Lo que viene despues del nombre del cerebro es la pregunta en si.
    const m = texto.match(/(chat\s?gpt|openai|claude|clod)\s*[,:]?\s*(.*)$/i);
    const resto = m && m[2].trim() ? m[2].trim() : texto;
    return { cerebro: cual, permanente: false, resto };
  }
  return null;
}
