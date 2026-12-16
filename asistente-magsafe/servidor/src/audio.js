// Herramientas de audio: decodificar lo que manda el aparato (Opus 16 kHz),
// detectar cuando la persona termino de hablar, armar un WAV para el
// reconocimiento de voz y codificar la respuesta (PCM 24 kHz) en Opus.
import OpusScript from "opusscript";

export const ENTRADA_HZ = 16000; // lo que graba el aparato
export const SALIDA_HZ = 24000; // lo que devuelve el TTS de OpenAI en formato "pcm"
export const FRAME_MS = 60; // duracion de cada paquete Opus

export function crearDecodificador() {
  return new OpusScript(ENTRADA_HZ, 1, OpusScript.Application.VOIP);
}

export function crearCodificador() {
  return new OpusScript(SALIDA_HZ, 1, OpusScript.Application.AUDIO);
}

// Corta un PCM de 16 bits en paquetes Opus de 60 ms. El ultimo se completa con silencio.
export function pcmAOpus(codificador, pcm) {
  const muestrasPorFrame = (SALIDA_HZ * FRAME_MS) / 1000;
  const bytesPorFrame = muestrasPorFrame * 2;
  const paquetes = [];
  for (let i = 0; i < pcm.length; i += bytesPorFrame) {
    let trozo = pcm.subarray(i, i + bytesPorFrame);
    if (trozo.length < bytesPorFrame) {
      const relleno = Buffer.alloc(bytesPorFrame);
      trozo.copy(relleno);
      trozo = relleno;
    }
    paquetes.push(Buffer.from(codificador.encode(trozo, muestrasPorFrame)));
  }
  return paquetes;
}

// Energia (RMS) de un trozo de PCM de 16 bits, de 0 a 32768.
export function energia(pcm) {
  const n = Math.floor(pcm.length / 2);
  if (!n) return 0;
  let suma = 0;
  for (let i = 0; i < n; i++) {
    const m = pcm.readInt16LE(i * 2);
    suma += m * m;
  }
  return Math.sqrt(suma / n);
}

// Detector de voz simple por energia, con piso de ruido que se adapta.
// No es perfecto, pero alcanza para un aparato de mesa con un solo usuario.
// Si molesta, el boton/pantalla en modo manual evita depender de esto.
export class DetectorDeVoz {
  constructor({ silencioParaCortarMs = 800, minimoHablaMs = 240, umbralMinimo = 500 } = {}) {
    this.silencioParaCortar = Math.ceil(silencioParaCortarMs / FRAME_MS);
    this.minimoHabla = Math.ceil(minimoHablaMs / FRAME_MS);
    this.umbralMinimo = umbralMinimo;
    this.reiniciar();
  }

  reiniciar() {
    this.piso = 200;
    this.framesConVoz = 0;
    this.framesSilencio = 0;
    this.hablo = false;
  }

  // Devuelve "voz", "silencio" o "fin" (la persona termino de hablar).
  procesar(pcm) {
    const e = energia(pcm);
    const umbral = Math.max(this.umbralMinimo, this.piso * 3);
    const esVoz = e > umbral;
    if (!esVoz) this.piso = this.piso * 0.95 + e * 0.05;

    if (esVoz) {
      this.framesConVoz++;
      this.framesSilencio = 0;
      if (this.framesConVoz >= this.minimoHabla) this.hablo = true;
      return "voz";
    }
    this.framesSilencio++;
    if (!this.hablo) this.framesConVoz = 0;
    if (this.hablo && this.framesSilencio >= this.silencioParaCortar) return "fin";
    return "silencio";
  }
}

// Envuelve PCM de 16 bits mono en un archivo WAV.
export function pcmAWav(pcm, hz) {
  const cab = Buffer.alloc(44);
  cab.write("RIFF", 0);
  cab.writeUInt32LE(36 + pcm.length, 4);
  cab.write("WAVE", 8);
  cab.write("fmt ", 12);
  cab.writeUInt32LE(16, 16);
  cab.writeUInt16LE(1, 20); // PCM
  cab.writeUInt16LE(1, 22); // mono
  cab.writeUInt32LE(hz, 24);
  cab.writeUInt32LE(hz * 2, 28);
  cab.writeUInt16LE(2, 32);
  cab.writeUInt16LE(16, 34);
  cab.write("data", 36);
  cab.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([cab, pcm]);
}

// Tono de prueba (para los proveedores simulados): una nota suave por cada palabra.
export function tonoDePrueba(texto, hz = SALIDA_HZ) {
  const palabras = Math.max(1, texto.split(/\s+/).length);
  const muestras = Math.round(hz * Math.min(8, 0.25 * palabras));
  const pcm = Buffer.alloc(muestras * 2);
  for (let i = 0; i < muestras; i++) {
    const t = i / hz;
    const env = Math.min(1, i / 400, (muestras - i) / 400);
    pcm.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * t) * 6000 * env), i * 2);
  }
  return pcm;
}
