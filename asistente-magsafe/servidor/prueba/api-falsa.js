// API falsa de Anthropic y OpenAI, solo para pruebas: responde como las
// reales (mismos formatos de streaming) y guarda lo que le pidieron, para
// verificar que el servidor arma bien los pedidos. No sale a internet.
import http from "http";
import { tonoDePrueba } from "../src/audio.js";

const FRASES = ["Subí el volumen al ochenta", "Preguntale a ChatGPT cuál es la capital de Francia", "¿Cuánto es doce por doce?"];

function sse(res, eventos) {
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  for (const e of eventos) {
    if (e === "[DONE]") res.write("data: [DONE]\n\n");
    else if (e.type && !e.object) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
    else res.write(`data: ${JSON.stringify(e)}\n\n`);
  }
  res.end();
}

function respuestaClaude(cuerpo) {
  const ultimo = cuerpo.messages.at(-1);
  const pideVolumen = typeof ultimo.content === "string" && /volumen/i.test(ultimo.content);
  const herramienta = (cuerpo.tools || []).find((t) => /set_volume/.test(t.name || ""));
  const ev = [
    { type: "message_start", message: { id: "msg_falso", type: "message", role: "assistant", model: cuerpo.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1200, output_tokens: 1, cache_read_input_tokens: 900, cache_creation_input_tokens: 0 } } },
    { type: "content_block_start", index: 0, content_block: { type: "thinking", thinking: "", signature: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "signature_delta", signature: "firma-falsa" } },
    { type: "content_block_stop", index: 0 },
  ];
  if (pideVolumen && herramienta) {
    ev.push(
      { type: "content_block_start", index: 1, content_block: { type: "tool_use", id: "toolu_falso", name: herramienta.name, input: {} } },
      { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: '{"volume": ' } },
      { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: "80}" } },
      { type: "content_block_stop", index: 1 },
      { type: "message_delta", delta: { stop_reason: "tool_use", stop_sequence: null }, usage: { output_tokens: 30 } },
      { type: "message_stop" }
    );
    return ev;
  }
  const texto = Array.isArray(ultimo.content) && ultimo.content[0]?.type === "tool_result"
    ? "😄 Listo, subí el volumen al ochenta. ¿Querés algo más?"
    : "🤔 Doce por doce da ciento cuarenta y cuatro. Es un número lindo, ¿no?";
  ev.push({ type: "content_block_start", index: 1, content_block: { type: "text", text: "" } });
  for (const trozo of texto.match(/.{1,9}/gsu)) ev.push({ type: "content_block_delta", index: 1, delta: { type: "text_delta", text: trozo } });
  ev.push(
    { type: "content_block_stop", index: 1 },
    { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 40 } },
    { type: "message_stop" }
  );
  return ev;
}

export function crearApiFalsa() {
  const pedidos = [];
  let frase = 0;
  const servidor = http.createServer((req, res) => {
    const partes = [];
    req.on("data", (c) => partes.push(c));
    req.on("end", () => {
      const crudo = Buffer.concat(partes);
      const url = req.url.split("?")[0];
      const registro = { url, headers: req.headers };
      if (req.headers["content-type"]?.includes("json")) registro.cuerpo = JSON.parse(crudo.toString());
      pedidos.push(registro);

      if (url === "/v1/messages") return sse(res, respuestaClaude(registro.cuerpo));
      if (url === "/v1/audio/transcriptions") {
        registro.bytesAudio = crudo.length;
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ text: FRASES[frase++ % FRASES.length] }));
      }
      if (url === "/v1/audio/speech") {
        res.writeHead(200, { "Content-Type": "audio/pcm" });
        return res.end(tonoDePrueba(registro.cuerpo.input));
      }
      if (url === "/v1/chat/completions") {
        const texto = "😎 La capital de Francia es París.";
        const base = { id: "chatcmpl-falso", object: "chat.completion.chunk", created: 1, model: registro.cuerpo.model };
        const ev = texto.match(/.{1,8}/gsu).map((t) => ({ ...base, choices: [{ index: 0, delta: { content: t }, finish_reason: null }] }));
        ev.push({ ...base, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
        ev.push({ ...base, choices: [], usage: { prompt_tokens: 300, completion_tokens: 12, total_tokens: 312 } });
        ev.push("[DONE]");
        return sse(res, ev);
      }
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: { message: `ruta falsa no implementada: ${url}` } }));
    });
  });
  return { servidor, pedidos };
}
