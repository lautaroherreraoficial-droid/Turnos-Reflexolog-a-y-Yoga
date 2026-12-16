// Proveedores de mentira: responden sin internet ni claves. Sirven para probar
// el aparato, el protocolo y la pantalla sin gastar plata (PROVEEDORES=simulados).
import { tonoDePrueba } from "../audio.js";

const FRASES = ["¿Qué hora es?", "Subí el volumen al ochenta", "Preguntale a ChatGPT cuál es la capital de Francia"];
let siguiente = 0;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function vozATexto() {
  await esperar(50);
  return FRASES[siguiente++ % FRASES.length];
}

export async function textoAVoz(texto) {
  await esperar(30);
  return tonoDePrueba(texto);
}

async function hablar(texto, alTexto, signal) {
  for (const trozo of texto.match(/.{1,12}/gsu) || []) {
    if (signal?.aborted) break;
    alTexto(trozo);
    await esperar(15);
  }
}

export async function responderSimulado({ conversacion, textoUsuario, herramientasDispositivo, ejecutarHerramienta, alTexto, signal, nombre }) {
  conversacion.mensajes.push({ role: "user", content: textoUsuario });
  let texto;
  const volumen = herramientasDispositivo.find((h) => /set_volume/.test(h.name));
  if (/volumen/i.test(textoUsuario) && volumen) {
    const r = await ejecutarHerramienta(volumen.name, { volume: 80 });
    texto = r.error ? "😢 No pude cambiar el volumen." : "😄 Listo, puse el volumen en ochenta.";
  } else {
    texto = `🤔 Respuesta de prueba de ${nombre}. Escuché: ${textoUsuario.replace(/^\[.*?\]\s*/, "")} ¿Algo más?`;
  }
  await hablar(texto, alTexto, signal);
  conversacion.mensajes.push({ role: "assistant", content: texto });
  return { texto, uso: { entrada: 0, salida: 0, cacheLeido: 0, cacheEscrito: 0, busquedas: 0 } };
}
