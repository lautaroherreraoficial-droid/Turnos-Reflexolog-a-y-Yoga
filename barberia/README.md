# Barbería: turnos para clientes y panel para el barbero

Son dos páginas que comparten los mismos datos, así que lo que pasa en una se ve en la otra:

- **`/`** es para los clientes: ven el local en 3D, eligen servicio, día y hora, y siguen su turno. No bajan nada ni crean cuenta.
- **`/panel`** es para el barbero, en el celu y en la compu a la vez: agenda, caja, clientes, stock, QR y ajustes.

## Publicarla (unos 10 minutos, se puede desde el celular)

1. Entrá a https://dashboard.render.com y creá una cuenta con tu GitHub.
2. Tocá **New** y después **Blueprint**. Elegí el repo `Turnos-Reflexolog-a-y-Yoga`.
3. En **Branch** elegí la rama donde está esta carpeta. En **Blueprint Path** escribí `barberia/render.yaml`.
   Es importante: si lo dejás como viene, publica el proyecto de reflexología.
4. Te pide **PANEL_CLAVE**: inventá una contraseña larga. Es la que va a usar el barbero.
5. Confirmá y esperá unos minutos. Render te da una dirección que termina en `.onrender.com`.

Los links quedan así:

- Barbero: `https://LA-DIRECCION.onrender.com/panel`
- Clientes: `https://LA-DIRECCION.onrender.com`

## Primer día del barbero

1. Entra a su link, pone la contraseña y la agrega a la pantalla de inicio (en iPhone: Compartir, "Agregar a inicio").
2. En **QR y ajustes** completa nombre, WhatsApp, precios y horarios.
3. Toca **Abrir turnos**. Hasta ese momento los clientes no pueden reservar.
4. Ahí mismo tiene el cartel con el QR, la versión para historias y el link para el perfil de Instagram.

## Lo que hay que saber del plan gratis

- La página "se duerme" si nadie entra por 15 minutos, y la primera visita después tarda cerca de un minuto.
- **La base de datos gratis de Render vence a los 30 días.** Alcanza para probar. Para seguir: pasarla a un plan pago en Render,
  o crear una base Postgres en otro servicio y poner su dirección en `DATABASE_URL`. Antes de cambiar, en **QR y ajustes**
  tocá **Guardar copia**, y después **Recuperar copia** en la nueva.
- Los recordatorios de WhatsApp salen con el mensaje ya escrito, pero los manda el barbero con un toque. No son automáticos.

## Para quien toca el código

```bash
cd barberia && npm install
PANEL_CLAVE=algo npm start     # http://localhost:3100 y /panel (sin base, guarda en datos/)
npm test                       # reglas de turnos, caja, stock y puntos
npm run demo                   # arma la version de prueba, sin servidor, en demo/salida/
```

- `nucleo.js`: todas las reglas. Corre igual en el servidor y en la versión de prueba.
- `servidor.js`: páginas, contraseña y API. `almacen.js`: Postgres, o un archivo local para probar.
- `web/`: las dos páginas. El estilo (sobrio, tipo iPhone, claro y oscuro) está todo en `web/estilo.css`. `web/local3d.js` es el local en 3D, sacado del "Mapa 3D Barbería Dumme".
