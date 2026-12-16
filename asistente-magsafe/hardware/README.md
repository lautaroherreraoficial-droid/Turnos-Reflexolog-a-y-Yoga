# Hardware: carcasa, accesorios, planos e impresión 3D

![El núcleo](renders/01_nucleo.jpg)

| ![En el celular](renders/02_en_el_celular.jpg) | ![Vista explotada](renders/03_explotado.jpg) |
|---|---|
| ![Accesorios](renders/04_accesorios.jpg) | El núcleo mide **60 mm de diámetro y 20 mm de espesor**. Atrás lleva un anillo magnético compatible con MagSafe, tapado con un sticker de la marca. Los accesorios son la placa adhesiva, la sopapa, el llavero, el soporte de auto y el atril. |

Los renders son de referencia: el teléfono es genérico y la pantalla muestra una cara de ejemplo.

## Qué hay y con qué se abre

| Carpeta | Formato | Programa |
|---|---|---|
| `cad/salida/3mf/` | 3MF, **ya orientado para imprimir** | Bambu Studio, PrusaSlicer, OrcaSlicer, Cura |
| `cad/salida/stl/` | STL (las mismas piezas, misma orientación) | Cualquier slicer, Tinkercad, Blender |
| `cad/salida/step/` | STEP (sólido editable) | Fusion 360, SolidWorks, FreeCAD, Onshape y **AutoCAD** (comando `IMPORT`; no anda en AutoCAD LT) |
| `cad/salida/step/ensamble_nucleo.step` | Ensamble en colores: carcasa + placa + batería + parlante + anillo | Fusion 360 o FreeCAD, para ver cómo entra todo |
| `cad/salida/dxf/` | Planos 2D acotados: hoja A4, escala 1:1, en milímetros, con capas | **AutoCAD**, LibreCAD, DraftSight |
| `cad/salida/png/` | Vistas rápidas de cada pieza | Cualquier visor de imágenes |
| `renders/` | Imágenes de producto | Para la web, las redes y la presentación a inversores |

**Todo sale de un solo archivo:** `cad/modelo.py`, un modelo paramétrico hecho en CadQuery. Si
cambiás una medida en la lista de arriba de todo (por ejemplo, el espesor de la tapa), se vuelven a
generar todas las piezas, los planos y las vistas:

```bash
pip install cadquery ezdxf trimesh matplotlib
```

```bash
cd asistente-magsafe/hardware/cad && python modelo.py && python planos.py && python vistas.py
```

Después de cambiar una medida, corré los chequeos (tardan unos minutos) y fijate que digan `TODO OK`:

```bash
cd asistente-magsafe/hardware/cad && python verificar.py
```

## Piezas e impresión

Configuración general: **PETG** (para las pruebas alcanza PLA), capa de 0,2 mm, 4 paredes y 20% de
relleno. **Ninguna pieza necesita soportes**: ya vienen apoyadas del lado correcto. Lo único que
queda en el aire son puentes cortos (el más largo es de 7 mm), que cualquier impresora hace bien.

| Pieza | Archivo | Material | Cómo imprimirla |
|---|---|---|---|
| Cuerpo | `cuerpo` | PETG | Con el frente (la pantalla) contra la cama. Capa de 0,12 mm para que la bayoneta salga prolija. |
| Tapa trasera | `tapa_trasera` | PETG | Ya viene dada vuelta: la cara del imán contra la cama. Capa de 0,12 mm. |
| Bandeja interna | `bandeja_interna` | PETG o PLA | Plana. Sostiene la batería y el parlante, y se atornilla a la placa. |
| Pulsadores (x2) | `pulsador_x2` | PETG | Parados. Imprimí 4 o 5 por si se pierde alguno. |
| Placa adhesiva | `acc_placa_adhesiva` | PETG | Plana. |
| Sopapa | `acc_sopapa` | PETG | Con la cara de contacto contra la cama. |
| Llavero | `acc_llavero` | **PETG** | Los dedos que abrochan el núcleo tienen que flexar, y el PLA se quiebra. |
| Soporte de auto | `acc_auto` | **PETG o ASA** | Acostado, con las patas del clip hacia arriba y **100% de relleno**. El PLA se deforma al sol dentro del auto. |
| Atril de escritorio | `acc_escritorio` | PETG o PLA | Apoyado sobre la base. |
| **Prueba del frente** | `prueba_frente` | PLA | **Imprimila primero.** Es solo el aro de adelante, para ver si la placa entra justa. |
| **Prueba de bayoneta** | `prueba_bayoneta_cuerpo` | PLA | Imprimila junto con una `tapa_trasera` y probá el cierre antes de imprimir el cuerpo entero. |

## Antes de imprimir la versión final: medir

Con las piezas reales en la mano y un calibre, revisá lo que en `cad/modelo.py` dice **VERIFICAR**:

1. **Altura del USB-C** (`USB_Z`): que la ventana del costado quede centrada con el conector.
2. **Altura de los botones** (`BOT_Z`): que los pulsadores caigan sobre los botones de la placa.
3. **Batería** (`BAT_X`, `BAT_Y`, `BAT_T`): el modelo usa una 502535 (5 × 25 × 35 mm, unos 400 mAh).
   Si comprás otra, cambiá esas medidas.
4. **Parlante** (`PAR_X`, `PAR_Y`, `PAR_T`): el modelo usa uno de 15 × 11 × 3,5 mm.
5. **Tira de pines** (`Z_PARLANTE_0`): el parlante pasa 0,2 mm por arriba de la tira de pines de la
   placa. Medí cuánto sobresale.

