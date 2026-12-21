const test = require("node:test");
const assert = require("node:assert");
const { revisarLlegadas, evaluarLlegada, porRevisar } = require("../netlify/functions/lib/swm-arrival.js");
const { detallesDeRastreo } = require("../netlify/functions/lib/shippo.js");

const base = (o = {}) => ({ id: "p1", folio: "P-1", name: "Ana", status: "registrado", rastreo: "1Z999", paqueteria: "UPS", origen: "cliente",
  history: [{ at: "2026-12-20T18:00:00.000Z", status: "registrado" }], createdAt: "2026-12-20T18:00:00.000Z", ...o });

function mocks(paquetes, det) {
  const avisos = [];
  return {
    avisos,
    deps: {
      listRecords: async () => paquetes,
      mutateRecord: async (k, id, fn) => { const i = paquetes.findIndex((x) => x.id === id); paquetes[i] = fn({ ...paquetes[i] }); return paquetes[i]; },
      getTrackingDetails: async () => det,
      avisarMae: async (t) => { avisos.push(t); },
    },
  };
}

test("detallesDeRastreo toma la última entrega del historial", () => {
  const d = detallesDeRastreo({ tracking_status: { status: "DELIVERED", status_date: "2026-12-19T20:00:00Z" }, tracking_history: [{ status: "TRANSIT", status_date: "2026-12-18T10:00:00Z" }, { status: "DELIVERED", status_date: "2026-12-19T20:00:00Z" }] });
  assert.deepStrictEqual(d, { status: "DELIVERED", deliveredAt: "2026-12-19T20:00:00Z" });
  assert.strictEqual(detallesDeRastreo({ tracking_status: { status: "TRANSIT" } }).deliveredAt, null);
});

test("registró DESPUÉS de que llegó: guarda la hora, pone el cargo de $80 y avisa a Mae", async () => {
  const paquetes = [base()];
  const m = mocks(paquetes, { status: "DELIVERED", deliveredAt: "2026-12-19T10:00:00Z" });
  const r = await revisarLlegadas(m.deps);
  assert.deepStrictEqual(r, { revisados: 1, llegaron: 1, cobrados: 1 });
  assert.strictEqual(paquetes[0].llegoDireccionAt, "2026-12-19T10:00:00.000Z");
  assert.strictEqual(paquetes[0].cargoSinRegistro, 80);
  assert.strictEqual(paquetes[0].registroTardio, true);
  assert.strictEqual(paquetes[0].registroTardioAuto, true);
  assert.strictEqual(m.avisos.length, 1);
  assert.strictEqual(porRevisar(paquetes[0]), false); // no se vuelve a revisar
});

test("registró ANTES de que llegó: guarda la hora y no cobra", async () => {
  const paquetes = [base()];
  const m = mocks(paquetes, { status: "DELIVERED", deliveredAt: "2026-12-22T10:00:00Z" });
  const r = await revisarLlegadas(m.deps);
  assert.deepStrictEqual(r, { revisados: 1, llegaron: 1, cobrados: 0 });
  assert.strictEqual(paquetes[0].cargoSinRegistro, undefined);
  assert.strictEqual(m.avisos.length, 0);
});

test("dentro de la tolerancia de 60 min no se cobra", () => {
  const ev = evaluarLlegada(base(), "2026-12-20T17:30:00Z"); // lo registró 30 min después
  assert.strictEqual(ev.tarde, false);
  assert.strictEqual(evaluarLlegada(base(), "2026-12-20T16:30:00Z").tarde, true); // 90 min
});

test("si todavía no se entrega, o la paquetería no es compatible, no se toca", async () => {
  const p1 = [base()];
  assert.deepStrictEqual(await revisarLlegadas(mocks(p1, { status: "TRANSIT", deliveredAt: null }).deps), { revisados: 1, llegaron: 0, cobrados: 0 });
  assert.strictEqual(p1[0].llegoDireccionAt, undefined);
  assert.strictEqual(porRevisar(base({ paqueteria: "Amazon" })), false);
  assert.strictEqual(porRevisar(base({ status: "recibido" })), false);
  assert.strictEqual(porRevisar(base({ llegoDireccionAt: "2026-12-19T00:00:00Z" })), false); // Mae ya puso la hora
  assert.strictEqual(porRevisar(base({ origen: "compra" })), false);
});
