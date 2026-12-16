// Una SesionDispositivo por cada conexion WebSocket de un aparato.
// Habla el protocolo del firmware xiaozhi:
//   aparato -> hello / listen start|stop|detect / abort / mcp / audio Opus
//   servidor -> hello / stt / llm (cara) / tts start|sentence_start|stop / mcp / audio Opus
// y arma el circuito: voz -> texto -> Claude o ChatGPT -> voz.
import crypto from "crypto";
import { CONFIG } from "./config.js";
import { crearDecodificador, crearCodificador, pcmAOpus, DetectorDeVoz, FRAME_MS, SALIDA_HZ, ENTRADA_HZ } from "./audio.js";
import { vozATexto, textoAVoz, responder, interpretarPedidoDeCerebro, NOMBRES } from "./proveedores/index.js";
import { registrarUso, costoEstimadoUSD } from "./uso.js";

// Herramientas del aparato que dejamos usar al modelo. Las demas (reiniciar,
// actualizar firmware, cambiar WiFi, etc.) quedan afuera a proposito.
const HERRAMIENTAS_PERMITIDAS = new Set([
  "self.audio_speaker.set_volume",
  "self.screen.set_brightness",
  "self.screen.set_theme",
  "self.get_device_status",
]);

const CARAS = {
  "🙂": "happy", "😄": "laughing", "😂": "funny", "😍": "loving", "😮": "surprised",
  "🤔": "thinking", "😢": "sad", "😴": "sleepy", "😎": "cool", "😉": "winking", "😐": "neutral",
};

const MCP_META = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { name: "asistente-magsafe", version: "0.1.0" },
  "io.modelcontextprotocol/clientCapabilities": {},
};

// Estado que sobrevive entre conexiones del mismo aparato (en memoria: si se
// reinicia el servidor, solo se pierde la charla en curso).
const perfiles = new Map();
function perfilDe(idAparato) {
  if (!perfiles.has(idAparato)) {
    perfiles.set(idAparato, { cerebro: CONFIG.cerebro, conversaciones: null, ultimoUso: 0, turnos: 0, dia: "", usosHoy: 0 });
  }
  return perfiles.get(idAparato);
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function ahoraLegible() {
  return new Intl.DateTimeFormat("es-AR", { timeZone: CONFIG.zonaHoraria, dateStyle: "full", timeStyle: "short" }).format(new Date());
}

function hoy() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: CONFIG.zonaHoraria }).format(new Date());
}

// Junta el texto que llega de a pedacitos y lo entrega de a oraciones, para
// que el TTS empiece a hablar sin esperar la respuesta completa.
class CortadorDeOraciones {
  constructor(alOracion) {
    this.alOracion = alOracion;
    this.buffer = "";
  }
  agregar(delta) {
    this.buffer += delta;
    for (;;) {
      // Cortamos en fin de oracion seguido de espacio, pero no en pedacitos
      // muy cortos (asi "a. m." o "Sr." no quedan sueltos).
      const re = /[.!?…:;](?=\s)|\n/g;
      let corte = -1;
      for (let m; (m = re.exec(this.buffer)); ) {
        if (m.index + 1 >= 12) {
          corte = m.index + 1;
          break;
        }
      }
      // Oraciones muy largas: cortamos en una coma para no demorar.
      if (corte < 0 && this.buffer.length > 160) {
        const coma = this.buffer.lastIndexOf(", ", 160);
        corte = coma > 40 ? coma + 1 : -1;
      }
      if (corte < 0) break;
      const oracion = this.buffer.slice(0, corte).trim();
      this.buffer = this.buffer.slice(corte);
      if (oracion) this.alOracion(oracion);
    }
  }
  terminar() {
    const resto = this.buffer.trim();
    this.buffer = "";
    if (resto) this.alOracion(resto);
  }
}