La computadora ya verificó tres cosas (con `cad/verificar.py`):
- ninguna pieza choca con otra ni con los componentes, ni con la tapa cerrada ni mientras gira
  para trabarse, ni cuando entra la placa;
- la tapa no entra en una posición equivocada;
- todos los archivos de impresión son sólidos cerrados, de una sola pieza.

## Lista de compras (por núcleo)

| Cantidad | Qué | Para qué |
|---|---|---|
| 1 | Waveshare ESP32-S3-Touch-AMOLED-1.75 (la versión sin caja) | Placa con pantalla táctil, micrófonos, audio y carga de batería |
| 1 | Batería LiPo 502535 (3,7 V, unos 400 mAh) con ficha MX1.25 | Batería |
| 1 | Parlante 1511 (8 Ω) con ficha MX1.25 | Sonido |
| 1 | Anillo magnético para MagSafe de 56 × 46 × 1,5 mm | Lo que se pega al iPhone y a los accesorios |
| 3 | Tornillos M2 × 4 | Para atornillar la bandeja a la placa |
| 1 | Sticker redondo de 57 mm (vinilo o cuero) | Tapa el anillo y lleva la marca |
| – | Cinta doble faz fina y pegamento instantáneo (gotita) | Batería, parlante y anillo |

Para los accesorios hace falta, en cada uno, un **anillo de acero de 56 × 46 × 1 mm**. Además:
cinta 3M VHB para la placa adhesiva, una sopapa con rosca M4 y una tuerca M4 para la sopapa, y
una argolla para el llavero. Los costos están en `../negocio/modelo_costos.xlsx`.

## Armado del núcleo (15 minutos)

1. **Grabá el firmware con la placa suelta** (ver `../firmware/README.md`) y probá que funcionen la
   pantalla, el micrófono y el parlante. Es más fácil arreglar algo antes de cerrar.
2. Meté los **dos pulsadores desde adentro** del cuerpo, en los agujeros del costado (el reborde
   queda adentro). Empujalos hacia afuera con un dedo o la punta de una birome hasta que el reborde
   quede escondido en su rebaje: si no, el vidrio de la placa los traba cuando entra.
3. Entrá la **placa por atrás**, con el vidrio hacia el frente y el USB-C alineado con su ventana.
4. Enchufá el **parlante** y la **batería** en sus fichas de la placa, que quedan arriba (del lado
   opuesto a las ranuras del parlante).
5. Apoyá la **bandeja** sobre los separadores, con la pestañita metida en la ranura de arriba, y
   atornillala con los **3 tornillos M2 × 4**.
6. Pegá la **batería** con cinta doble faz entre las guías de la bandeja. Pegá el **parlante** en
   su cuna, abajo, mirando hacia la tapa: queda por encima de la tira de pines, sin tocarla.
7. **Anillo magnético:** primero pegalo al iPhone; así queda con la cara correcta hacia afuera.
   Poné unas gotas de pegamento en el alojamiento de la tapa y apoyá la tapa sobre el anillo. Esperá
   un minuto y despegá la tapa del teléfono: el anillo queda en la tapa y con la polaridad correcta.
8. Cerrá la **tapa**. Una de sus tres trabas es más ancha, así que entra de una sola forma: la traba
   ancha va arriba. Empujala y girala **25° en sentido horario** (mirando desde atrás) hasta el tope.
9. Pegá el **sticker** atrás, encima del anillo. Lo tapa y le da la terminación.

Para abrirlo, girá la tapa al revés (antihorario) y sale.

## Accesorios: cómo se arman

Todos los accesorios llevan un **anillo de acero de 56 × 46 mm** pegado con gotita en el
alojamiento de atrás. El núcleo se pega solo a ese anillo, igual que un iPhone a un accesorio MagSafe.

- **Placa adhesiva:** el anillo atrás y la cinta 3M VHB encima. Va atrás del monitor, en la pared o en el escritorio.
- **Sopapa:** meté la tuerca M4 por la ventanita del costado del cubo y enroscá la sopapa. Sirve para vidrio, azulejo o el costado del monitor.
- **Llavero:** el núcleo entra a presión y tres topes se enganchan en la ranura que tiene alrededor. La argolla va en el ojal de arriba.
- **Soporte de auto:** el clip se calza en una aleta de la rejilla de ventilación.
- **Atril de escritorio:** deja el núcleo parado a 70° respecto de la mesa. Atrás, entre los dos nervios, tiene un hueco para lastre (monedas o arandelas con cinta), y adelante una muesca para el cable USB-C.

## Medidas principales

- Núcleo: Ø 60 × 19,9 mm, más el espesor del sticker. El diámetro lo pone el anillo de 56 mm.
- Ventana de la pantalla: Ø 44,6 mm, con un labio de 0,8 mm que sostiene el vidrio de la placa.
- **Interfaz común de toda la familia:** el anillo de 56 × 46 mm. Cualquier accesorio sirve para
  cualquier núcleo, también para los modelos más grandes que vengan después.

## Próxima versión (cuando haya volumen)

- **Placa propia** en lugar de la Waveshare: el núcleo baja a unos 12 mm de espesor y sale más barato.
- **Bobina de carga inalámbrica Qi2** atrás, para cargarlo en el mismo cargador del iPhone.
- **Inyección de plástico** para la serie de 1000 (el molde ya está en el modelo de costos).
