import test from "node:test";
import assert from "node:assert/strict";
import { accion, estadoInicial, horariosLibres, normalizarTel, publico, vistaPanel } from "../nucleo.js";

const H = { fecha: "2027-01-04", hora: "09:00" }; // lunes
const listo = () => { const e = estadoInicial(); accion(e, "ajustes.guardar", { nombre: "X", abierto: true }, H); return e; };
const res = (hora, tel = "11 5555 1234", servicioId = "corte") => ({ servicioId, fecha: H.fecha, hora, nombre: "Ana", tel });

test("celulares en cualquier formato", () => {
  for (const t of ["1155551234", "+54 9 11 5555-1234", "011 15 5555 1234", "15 5555 1234", "5555-1234", "5491155551234"]) assert.equal(normalizarTel(t), "1155551234", t);
  assert.equal(normalizarTel("0220 15 555 1234"), "2205551234");
  assert.equal(normalizarTel("123"), null);
});
test("cerrado no toma turnos", () => assert.throws(() => publico(estadoInicial(), "reservar", res("10:00"), H)));
test("no se pisan los turnos", () => {
  const e = listo();
  publico(e, "reservar", res("11:00", undefined, "corte-barba"), H);
  assert.throws(() => publico(e, "reservar", res("11:30", "1155550000"), H), { status: 409 });
  assert.ok(!horariosLibres(e, H.fecha, 60, { ahora: H }).includes("10:30"));
  assert.ok(horariosLibres(e, H.fecha, 30, { ahora: H }).includes("10:30"));
  assert.throws(() => accion(e, "turno.crear", { nombre: "B", servicioId: "corte", fecha: H.fecha, hora: "11:45" }, H), { status: 409 });
});
test("maximo 2 por celular y token obligatorio", () => {
  const e = listo(), t = publico(e, "reservar", res("10:00"), H);
  publico(e, "reservar", res("12:00"), H);
  assert.throws(() => publico(e, "reservar", res("14:00"), H));
  assert.throws(() => publico(e, "cancelar", { id: t.id, token: "otro" }, H), { status: 404 });
  assert.equal(publico(e, "cancelar", t, H).estado, "cancelado");
  assert.ok(!JSON.stringify(vistaPanel(e, H)).includes(t.token));
});
test("cobrar y anular dejan todo como estaba", () => {
  const e = listo();
  accion(e, "producto.guardar", { nombre: "Gaseosa", precio: 2000, stock: 5, minimo: 1 }, H);
  const t = publico(e, "reservar", res("10:00"), H), p = e.productos[0], c = e.clientes["1155551234"];
  accion(e, "cobrar", { turnoId: t.id, monto: 17000, medio: "QR", items: [{ id: p.id, cant: 2 }] }, H);
  assert.deepEqual([p.stock, c.puntos, c.visitas, e.turnos[0].estado], [3, 10, 1, "hecho"]);
  assert.throws(() => accion(e, "cobrar", { turnoId: t.id, monto: 1, medio: "QR" }, H), { status: 409 });
  accion(e, "movimiento.anular", { id: e.movimientos[0].id }, H);
  assert.deepEqual([p.stock, c.puntos, c.visitas, c.ultima, e.turnos[0].estado, e.movimientos.length], [5, 0, 0, null, "reservado", 0]);
});
test("premio con puntos", () => {
  const e = listo(), t = publico(e, "reservar", res("10:00"), H);
  assert.throws(() => accion(e, "cobrar", { turnoId: t.id, monto: 0, medio: "Efectivo", canje: true }, H));
  e.clientes["1155551234"].puntos = 100;
  accion(e, "cobrar", { turnoId: t.id, monto: 0, medio: "Efectivo", canje: true }, H);
  assert.equal(e.clientes["1155551234"].puntos, 0);
});
