// Registrar un paquete con el número de pedido (sin guía) y ponerla después:
// si llega sin guía se cobra el mismo cargo de $80 que un paquete sin registrar.
process.env.ADMIN_KEY = process.env.ADMIN_KEY || "prueba";
const { test, beforeEach } = require("node:test");
const assert = require("node:assert");

let db;
let avisos;
const store = require("../netlify/functions/lib/swm-store.js");
Object.assign(store, {
  getRecord: async (k, id) => (db[k][id] ? structuredClone(db[k][id]) : null),
  saveRecord: async (k, r) => { db[k][r.id] = structuredClone(r); return r; },
  listRecords: async (k, f = {}) => Object.values(db[k]).filter((r) => !f.email || r.email === f.email).map((r) => structuredClone(r)),
  mutateRecord: async (k, id, fn) => { if (!db[k][id]) return null; const r = fn(structuredClone(db[k][id])); if (r) db[k][id] = r; return db[k][id]; },
  nextFolio: async () => `P-${Object.keys(db.paquete).length + 1}`,
  saveFile: async () => {},
  casilleroDe: async () => "ALP-ANA L",
});
const core = require("../netlify/functions/lib/swm-core.js");
core.avisar = async (r, asunto, html) => { avisos.push(html); };
core.envioAutomatico = async () => null;
core.tiposDeCambio = async () => ({ USD: 20, MXN: 1 });
require("../netlify/functions/lib/customer-auth.js").verifyCustomerToken = () => "ana@x.com";
require("../netlify/functions/lib/customer-store.js").getCustomerByEmail = async () => ({ email: "ana@x.com", name: "Ana López", phone: "6561112233", direcciones: [{ calle: "Uno 1", cp: "32000" }] });
require("../netlify/functions/lib/rate-limit.js").checkRateLimit = async () => ({ allowed: true });
const cliente = require("../netlify/functions/swm-client.js").handler;
const admin = require("../netlify/functions/admin-swm.js").handler;

const llamar = async (h, body, headers = {}) => { const r = await h({ httpMethod: "POST", headers, body: JSON.stringify(body) }); return { code: r.statusCode, ...JSON.parse(r.body) }; };
const ana = (body) => llamar(cliente, body);
const mae = (body) => llamar(admin, body, { "x-admin-key": process.env.ADMIN_KEY });
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const base = { accion: "registrar_paquete", tienda: "Bath & Body Works", valorTotal: 50, moneda: "USD", cobro: "peso", aceptaRestricciones: true, facturas: [{ filename: "a.png", contentType: "image/png", dataBase64: PNG }] };
const sinGuia = { ...base, sinGuia: true, pedidoTienda: "00474328279806" };
const recibir = (id) => mae({ accion: "recibir_paquete", id, kg: 1, alto: 1, ancho: 1, largo: 1, enUSA: true });

beforeEach(() => { db = { paquete: {}, compra: {}, envio: {} }; avisos = []; });

test("sin guía y sin decir que no la tiene: no deja registrar", async () => {
  assert.equal((await ana({ ...base, paqueteria: "UPS" })).code, 400);
});

test("sin guía pide el número de pedido y la tienda, y no repite el pedido", async () => {
  assert.equal((await ana({ ...sinGuia, pedidoTienda: "" })).code, 400);
  assert.equal((await ana({ ...sinGuia, tienda: "" })).code, 400);
  const r = await ana(sinGuia);
  assert.equal(r.code, 200);
  assert.equal(r.paquete.sinGuia, true);
  assert.equal(r.paquete.pedidoTienda, "00474328279806");
  assert.equal((await ana(sinGuia)).code, 409);
});

test("llega sin guía: se cobran $80 y se le dice en el aviso", async () => {
  const { paquete } = await ana(sinGuia);
  const r = await recibir(paquete.id);
  assert.equal(r.paquete.cargoSinRegistro, 80);
  assert.match(avisos[0], /sin que le pusieras tu número de guía/);
  const d = await mae({ accion: "deshacer_recibido", id: paquete.id });
  assert.equal(d.paquete.cargoSinRegistro, undefined);
});

test("puso la guía antes de que llegara: no se cobra", async () => {
  const { paquete } = await ana(sinGuia);
  assert.equal((await ana({ accion: "agregar_rastreo", id: paquete.id, rastreo: "1Z999AA10123456785" })).code, 409);
  const g = await ana({ accion: "cambiar_rastreo", id: paquete.id, rastreo: "1Z999AA10123456784", paqueteria: "UPS" });
  assert.equal(g.code, 200);
  assert.equal(g.paquete.sinGuia, undefined);
  assert.ok(g.paquete.guiaAt);
  const r = await recibir(paquete.id);
  assert.equal(r.paquete.cargoSinRegistro, undefined);
  assert.doesNotMatch(avisos[0], /número de guía/);
});

test("puso la guía después de que llegó: la revisión automática sí cobra", async () => {
  const { evaluarLlegada } = require("../netlify/functions/lib/swm-arrival.js");
  const p = { createdAt: "2026-12-01T00:00:00Z", history: [{ at: "2026-12-01T00:00:00Z", status: "registrado" }], guiaAt: "2026-12-10T00:00:00Z" };
  assert.equal(evaluarLlegada(p, "2026-12-08T00:00:00Z").tarde, true);
  assert.equal(evaluarLlegada(p, "2026-12-12T00:00:00Z").tarde, false);
});

test("si Mae decidió no cobrar, al recibirlo no se cobra", async () => {
  const { paquete } = await ana(sinGuia);
  await mae({ accion: "llegada_registro", id: paquete.id, llegoAt: "", cobrar: false });
  assert.equal((await recibir(paquete.id)).paquete.cargoSinRegistro, undefined);
});

test("puede editar sus datos aunque todavía no tenga la guía", async () => {
  const { paquete } = await ana(sinGuia);
  const r = await ana({ accion: "editar_paquete", id: paquete.id, tienda: "BBW", valorTotal: 60, moneda: "USD" });
  assert.equal(r.code, 200);
  assert.equal(r.paquete.sinGuia, true);
});

test("con guía desde el principio todo sigue igual", async () => {
  const r = await ana({ ...base, paqueteria: "UPS", rastreo: "1Z999AA10123456784" });
  assert.equal(r.code, 200);
  assert.equal(r.paquete.sinGuia, undefined);
  assert.equal((await recibir(r.paquete.id)).paquete.cargoSinRegistro, undefined);
});
