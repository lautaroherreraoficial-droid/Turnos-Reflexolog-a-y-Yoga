# Contexto del proyecto para asistentes de IA

Este archivo es la memoria compartida del repo. Lo leen Claude Code (a través de `CLAUDE.md`),
Codex / ChatGPT y cualquier otro asistente. **Leelo entero antes de tocar nada** y, al terminar
una sesión de trabajo, actualizá la sección "Estado actual" con lo que cambió.

El contexto general (no solo de código) vive en Notion, en la página **🧠 Segundo cerebro**
(https://app.notion.com/p/3f687034c69d81908705d7405b7d1c1d) y en **Notion Memory**. Si tenés
acceso a Notion, leelos también.

## Quién y para qué

- Dueño: Lautaro Herrera. Habla en español rioplatense (vos, tuteo argentino): respondé así.
- El proyecto es para **la mamá de Lautaro**, que da masajes, reflexología y yoga. Ella no es
  técnica: todo lo que vea (panel, mensajes del bot) tiene que ser simple y en castellano llano.
- El README está escrito como guía paso a paso para alguien sin experiencia: mantené ese tono.

## Qué hay en el repo

Tres cosas independientes. Las dos primeras las sirve el mismo servidor Express (`src/server.js`, Node
con ES modules, sin build); la tercera es un juego aparte que no usa ese servidor:

1. **Turnos (lo principal)**
   - Bot de WhatsApp (WhatsApp Cloud API de Meta): el cliente escribe, el bot pregunta servicio →
     lugar → horario libre (cruza con Google Calendar) → forma de pago, y confirma.
     Flujo en `src/conversation.js`; las sesiones de chat viven en memoria (se pierden si se
     reinicia el proceso, los turnos confirmados no).
   - Página pública informativa (`frontend/`, ruta `/`): servicios, lugares, comentarios y un botón
     a WhatsApp. **No se reserva desde la web.**
   - Panel privado de la mamá (`admin/`, ruta `/admin`, Basic Auth con `ADMIN_USER` /
     `ADMIN_PASSWORD`): ve los turnos y puede cargar uno a mano.
   - Fuente de verdad: Google Calendar + una Google Sheet con pestañas `Turnos` y `Comentarios`
     (`src/google.js`, cuenta de servicio).
   - **Toda la info del negocio** (servicios, lugares, horarios, duración, formas de pago) está en
     `src/config.js`. Cambios de negocio van ahí, no desparramados por el código.
2. **Dashboard de finanzas personales** (`finanzas/index.html`, ruta `/finanzas`)
   - No tiene nada que ver con los turnos. Es un solo HTML con CSS y JS adentro, Chart.js por CDN,
     datos en `localStorage`.
   - Sincroniza ingresos y gastos (no inversiones) con la base de Notion **Finanzas Personales →
     Movimientos** vía `/api/finanzas` (`src/finanzasApi.js`, `src/notionFinanzas.js`), protegido
     por `FINANZAS_TOKEN`. El token de Notion nunca va al navegador.
   - Se publica también en GitHub Pages con `.github/workflows/pages.yml` (solo `finanzas/`).

3. **Pampa VFR, simulador de vuelo** (`simulador-vuelo/`)
   - No tiene nada que ver con los turnos ni con las finanzas. Es para Lautaro: Cessna 152, 172N,
     Cirrus Vision Jet, Citation CJ3+ y F-15C (sin armas) sobre Buenos Aires, del hangar al aterrizaje. Leé `simulador-vuelo/README.md`.
   - Tiene su propio `package.json` y su propio paso de build (esbuild), solo dentro de esa carpeta:
     genera un único HTML sin conexión en `dist/` (ignorado por git) y un `.exe` con Electron.
   - Three.js con todo procedural. La física se prueba con `npm run probar`: si tocás `src/fisica`,
     tiene que seguir dando "Todo dentro de tolerancia" y los quince vuelos en OK.
   - Los jets van aparte: `src/fisica/turbina.js` (con `Bimotor` y posquemador), `src/juego/jet.js`
     (instructor y listas del Vision Jet), `src/juego/bimotor.js` + `citation.js` + `f15.js` (listas e
     inspeccion de los bimotores), `src/juego/eyeccion.js`, y en `src/render`: `jet3d`, `citation3d`, `f153d`,
     `cabinajet`, `cabinacit` y `cabinaf15`. Lo propio de cada uno sale de `def.j` en `src/datos/aviones.js`.
   - Los jets usan solo pistas de asfalto mas largas que `def.j.pista` (1100 m si no dice otra cosa).
   - Se sale de los seis aerodromos y se llega a los seis; los limites por avion los pone `pistasPara`.
   - El piloto automatico se guia por la altura verdadera (`pos.y`), no por la del altimetro.
   - No copiar datos ni código de JSBSim C172P (no permite venta) y mantener el crédito a OpenStreetMap.

## Cómo correrlo

```bash
npm install
cp .env.example .env   # completar con credenciales reales
npm start              # http://localhost:3000  (npm run dev = con --watch)
```

No hay tests ni linter configurados. Para probar cambios: levantar el servidor y entrar a `/`,
`/admin` y `/finanzas`. El webhook de WhatsApp necesita URL pública (ngrok o el deploy).

Deploy: Render, con `render.yaml` (plan free). Las variables secretas están listadas ahí y
explicadas en `.env.example`.

## Reglas para trabajar acá

- **Nunca** escribas credenciales reales en el repo, en este archivo ni en Notion. Van solo en
  `.env` (ignorado por git) o en las variables de Render.
- Mantené el estilo del código existente: JS plano, comentarios en castellano sin tildes en el
  código, nada de frameworks ni pasos de build nuevos sin preguntar.
- Commits en castellano, en infinitivo y cortos ("Agregar ...", "Aclarar ...").
- Si agregás una variable de entorno: sumala a `.env.example`, a `render.yaml` y al README.
- Cambios que afectan lo que ve la mamá o los clientes: explicalos en criollo en el README.

## Estado actual

_Última actualización: 2026-12-29_

Hecho:
- Código del bot, la web pública, el panel `/admin` y el dashboard `/finanzas` completos y
  probados localmente.
- Base "Movimientos" creada en Notion y sincronización implementada.
- Workflow de GitHub Pages para el dashboard.
- Simulador de vuelo Pampa VFR (`simulador-vuelo/`): juego completo, probado por software (sin placa de
  video real) y empaquetado para Windows sin haberlo podido abrir en Windows.
- Simulador 1.2: cinco aviones (se sumaron el Cirrus Vision Jet, el jet privado Citation CJ3+ y un F-15C con
  posquemador, HUD y eyección), salida desde los seis aeródromos y pantalla para compararlos. Los números de
  los jets salen de fuentes secundarias y, en el F-15, varios están estimados.

Pendiente (lo hace Lautaro, no se resuelve con código):
- Crear la app en Meta y conseguir las credenciales de WhatsApp.
- Crear la cuenta de servicio de Google, el calendario y la planilla, y compartirlos.
- Desplegar en Render y cargar las variables.
- Activar GitHub Pages a mano (Settings → Pages → Source: GitHub Actions).

Pendiente en el código antes de recibir clientes reales:
- `src/config.js`: nombre real del negocio (hoy dice "[Nombre de tu mama]"), lugares,
  direcciones y horarios reales.
- `frontend/script.js`: número real en `NUMERO_WHATSAPP` (hoy es `5490000000000`).
- Confirmar `duracionTurnoMinutos`.

Ideas a futuro (sin decidir):
- Simulador: medir rendimiento en la PC de Lautaro, cotejar listas con el manual original, mudarlo a su
  propio repositorio.
- Guardar las sesiones del bot en una base en vez de en memoria si crece el volumen.