export class SesionDispositivo {
  constructor(ws, { idAparato, idCliente }) {
    this.ws = ws;
    this.idAparato = idAparato;
    this.idCliente = idCliente;
    this.idSesion = crypto.randomUUID();
    this.perfil = perfilDe(idAparato);
    this.estado = "inactivo"; // inactivo | escuchando | procesando | hablando
    this.modo = "auto";
    this.decodificador = crearDecodificador();
    this.codificador = crearCodificador();
    this.detector = new DetectorDeVoz();
    this.trozos = [];
    this.turno = null; // { controlador: AbortController }
    this.mcp = { herramientas: [], moderno: true, pendientes: new Map(), siguienteId: 1 };
    this.temporizadorSilencio = null;

    ws.on("message", (datos, esBinario) => this.alRecibir(datos, esBinario));
    ws.on("close", () => this.cerrar());
    ws.on("error", (e) => console.warn(`[${this.idAparato}] error ws:`, e.message));
  }

  log(...args) {
    console.log(`[${this.idAparato}]`, ...args);
  }

  enviar(obj) {
    if (this.ws.readyState === this.ws.OPEN) this.ws.send(JSON.stringify({ session_id: this.idSesion, ...obj }));
  }

  cerrar() {
    this.turno?.controlador.abort();
    clearTimeout(this.temporizadorSilencio);
    for (const p of this.mcp.pendientes.values()) p.rechazar(new Error("El aparato se desconecto"));
    this.mcp.pendientes.clear();
  }

  alRecibir(datos, esBinario) {
    if (esBinario) return this.alRecibirAudio(datos);
    let msg;
    try {
      msg = JSON.parse(datos.toString());
    } catch {
      return;
    }
    switch (msg.type) {
      case "hello":
        this.enviar({
          type: "hello",
          transport: "websocket",
          audio_params: { format: "opus", sample_rate: SALIDA_HZ, channels: 1, frame_duration: FRAME_MS },
        });
        if (msg.features?.mcp) this.prepararHerramientas().catch((e) => this.log("MCP no disponible:", e.message));
        break;
      case "listen":
        if (msg.state === "start") {
          this.modo = msg.mode || "auto";
          this.empezarAEscuchar();
        } else if (msg.state === "stop") {
          if (this.estado === "escuchando") this.procesarTurno();
        } else if (msg.state === "detect") {
          // Palabra de activacion: descartamos el audio previo (es la palabra misma).
          this.trozos = [];
          this.detector.reiniciar();
        }
        break;
      case "abort":
        this.interrumpir();
        break;
      case "mcp":
        this.alRecibirMcp(msg.payload);
        break;
      default:
        break;
    }
  }

  empezarAEscuchar() {
    this.estado = "escuchando";
    this.trozos = [];
    this.detector.reiniciar();
    clearTimeout(this.temporizadorSilencio);
    // Si en 12 segundos nadie habla, cerramos: el aparato vuelve a reposo.
    this.temporizadorSilencio = setTimeout(() => {
      if (this.estado === "escuchando" && !this.detector.hablo) {
        this.log("sin voz, cierro la sesion");
        this.ws.close();
      }
    }, 12000);
  }

  alRecibirAudio(paquete) {
    if (this.estado !== "escuchando") return;
    let pcm;
    try {
      pcm = Buffer.from(this.decodificador.decode(paquete));
    } catch {
      return;
    }
    this.trozos.push(pcm);
    if (this.modo === "manual") return; // en manual corta el aparato con listen stop
    const r = this.detector.procesar(pcm);
    const segundos = (this.trozos.length * FRAME_MS) / 1000;
    if (r === "fin" || segundos > 30) this.procesarTurno();
  }

  interrumpir() {
    if (this.turno) {
      this.turno.controlador.abort();
      this.turno = null;
      this.enviar({ type: "tts", state: "stop" });
    }
    this.estado = "inactivo";
  }

  // --- Herramientas del aparato (MCP) ---------------------------------------

  pedirMcp(method, params = {}) {
    const id = this.mcp.siguienteId++;
    return new Promise((resolver, rechazar) => {
      const timer = setTimeout(() => {
        this.mcp.pendientes.delete(id);
        rechazar(new Error(`El aparato no respondio ${method}`));
      }, 8000);
      this.mcp.pendientes.set(id, {
        resolver: (v) => (clearTimeout(timer), resolver(v)),
        rechazar: (e) => (clearTimeout(timer), rechazar(e)),
      });
      this.enviar({ type: "mcp", payload: { jsonrpc: "2.0", id, method, params } });
    });
  }

