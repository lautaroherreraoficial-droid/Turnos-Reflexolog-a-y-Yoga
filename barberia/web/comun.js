// Cositas que usan las dos paginas (clientes y panel).
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const plata = (n) => "$" + Number(n || 0).toLocaleString("es-AR");
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const partes = (f) => { const d = new Date(f + "T12:00:00Z"); return { dia: DIAS[d.getUTCDay()], corto: DIAS[d.getUTCDay()].slice(0, 3), n: d.getUTCDate(), mes: MESES[d.getUTCMonth()] }; };
export const fechaLarga = (f) => { const p = partes(f); return `${p.dia} ${p.n} de ${p.mes}`; };
export const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const linkWsp = (tel, texto) => `https://wa.me/549${tel}?text=${encodeURIComponent(texto)}`;
export const telLindo = (t) => (t && t.startsWith("11") ? `11 ${t.slice(2, 6)}-${t.slice(6)}` : t || "");

// El navegador puede tener bloqueado el guardado: en ese caso la pagina sigue andando sin recordar.
export const guardado = {
  leer(k, defecto) { try { return JSON.parse(localStorage.getItem(k)) ?? defecto; } catch { return defecto; } },
  poner(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin guardado */ } },
};

export async function pedir(url, datos) {
  let r;
  try {
    r = await fetch(url, datos === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
  } catch { throw new Error("No hay conexión. Revisá internet y probá de nuevo."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "El sistema está arrancando. Probá de nuevo en un minuto."), { status: r.status });
  return j;
}
