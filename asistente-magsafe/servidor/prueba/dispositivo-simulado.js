// Aparato de mentira: hace lo mismo que el firmware xiaozhi (OTA, WebSocket,
// hello, audio Opus 16 kHz, herramientas MCP) para probar el servidor sin la
// placa. Uso suelto: node prueba/dispositivo-simulado.js http://localhost:3100
import WebSocket from "ws";
import OpusScript from "opusscript";

const MAC = "02:00:00:00:00:01";
const UUID = "11111111-2222-4333-8444-555555555555";

// "Voz" sintetica: ruido con algo de tono, bien por encima del silencio.
function framesDeVoz(segundosVoz, segundosSilencio) {
  const enc = new OpusScript(16000, 1, OpusScript.Application.VOIP);
  const frames = [];
  const total = Math.round((segundosVoz + segundosSilencio) / 0.06);
  const conVoz = Math.round(segundosVoz / 0.06);
  for (let f = 0; f < total; f++) {
    const pcm = Buffer.alloc(960 * 2);
    for (let i = 0; i < 960; i++) {
      const t = (f * 960 + i) / 16000;
      const v = f < conVoz ? Math.sin(2 * Math.PI * 220 * t) * 7000 + (Math.random() - 0.5) * 4000 : (Math.random() - 0.5) * 60;
      pcm.writeInt16LE(Math.round(v), i * 2);
    }
    frames.push(Buffer.from(enc.encode(pcm, 960)));
  }
  return frames;
}

export async function simularAparato(base, { turnos = 1, alTerminarTurno } = {}) {
  const r = await fetch(`${base}/xiaozhi/ota/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Device-Id": MAC,
      "Client-Id": UUID,
      "User-Agent": "waveshare-esp32-s3-touch-amoled-1.75/2.6.0",
      "Activation-Version": "1",
    },
    body: JSON.stringify({ version: 2, application: { name: "xiaozhi", version: "2.6.0" }, mac_address: MAC, uuid: UUID }),
  });
  if (!r.ok) throw new Error(`OTA respondio ${r.status}`);
  const ota = await r.json();

  const ws = new WebSocket(ota.websocket.url, {
    headers: { Authorization: `Bearer ${ota.websocket.token}`, "Protocol-Version": "1", "Device-Id": MAC, "Client-Id": UUID },
  });
  const registro = { ota, mensajes: [], herramientasLlamadas: [], turnos: [] };
  let turnoActual = null;
  let resolverTurno = null;
  const dec = new OpusScript(24000, 1);

  await new Promise((ok, mal) => {
    ws.on("open", ok);
    ws.on("error", mal);
  });

  ws.on("message", (datos, esBinario) => {
    if (esBinario) {
      if (turnoActual) {
        turnoActual.paquetes++;
        turnoActual.muestras += dec.decode(datos).length / 2;
      }
      return;
    }
    const msg = JSON.parse(datos.toString());
    registro.mensajes.push(msg);
    if (msg.type === "mcp" && msg.payload?.method) {
      const { id, method, params } = msg.payload;
      let result;
      if (method === "tools/list") {
        result = {
          resultType: "complete",
          tools: [
            { name: "self.audio_speaker.set_volume", description: "Set the audio speaker volume.", inputSchema: { type: "object", properties: { volume: { type: "integer", minimum: 0, maximum: 100 } }, required: ["volume"] } },
            { name: "self.get_device_status", description: "Get device status (battery, volume, screen).", inputSchema: { type: "object", properties: {} } },
            { name: "self.reboot", description: "Reboot the device.", inputSchema: { type: "object", properties: {} } },
          ],
        };
      } else if (method === "tools/call") {
        registro.herramientasLlamadas.push(params);
        result = { resultType: "complete", content: [{ type: "text", text: "true" }], isError: false };
      } else {
        ws.send(JSON.stringify({ session_id: msg.session_id, type: "mcp", payload: { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } } }));
        return;
      }
      ws.send(JSON.stringify({ session_id: msg.session_id, type: "mcp", payload: { jsonrpc: "2.0", id, result } }));
      return;
    }
    if (!turnoActual) return;
    if (msg.type === "stt") turnoActual.stt = msg.text;
    if (msg.type === "llm") turnoActual.caras.push(msg.emotion);
    if (msg.type === "tts" && msg.state === "start") turnoActual.ttsStart = true;
    if (msg.type === "tts" && msg.state === "sentence_start") turnoActual.oraciones.push(msg.text);
    if (msg.type === "tts" && msg.state === "stop") {
      const t = turnoActual;
      turnoActual = null;
      resolverTurno?.(t);
    }
  });

  ws.send(JSON.stringify({ type: "hello", version: 1, features: { mcp: true }, transport: "websocket", audio_params: { format: "opus", sample_rate: 16000, channels: 1, frame_duration: 60 } }));
  await new Promise((ok) => {
    const ver = () => (registro.mensajes.some((m) => m.type === "hello") ? ok() : setTimeout(ver, 20));
    ver();
  });
  // Damos un momento para que el servidor pida la lista de herramientas.
  await new Promise((ok) => setTimeout(ok, 300));

  for (let i = 0; i < turnos; i++) {
    turnoActual = { caras: [], oraciones: [], paquetes: 0, muestras: 0, ttsStart: false, stt: null, t0: Date.now() };
    const fin = new Promise((ok) => (resolverTurno = ok));
    ws.send(JSON.stringify({ type: "listen", state: "start", mode: "auto" }));
    for (const f of framesDeVoz(1.2, 1.2)) {
      if (!turnoActual || turnoActual.stt) break;
      ws.send(f);
      await new Promise((ok) => setTimeout(ok, 4));
    }
    const t = await Promise.race([fin, new Promise((_, mal) => setTimeout(() => mal(new Error("el turno no termino en 60 s")), 60000))]);
    t.segundos = (Date.now() - t.t0) / 1000;
    t.segundosDeAudio = t.muestras / 24000;
    registro.turnos.push(t);
    alTerminarTurno?.(t);
  }
  ws.close();
  return registro;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const base = process.argv[2] || "http://localhost:3100";
  simularAparato(base, { turnos: Number(process.argv[3] || 1), alTerminarTurno: (t) => console.log(JSON.stringify(t)) })
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