  alRecibirMcp(payload) {
    if (!payload || payload.id === undefined) return;
    const p = this.mcp.pendientes.get(payload.id);
    if (!p) return;
    this.mcp.pendientes.delete(payload.id);
    if (payload.error) p.rechazar(Object.assign(new Error(payload.error.message || "error MCP"), { codigo: payload.error.code }));
    else p.resolver(payload.result);
  }

  async listarHerramientas(conMeta) {
    const todas = [];
    let cursor;
    for (let pagina = 0; pagina < 10; pagina++) {
      const params = { withUserTools: false, ...(cursor ? { cursor } : {}), ...(conMeta ? { _meta: MCP_META } : {}) };
      const r = await this.pedirMcp("tools/list", params);
      todas.push(...(r?.tools || []));
      cursor = r?.nextCursor;
      if (!cursor) break;
    }
    return todas;
  }

  async prepararHerramientas() {
    let lista;
    try {
      lista = await this.listarHerramientas(true);
    } catch (e) {
      // Firmware viejo: protocolo MCP 2024-11-05 con initialize.
      this.mcp.moderno = false;
      await this.pedirMcp("initialize", {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "asistente-magsafe", version: "0.1.0" },
      });
      lista = await this.listarHerramientas(false);
    }
    this.mcp.herramientas = lista.filter((h) => HERRAMIENTAS_PERMITIDAS.has(h.name));
    this.log(`herramientas del aparato: ${this.mcp.herramientas.map((h) => h.name).join(", ") || "ninguna"}`);
  }

  async ejecutarHerramienta(nombre, argumentos) {
    const params = { name: nombre, arguments: argumentos, ...(this.mcp.moderno ? { _meta: MCP_META } : {}) };
    const r = await this.pedirMcp("tools/call", params);
    const texto = (r?.content || []).map((c) => c.text || "").join("\n") || "ok";
    this.log(`herramienta ${nombre}(${JSON.stringify(argumentos)}) -> ${texto}`);
    return { texto, error: Boolean(r?.isError) };
  }

  // --- Un turno de conversacion -----------------------------------------------

  conversacionActual() {
    const p = this.perfil;
    const vencida = Date.now() - p.ultimoUso > CONFIG.conversacionMinutos * 60000;
    if (!p.conversaciones || vencida || p.turnos >= CONFIG.conversacionTurnosMax) {
      p.conversaciones = { claude: { mensajes: [] }, chatgpt: { mensajes: [] } };
      p.turnos = 0;
    }
    p.ultimoUso = Date.now();
    p.turnos++;
    return p.conversaciones;
  }

  superoElLimite() {
    const p = this.perfil;
    if (p.dia !== hoy()) {
      p.dia = hoy();
      p.usosHoy = 0;
    }
    p.usosHoy++;
    return p.usosHoy > CONFIG.limiteDiario;
  }

  async procesarTurno() {
    if (this.estado !== "escuchando") return;
    this.estado = "procesando";
    clearTimeout(this.temporizadorSilencio);
    const pcm = Buffer.concat(this.trozos);
    this.trozos = [];
    const volverAEscuchar = () => {
      if (this.modo === "manual") this.estado = "inactivo";
      else this.empezarAEscuchar();
    };
    if (pcm.length < ENTRADA_HZ * 2 * 0.3) return volverAEscuchar(); // menos de 0,3 s

    const controlador = new AbortController();
    const turno = { controlador };
    this.turno = turno;
    const signal = controlador.signal;
    const t0 = Date.now();

    try {
      this.enviar({ type: "llm", emotion: "thinking", text: "🤔" });
      const texto = await vozATexto(pcm, signal);
      if (signal.aborted) return;
      if (!texto) return volverAEscuchar();
      this.enviar({ type: "stt", text: texto });
      this.log(`usuario: ${texto}`);

      this.enviar({ type: "tts", state: "start" });
      this.estado = "hablando";
      const habla = this.crearHabla(signal);

      if (this.superoElLimite()) {
        habla.oracion("Por hoy llegaste al límite de preguntas. Mañana seguimos.");
        await habla.terminar();
        return;
      }

      const pedido = interpretarPedidoDeCerebro(texto);
      let cerebro = this.perfil.cerebro;
      let pregunta = texto;
      if (pedido?.permanente) {
        this.perfil.cerebro = pedido.cerebro;
        habla.oracion(`Listo, desde ahora te responde ${NOMBRES[pedido.cerebro]}.`);
        await habla.terminar();
        return;
      }
      if (pedido) {
        cerebro = pedido.cerebro;
        pregunta = pedido.resto;
      }

      const conversaciones = this.conversacionActual();
      const cortador = new CortadorDeOraciones((o) => habla.oracion(o));
      let primero = true;
      const { uso } = await responder(cerebro, {
        conversacion: conversaciones[cerebro],
        textoUsuario: `[${ahoraLegible()}, ${CONFIG.ciudad}] ${pregunta}`,
        herramientasDispositivo: cerebro === "claude" ? this.mcp.herramientas : [],
        ejecutarHerramienta: (n, a) => this.ejecutarHerramienta(n, a),
        signal,
        alTexto: (delta) => {
          if (primero) {
            // El primer caracter es la cara que va en la pantalla.
            const t = delta.trimStart();
            if (!t) return;
            primero = false;
            const cara = Object.keys(CARAS).find((c) => t.startsWith(c));
            this.enviar({ type: "llm", emotion: cara ? CARAS[cara] : "neutral", text: cara || "🙂" });
            delta = cara ? t.slice(cara.length) : t;
          }
          cortador.agregar(delta);
        },
      });
      cortador.terminar();
      await habla.terminar();
      const costo = costoEstimadoUSD(cerebro, uso, pcm.length / 2 / ENTRADA_HZ, habla.caracteres);
      registrarUso(this.idAparato, cerebro, uso, costo);
      this.log(`respondio ${NOMBRES[cerebro]} en ${((Date.now() - t0) / 1000).toFixed(1)} s, costo aprox. US$ ${costo.toFixed(4)}`);
    } catch (e) {
      if (signal.aborted) return;
      this.log("error en el turno:", e.message);
      try {
        this.enviar({ type: "tts", state: "start" });
        const habla = this.crearHabla(signal);
        habla.oracion("Tuve un problema para responderte. Probá de nuevo en un ratito.");
        await habla.terminar();
      } catch {
        this.enviar({ type: "alert", status: "Error", message: "Sin conexión con el asistente", emotion: "sad" });
      }
    } finally {
      if (this.turno === turno) {
        this.turno = null;
        if (!signal.aborted) {
          this.enviar({ type: "tts", state: "stop" });
          volverAEscuchar();
        }
      }
    }
  }

  // Cola de oraciones: el TTS de cada una arranca apenas llega (en paralelo),
  // pero el audio se manda en orden y al ritmo en que el aparato lo reproduce.
  crearHabla(signal) {
    let enviando = Promise.resolve();
    let inicio = Date.now();
    let enviados = 0;
    const habla = {
      caracteres: 0,
      oracion: (texto) => {
        habla.caracteres += texto.length;
        const audio = textoAVoz(texto, signal);
        audio.catch(() => {}); // el error se maneja al enviarlo
        enviando = enviando.then(async () => {
          if (signal.aborted) return;
          const pcm = await audio;
          if (signal.aborted) return;
          this.enviar({ type: "tts", state: "sentence_start", text: texto });
          const paquetes = pcmAOpus(this.codificador, pcm);
          for (const p of paquetes) {
            if (signal.aborted || this.ws.readyState !== this.ws.OPEN) return;
            const transcurridos = (Date.now() - inicio) / FRAME_MS;
            if (enviados < transcurridos) {
              // Veniamos atrasados (esperando al TTS): reseteamos el reloj.
              inicio = Date.now() - enviados * FRAME_MS;
            } else if (enviados - transcurridos > 5) {
              // Vamos hasta 5 paquetes adelantados; el aparato guarda hasta 20.
              await esperar((enviados - transcurridos - 5) * FRAME_MS);
            }
            this.ws.send(p, { binary: true });
            enviados++;
          }
        });
      },
      terminar: async () => {
        await enviando;
        // Esperamos a que el aparato termine de reproducir lo ya enviado.
        const restante = enviados * FRAME_MS - (Date.now() - inicio);
        if (restante > 0 && !signal.aborted) await esperar(restante);
      },
    };
    return habla;
  }
}
