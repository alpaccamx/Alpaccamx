// Embalaje extra y seguro adicional del checkout (lib/pricing.js extrasCargos).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { extrasCargos } = require("../netlify/functions/lib/pricing.js");

test("sin casillas no se cobra nada", () => {
  const e = extrasCargos(undefined, { subtotalBase: 1000, tarjetaPct: 6, useTarjeta: true });
  assert.equal(e.embalajeMXN + e.seguroMXN, 0);
});

test("embalaje extra: $50 (transferencia) y $53 con tarjeta", () => {
  assert.equal(extrasCargos({ embalaje: true }, { subtotalBase: 1000 }).embalajeMXN, 50);
  assert.equal(extrasCargos({ embalaje: true }, { subtotalBase: 1000, tarjetaPct: 6, useTarjeta: true }).embalajeMXN, 53);
});

test("seguro: 10% del costo del pedido + $50, redondeado hacia arriba", () => {
  assert.equal(extrasCargos({ seguro: true }, { subtotalBase: 1000 }).seguroMXN, 150);
  assert.equal(extrasCargos({ seguro: true }, { subtotalBase: 1234 }).seguroMXN, 174); // 123.4 -> 124 + 50
  // tarjeta: 150 * 1.06 = 159
  assert.equal(extrasCargos({ seguro: true }, { subtotalBase: 1000, tarjetaPct: 6, useTarjeta: true }).seguroMXN, 159);
});

test("solo cuenta cuando la casilla viene en true", () => {
  const e = extrasCargos({ embalaje: "true", seguro: 1 }, { subtotalBase: 500 });
  assert.equal(e.embalajeMXN + e.seguroMXN, 0);
});
