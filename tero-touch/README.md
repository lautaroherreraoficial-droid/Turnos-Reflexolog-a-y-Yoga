# Tero Touch

El programa (firmware) de la consola **Tero** con pantalla táctil y cámara.

> **Estado: primera versión, todavía sin probar en una placa real.** Compila, y las pantallas y las
> cuentas están probadas en un simulador en la computadora. La cámara, el WiFi, el táctil y las
> consultas a ChatGPT recién se van a poder probar cuando llegue la placa.

Es para una sola placa: **Waveshare ESP32-P4-WIFI6-Touch-LCD-4.3-C** (la que termina en "-C" trae la cámara).

![Menú](capturas/menu.png)

## Qué hace

- **Cámara:** elegís el tema (eléctrica, fluidos, vigas u otro) y le sacás una foto al ejercicio.
  Tero te muestra los datos que leyó, los corregís si hace falta, y recién ahí lo resuelve.
- **Preguntar:** le escribís a ChatGPT con un teclado en castellano.
- **Eléctrica, Fluidos y Vigas:** tres calculadoras que andan sin internet. Sirven para controlar
  lo que contesta ChatGPT.
- **Ajustes:** WiFi, clave, brillo, dar vuelta la pantalla y girar la cámara.

Todavía no tiene la calculadora común, el traductor ni los juegos de la consola anterior, ni muestra
cuánta batería queda.

**ChatGPT se puede equivocar.** Sirve para estudiar. Una instalación o una estructura real la tiene
que revisar un profesional matriculado.

## Cargarlo en la placa

Hace falta una computadora con Chrome o Edge y un cable USB-C que pase datos (no uno solo de carga).

1. Bajá el archivo [`tero-touch.bin`](tero-touch.bin).
2. Entrá a https://espressif.github.io/esptool-js/
3. Conectá la placa y tocá **Connect**. Elegí el puerto que aparece.
   Si no conecta: mantené apretado **BOOT**, apretá y soltá **RESET**, soltá **BOOT** y probá de nuevo.
4. En **Flash Address** poné `0x0`, elegí el archivo y tocá **Program**.
5. Cuando termine, apretá **RESET**. Tiene que aparecer el menú.

Ojo: cargarlo de esta forma borra el WiFi y la clave guardados.

## Configurarlo (una sola vez)

Necesitás una clave de la API de OpenAI (https://platform.openai.com/api-keys) con saldo cargado. Es
aparte de la suscripción de ChatGPT. Conviene ponerle un límite de gasto mensual.

1. En Tero: **Ajustes → Configurar desde el teléfono**.
2. Escaneá el código QR con el teléfono. Si te avisa que esa red no tiene internet, quedate conectado igual.
3. Abrí `192.168.4.1` en el navegador, completá el WiFi y la clave, y tocá **Guardar**.
   El WiFi tiene que ser de **2,4 GHz**.
4. En Tero tocá **Listo, reiniciar**, y después **Ajustes → Probar conexión**.

La clave queda guardada dentro de la placa **sin cifrar**: si la perdés o la prestás, borrá esa clave
en la página de OpenAI y creá otra.

Los modelos que usa (`gpt-6-luna` para leer y charlar, `gpt-6.1-terra` para resolver) se cambian en esa misma página.

## Si algo sale mal

| Qué pasa | Qué hacer |
|---|---|
| La pantalla está cabeza abajo | Ajustes → Dar vuelta la pantalla |
| La foto sale de costado | Ajustes → Girar cámara, hasta que quede derecha |
| "No encuentro la cámara" | Apagá y revisá que la cinta esté bien metida |
| Nunca se conecta al WiFi | Revisá que la red sea de 2,4 GHz y la contraseña. Si tampoco anda "Configurar desde el teléfono", puede que el chip de WiFi necesite actualizarse: pasame lo que muestra el monitor |
| "Error 400" o "Error 404" al preguntar | Cambiá el nombre del modelo en la página de configuración |

## Para quien quiera tocar el código

Hecho con ESP-IDF 5.5.7. Dentro de `firmware/`:

```bash
idf.py build
```

```bash
idf.py -p PUERTO flash monitor
```

- `main/ui.c`: las pantallas. No sabe nada del aparato: le habla a través de `plataforma.h`.
- `main/calculos.c` y `main/textos.c`: las cuentas y las instrucciones para ChatGPT.
- `main/camara.c`, `main/red.c`, `main/consulta.c`: cámara, WiFi y ChatGPT.
- `simulador/`: recorre todas las pantallas y controla las cuentas en Linux, sin la placa. Necesita
  LVGL 9.5.0 (`git clone --depth 1 -b v9.5.0 https://github.com/lvgl/lvgl`).

```bash
cmake -S simulador -B simulador/build -DLVGL=/ruta/a/lvgl && cmake --build simulador/build -j4 && ./simulador/build/sim /tmp
```

La letra es [Inter](https://rsms.me/inter/) (licencia en `main/fuentes/LICENCIA-Inter.txt`).
