// Pruebas de "editar_clienta" en admin-swm: Mae corrige el nombre o el
// WhatsApp de una clienta y el cambio llega a su cuenta y a todos sus
// paquetes, compras y envíos (de ahí salen los avisos). Sin red: las
// tiendas de datos se simulan antes de cargar la función.

const { test } = require("node:test");
const assert = require("node:assert/strict");

process.env.ADMIN_KEY = "clave-de-prueba";

const cuentas = new Map();
const registros = { paquete: [], compra: [], envio: [] };

const customerStore = require("../netlify/functions/lib/customer-store.js");
customerStore.getCustomerByEmail = async (email) => cuentas.get(email) || null;
customerStore.updateCustomerFields = async (email, patch) => {
  const c = cuentas.get(email);
  if (!c) return null;
  Object.assign(c, patch);
  return c;
};
const swmStore = require("../netlify/functions/lib/swm-store.js");
swmStore.listRecords = async (kind, { email } = {}) => (registros[kind] || []).filter((r) => !email || r.email === email);
swmStore.mutateRecord = async (kind, id, fn) => {
  const r = (registros[kind] || []).find((x) => x.id === id);
  return r ? fn(r) : null;
};

const { handler } = require("../netlify/functions/admin-swm.js");

const llamar = (body, key = "clave-de-prueba") =>
  handler({ httpMethod: "POST", headers: { "x-admin-key": key }, body: JSON.stringify(body), queryStringParameters: {} });

function reiniciar() {
  cuentas.clear();
  cuentas.set("vic@example.com", { email: "vic@example.com", name: "Victoria", phone: "7862273649" });
  registros.paquete = [
    { id: "p1", email: "vic@example.com", name: "Victoria", phone: "7862273649" },
    { id: "p2", email: "otra@example.com", name: "Otra", phone: "6560000000" },
  ];
  registros.compra = [{ id: "c1", email: "vic@example.com", name: "Victoria", phone: "7862273649" }];
  registros.envio = [{ id: "e1", email: "vic@example.com", name: "Victoria", phone: "7862273649", direccion: { telefono: "6561112233" } }];
}

test("sin clave de admin: 401", async () => {
  reiniciar();
  const res = await llamar({ accion: "editar_clienta", email: "vic@example.com", phone: "7861257501" }, "mala");
  assert.equal(res.statusCode, 401);
});

test("cambia el teléfono en la cuenta y en todos sus registros, sin tocar los de otras clientas ni la dirección de envío", async () => {
  reiniciar();
  const res = await llamar({ accion: "editar_clienta", email: "vic@example.com", phone: "+52 786 125 7501" });
  assert.equal(res.statusCode, 200);
  assert.equal(JSON.parse(res.body).actualizados, 3);
  assert.equal(cuentas.get("vic@example.com").phone, "7861257501");
  for (const r of [registros.paquete[0], registros.compra[0], registros.envio[0]]) assert.equal(r.phone, "7861257501");
  assert.equal(registros.paquete[1].phone, "6560000000");
  assert.equal(registros.envio[0].direccion.telefono, "6561112233");
});

test("teléfono que no es de 10 dígitos: 400 y no cambia nada", async () => {
  reiniciar();
  const res = await llamar({ accion: "editar_clienta", email: "vic@example.com", phone: "12345" });
  assert.equal(res.statusCode, 400);
  assert.equal(cuentas.get("vic@example.com").phone, "7862273649");
});

test("también cambia el nombre", async () => {
  reiniciar();
  const res = await llamar({ accion: "editar_clienta", email: "vic@example.com", name: "Victoria Bujok" });
  assert.equal(res.statusCode, 200);
  assert.equal(cuentas.get("vic@example.com").name, "Victoria Bujok");
  assert.equal(registros.compra[0].name, "Victoria Bujok");
});

test("correo que no existe: 404", async () => {
  reiniciar();
  const res = await llamar({ accion: "editar_clienta", email: "nadie@example.com", phone: "7861257501" });
  assert.equal(res.statusCode, 404);
});
