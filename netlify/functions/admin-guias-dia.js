// "Envíos del día" del admin: las guías que salieron hoy y sus etiquetas
// juntas en un solo PDF para imprimirlas de una vez.
//
// Requiere el header "x-admin-key".
// GET  ?fecha=AAAA-MM-DD            -> { fecha, guias: [...] } (del registro guias-log)
// POST { fecha?, guias?: ["..."], tamano: "letter" | "thermal" }
//      -> PDF (base64) con las etiquetas de las guías del registro de ese día
//         más las que mande el admin (guías hechas antes de que existiera el
//         registro). Las de Envíos Perros se bajan con su API; las de
//         Skydropx, con la liga de etiqueta que se guardó al hacerlas.

// @cantoo/pdf-lib (misma API que pdf-lib) sí descifra: las etiquetas
// térmicas de Envíos Perros vienen cifradas y con pdf-lib salían en blanco.
const { PDFDocument } = require("@cantoo/pdf-lib");
const { checkAdminKey } = require("./lib/admin-auth.js");
const enviosPerros = require("./lib/enviosperros.js");
const { guiasDelDia, buscarGuia, fechaJuarez, limpiaGuia } = require("./lib/guias-log.js");
const skydropx = require("./lib/skydropx.js");

const MAX = 40;

function json(statusCode, body) {
  return { statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) };
}

async function bajarEtiqueta(g, tamano) {
  // Skydropx a veces no da la liga al hacer la guía: se busca después.
  if (!g.labelUrl && g.provider === "skydropx") {
    const info = g.skydropxId ? await skydropx.getShipment(g.skydropxId).catch(() => null) : null;
    const hallado = info && info.labelUrl ? info : await skydropx.labelPorGuia(g.guia).catch(() => null);
    if (hallado && hallado.labelUrl) g = { ...g, labelUrl: hallado.labelUrl };
    else throw new Error("Skydropx no dio su etiqueta: bájala de tu panel de Skydropx");
  }
  if (g.labelUrl) {
    const res = await fetch(g.labelUrl);
    if (!res.ok) throw new Error(`no se pudo bajar (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }
  if (g.provider && g.provider !== "enviosperros") throw new Error("no tiene liga de etiqueta");
  const d = await enviosPerros.downloadLabel(g.guia, tamano);
  if (!d || !d.document) throw new Error("Envíos Perros no regresó la etiqueta");
  return Buffer.from(d.document, "base64");
}

exports.handler = async (event) => {
  const auth = checkAdminKey(event);
  if (!auth.configured) return json(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  if (!auth.valid) return json(401, { error: "Clave de administrador incorrecta." });

  const q = event.queryStringParameters || {};
  if (event.httpMethod === "GET") {
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(q.fecha || "") ? q.fecha : fechaJuarez();
    return json(200, { fecha, guias: await guiasDelDia(fecha) });
  }
  if (event.httpMethod !== "POST") return json(405, { error: "Method Not Allowed" });

  let body;
  try { body = JSON.parse(event.body || "{}"); } catch (e) { return json(400, { error: "Datos inválidos." }); }
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(body.fecha || "") ? body.fecha : fechaJuarez();
  const tamano = body.tamano === "thermal" ? "thermal" : "letter";

  const lista = [];
  const vistas = new Set();
  const agrega = (g) => { const k = limpiaGuia(g.guia); if (!k || vistas.has(k)) return; vistas.add(k); lista.push({ ...g, guia: k }); };
  (await guiasDelDia(fecha)).forEach(agrega);
  // Las que se piden a mano: si están en el registro (de otro día), con sus datos (paquetería, liga).
  const aMano = (Array.isArray(body.guias) ? body.guias : []).map((x) => (typeof x === "string" ? x : x && x.guia)).filter(Boolean);
  for (const x of aMano) agrega((await buscarGuia(x).catch(() => null)) || { guia: x });
  if (!lista.length) return json(404, { error: "No hay guías de ese día." });
  if (lista.length > MAX) lista.length = MAX;

  const resultados = await Promise.all(lista.map(async (g) => {
    try { return { g, pdf: await bajarEtiqueta(g, tamano) }; } catch (err) { return { g, error: err.message || "no se pudo bajar" }; }
  }));

  const doc = await PDFDocument.create();
  const fallas = [];
  for (const r of resultados) {
    if (!r.pdf) { fallas.push({ guia: r.g.guia, error: r.error }); continue; }
    try {
      const src = await PDFDocument.load(r.pdf, { ignoreEncryption: true, password: "" });
      const pages = await doc.copyPages(src, src.getPageIndices());
      pages.forEach((p) => doc.addPage(p));
    } catch (err) {
      fallas.push({ guia: r.g.guia, error: "la etiqueta no es un PDF válido" });
    }
  }
  if (!doc.getPageCount()) return json(502, { error: "No se pudo bajar ninguna etiqueta.", fallas });
  const bytes = await doc.save();
  return json(200, { fecha, tamano, pdf: Buffer.from(bytes).toString("base64"), incluidas: lista.length - fallas.length, fallas });
};
