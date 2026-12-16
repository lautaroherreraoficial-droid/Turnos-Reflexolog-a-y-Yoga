# Plan de negocio: asistente de voz con imán (nombre provisorio)

_Versión 0.1, 16/12/2026. Los números salen de `modelo_costos.xlsx`. Si cambiás un supuesto ahí, actualizá este resumen._

## En una línea

Un asistente de voz con pantalla redonda táctil, del tamaño de una moneda grande (60 mm × 20 mm), que
se pega con imán al iPhone, a la compu, al auto o al escritorio. Le preguntás a Claude o a ChatGPT
hablando. El negocio deja plata de tres formas: **el aparato**, **los accesorios** (sopapa, llavero,
auto, atril) y **la suscripción** al servicio de IA.

## Contexto: por qué ahora

- **Meta Muse / Muse Charm** (Connect, septiembre 2026): agente personal de Meta en anteojos y en un
  aparatito de bolsillo. Valida la categoría "IA que llevás encima", pero es caro y cerrado.
  ([Meta](https://www.meta.com/blog/muse-personal-agent-ai-glasses/),
  [Axios](https://axios.com/2026/09/23/meta-muse-ai-hardware-handheld-glasses),
  [TechRepublic](https://www.techrepublic.com/article/news-meta-muse-charm-pocket-ai-device/))
- **Claude Duet** (Anthropic): app proactiva para celular y web. **No tiene API ni se puede meter en un
  aparato de terceros.** Lo que sí hacemos es replicar lo útil con la API de Claude: resumen del día,
  búsqueda web y conectores (calendario, notas).
  ([Anthropic](https://claude.com/resources/articles/claude-duet),
  [9to5Mac](https://9to5mac.com/2026/10/21/anthropic-takes-on-chatgpt-dots-and-meta-muse-with-claude-duet/))
- **Nuestro diferencial**: no es la IA, que es de todos. Es el **formato** (un solo aparato que va a
  todos lados con imán), el **precio** y la **marca**. Como se puede copiar, la ventaja hay que
  construirla con velocidad, comunidad (tu marca personal) y el servicio (el servidor y la suscripción
  son nuestros, no del que copia la carcasa).

## El producto y la familia

| Producto | Qué es | Estado |
|---|---|---|
| **Núcleo** (el asistente) | Placa Waveshare ESP32-S3 con AMOLED 1,75" táctil, micrófonos, parlante, batería de 400 mAh y anillo magnético compatible con MagSafe atrás. Incluye una placa adhesiva. | Diseño CAD listo, firmware compilado, servidor probado. Falta armar el primer prototipo. |
| Placa adhesiva x2 | Anillo de acero + cinta 3M para la compu, la heladera o donde sea. | CAD listo |
| Sopapa | Ventosa para vidrio, azulejo o monitor. | CAD listo (falta comprar ventosas M4) |
| Llavero | Encastre a presión con argolla. | CAD listo |
| Soporte de auto | Clip a la rejilla (imprimir en PETG o ASA por el calor). | CAD listo |
| Atril de escritorio | Deja el núcleo parado a 70° de la mesa, con lastre. | CAD listo |
| **Línea "Pro"** (modular) | El mismo firmware y servidor en placas más grandes que xiaozhi ya soporta: Waveshare ESP32-S3-Touch-AMOLED-2.06 (tipo reloj), ESP32-S3-Touch-LCD-3.5 / 4B / 7C (pantalla de escritorio). Misma interfaz de imán de 56 mm, así **todos los accesorios sirven para todos**. | Idea: validar después del piloto |

El "modular" es la **interfaz magnética común** (anillo de 56 × 46 mm), más **un solo firmware y un
solo servidor** para toda la familia. Cada carcasa nueva es un producto más para vender sin rehacer el
software.

## Números clave (escenario base recomendado)

Supuestos: precio al público **US$ 149** con IVA (≈ $223.500 a $1.500/US$), **1 mes** de IA incluido,
suscripción **US$ 7,99**/mes, Claude Opus 5.5, la mitad de las ventas por Voltra con 35% de margen
y 0,8 accesorios por cliente.

| | Prototipo (1 u) | Piloto (100 u) | Serie (1000 u) |
|---|---:|---:|---:|
| Costo por asistente puesto en Argentina | US$ 59,92 | US$ 49,22 | US$ 35,77 |
| Ganancia por unidad, venta directa | US$ 15,16 | US$ 27,86 | US$ 43,31 |
| Ganancia por unidad, vía Voltra | US$ 2,21 | US$ 14,91 | US$ 30,36 |
| Ganancia por cliente (con accesorios y mix de canales) | US$ 13,60 | US$ 26,30 | US$ 41,75 |
| Inversión inicial (marca, ENACOM, molde, etc.) | US$ 550 | US$ 5.250 | US$ 14.550 |
| **Plata que hace falta en total** | **US$ 796** | **US$ 12.140** | **US$ 61.500** |
| Resultado al vender todo el lote | -US$ 717 | -US$ 4.358 | **+US$ 19.086** (31%) |
| Unidades para recuperar la inversión | 11 | 152 | 748 |
| Ganancia recurrente por mes (suscripciones) | – | US$ 55 | US$ 555 |

**Cómo leerlo:**

1. **El piloto de 100 no se paga solo**, y está bien. Es la etapa de validación: con ~US$ 12.000
   sacás la homologación de ENACOM, la marca y las primeras 100 opiniones reales. Se pierden unos
   US$ 4.400 que hay que tratar como costo de lanzamiento. Lo ideal es financiarlo con **preventa**.
2. **La serie de 1000 sí gana**: unos US$ 19.000 y la recuperación llega en la unidad 748. Ahí también
   entra el molde de inyección, que baja el costo del plástico y da terminación de producto de verdad.
3. **Voltra se queda con buena parte de la ganancia.** Con 35% de margen te queda la mitad que en
   venta directa. Negociá 25% a 30%, o que Voltra compre en firme (no en consignación) para que te
   financie el stock.

## Qué hace falta para que cierre (lo que probé)

| Escenario | IA por usuario/mes | Suscriptor deja/mes | Ganancia por cliente (1000 u) | Resultado lote 1000 |
|---|---:|---:|---:|---:|
| A: US$ 99, 3 meses incluidos, US$ 4,99, Opus 5.5 | US$ 4,71 | **-US$ 0,88** | US$ 4,21 | **-US$ 17.892** |
| B (base): US$ 149, 1 mes, US$ 7,99, Opus 5.5 | US$ 4,71 | US$ 1,42 | US$ 41,75 | +US$ 19.086 |
| C: como B pero con Sonnet 5.5 | US$ 3,18 | US$ 2,95 | US$ 43,28 | +US$ 20.616 |
| D: como B pero con Haiku 5.5 | US$ 1,73 | US$ 4,40 | US$ 44,73 | +US$ 22.066 |
| E: US$ 129, 1 mes, US$ 5,99, Haiku 5.5, Voltra 30% | US$ 1,73 | US$ 2,86 | US$ 36,21 | +US$ 13.710 |

- **El precio del aparato es la palanca más grande.** A US$ 99 cada unidad pierde plata.
- **Regalar meses de IA sale caro**: con Opus 5.5, cada mes regalado cuesta ~US$ 4,70 por usuario,
  usando 15 preguntas por día.
- **Qué modelo usar lo decidís vos.** Opus 5.5 es el más capaz y el que está configurado. Sonnet o
  Haiku casi no cambian la ganancia por aparato, pero duplican (Sonnet) o triplican (Haiku) lo que
  deja cada suscriptor. Se
  cambia con una variable (`CLAUDE_MODELO`) sin tocar el aparato. Antes de decidir, conviene probar
  los dos con usuarios reales y medir cuál prefieren.
- La **voz** (texto a voz) es un cuarto del costo por pregunta con Opus y dos tercios con Haiku: es
  el próximo lugar a optimizar.

## Financiación por etapas

| Etapa | Qué se hace | Plata | Cómo financiarla |
|---|---|---:|---|
| 0. Prototipo (enero 2027) | 3 placas, impresiones, primer video para redes | ~US$ 800 | Propia |
| 1. Piloto (febrero–mayo 2027) | 100 unidades, ENACOM, marca, web, Voltra con pocas unidades | ~US$ 12.100 | **Preventa** a tu comunidad (50 unidades con 20% de descuento cubren cerca del 40%), más ahorro o crédito chico |
| 2. Serie (segundo semestre 2027) | 1000 unidades con molde de inyección | ~US$ 61.500 | Inversor ángel o crédito PyME, con los datos del piloto. Voltra comprando en firme baja la necesidad. |

Para pedir plata llevá: el video del prototipo funcionando, las ventas del piloto, este modelo de
costos y el costo por usuario real medido en el servidor (`/uso`).

## Legal y regulatorio (Argentina)

- **ENACOM**: el aparato tiene WiFi y Bluetooth, así que hay que **homologarlo** antes de venderlo.
  Pedir presupuesto a un laboratorio reconocido y preguntar si se puede aprovechar la certificación
  del módulo ESP32-S3.
- **Batería**: comprar a proveedores con certificado **UN38.3** y hoja de seguridad (MSDS). Sin eso,
  los couriers no la transportan.
- **"MagSafe" es marca de Apple.** No usar el nombre ni el logo en la marca, la caja ni el aparato.
  Decir "compatible con MagSafe" o "para iPhone 12 en adelante" en la descripción. El programa
  oficial "Made for MagSafe" necesita licencia de Apple: no hace falta para vender un imán compatible.
- **Marca propia en INPI**: clase 9 (aparatos) y clase 42 (software/servicio). Buscar antecedentes antes.
- **Garantía legal**: 6 meses para productos nuevos (Ley 24.240 de Defensa del Consumidor).
- **Datos personales**: el aparato escucha y manda audio a Anthropic y OpenAI. Hace falta una
  **política de privacidad** clara (Ley 25.326) y decirlo en la caja y en la web.
- **Licencias de software**: el firmware xiaozhi es MIT. Se puede vender, citando la licencia en el
  manual o en la web.

## Riesgos y cómo bajarlos

| Riesgo | Qué hacemos |
|---|---|
| Te copian la carcasa | Marca y comunidad, salir rápido, y el servicio (servidor + suscripción) es nuestro. |
| Dependemos de una sola placa (Waveshare) | En la serie 2, PCB propia (el aparato queda en ~12 mm de espesor y baja el costo). |
| El costo de la IA se dispara | Límite diario por aparato (ya está en el servidor), medir con `/uso`, elegir modelo. |
| Cambian los impuestos de importación o el dólar | Todo está en dólares y los impuestos son supuestos editables. Revisar antes de cada lote. |
| La detección de voz falla en lugares ruidosos | Modo "tocar para hablar" con la pantalla. Probar en el piloto. |
| Voltra no vende | Venta directa en paralelo (web y Mercado Libre) y contenido en tus redes. |

## Próximos pasos (en orden)

1. Comprar 3 placas Waveshare ESP32-S3-Touch-AMOLED-1.75, 3 baterías 502535, 3 parlantes 1511 y
   anillos magnéticos de 56 × 46 × 1,5.
2. Imprimir las **piezas de prueba** (`prueba_frente`, `prueba_bayoneta_cuerpo`) y medir con calibre
   lo marcado como VERIFICAR en `hardware/cad/modelo.py`.
3. Grabar el firmware, levantar el servidor en Render y armar el primer prototipo completo.
4. Grabar un video corto del aparato funcionando en el iPhone, en la compu y en el auto.
5. Elegir el nombre y registrar la marca en INPI.
6. Pedir presupuestos: ENACOM, despachante, molde de inyección y Waveshare por volumen.
7. Ajustar `modelo_costos.xlsx` con los números reales y reunirte con Voltra.
