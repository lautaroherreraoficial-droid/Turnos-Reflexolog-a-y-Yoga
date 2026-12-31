// Donde se guardan los datos. Con DATABASE_URL va a Postgres (lo que se usa publicado).
// Sin eso, a un archivo local, que sirve solo para probar en la compu.
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";
import { estadoInicial } from "./nucleo.js";

function enPostgres(url) {
  const pool = new pg.Pool({ connectionString: url, max: 4 });
  pool.on("error", (err) => console.error("Postgres:", err.message));
  const lista = pool.query("CREATE TABLE IF NOT EXISTS barberia (id int PRIMARY KEY, version bigint NOT NULL, estado jsonb NOT NULL)")
    .then(() => pool.query("INSERT INTO barberia VALUES (1, 1, $1) ON CONFLICT (id) DO NOTHING", [estadoInicial()]));
  lista.catch(() => {});
  return {
    async version() { await lista; return Number((await pool.query("SELECT version FROM barberia WHERE id = 1")).rows[0].version); },
    async leer() {
      await lista;
      const { rows } = await pool.query("SELECT version, estado FROM barberia WHERE id = 1");
      return { version: Number(rows[0].version), estado: rows[0].estado };
    },
    // FOR UPDATE hace que los cambios pasen de a uno: dos clientes no pueden quedarse con el mismo horario.
    async cambiar(fn) {
      await lista;
      const con = await pool.connect();
      try {
        await con.query("BEGIN");
        const { rows } = await con.query("SELECT version, estado FROM barberia WHERE id = 1 FOR UPDATE");
        const estado = rows[0].estado, version = Number(rows[0].version) + 1;
        const resultado = fn(estado);
        await con.query("UPDATE barberia SET version = $1, estado = $2 WHERE id = 1", [version, estado]);
        await con.query("COMMIT");
        return { resultado, version, estado };
      } catch (err) {
        await con.query("ROLLBACK").catch(() => {});
        throw err;
      } finally { con.release(); }
    },
  };
}

function enArchivo() {
  const archivo = path.join(path.dirname(fileURLToPath(import.meta.url)), "datos", "barberia.json");
  let cola = Promise.resolve();
  const leer = async () => {
    try { return JSON.parse(await fs.readFile(archivo, "utf8")); }
    catch (err) { if (err.code === "ENOENT") return { version: 1, estado: estadoInicial() }; throw err; }
  };
  return {
    leer,
    version: async () => (await leer()).version,
    cambiar(fn) {
      const tarea = cola.then(async () => {
        const { version, estado } = await leer();
        const resultado = fn(estado), nuevo = { version: version + 1, estado };
        await fs.mkdir(path.dirname(archivo), { recursive: true });
        await fs.writeFile(archivo + ".tmp", JSON.stringify(nuevo));
        await fs.rename(archivo + ".tmp", archivo);
        return { resultado, ...nuevo };
      });
      cola = tarea.catch(() => {});
      return tarea;
    },
  };
}

export function crearAlmacen() {
  if (process.env.DATABASE_URL) return enPostgres(process.env.DATABASE_URL);
  if (process.env.RENDER) throw new Error("Falta DATABASE_URL: sin base de datos se perderian los turnos en cada reinicio.");
  console.log("Sin DATABASE_URL: guardo en barberia/datos/barberia.json (solo para probar).");
  return enArchivo();
}
