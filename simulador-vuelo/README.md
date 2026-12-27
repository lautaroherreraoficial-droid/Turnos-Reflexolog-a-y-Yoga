# Pampa VFR

Simulador de vuelo sobre Buenos Aires con los dos Cessna de escuela más comunes: el **152** (LV-OKM)
y el **172N** (LV-MRG). Arranca en el hangar: hacés la inspección, sacás el avión a mano, seguís las
listas de chequeo, hablás por radio, rodás, despegás, navegás y aterrizás. Al final te pone un puntaje
y anota el vuelo en tu libreta.

- **Salís de:** Morón o General Rodríguez.
- **Volás a:** Ezeiza, Aeroparque, Chivilcoy, Chascomús, o hacés circuitos en el mismo lugar.

## Cómo abrirlo

**La forma más fácil:** doble clic en `PampaVFR.html`. Se abre en Chrome o Edge y no necesita internet
ni instalar nada.

**Si lo estás viendo desde el link de Claude:** en el menú principal tocá *Descargar a mi PC*. Baja ese
mismo `PampaVFR.html`.

**Como programa de Windows:** descomprimí `PampaVFR-Windows.zip` en una carpeta y abrí `PampaVFR.exe`.
La primera vez Windows puede decir "Windows protegió su PC", porque el programa no tiene firma digital
paga. Tocá *Más información* → *Ejecutar de todas formas*. Con F11 salís de pantalla completa.

**Qué computadora hace falta:** una placa de video dedicada va cómoda. Con una integrada, bajá la
calidad en *Opciones → Calidad gráfica*. El juego también baja solo la nitidez si nota que se traba.

## Tu primer vuelo

1. *Nuevo vuelo* → Cessna 152 → Morón a Ezeiza → *Desde el hangar* → *Ir al avión*.
2. Caminá con **W A S D** y mirá con el mouse. Acercate a cada punto naranja y apretá **E**. Hay cosas
   para encontrar: calzos puestos, agua en el combustible, aceite bajo.
3. Abrí el portón, enganchá la barra en la rueda de nariz y tirá del avión con **W** hasta la plataforma.
4. Quitá la barra y subí por la puerta izquierda.
5. Seguí la lista de la derecha. El círculo naranja marca el mando que sigue; con la **barra
   espaciadora** la vista va hasta ahí. Los mandos se tocan con el mouse.
6. **T** abre la radio. Pedí rodaje y seguí las flechas del piso hasta el punto de espera.
7. Prueba de motor, pedí despegue, **W** a fondo y a unos 50 nudos tirá suave con la **flecha abajo**.
8. **M** abre la carta. Si el viaje es largo, **J** te adelanta hasta cerca del destino.
9. Llamá al llegar, entrá por los marcos naranjas y aterrizá con las ruedas de atrás primero.

¿Te trabaste? **Mayús + Enter** hace que el instructor resuelva ese renglón de la lista. Con **O** toma
los mandos y vuela él, incluso el aterrizaje. Con **O** otra vez, te los devuelve.

## Teclas principales

| Tecla | Qué hace |
|---|---|
| Flechas | Volante: nariz y alabeo |
| W / S | Potencia |
| A / D | Pedales |
| F / R | Bajar / subir flaps |
| B / P | Frenos / freno de estacionamiento |
| Q / E | Compensador |
| H | Aire caliente al carburador |
| T / M | Radio / carta |
| C / V | Cambiar de cámara / volver a la cabina |
| 1 a 5 | Vistas rápidas de la cabina |
| N | Emergencias: qué hacer si se para el motor, pérdida o barrena |
| O / J | El instructor vuela / adelantar |
| + / − | Acelerar el tiempo en vuelo |
| Esc | Pausa |

También funciona con joystick: se elige en *Opciones*. Ahí mismo pasás de **Escuela** (el avión sostiene
la actitud y coordina los pedales) a **Realista** (todo directo).

## Leer antes de creerle

- **No sirve para volar de verdad.** Mandan el manual de ese avión, el AIP y tu instructor.
- Las listas siguen el orden y las velocidades publicadas para estos modelos en fuentes secundarias.
  No se cotejaron renglón por renglón contra el manual original de Cessna.
- La física se ajustó a los números del manual: carrera de despegue, ascenso, crucero, velocidad máxima
  y pérdida dan dentro de tolerancia (`npm run probar`).
- Las pistas, calles, ciudades, rutas y lagunas salen de datos reales. Los edificios bajos, los árboles
  y los lotes se generan por computadora con la densidad real de cada zona.
- La frecuencia 123.50 de Chivilcoy y Chascomús, y la numeración de algunas de sus pistas, son
  aproximadas: las fuentes no coinciden entre sí.
- En la vida real Ezeiza y Aeroparque tienen restricciones para vuelos de escuela. Acá se puede.

## Si algún día lo querés vender

- **Cessna** es una marca de Textron. Para venderlo con ese nombre hace falta su permiso; si no, hay que
  cambiarles el nombre a los aviones.
- El mapa viene de OpenStreetMap: hay que dejar visible el crédito que está en *Acerca de*.
- Todo lo demás (modelos 3D, texturas, sonidos, física) es propio y se genera por código.
- Conviene firmar el `.exe` para que Windows no muestre la advertencia.

## Para seguir desarrollándolo

Todo vive en esta carpeta y no comparte nada con el resto del repositorio: se puede mudar entera a otro.

```bash
npm install
npm run construir    # deja dist/PampaVFR.html
npm run ver          # lo mismo y lo sirve en http://localhost:8099
npm run probar       # física contra el manual y cuatro vuelos automáticos
npm run exe          # deja el programa de Windows en salida/
```

| Carpeta | Qué tiene |
|---|---|
| `src/fisica` | Modelo de vuelo, motor y atmósfera |
| `src/render` | Cielo, nubes volumétricas, terreno, agua, ciudad, aviones, cabina, partículas |
| `src/juego` | Listas, radio, rodaje, instructor, clima, puntaje, sonido |
| `src/ui` | Menús, carta e indicaciones en pantalla |
| `src/datos` | Fichas de los aviones, aeródromos y mapa ya procesado |
| `herramientas` | Cómo se armó el mapa a partir de los datos públicos |
| `escritorio` | Envoltura para Windows |

## Créditos

Mapa © OpenStreetMap contributors, vía Overture Maps Foundation (ODbL). Aeródromos: OurAirports (dominio
público). Motor gráfico: three.js (MIT). Letra: Barlow (OFL). Textos completos en `LICENCIAS.txt`.
