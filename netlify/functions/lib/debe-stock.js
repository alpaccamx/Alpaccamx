// "Le sigues debiendo" (notaCaja de un pedido): por cada renglón que anota Mae
// ("Mini set Japanese Cherry Blossom (regalo)", "1 lote de 10 geles") se busca
// solo a qué producto de Stock se refiere, para apartarlo sin que ella lo escoja.
// Si hay duda (ninguno o varios igual de parecidos) no se descuenta nada: es
// mejor avisarle que restar el producto equivocado.

const partesNota = (texto) => String(texto || "").split(";").map((x) => x.trim()).filter(Boolean);

const VACIAS = new Set("de del la las el los un una unos unas y con para en por the of a al su que le lo se mi mas surtido surtida victoria secret s vs bath body works bbw bodyworks original originales nuevo nueva pieza pza regalo gratis pendiente".split(" "));
// Distintas formas de decir lo mismo -> una sola palabra.
const IGUAL = { gel: "gel", gele: "gel", geles: "gel", pocketbac: "gel", spray: "spray", sprays: "spray", mist: "mist", mists: "mist", bruma: "mist", splash: "mist",
  crema: "crema", cremas: "crema", cream: "crema", locion: "locion", lociones: "locion", lotion: "locion", vela: "vela", velas: "vela", candle: "vela", jabon: "jabon", jabones: "jabon",
  set: "set", sets: "set", lote: "lote", lotes: "lote", mini: "mini", minis: "mini", cherries: "cherry", petal: "petals", pound: "pound", mystery: "mystere", whip: "whipped" };
const TIPOS = new Set(["gel", "spray", "mist", "crema", "locion", "vela", "jabon", "set", "cobija", "tote", "holder"]);

function palabras(s) {
  const t = String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  return new Set((t ? t.split(" ") : []).map((w) => IGUAL[w] || w).filter((w) => !VACIAS.has(w)));
}

/* Cuántas piezas: "2 mist X", "2x mist X". Sin número = 1. */
function cantidad(texto) {
  const m = String(texto).trim().match(/^(\d{1,2})\s*(?:x|×)?\s+(.*)$/i);
  return m ? { n: Math.max(1, Number(m[1])), resto: m[2] } : { n: 1, resto: String(texto).trim() };
}

/* rows: [{ sku, nombre, piezas }]. Regresa { sku, nombre, piezas, n } o { motivo }. */
function buscarEnStock(texto, rows) {
  const r = buscar(texto, rows);
  // Mae les dice "cremas" a las lociones de Victoria's Secret.
  if (r.sku || r.nombre || !/\bcremas?\b/i.test(texto)) return r;
  const l = buscar(texto.replace(/\bcremas?\b/i, "loción"), rows);
  return l.sku || l.nombre ? l : r;
}
function buscar(texto, rows) {
  let { n, resto } = cantidad(String(texto).replace(/\([^)]*\)/g, " "));
  // "10 geles", "20 sprays": se venden por lote de 10.
  if (n >= 10 && n % 10 === 0 && /^(gel|geles|sprays?)\b/i.test(resto) && palabras(resto).size === 1) { resto = `lote de 10 ${resto}`; n /= 10; }
  const q = palabras(resto);
  if (!q.size || [...q].every((w) => TIPOS.has(w) || w === "mini")) return { motivo: "no dice cuál producto es" };
  const cand = [];
  for (const r of rows) {
    const p = palabras(r.nombre);
    if ([...q].every((w) => p.has(w))) cand.push({ r, extra: p.size - q.size });
  }
  if (!cand.length) return { motivo: "no lo encontré en tu stock" };
  // Solo el aroma, sin decir si es mist, crema, set…: puede ser cualquiera.
  if (cand.length > 1 && ![...q].some((w) => TIPOS.has(w))) return { motivo: "hay varios parecidos: di si es mist, crema, set…" };
  cand.sort((a, b) => a.extra - b.extra);
  const mejores = cand.filter((c) => c.extra === cand[0].extra);
  // Empate: si solo uno tiene piezas, es ese.
  const conPiezas = mejores.filter((c) => c.r.piezas > 0);
  const unico = mejores.length === 1 ? mejores[0] : conPiezas.length === 1 ? conPiezas[0] : null;
  if (!unico) return { motivo: "hay varios parecidos en tu stock" };
  if (unico.r.piezas < n) return { motivo: unico.r.piezas ? `solo quedan ${unico.r.piezas} en tu stock` : "ya no queda en tu stock", sku: "", nombre: unico.r.nombre };
  return { sku: unico.r.sku, nombre: unico.r.nombre, piezas: unico.r.piezas, n };
}

/* Compara la nota de antes con la nueva: qué se aparta y qué regresa al stock.
   Lo que ya se palomeó (ya va en la caja) o de un pedido que ya salió no
   regresa. Regresa { nota, delta } (delta positivo = se resta). */
function planNota(order, texto, rows) {
  const antes = (order && order.notaCaja) || {};
  const apartadoAntes = antes.stock || {};
  const partes = [...new Set(partesNota(texto))];
  const listo = (antes.listo || []).filter((x) => partes.includes(x));
  const quedan = rows.map((r) => ({ ...r }));
  const delta = {};
  const mover = (sku, n) => { delta[sku] = (delta[sku] || 0) + n; const r = quedan.find((x) => x.sku === sku); if (r) r.piezas -= n; };
  for (const [t, s] of Object.entries(apartadoAntes)) {
    if (!partes.includes(t) && !(antes.listo || []).includes(t) && !order.trackingNumber) mover(s.sku, -s.n);
  }
  const stock = {}; const sinRestar = {};
  for (const t of partes) {
    if (apartadoAntes[t]) { stock[t] = apartadoAntes[t]; continue; }
    const r = buscarEnStock(t, quedan);
    if (r.sku) { stock[t] = { sku: r.sku, n: r.n, nombre: r.nombre }; mover(r.sku, r.n); } else sinRestar[t] = r.motivo;
  }
  Object.keys(delta).forEach((k) => { if (!delta[k]) delete delta[k]; });
  return { delta, nota: partes.length ? { texto: partes.join("; "), listo, stock, sinRestar, at: new Date().toISOString() } : null };
}

module.exports = { partesNota, buscarEnStock, planNota };
