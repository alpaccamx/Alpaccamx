// "Le sigues debiendo": lo que Mae anota se aparta solo de su Stock. Sin red.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
process.env.ADMIN_KEY = "admin-clave-de-prueba-0123456789abcdef";
const S = () => [
  ["GEL10", "Geles antibacteriales PocketBac · Lote de 10 surtido", 21], ["GEL100", "Geles antibacteriales PocketBac · Lote de 100 surtido", 0],
  ["JCB-SET", "Mini set de regalo Japanese Cherry Blossom", 7], ["JCB-MIST", "Body Mist Bath & Body Works (#Japanese Cherry Blossom)", 17],
  ["JCB-MINI", "Mini mist Bath & Body Works 75 ml · Japanese Cherry Blossom", 10], ["JCB-CR", "Crema corporal Ultimate Hydration Bath & Body Works (#Japanese Cherry Blossom)", 4],
  ["LS", "Body Mist Victoria’s Secret (#Love Spell)", 6], ["LSB", "Body Mist Victoria’s Secret (#Love Spell Bubbly Shimmer)", 2],
  ["ROSE", "Loción Victoria’s Secret (#Rosè Silk)", 2], ["CH", "Body Mist Bath & Body Works (#Champagne Toast)", 0],
].map(([sku, nombre, piezas]) => ({ sku, nombre, piezas }));
let db; let hoja; let ok = true;
const blob = require("../netlify/functions/lib/blob-store.js");
blob.listOrders = async () => JSON.parse(JSON.stringify(Object.values(db)));
blob.updateOrderFields = async (id, f) => { db[id] = { ...db[id], ...f }; return JSON.parse(JSON.stringify(db[id])); };
const gs = require("../netlify/functions/lib/google-sheets.js");
gs.listStockProducts = async () => (ok ? { ok: true, products: JSON.parse(JSON.stringify(hoja)) } : { ok: false });
gs.applySheetStockDelta = async (d) => { for (const [k, n] of Object.entries(d)) hoja.find((x) => x.sku === k).piezas -= n; };
const { handler } = require("../netlify/functions/admin-link-orders.js");
const { buscarEnStock } = require("../netlify/functions/lib/debe-stock.js");
const pone = async (b) => { const r = await handler({ httpMethod: "POST", headers: { "x-admin-key": process.env.ADMIN_KEY }, body: JSON.stringify({ orderId: "a", ...b }) }); return { code: r.statusCode, ...JSON.parse(r.body) }; };
const q = (k) => hoja.find((x) => x.sku === k).piezas;
beforeEach(() => { ok = true; hoja = S(); db = { a: { id: "a", status: "paid" } }; });

test("encuentra el producto que dice la nota", () => {
  for (const [t, sku, n] of [["Mini set Japanese Cherry Blossom (regalo)", "JCB-SET", 1], ["1 lote de 10 geles", "GEL10", 1], ["20 geles", "GEL10", 2], ["mist Japanese Cherry Blossom", "JCB-MIST", 1],
    ["mini mist japanese cherry blossom", "JCB-MINI", 1], ["1 mist Love Spell", "LS", 1], ["1 mist Love Spell Bubbly Shimmer de Victoria's Secret", "LSB", 1], ["2 cremas rose silk", "ROSE", 2]]) {
    const r = buscarEnStock(t, S()); assert.equal(r.sku, sku, t); assert.equal(r.n, n, t);
  }
});
test("con duda no resta nada y dice por qué", () => {
  for (const t of ["1 mist", "3 geles", "japanese cherry blossom", "Reebok negra", "mist champagne toast", "9 mist love spell"]) { const r = buscarEnStock(t, S()); assert.ok(!r.sku, t); assert.ok(r.motivo, t); }
});
test("anotar resta, volver a guardar no resta doble y quitar regresa", async () => {
  await pone({ notaCaja: "Mini set Japanese Cherry Blossom; 1 lote de 10 geles" });
  assert.deepEqual([q("JCB-SET"), q("GEL10")], [6, 20]);
  await pone({ notaCaja: "Mini set Japanese Cherry Blossom; 1 lote de 10 geles; 1 mist love spell" });
  assert.deepEqual([q("JCB-SET"), q("GEL10"), q("LS")], [6, 20, 5]);
  await pone({ notaCaja: "1 mist love spell" });
  assert.deepEqual([q("JCB-SET"), q("GEL10"), q("LS")], [7, 21, 5]);
  await pone({ notaCaja: "" });
  assert.equal(q("LS"), 6); assert.equal(db.a.notaCaja, null);
});
test("lo palomeado o de un pedido que ya salió no regresa al stock", async () => {
  await pone({ notaCaja: "1 mist love spell; 1 lote de 10 geles" });
  await pone({ notaCajaListo: ["1 mist love spell"] });
  await pone({ notaCaja: "1 lote de 10 geles" }); assert.equal(q("LS"), 5);
  db.a.trackingNumber = "X"; await pone({ notaCaja: "" }); assert.equal(q("GEL10"), 20);
});
test("dos renglones del mismo producto no pasan de lo que hay; sin hoja no guarda", async () => {
  await pone({ notaCaja: "2 mist love spell bubbly shimmer; 1 mist love spell bubbly" });
  assert.equal(q("LSB"), 0); assert.match(db.a.notaCaja.sinRestar["1 mist love spell bubbly"], /ya no queda/);
  ok = false; assert.equal((await pone({ notaCaja: "" })).code, 502); assert.ok(db.a.notaCaja);
});
