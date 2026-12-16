// Prueba de punta a punta sin placa y sin claves:
//  1. Servidor con proveedores simulados + aparato simulado (protocolo y herramientas).
//  2. Servidor con el codigo REAL de Claude y OpenAI, apuntado a una API falsa
//     local: verifica que los pedidos salen bien armados (modelo, fallbacks,
//     esfuerzo, herramientas) y que el streaming, la herramienta del aparato y
//     el cambio a ChatGPT funcionan.
// Uso: npm run prueba
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import assert from "assert/strict";
import { simularAparato } from "./dispositivo-simulado.js";
import { crearApiFalsa } from "./api-falsa.js";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.join(aqui, "..");

function levantarServidor(puerto, env) {
  const hijo = spawn(process.execPath, ["src/index.js"], {
    cwd: raiz,
    env: { ...process.env, PORT: String(puerto), SECRETO_DISPOSITIVOS: "secreto-de-prueba", DOTENV_CONFIG_PATH: "/no/existe", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let salida = "";
  hijo.stdout.on("data", (d) => (salida += d));
  hijo.stderr.on("data", (d) => (salida += d));
  return new Promise((ok, mal) => {
    const ver = setInterval(() => {
      if (salida.includes("escuchando en el puerto")) {
        clearInterval(ver);
        ok({ hijo, salida: () => salida });
      }
    }, 50);
    hijo.on("exit", (c) => {
      clearInterval(ver);
      mal(new Error(`el servidor termino (${c}):\n${salida}`));
    });
  });
}

function resumen(t) {
  return `stt="${t.stt}" caras=${t.caras.join(",")} oraciones=${JSON.stringify(t.oraciones)} audio=${t.segundosDeAudio.toFixed(1)}s en ${t.paquetes} paquetes, turno ${t.segundos.toFixed(1)}s`;
}

async function pruebaSimulada() {
  console.log("\n== 1. Proveedores simulados ==");
  const s = await levantarServidor(3311, { PROVEEDORES: "simulados" });
  try {
    const reg = await simularAparato("http://localhost:3311", { turnos: 3, alTerminarTurno: (t) => console.log("  turno:", resumen(t)) });
    assert.match(reg.ota.websocket.url, /^ws:\/\/localhost:3311\/xiaozhi\/v1\/$/);
    const hello = reg.mensajes.find((m) => m.type === "hello");
    assert.equal(hello.audio_params.sample_rate, 24000);
    assert.equal(reg.turnos.length, 3);
    for (const t of reg.turnos) {
      assert.ok(t.stt, "falto el texto reconocido");
      assert.ok(t.ttsStart, "falto tts start");
      assert.ok(t.oraciones.length > 0, "faltaron oraciones");
      assert.ok(t.paquetes > 10, "falto audio");
    }
    assert.equal(reg.herramientasLlamadas.length, 1, "el volumen tenia que cambiarse una vez");
    assert.deepEqual(reg.herramientasLlamadas[0].arguments, { volume: 80 });
    console.log("  OK protocolo, audio, caras y herramienta del aparato");
  } finally {
    s.hijo.kill();
  }
}

async function pruebaConApiFalsa() {
  console.log("\n== 2. Codigo real de Claude y OpenAI contra API falsa ==");
  const api = crearApiFalsa();
  await new Promise((ok) => api.servidor.listen(3399, ok));
  const s = await levantarServidor(3312, {
    PROVEEDORES: "reales",
    ANTHROPIC_API_KEY: "clave-falsa",
    ANTHROPIC_BASE_URL: "http://localhost:3399",
    OPENAI_API_KEY: "clave-falsa",
    OPENAI_BASE_URL: "http://localhost:3399/v1",
    BUSQUEDA_WEB: "si",
  });
  try {
    const reg = await simularAparato("http://localhost:3312", { turnos: 3, alTerminarTurno: (t) => console.log("  turno:", resumen(t)) });

    const aClaude = api.pedidos.filter((p) => p.url === "/v1/messages");
    assert.ok(aClaude.length >= 3, `esperaba 3 pedidos a Claude, hubo ${aClaude.length}`);
    const primero = aClaude[0];
    assert.equal(primero.cuerpo.model, "claude-opus-5-5");
    assert.equal(primero.cuerpo.fallbacks, "default");
    assert.equal(primero.cuerpo.output_config.effort, "low");
    assert.equal(primero.cuerpo.stream, true);
    assert.equal(primero.cuerpo.thinking, undefined, "no hay que mandar thinking en Opus 5.5");
    assert.match(primero.headers["anthropic-beta"], /server-side-fallback-2026-07-01/);
    const nombres = primero.cuerpo.tools.map((t) => t.name);
    assert.ok(nombres.includes("self_audio_speaker_set_volume"));
    assert.ok(!nombres.includes("self_reboot"), "reiniciar no se le ofrece al modelo");
    assert.ok(nombres.includes("web_search"));
    assert.equal(primero.cuerpo.tools.find((t) => t.name === "self_audio_speaker_set_volume").eager_input_streaming, true);

    // Segundo pedido: el resultado de la herramienta, con el pensamiento devuelto tal cual.
    const segundo = aClaude[1].cuerpo.messages;
    const asistente = segundo.at(-2);
    assert.equal(asistente.role, "assistant");
    assert.equal(asistente.content[0].type, "thinking");
    assert.equal(asistente.content[0].signature, "firma-falsa");
    assert.equal(segundo.at(-1).content[0].type, "tool_result");
    assert.equal(segundo.at(-1).content[0].content, "true");
    assert.deepEqual(reg.herramientasLlamadas[0].arguments, { volume: 80 });

    const aChatGPT = api.pedidos.filter((p) => p.url === "/v1/chat/completions");
    assert.equal(aChatGPT.length, 1, "la segunda pregunta tenia que ir a ChatGPT");
    assert.match(aChatGPT[0].cuerpo.messages.at(-1).content, /capital de Francia/);
    assert.ok(!/preguntale/i.test(aChatGPT[0].cuerpo.messages.at(-1).content), "el 'preguntale a ChatGPT' se saca de la pregunta");
    assert.equal(reg.turnos[1].caras.at(-1), "cool");

    const tts = api.pedidos.filter((p) => p.url === "/v1/audio/speech");
    assert.ok(tts.every((p) => p.cuerpo.response_format === "pcm"));
    assert.ok(tts.every((p) => !/[🙂😄😂😍😮🤔😢😴😎😉]/u.test(p.cuerpo.input)), "el emoji de la cara no se lee en voz alta");

    // Tercer turno: Claude otra vez, con la historia de la conversacion.
    const tercero = aClaude.at(-1).cuerpo.messages;
    assert.ok(tercero.length >= 5, "la conversacion con Claude conserva la historia");
    console.log(`  OK ${aClaude.length} pedidos a Claude, ${aChatGPT.length} a ChatGPT, ${tts.length} de voz`);
    console.log("  Log del servidor:\n" + s.salida().split("\n").filter(Boolean).map((l) => "    " + l).join("\n"));
  } finally {
    s.hijo.kill();
    api.servidor.close();
  }
}

try {
  await pruebaSimulada();
  await pruebaConApiFalsa();
  console.log("\nTODAS LAS PRUEBAS OK");
  process.exit(0);
} catch (e) {
  console.error("\nFALLO:", e.stack || e.message);
  process.exit(1);
}
