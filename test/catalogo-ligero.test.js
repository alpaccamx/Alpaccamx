// alpacca.mx/catalogo.csv: si Google tarda o falla, se manda la última copia.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert");
const fila = (i) => ["SKU" + i, "Producto " + i, "desc", "100", "5", i === 7 ? "OCULTO" : "SI"];
const tabla = [["SKU", "Nombre", "Descripcion", "Precio", "Costo MXN", "Disponible"], ...Array.from({ length: 60 }, (_, i) => fila(i))];
let copia, sets, google;
require.cache[require.resolve("@netlify/blobs")] = { id: "b", loaded: true, exports: { getStore: () => ({
  getWithMetadata: async () => copia, set: async (k, data, { metadata }) => { sets++; copia = { data, metadata }; },
}) } };
const src = require("../netlify/functions/lib/catalog-source.js");
src.loadCatalog = () => google();
const { handler } = require("../netlify/functions/catalog-light.js");
beforeEach(() => { copia = null; sets = 0; });

test("Google contesta rápido: catálogo nuevo, sin costos ni ocultos, y guarda copia", async () => {
  google = async () => ({ table: tabla });
  const r = await handler();
  assert.equal(r.statusCode, 200);
  assert.doesNotMatch(r.body, /Costo|desc|SKU7,/);
  assert.equal(sets, 1);
  await handler();
  assert.equal(sets, 1); // no la vuelve a escribir si no cambió
});
test("Google tarda: manda la copia sin esperar", async () => {
  copia = { data: "SKU\nCOPIA", metadata: { at: Date.now() - 1000 } };
  google = () => new Promise((r) => setTimeout(r, 6000, { table: tabla }).unref());
  const t = Date.now();
  const r = await handler();
  assert.match(r.body, /COPIA/);
  assert.ok(Date.now() - t < 3000);
});
test("Google falla: manda la copia; sin copia, 502", async () => {
  google = async () => { throw new Error("500"); };
  copia = { data: "SKU\nCOPIA", metadata: { at: Date.now() } };
  assert.match((await handler()).body, /COPIA/);
  copia = null;
  assert.equal((await handler()).statusCode, 502);
});
test("copia de hace 3 días o catálogo casi vacío: no se usan", async () => {
  google = async () => ({ table: tabla.slice(0, 3) });
  copia = { data: "SKU\nVIEJA", metadata: { at: Date.now() - 72 * 36e5 } };
  assert.equal((await handler()).statusCode, 502);
  assert.equal(sets, 0);
});
test("copia de hace 2 horas: se le da más tiempo a Google y gana el catálogo nuevo", async () => {
  copia = { data: "SKU\nCOPIA", metadata: { at: Date.now() - 2 * 36e5 } };
  google = () => new Promise((r) => setTimeout(r, 2600, { table: tabla }));
  assert.match((await handler()).body, /SKU12/);
});
