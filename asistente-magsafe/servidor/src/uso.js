// Cuanto cuesta cada pregunta. Sirve para controlar gastos y para el modelo de
// costos del negocio (cuanto cobrar de suscripcion). Los precios son en dolares
// y hay que revisarlos cada tanto en las paginas de precios de cada empresa.
const PRECIOS = {
  claude: { entrada: 4 / 1e6, salida: 20 / 1e6, cacheLeido: 0.2 / 1e6, cacheEscrito: 5 / 1e6 }, // Opus 5.5
  chatgpt: { entrada: 0.25 / 1e6, salida: 2 / 1e6, cacheLeido: 0.025 / 1e6, cacheEscrito: 0 },
  busquedaWeb: 10 / 1000, // por busqueda
  sttPorMinuto: 0.003,
  ttsPorMinuto: 0.015,
  caracteresPorMinutoHablado: 900,
};

export function costoEstimadoUSD(cerebro, uso, segundosEscuchados, caracteresHablados) {
  const p = PRECIOS[cerebro] || PRECIOS.claude;
  return (
    uso.entrada * p.entrada +
    uso.salida * p.salida +
    uso.cacheLeido * p.cacheLeido +
    uso.cacheEscrito * p.cacheEscrito +
    uso.busquedas * PRECIOS.busquedaWeb +
    (segundosEscuchados / 60) * PRECIOS.sttPorMinuto +
    (caracteresHablados / PRECIOS.caracteresPorMinutoHablado) * PRECIOS.ttsPorMinuto
  );
}

// Totales en memoria por dia y por aparato (se reinician con el servidor; para
// facturar en serio hace falta guardarlos en una base, ver README).
const totales = new Map();

export function registrarUso(idAparato, cerebro, uso, costo) {
  const dia = new Date().toISOString().slice(0, 10);
  const clave = `${dia} ${idAparato}`;
  const t = totales.get(clave) || { dia, aparato: idAparato, preguntas: 0, costoUSD: 0, tokensEntrada: 0, tokensSalida: 0, porCerebro: {} };
  t.preguntas++;
  t.costoUSD += costo;
  t.tokensEntrada += uso.entrada + uso.cacheLeido + uso.cacheEscrito;
  t.tokensSalida += uso.salida;
  t.porCerebro[cerebro] = (t.porCerebro[cerebro] || 0) + 1;
  totales.set(clave, t);
}

export function resumenDeUso() {
  return [...totales.values()].map((t) => ({ ...t, costoUSD: Number(t.costoUSD.toFixed(4)) }));
}
