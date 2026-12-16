// Cerebro principal: Claude, con el SDK oficial de Anthropic.
// - Responde en streaming, asi el aparato empieza a hablar antes de que
//   termine la respuesta completa.
// - Puede usar herramientas del aparato (volumen, brillo, bateria) que el
//   aparato publica por MCP, la busqueda web de Anthropic y servidores MCP
//   remotos (calendario, notas, etc.) si los configuras en MCP_SERVIDORES.
// - Tiene activados los "fallbacks" del lado del servidor: si el modelo
//   principal declina una pregunta por politica, la API la reintenta sola con
//   otro modelo adecuado en el mismo pedido.
import Anthropic from "@anthropic-ai/sdk";
import { CONFIG, PERSONALIDAD } from "../config.js";

let cliente = null;
function obtenerCliente() {
  // Lee ANTHROPIC_API_KEY (o ANTHROPIC_BASE_URL para pruebas) del entorno.
  if (!cliente) cliente = new Anthropic();
  return cliente;
}

// Los nombres de herramienta de la API solo aceptan letras, numeros, "_" y "-".
// Las del aparato vienen con puntos ("self.audio_speaker.set_volume").
function nombreSeguro(nombre) {
  return nombre.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

// Validacion minima de lo que manda el modelo antes de ejecutarlo en el aparato.
function validar(esquema, entrada) {
  if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) return "La entrada no es un objeto";
  for (const campo of esquema?.required || []) {
    if (!(campo in entrada)) return `Falta el campo ${campo}`;
  }
  for (const [campo, valor] of Object.entries(entrada)) {
    const def = esquema?.properties?.[campo];
    if (!def) continue;
    const tipo = def.type;
    const ok =
      (tipo === "integer" && Number.isInteger(valor)) ||
      (tipo === "number" && typeof valor === "number") ||
      (tipo === "string" && typeof valor === "string") ||
      (tipo === "boolean" && typeof valor === "boolean") ||
      (tipo === "object" && valor && typeof valor === "object") ||
      (tipo === "array" && Array.isArray(valor)) ||
      !tipo;
    if (!ok) return `El campo ${campo} debe ser ${tipo}`;
    if (typeof valor === "number") {
      if (def.minimum !== undefined && valor < def.minimum) return `${campo} es menor que ${def.minimum}`;
      if (def.maximum !== undefined && valor > def.maximum) return `${campo} es mayor que ${def.maximum}`;
    }
  }
  return null;
}

function armarHerramientas(herramientasDispositivo) {
  const porNombre = new Map();
  const tools = [];
  for (const h of herramientasDispositivo) {
    const nombre = nombreSeguro(h.name);
    if (porNombre.has(nombre)) continue;
    porNombre.set(nombre, h);
    tools.push({
      name: nombre,
      description: h.description || h.name,
      input_schema: h.inputSchema || { type: "object", properties: {} },
      eager_input_streaming: true,
    });
  }
  if (CONFIG.claude.busquedaWeb) {
    tools.push({
      type: "web_search_20260318",
      name: "web_search",
      max_uses: 3,
      user_location: { type: "approximate", city: CONFIG.ciudad.split(",")[0], country: "AR", timezone: CONFIG.zonaHoraria },
    });
  }
  for (const s of CONFIG.claude.mcpServidores) {
    tools.push({ type: "mcp_toolset", mcp_server_name: s.name });
  }
  return { tools, porNombre };
}

