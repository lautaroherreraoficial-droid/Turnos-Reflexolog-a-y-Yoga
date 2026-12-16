// OpenAI se usa para tres cosas:
// 1. Pasar la voz a texto (STT).
// 2. Pasar la respuesta a voz (TTS), en PCM 24 kHz que despues va en Opus al aparato.
// 3. ChatGPT como segundo cerebro, cuando lo pedis por voz o con CEREBRO=chatgpt.
import OpenAI, { toFile } from "openai";
import { CONFIG, PERSONALIDAD } from "../config.js";
import { pcmAWav, ENTRADA_HZ } from "../audio.js";

let cliente = null;
function obtenerCliente() {
  // Lee OPENAI_API_KEY (y OPENAI_BASE_URL para pruebas) del entorno.
  if (!cliente) cliente = new OpenAI();
  return cliente;
}

export async function vozATexto(pcm16k, signal) {
  const archivo = await toFile(pcmAWav(pcm16k, ENTRADA_HZ), "voz.wav", { type: "audio/wav" });
  const r = await obtenerCliente().audio.transcriptions.create(
    { file: archivo, model: CONFIG.openai.modeloStt, language: "es" },
    { signal }
  );
  return (r.text || "").trim();
}

export async function textoAVoz(texto, signal) {
  const r = await obtenerCliente().audio.speech.create(
    {
      model: CONFIG.openai.modeloTts,
      voice: CONFIG.openai.voz,
      input: texto,
      instructions: "Hablá en español rioplatense, con tono cálido, natural y a ritmo de conversación.",
      response_format: "pcm", // 24 kHz, 16 bits, mono
    },
    { signal }
  );
  return Buffer.from(await r.arrayBuffer());
}

// conversacion.mensajes en formato de chat de OpenAI.
export async function responderConChatGPT({ conversacion, textoUsuario, alTexto, signal }) {
  conversacion.mensajes.push({ role: "user", content: textoUsuario });
  const stream = await obtenerCliente().chat.completions.create(
    {
      model: CONFIG.openai.modeloChat,
      messages: [{ role: "system", content: PERSONALIDAD }, ...conversacion.mensajes],
      stream: true,
      stream_options: { include_usage: true },
    },
    { signal }
  );
  let texto = "";
  const uso = { entrada: 0, salida: 0, cacheLeido: 0, cacheEscrito: 0, busquedas: 0 };
  for await (const parte of stream) {
    const delta = parte.choices?.[0]?.delta?.content;
    if (delta) {
      texto += delta;
      alTexto(delta);
    }
    if (parte.usage) {
      uso.entrada = parte.usage.prompt_tokens || 0;
      uso.salida = parte.usage.completion_tokens || 0;
    }
  }
  conversacion.mensajes.push({ role: "assistant", content: texto });
  return { texto, uso };
}
