// Registro de cada guía que se genera desde el admin (una por caja), para
// "Envíos del día": saber qué guías salieron hoy y bajar sus etiquetas en
// un solo PDF. Store "guias-log", llave "<AAAA-MM-DD>/<guía>" con la fecha
// de Ciudad Juárez.

const { getStore } = require("@netlify/blobs");
const { blobsClientOptions } = require("./blob-store.js");

const store = () => getStore({ name: "guias-log", consistency: "strong", ...blobsClientOptions() });

// Fecha (AAAA-MM-DD) en Ciudad Juárez.
function fechaJuarez(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Ciudad_Juarez", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

const limpiaGuia = (g) => String(g || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);

async function logGuia({ guia, provider, paqueteria, labelUrl, kg, quien, ref, skydropxId }) {
  if (/\s/.test(String(guia || "").trim())) return; // "Revisa el número de guía en tu panel…"
  const g = limpiaGuia(guia);
  if (!g) return;
  const at = new Date().toISOString();
  await store().setJSON(`${fechaJuarez()}/${g}`, {
    guia: g, provider: provider || "", paqueteria: String(paqueteria || "").slice(0, 60),
    labelUrl: /^https:\/\//.test(labelUrl || "") ? labelUrl : "",
    kg: Number(kg) || 0, quien: String(quien || "").slice(0, 40), ref: String(ref || "").slice(0, 60), at,
    ...(skydropxId ? { skydropxId: String(skydropxId).slice(0, 80) } : {}),
  });
}

async function guiasDelDia(fecha) {
  const s = store();
  const { blobs } = await s.list({ prefix: `${fecha}/` });
  const out = await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" }).catch(() => null)));
  return out.filter(Boolean).sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

// Una guía del registro, del día que sea (para las que se piden a mano).
async function buscarGuia(guia) {
  const g = limpiaGuia(guia);
  if (!g) return null;
  const s = store();
  const { blobs } = await s.list();
  const b = blobs.find((x) => x.key.endsWith(`/${g}`));
  return b ? s.get(b.key, { type: "json" }).catch(() => null) : null;
}

module.exports = { logGuia, guiasDelDia, buscarGuia, fechaJuarez, limpiaGuia };
