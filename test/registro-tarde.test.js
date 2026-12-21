// Cargo de $80 cuando la clienta registra su guía DESPUÉS de que el paquete
// llegó a la dirección americana (admin-swm: recibir_paquete y registro_tarde).
// Sin red ni Netlify Blobs.

const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.ADMIN_KEY = "admin-clave-de-prueba-0123456789abcdef";

const swmStore = require("../netlify/functions/lib/swm-store.js");
let db = {};
swmStore.getRecord = async (kind, id) => (db[kind] && db[kind][id] ? JSON.parse(JSON.stringify(db[kind][id])) : null);
swmStore.mutateRecord = async (kind, id, fn) => {
  const cur = db[kind] && db[kind][id];
  if (!cur) return null;
  const out = fn(JSON.parse(JSON.stringify(cur)));
  if (!out) return cur;
  db[kind][id] = out;
  return out;
};
const swmCore = require("../netlify/functions/lib/swm-core.js");
let avisos = 0;
let refrescados = [];
swmCore.avisar = async () => { avisos++; };
swmCore.refrescarConsolidacion = async (id) => { refrescados.push(id); };
const handler = require("../netlify/functions/admin-swm.js").handler;
const post = (body) => handler({ httpMethod: "POST", headers: { "x-admin-key": process.env.ADMIN_KEY }, body: JSON.stringify(body) });

const REGISTRO = "2026-12-20T18:00:00.000Z";
const pkg = (extra) => ({ id: "p1", folio: "P-0088", origen: "propio", status: "registrado", email: "v@x.com", createdAt: REGISTRO, history: [], ...extra });

beforeEach(() => {
  avisos = 0; refrescados = [];
  db = {
    paquete: { p1: pkg() },
    envio: {
      e1: { id: "e1", folio: "E-0001", status: "solicitado", email: "v@x.com", paqueteIds: ["p1"] },
      e2: { id: "e2", folio: "E-0002", status: "pagado", email: "v@x.com", paqueteIds: ["p1"], pago: { status: "pagado" } },
    },
  };
});

test("registró antes de que llegara: no se cobra y se guarda la hora de llegada", async () => {
  const llegoAt = "2026-12-21T01:00:00.000Z";
  const res = await post({ accion: "recibir_paquete", id: "p1", kg: 2, enUSA: true, llegoAt, cobrarTarde: false });
  assert.equal(res.statusCode, 200);
  const p = db.paquete.p1;
  assert.equal(p.status, "recibido");
  assert.equal(p.llegoDireccionAt, llegoAt);
  assert.equal(p.receivedAt, llegoAt);
  assert.equal(p.registroTarde, false);
  assert.equal(p.cargoSinRegistro, undefined);
});

test("registró después de que llegó: se cobran $80", async () => {
  const llegoAt = "2026-12-19T20:00:00.000Z";
  const res = await post({ accion: "recibir_paquete", id: "p1", kg: 2, enUSA: true, llegoAt, cobrarTarde: true });
  assert.equal(res.statusCode, 200);
  assert.equal(db.paquete.p1.registroTarde, true);
  assert.equal(db.paquete.p1.cargoSinRegistro, 80);
});

test("si no dice si cobrar, se decide solo por las horas", async () => {
  await post({ accion: "recibir_paquete", id: "p1", kg: 2, enUSA: true, llegoAt: "2026-12-19T20:00:00.000Z" });
  assert.equal(db.paquete.p1.cargoSinRegistro, 80);
});

test("Mae puede perdonar el cargo aunque haya sido tarde", async () => {
  await post({ accion: "recibir_paquete", id: "p1", kg: 2, enUSA: true, llegoAt: "2026-12-19T20:00:00.000Z", cobrarTarde: false });
  assert.equal(db.paquete.p1.registroTarde, true);
  assert.equal(db.paquete.p1.cargoSinRegistro, undefined);
});

test("una hora de llegada en el futuro se toma como ahora", async () => {
  const antes = Date.now();
  await post({ accion: "recibir_paquete", id: "p1", kg: 2, enUSA: true, llegoAt: "2099-01-01T00:00:00.000Z" });
  assert.ok(Date.parse(db.paquete.p1.llegoDireccionAt) <= Date.now());
  assert.ok(Date.parse(db.paquete.p1.llegoDireccionAt) >= antes - 1000);
});

test("las compras de Mae nunca llevan el cargo", async () => {
  db.paquete.p1 = pkg({ origen: "compra" });
  await post({ accion: "recibir_paquete", id: "p1", kg: 2, enUSA: true, llegoAt: "2026-12-19T20:00:00.000Z", cobrarTarde: true });
  assert.equal(db.paquete.p1.cargoSinRegistro, undefined);
});

test("deshacer 'llegó' quita la hora de llegada y el cargo", async () => {
  await post({ accion: "recibir_paquete", id: "p1", kg: 2, enUSA: true, llegoAt: "2026-12-19T20:00:00.000Z", cobrarTarde: true });
  await post({ accion: "deshacer_recibido", id: "p1" });
  assert.equal(db.paquete.p1.status, "registrado");
  assert.equal(db.paquete.p1.cargoSinRegistro, undefined);
  assert.equal(db.paquete.p1.llegoDireccionAt, undefined);
});

test("registro_tarde: corrige la hora después, pone el cargo y refresca su envío", async () => {
  db.paquete.p1 = pkg({ status: "en_envio", envioId: "e1", receivedAt: "2026-12-21T17:00:00.000Z" });
  const res = await post({ accion: "registro_tarde", id: "p1", llegoAt: "2026-12-19T20:00:00.000Z", cobrar: true });
  assert.equal(res.statusCode, 200);
  assert.equal(db.paquete.p1.cargoSinRegistro, 80);
  assert.equal(db.paquete.p1.receivedAt, "2026-12-19T20:00:00.000Z");
  assert.deepEqual(refrescados, ["e1"]);
});

test("registro_tarde: no se cambia si su envío ya está pagado", async () => {
  db.paquete.p1 = pkg({ status: "en_envio", envioId: "e2" });
  const res = await post({ accion: "registro_tarde", id: "p1", llegoAt: "2026-12-19T20:00:00.000Z", cobrar: true });
  assert.equal(res.statusCode, 409);
  assert.equal(db.paquete.p1.cargoSinRegistro, undefined);
});
