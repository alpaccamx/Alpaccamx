// Versión ligera del catálogo para la tienda (alpacca.mx/catalogo.csv, ver
// netlify.toml): el mismo CSV del Sheet, pero sin las columnas que la
// tienda no usa al cargar (Descripcion, que se pide aparte al abrir la
// ficha de un producto) ni las del costo (Precio USD, Costo MXN). Se sirve
// desde alpacca.mx y se guarda un minuto en la CDN de Netlify, así carga
// más rápido que pedirlo directo a Google en cada visita.
//
// Google a veces tarda de 5 a 30 segundos en contestar, y la CDN queda vacía
// después de publicar o si nadie entra en un rato. Por eso se guarda la
// última copia buena en Blobs ("catalogo-copia"): si Google no contesta en
// ESPERA_MS se manda esa copia. El precio que vale es siempre el que revisa
// el servidor al hacer el pedido.

const crypto = require("crypto");
const { getStore } = require("@netlify/blobs");
const { loadCatalog } = require("./lib/catalog-source.js");
const { blobsClientOptions } = require("./lib/blob-store.js");

const DROP = new Set(["descripcion", "descripción", "precio usd", "costo mxn"]);
const ESPERA_MS = 2000;
// Más vieja que esto ya no se usa: mejor esperar a Google.
const COPIA_MAX_MS = 48 * 60 * 60 * 1000;
// Si la copia ya tiene más de una hora, se le da más tiempo a Google para
// que no se quede enseñando precios viejos cuando siempre contesta lento.
const COPIA_FRESCA_MS = 60 * 60 * 1000;
const ESPERA_EXTRA_MS = 6000;
const COPIA = "ligero.csv";

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function aligerar(table) {
  const header = (table[0] || []).map((h) => h.trim());
  const keep = header.map((h, i) => (DROP.has(h.toLowerCase()) ? -1 : i)).filter((i) => i >= 0);
  // "OCULTO" en Disponible: ya no existe en ABW, no se manda a la tienda.
  const iDisp = header.findIndex((h) => h.toLowerCase() === "disponible");
  const rows = table.filter((r, n) => n === 0 || iDisp < 0 || String(r[iDisp] || "").trim().toUpperCase() !== "OCULTO");
  return rows.map((r) => keep.map((i) => csvCell(r[i])).join(",")).join("\n");
}

const store = () => getStore({ name: "catalogo-copia", ...blobsClientOptions() });
const responder = (body, cdn) => ({
  statusCode: 200,
  headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Netlify-CDN-Cache-Control": cdn,
  },
  body,
});

async function leerCopia() {
  try {
    const r = await store().getWithMetadata(COPIA, { type: "text" });
    const edad = Date.now() - (Number(r && r.metadata && r.metadata.at) || 0);
    return !r || !r.data || edad > COPIA_MAX_MS ? null : { body: r.data, edad };
  } catch (err) {
    console.error("catalog-light: sin copia", err.message);
    return null;
  }
}

/* Guarda la copia si cambió, o cada media hora (para que su fecha diga
   cuándo fue la última vez que Google contestó). */
let guardada = { hash: "", at: 0 };
async function guardarCopia(body) {
  const hash = crypto.createHash("sha1").update(body).digest("hex");
  if (guardada.hash === hash && Date.now() - guardada.at < 30 * 60 * 1000) return;
  try {
    const at = Date.now();
    await store().set(COPIA, body, { metadata: { at, hash } });
    guardada = { hash, at };
  } catch (err) {
    console.error("catalog-light: no se guardó la copia", err.message);
  }
}

// Lo que conteste la promesa, o null si falla o se tarda más de ms.
async function aTiempo(promesa, ms) {
  let reloj;
  const tarda = new Promise((r) => { reloj = setTimeout(r, ms, null); });
  const v = await Promise.race([promesa.catch(() => null), tarda]);
  clearTimeout(reloj);
  return v;
}

exports.handler = async () => {
  const google = loadCatalog({ maxAgeMs: 30 * 1000 }).then(({ table }) => {
    // Un catálogo casi vacío es una falla del Sheet, no un catálogo.
    if (table.length < 50) throw new Error(`solo ${table.length} renglones`);
    return aligerar(table);
  });
  google.catch(() => {}); // si gana la copia, que su error no tumbe la función
  let rapido = await aTiempo(google, ESPERA_MS);
  if (rapido === null) {
    const copia = await leerCopia();
    if (copia && copia.edad > COPIA_FRESCA_MS) rapido = await aTiempo(google, ESPERA_EXTRA_MS);
    // Poco tiempo en la CDN, para volver a intentar con Google pronto.
    if (copia && rapido === null) return responder(copia.body, "public, durable, s-maxage=20, stale-while-revalidate=1800");
  }
  try {
    const body = rapido === null ? await google : rapido;
    await guardarCopia(body);
    return responder(body, "public, durable, s-maxage=60, stale-while-revalidate=1800");
  } catch (err) {
    console.error("catalog-light: no se pudo leer el catálogo", err);
    return { statusCode: 502, headers: { "Cache-Control": "no-store" }, body: "" };
  }
};