// conversacion.mensajes es la historia en formato de la API. Solo se le agrega
// al final (nunca se edita), que es lo que piden los modelos actuales para
// poder reusar su razonamiento y el cache.
export async function responderConClaude({ conversacion, textoUsuario, herramientasDispositivo, ejecutarHerramienta, alTexto, signal }) {
  const client = obtenerCliente();
  const { tools, porNombre } = armarHerramientas(herramientasDispositivo);
  const betas = ["server-side-fallback-2026-07-01"];
  const extra = {};
  if (CONFIG.claude.mcpServidores.length) {
    betas.push("mcp-client-2025-11-20");
    extra.mcp_servers = CONFIG.claude.mcpServidores.map((s) => ({
      type: "url",
      url: s.url,
      name: s.name,
      ...(s.authorization_token ? { authorization_token: s.authorization_token } : {}),
    }));
  }

  conversacion.mensajes.push({ role: "user", content: textoUsuario });

  const uso = { entrada: 0, salida: 0, cacheLeido: 0, cacheEscrito: 0, busquedas: 0 };
  let textoTotal = "";
  let reintentos = 0;

  for (let vuelta = 0; vuelta < 8; vuelta++) {
    const stream = client.beta.messages.stream(
      {
        model: CONFIG.claude.modelo,
        max_tokens: CONFIG.claude.maxTokens,
        system: PERSONALIDAD,
        messages: conversacion.mensajes,
        ...(tools.length ? { tools } : {}),
        output_config: { effort: CONFIG.claude.esfuerzo },
        cache_control: { type: "ephemeral" },
        betas,
        fallbacks: "default",
        ...extra,
      },
      { signal }
    );
    stream.on("text", (delta) => {
      textoTotal += delta;
      alTexto(delta);
    });

    let mensaje;
    try {
      mensaje = await stream.finalMessage();
      reintentos = 0;
    } catch (err) {
      // Errores de la API (clave, limite, caida) se informan; un corte de
      // conexion o una herramienta con JSON roto se reintenta un par de veces.
      if (signal?.aborted || err instanceof Anthropic.APIError || reintentos++ >= 2) throw err;
      continue;
    }

    const u = mensaje.usage || {};
    uso.entrada += u.input_tokens || 0;
    uso.salida += u.output_tokens || 0;
    uso.cacheLeido += u.cache_read_input_tokens || 0;
    uso.cacheEscrito += u.cache_creation_input_tokens || 0;
    uso.busquedas += u.server_tool_use?.web_search_requests || 0;

    if (mensaje.stop_reason === "refusal") {
      // Toda la cadena (modelo principal y de respaldo) declino. Empezamos una
      // conversacion nueva para no arrastrar el pedido rechazado.
      if (!textoTotal.trim()) alTexto("🙂 Perdón, con eso no te puedo ayudar. ¿Te ayudo con otra cosa?");
      conversacion.mensajes = [];
      return { texto: textoTotal, uso };
    }

    conversacion.mensajes.push({ role: "assistant", content: mensaje.content });

    if (mensaje.stop_reason === "pause_turn") continue; // la busqueda web sigue trabajando
    const usos = mensaje.content.filter((b) => b.type === "tool_use");
    if (mensaje.stop_reason === "max_tokens" && usos.length) {
      // Una herramienta cortada a la mitad no se ejecuta; la historia quedaria
      // con un pedido sin respuesta, asi que arrancamos una conversacion nueva.
      conversacion.mensajes = [];
      break;
    }
    if (mensaje.stop_reason !== "tool_use" || usos.length === 0) break;

    // Ejecutamos todas las herramientas pedidas y devolvemos los resultados
    // juntos en un solo mensaje.
    const resultados = await Promise.all(
      usos.map(async (b) => {
        const h = porNombre.get(b.name);
        if (!h) return { type: "tool_result", tool_use_id: b.id, is_error: true, content: "Herramienta desconocida" };
        const error = validar(h.inputSchema, b.input);
        if (error) return { type: "tool_result", tool_use_id: b.id, is_error: true, content: `Entrada invalida: ${error}` };
        try {
          const r = await ejecutarHerramienta(h.name, b.input);
          return { type: "tool_result", tool_use_id: b.id, content: r.texto, ...(r.error ? { is_error: true } : {}) };
        } catch (e) {
          return { type: "tool_result", tool_use_id: b.id, is_error: true, content: String(e.message || e) };
        }
      })
    );
    conversacion.mensajes.push({ role: "user", content: resultados });
  }

  return { texto: textoTotal, uso };
}
