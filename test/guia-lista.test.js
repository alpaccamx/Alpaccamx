// Guía por adelantado ("Guía lista · falta empacar"): se paga la guía, pero el
// pedido no se marca enviado hasta que sale la caja. Todo simulado, sin red.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
process.env.ADMIN_KEY = "admin-clave-de-prueba-0123456789abcdef";

let db = {}; let avisos = []; let etiquetas = 0;
const blob = require("../netlify/functions/lib/blob-store.js");
blob.getOrder = async (id) => (db[id] ? JSON.parse(JSON.stringify(db[id])) : null);
blob.listOrders = async () => JSON.parse(JSON.stringify(Object.values(db)));
blob.updateOrderFields = async (id, f) => { db[id] = { ...db[id], ...f }; return JSON.parse(JSON.stringify(db[id])); };
require("../netlify/functions/lib/email.js").sendEmail = async (m) => { avisos.push(m.subject); };
const wa = require("../netlify/functions/lib/whatsapp.js");
wa.notifyCustomerTemplate = async (n, d) => { avisos.push(d.texto); return { ok: true }; };
wa.notifyCustomerOrderShipped = async () => { avisos.push("EN CAMINO"); return true; };
require("../netlify/functions/lib/customer-store.js").getCustomerByPhone = async () => null;
require("../netlify/functions/lib/guias-log.js").logGuia = async () => {};
require("../netlify/functions/lib/enviosperros.js").createLabel = async () => ({ trackingNumber: `GUIA${++etiquetas}` });
const generar = require("../netlify/functions/admin-generate-guide.js").handler;
const lista = require("../netlify/functions/admin-guia-lista.js").handler;

const call = async (h, b) => { const r = await h({ httpMethod: "POST", headers: { "x-admin-key": process.env.ADMIN_KEY }, body: JSON.stringify(b) }); return { code: r.statusCode, ...JSON.parse(r.body) }; };
const guia = { weight: 5, provider: "enviosperros", courier: "Estafeta", service: "Económica", dims: { largo: 40, ancho: 30, alto: 20 }, destination: { name: "Ana", phone: "6561234567", street: "Calle", exteriorNumber: "1", neighborhood: "Centro", zipCode: "06000" } };
const ped = (id, x = {}) => ({ id, status: "paid", grandTotal: 500, montoPagado: 500, customerEmail: "a@b.mx", customer: { name: "Ana", phone: "6561234567" }, items: [{ nombre: "Mist", qty: 1, enStock: true }], createdAt: "2026-12-20T00:00:00Z", ...x });
beforeEach(() => { db = { a: ped("a"), b: ped("b", { envioJunto: "g" }), c: ped("c", { envioJunto: "g" }) }; avisos = []; etiquetas = 0; });

test("solo la guía: no se marca enviado ni avisa que va en camino", async () => {
  const r = await call(generar, { orderId: "a", soloGuia: true, ...guia });
  assert.equal(r.code, 200);
  assert.equal(db.a.guiaLista.guia, "GUIA1");
  assert.equal(db.a.trackingNumber, undefined);
  assert.equal(db.a.shippedAt, undefined);
  assert.deepEqual(avisos, []);
});
test("con avisar: dice que se está empacando, no que ya salió", async () => {
  const r = await call(generar, { orderId: "a", soloGuia: true, avisar: true, ...guia });
  assert.equal(r.avisado, true);
  assert.match(avisos[0], /GUIA1/); assert.match(avisos[0], /empacando/);
  assert.ok(!avisos.some((x) => /EN CAMINO|ya va en camino/.test(x)));
  assert.ok(db.a.guiaLista.avisadoAt);
});
test("no se paga una segunda guía, tampoco desde un pedido ligado", async () => {
  await call(generar, { orderId: "b", soloGuia: true, ...guia });
  assert.equal(db.c.guiaLista.guia, "GUIA1");
  assert.equal((await call(generar, { orderId: "b", ...guia })).code, 409);
  assert.equal((await call(generar, { orderId: "c", ...guia })).code, 409);
  assert.equal(etiquetas, 1);
});
test("ya la mandé: se marcan enviados todos los de la caja con un solo aviso", async () => {
  await call(generar, { orderId: "b", soloGuia: true, ...guia });
  const r = await call(lista, { orderId: "b", accion: "salio" });
  assert.equal(r.code, 200);
  assert.equal(db.b.trackingNumber, "GUIA1"); assert.equal(db.b.carrier, "Estafeta Económica");
  assert.equal(db.c.trackingNumber, "GUIA1"); assert.equal(db.c.stage, "enviado");
  assert.equal(avisos.filter((x) => x === "EN CAMINO").length, 1);
  assert.equal((await call(lista, { orderId: "b", accion: "salio" })).code, 409);
});
test("debe envío: al salir se retiene la guía y no se le avisa antes", async () => {
  db.a.grandTotal = 600;
  await call(generar, { orderId: "a", soloGuia: true, avisar: true, ...guia });
  assert.deepEqual(avisos, []);
  assert.equal((await call(lista, { orderId: "a", accion: "avisar" })).code, 409);
  const r = await call(lista, { orderId: "a", accion: "salio" });
  assert.equal(r.guiaRetenida, true); assert.equal(db.a.guiaRetenida, true);
  assert.ok(!avisos.includes("EN CAMINO"));
});
test("quitar: regresa a por enviar y ya deja hacer otra", async () => {
  await call(generar, { orderId: "b", soloGuia: true, ...guia });
  await call(lista, { orderId: "b", accion: "quitar", motivo: "caja más grande" });
  assert.equal(db.b.guiaLista, null); assert.equal(db.c.guiaLista, null);
  assert.equal(db.b.guiasQuitadas[0].guia, "GUIA1");
  assert.equal((await call(generar, { orderId: "b", ...guia })).code, 200);
});
test("no aplica: sin pagar, entrega personal, de Corea sin llegar o ya enviado", async () => {
  for (const x of [{ status: "pending" }, { customer: { entregaPersonal: true } }, { items: [{ enStock: false }] }, { trackingNumber: "X" }, { cajaEnvioId: "e" }]) {
    db.a = ped("a", x);
    assert.equal((await call(generar, { orderId: "a", soloGuia: true, ...guia })).code, 409, JSON.stringify(x));
  }
  assert.equal(etiquetas, 0);
});
