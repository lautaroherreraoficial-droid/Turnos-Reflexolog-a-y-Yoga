// Junta la version de prueba en demo/salida/ (paginas sueltas, sin servidor).
// Uso: node armar-demo.js https://link-donde-se-va-a-publicar
import fs from "fs/promises";
const link = (process.argv[2] || "http://localhost:3200/index.html") + "#turnos";
await fs.rm("demo/salida", { recursive: true, force: true });
await fs.mkdir("demo/salida/vendor", { recursive: true });
for (const f of ["comun.js", "cliente.js", "panel.js", "local3d.js", "estilo.css", "icono-180.png", "vendor/qrcode.mjs"]) await fs.copyFile("web/" + f, "demo/salida/" + f);
await fs.copyFile("nucleo.js", "demo/salida/nucleo.js");
await fs.copyFile("demo/index.html", "demo/salida/index.html");
await fs.writeFile("demo/salida/demo.js", (await fs.readFile("demo/demo.js", "utf8")).replace("__LINK__", link));
console.log("Listo en demo/salida, con el QR a " + link);
