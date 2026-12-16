# Asistente de voz con imán (nombre provisorio)

![El asistente pegado al celular](hardware/renders/02_en_el_celular.jpg)

Un asistente de voz con pantalla redonda táctil, de 60 mm por 20 mm, que se pega con imán al iPhone
(compatible con MagSafe), atrás de la compu, en el auto, en el escritorio o como llavero. Le hablás y
te contesta Claude o ChatGPT; para elegir, le decís "preguntale a ChatGPT…" o "pasate a Claude".

Este proyecto **no tiene nada que ver con los turnos ni con las finanzas** del resto del repo. Vive
en su propia carpeta y tiene su propio servidor.

## Qué hay en cada carpeta

| Carpeta | Qué es | Empezá por |
|---|---|---|
| [`hardware/`](hardware/README.md) | Carcasa y accesorios: modelos 3D para imprimir, planos para AutoCAD, renders, lista de compras y armado | `hardware/README.md` |
| [`firmware/`](firmware/README.md) | El programa del aparato, ya compilado y listo para grabar en la placa | `firmware/README.md` |
| [`servidor/`](servidor/README.md) | El "cerebro" en la nube: recibe la voz, le pregunta a Claude o a ChatGPT y devuelve la respuesta hablada | `servidor/README.md` |
| [`negocio/`](negocio/plan.md) | Plan de negocio y modelo de costos (Excel con fórmulas): costo por unidad, precio, márgenes con Voltra, financiación | `negocio/plan.md` |

## Cómo funciona (en una imagen)

```
  APARATO (ESP32-S3)                         SERVIDOR (Render)                    IA
  ┌──────────────────────┐   WiFi + voz   ┌───────────────────────┐        ┌────────────┐
  │ pantalla táctil      │ ─────────────► │ voz → texto           │ ─────► │ Claude     │
  │ micrófonos, parlante │                │ arma la respuesta     │        │ o ChatGPT  │
  │ palabra de activación│ ◄───────────── │ texto → voz           │ ◄───── │            │
  └──────────────────────┘  voz + carita  └───────────────────────┘        └────────────┘
```

**Por qué no corre todo adentro del aparato:** un ESP32 tiene 8 MB de memoria RAM; Claude y ChatGPT
corren en centros de datos y solo se usan por internet. Adentro del aparato corren la pantalla, el
audio, la palabra de activación (anda sin internet) y la conexión. La parte "inteligente" está en
**nuestro** servidor. Eso es bueno para el negocio: el que copie la carcasa no tiene el servicio, y
la suscripción se cobra por el servidor.

**Sobre "Claude Duet":** es una app de Anthropic y no tiene API, así que no se puede meter adentro
de un aparato de otra marca. Lo que hacemos es lo mismo con la API de Claude: búsqueda web, resumen
del día y conectores (calendario, notas, mail). El detalle está en
[`servidor/README.md`](servidor/README.md#lo-estilo-claude-duet).

## Para armar el primer prototipo

1. **Comprar** lo de la lista de [`hardware/README.md`](hardware/README.md#lista-de-compras-por-núcleo)
   (la placa Waveshare cuesta unos US$ 30).
2. **Imprimir las piezas de prueba**, medir con calibre lo marcado como VERIFICAR y después
   imprimir la carcasa.
3. **Grabar el firmware** desde el navegador ([`firmware/README.md`](firmware/README.md)).
4. **Probar el servidor** en tu compu sin claves (`npm run prueba`) y después publicarlo en Render
   con tus claves de Anthropic y OpenAI ([`servidor/README.md`](servidor/README.md)).
5. **Conectar el aparato** al WiFi y a tu servidor, y armarlo.

## Lo que dicen los números (resumen)

Con el escenario recomendado (US$ 149 el aparato, 1 mes de IA incluido y después US$ 7,99 por mes):
el prototipo y el piloto de 100 unidades son plata de validación, y la serie de 1000 deja unos
US$ 19.000. **A US$ 99 con 3 meses gratis se pierde plata en cada unidad.** El detalle, los
escenarios y la financiación por etapas están en [`negocio/plan.md`](negocio/plan.md).
