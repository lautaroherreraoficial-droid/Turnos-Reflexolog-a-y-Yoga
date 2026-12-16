# Firmware del asistente (ESP32-S3)

El programa que corre adentro del aparato. No lo escribimos de cero: usamos
**xiaozhi-esp32** (licencia MIT, https://github.com/78/xiaozhi-esp32), un firmware abierto
que ya soporta nuestra placa exacta (Waveshare ESP32-S3-Touch-AMOLED-1.75) y que hace:

- palabra de activación sin internet ("Hi, ESP"), o tocar la pantalla para hablar;
- graba la voz, la comprime (Opus) y la manda por WebSocket a **nuestro servidor**;
- recibe el audio de la respuesta y el texto, y lo muestra en la pantalla redonda;
- cancelación de eco, control de volumen, batería, carga por USB-C, actualizaciones por OTA.

El "cerebro" (Claude o ChatGPT) **no corre en el chip**. Un ESP32 no puede ejecutar un modelo
de lenguaje. Corre en `../servidor`, que nosotros controlamos. Así podés cambiar de
modelo, de voz o de personalidad sin tocar el aparato.

## Qué hay en esta carpeta

| Archivo | Qué es |
|---|---|
| `binarios/asistente-magsafe-175_merged.bin` | Firmware listo para grabar, todo en un archivo (se graba en la dirección `0x0`). |
| `parches/01-build-asistente-magsafe.patch` | El único cambio que le hicimos a xiaozhi: una variante de compilación con nuestro servidor como destino. |

Datos del binario:

- xiaozhi 2.6.0, commit `8b51b123bcbc4bd7877f5fcab326fb774bff4f78`, compilado con ESP-IDF 6.1.
- Idioma español, palabra de activación "Hi, ESP".
- Servidor por defecto: `https://tu-servidor.onrender.com/xiaozhi/ota/` (es un ejemplo; lo cambiás sin recompilar, ver abajo).
- SHA-256: `a4f97fcd540bae67486f0fffccbfac7b5214858c6f8014520b9510a3a702750d`.

## 1. Grabar el firmware en la placa (5 minutos)

### Opción A: desde el navegador (la más fácil)

1. Usá **Chrome o Edge** en la PC (Safari y Firefox no sirven para esto).
2. Conectá la placa por USB-C con un cable **de datos** (algunos cables solo cargan).
3. Entrá a https://espressif.github.io/esptool-js/
4. Baud rate: `921600` → **Connect** → elegí el puerto que aparece (USB JTAG/serial).
   - Si no aparece: mantené apretado **BOOT**, apretá y soltá **PWR**/reset, soltá BOOT y probá de nuevo.
5. En "Flash Address" poné `0x0` y elegí el archivo `asistente-magsafe-175_merged.bin`.
6. **Program**. Tarda 1 o 2 minutos. Cuando termina, desenchufá y volvé a enchufar.

### Opción B: con la terminal

```bash
pip install esptool
```

```bash
esptool.py --chip esp32s3 -b 921600 write_flash 0x0 binarios/asistente-magsafe-175_merged.bin
```

(En Windows el puerto se elige solo; si hay varios, agregá `-p COM5` o el que corresponda.)

## 2. Primer encendido: WiFi y servidor

1. Al prender sin WiFi configurado, la pantalla muestra que entró en modo configuración y
   arma una red WiFi propia llamada **`Xiaozhi-XXXX`**.
2. Conectate a esa red desde el celular. Se abre sola una página; si no, entrá a `http://192.168.4.1`.
3. Elegí tu WiFi y poné la clave.
4. En la pestaña **Avanzado** está **"URL OTA personalizada"**: pegá la dirección de tu
   servidor, por ejemplo `https://asistente-magsafe.onrender.com/xiaozhi/ota/`
   (con la barra final). Si la dejás vacía, usa la que viene grabada.
5. Guardar. El aparato se reinicia, se conecta al servidor y ya podés hablarle.

La primera vez, mirá el log del servidor: aparece `[ota] xx:xx:xx:xx:xx:xx`, la MAC del aparato.
Agregala a `DISPOSITIVOS_PERMITIDOS` en el servidor para que solo tus aparatos puedan usarlo.

## 3. Volver a compilar (solo si cambiás algo del firmware)

Para nombre de marca, palabra de activación propia, logo o idioma hay que recompilar. Se
hace en Linux, Mac o WSL en Windows:

```bash
git clone https://github.com/espressif/esp-idf.git -b release/v6.1 --recursive
```

```bash
cd esp-idf && ./install.sh esp32s3 && . ./export.sh && cd ..
```

```bash
git clone https://github.com/78/xiaozhi-esp32.git && cd xiaozhi-esp32 && git checkout 8b51b123bcbc4bd7877f5fcab326fb774bff4f78
```

```bash
git apply ../asistente-magsafe/firmware/parches/01-build-asistente-magsafe.patch
```

```bash
python3 scripts/build.py waveshare/esp32-s3-touch-amoled-1.75 --name asistente-magsafe-175 --language es-ES --wake-word hiesp
```

El resultado queda en `build/merged-binary.bin`. Copialo a `binarios/` con el nombre de la versión.

### Cambios de marca para la versión que se vende

| Qué | Dónde | Nota |
|---|---|---|
| Nombre de la red WiFi de configuración (`Xiaozhi-XXXX`) | `main/boards/common/wifi_board.cc`, `config.ssid_prefix` | Ponerle el nombre de la marca. |
| Servidor por defecto | El parche, `CONFIG_OTA_URL` | Poner la URL definitiva para que el cliente no tenga que cargarla. |
| Palabra de activación | `--wake-word` o `CONFIG_USE_CUSTOM_WAKE_WORD` | Las que vienen son en inglés o chino. Una palabra propia entrenada ("Hola [marca]") se encarga a Espressif (servicio pago). Mientras tanto: "Hi, ESP" o tocar la pantalla. |
| Logo, fuente y emojis | `main/assets` y la carpeta de la placa | Se puede cambiar el tema visual sin tocar la lógica. |

### Licencia

xiaozhi-esp32 es MIT: se puede vender y modificar. La condición es incluir el aviso de copyright y
la licencia original. Ponelo en el manual o en una página "Licencias" de la web del producto.
