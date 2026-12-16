# Servidor del asistente (el "cerebro" en la nube)

El aparato (ESP32-S3 con pantalla redonda) escucha, graba tu voz y la manda acá. Este servidor:

```
voz (Opus) ──► texto (OpenAI) ──► Claude o ChatGPT ──► voz (OpenAI) ──► parlante del aparato
                                     │
                                     ├─ búsqueda web (noticias, clima, resultados)
                                     ├─ herramientas del aparato (volumen, brillo, batería)
                                     └─ conectores MCP (calendario, notas, mail…) estilo "Duet"
```

- Responde **mientras piensa**: arma la voz oración por oración, así empieza a hablar en 1 o 2 segundos.
- La cara de la pantalla cambia según la respuesta (el modelo elige un emoji al principio).
- Por voz podés elegir quién te responde:
  - "**Preguntale a ChatGPT** cuál es la capital de Francia" → solo esa pregunta va a ChatGPT.
  - "**Pasate a ChatGPT**" / "**Usá Claude**" → cambia de ahí en adelante.
- Claude tiene activado el **respaldo automático** (`fallbacks`): si el modelo principal declina una
  pregunta por sus reglas de seguridad, la API la reintenta sola con otro modelo en el mismo pedido.
- Habla el protocolo abierto del firmware xiaozhi, así que funciona con el binario de `../firmware`.

## Probarlo en tu compu sin claves ni placa (2 minutos)

Necesitás Node 20 o más nuevo.

```bash
cd asistente-magsafe/servidor
```

```bash
npm install
```

```bash
npm run prueba
```

Esto levanta el servidor, un **aparato simulado** (hace exactamente lo mismo que la placa) y una
**API falsa** de Anthropic y OpenAI. Prueba el circuito completo: audio, caras, cambiar el volumen
con una herramienta del aparato, derivar una pregunta a ChatGPT y la memoria de la charla. Tiene que
terminar con `TODAS LAS PRUEBAS OK`.

## Usarlo de verdad

1. Copiá `.env.example` como `.env` y completá:
   - `ANTHROPIC_API_KEY`: en https://platform.claude.com → API Keys. (Para probar solo en tu compu
     también sirve iniciar sesión con `ant auth login`, sin clave; en Render hace falta la clave.)
   - `OPENAI_API_KEY`: en https://platform.openai.com/api-keys (voz a texto, texto a voz y ChatGPT).
   - `SECRETO_DISPOSITIVOS`: cualquier frase larga al azar.
2. `npm start` y abrí http://localhost:3100: tiene que decir "servidor funcionando".
3. Para que la placa llegue desde afuera de tu casa, publicalo en Render (abajo) o usá `ngrok http 3100`.

### Publicarlo en Render

El `render.yaml` de la raíz del repo ya trae el servicio **asistente-magsafe** (carpeta
`asistente-magsafe/servidor`). En Render: New → Blueprint → elegí este repo. Cargá
`ANTHROPIC_API_KEY` y `OPENAI_API_KEY`; `SECRETO_DISPOSITIVOS` y `PANEL_TOKEN` se generan solos.

> Plan free: se "duerme" a los 15 minutos sin uso y tarda cerca de un minuto en despertar, así que la
> primera pregunta falla. Para clientes, pasalo al plan **Starter** (unos USD 7 por mes).

### Conectar el aparato

En la pantalla de configuración de WiFi del aparato (red `Xiaozhi-XXXX`, ver `../firmware/README.md`),
pestaña **Avanzado** → "URL OTA personalizada":

```
https://TU-SERVICIO.onrender.com/xiaozhi/ota/
```

En el log de Render vas a ver `[ota] 3c:84:27:...`: esa es la MAC del aparato. Ponela en
`DISPOSITIVOS_PERMITIDOS` para que **solo tus aparatos** puedan usar tu cuenta de IA (si queda vacío,
cualquiera que conozca la dirección podría gastar tus créditos).

## Lo estilo "Claude Duet"

Claude Duet es la app proactiva de Anthropic. No tiene API pública ni forma de meterse en un aparato
de terceros, así que **no se puede "correr Duet adentro"**. Lo que sí hacemos es lo mismo con la API:

- **Resumen del día**: decile "¿qué tengo hoy?" y Claude usa búsqueda web y los conectores que le des.
- **Conectores**: en `MCP_SERVIDORES` ponés servidores MCP remotos (calendario, notas, tareas, mail).
  Claude los usa solo con la API (conector MCP de Anthropic), sin código extra.
- **Proactivo de verdad** (que el aparato te hable sin que le preguntes) necesita que el aparato quede
  conectado todo el tiempo (MQTT en lugar de WebSocket). Está en la lista de la versión 2.

## Cuánto cuesta cada pregunta

Cada respuesta deja en el log el costo aproximado en dólares (`costo aprox. US$ ...`), y
`GET /uso` (con `Authorization: Bearer <PANEL_TOKEN>`) devuelve el total por aparato y por día.
Con Claude Opus 5.5 en esfuerzo `low` y el caché activado, una pregunta típica sale entre
**US$ 0,005 y 0,02** (más si usa búsqueda web). El modelo de costos completo está en `../negocio`.
`LIMITE_DIARIO_POR_DISPOSITIVO` pone un techo por aparato.

## Archivos

| Archivo | Qué hace |
|---|---|
| `src/index.js` | Arranca el servidor: OTA, WebSocket, `/uso`. Verifica que cada aparato esté habilitado. |
| `src/sesion.js` | Una charla con un aparato: escuchar, detectar el fin de la frase, responder, mandar la voz. |
| `src/proveedores/claude.js` | Claude con streaming, herramientas, búsqueda web, MCP y respaldo automático. |
| `src/proveedores/openai.js` | Voz a texto, texto a voz y ChatGPT. |
| `src/proveedores/simulados.js` | Respuestas de prueba sin internet (`PROVEEDORES=simulados`). |
| `src/audio.js` | Opus, detector de voz, WAV. |
| `src/config.js` | Variables de entorno y la **personalidad** del asistente (cómo habla). |
| `src/uso.js` | Precios y gasto por aparato. |
| `prueba/` | Aparato simulado, API falsa y la prueba de punta a punta. |

## Qué falta para vender en serio (versión 2)

- **Cuentas de clientes y cobro**: hoy los aparatos se habilitan por MAC y el gasto queda en memoria.
  Para vender con suscripción hace falta una base de datos (Postgres en Render) con cliente, aparato,
  plan y consumo, y un panel. El firmware ya trae el flujo de activación con código de 6 dígitos.
- **Interrumpir hablando** (hoy se interrumpe tocando la pantalla o con la palabra de activación).
- **Modo proactivo** con MQTT (resumen de la mañana, recordatorios).
- **Palabra de activación propia** con el nombre de la marca (se encarga a Espressif).
