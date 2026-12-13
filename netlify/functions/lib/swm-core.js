// Lógica compartida de Shop with Mae: cálculo del cobro de un envío,
// preferencia de Mercado Pago, aplicar un pago y correos a la clienta.
// La usan swm-client.js (clienta), admin-swm.js (Mae) y mp-webhook.js.

const { randomUUID } = require("crypto");
const { getRecord, mutateRecord, listRecords, nextFolio, saveRecord } = require("./swm-store.js");
const { crucePorPeso, crucePorComision, consolidacionPorPeso, LEALTAD_CADA, LEALTAD_PCT, REFERIDO_MXN } = require("./swm-pricing.js");
const { getCoupon, saveCoupon, listCoupons, normCode } = require("./coupons.js");
const { sendEmail, baseEmailHTML, formatPriceMXN } = require("./email.js");
const { loadPricingData } = require("./pricing.js");
const { notifyCustomerSwm } = require("./whatsapp.js");
const { getCustomerByEmail } = require("./customer-store.js");
const { listOrders, updateOrderFields } = require("./blob-store.js");

const MP_API = "https://api.mercadopago.com";
const ALMACENAJE_DIAS = 15;
/* Antes eran 30 días. A los paquetes que ya estaban en México cuando
   cambió se les respetan los 30 que se les prometieron. */
const ALMACENAJE_ANTES = { dias: 30, hasta: "2026-11-08T07:00:00.000Z" };
const diasAlmacenaje = (enMexicoAt) => (enMexicoAt && String(enMexicoAt) < ALMACENAJE_ANTES.hasta ? ALMACENAJE_ANTES.dias : ALMACENAJE_DIAS);
const TOLERANCIA_MXN = 1;

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/* Pesos por 1 unidad de cada moneda (de Config: "Tipo de cambio" para el
   dólar y "Pesos por 1 won/euro/yen/yuan" para las demás). */
async function tiposDeCambio() {
  try {
    const data = await loadPricingData();
    const st = (data && data.state && data.state.settings) || {};
    return { MXN: 1, USD: st.exchangeRate || 0, KRW: st.krwRate || 0, EUR: st.eurRate || 0, JPY: st.jpyRate || 0, CNY: st.cnyRate || 0 };
  } catch (err) {
    console.error("swm: no se pudo leer el tipo de cambio", err);
    return { MXN: 1 };
  }
}

async function tipoDeCambio() {
  return (await tiposDeCambio()).USD || 0;
}

/* Cruce de un paquete: por peso con la tabla, o 15% de su valor declarado
   (con tax) convertido a pesos con el tipo de cambio de su moneda. Los
   paquetes de antes solo traen valorUSD. Si el cruce ya se pagó con la
   compra (Mae compró, por comisión), es 0. */
function valorEnPesos(p, rates) {
  if (Number(p.valorTotal) > 0 && p.moneda) return Number(p.valorTotal) * (rates[p.moneda] || 0);
  return (Number(p.valorUSD) || 0) * (rates.USD || 0);
}

function crucePaquete(p, rates) {
  if (p.crucePagado) return 0;
  if (p.cobro === "comision") return Math.max(0, crucePorComision(valorEnPesos(p, rates)) - (Number(p.cruceYaPagado) || 0));
  if (p.cobro === "auto") {
    // "Lo que le salga más barato" (lo de ahora): por peso o el 15% de su valor.
    const opciones = [p.cobrable ? crucePorPeso(p.cobrable) : null, valorEnPesos(p, rates) > 0 ? crucePorComision(valorEnPesos(p, rates)) : null].filter((x) => x != null);
    return opciones.length ? Math.min(...opciones) : 0;
  }
  return crucePorPeso(p.cobrable || 0);
}

/* Cruce del 15% pagado por adelantado: si la clienta eligió "comision", el
   paquete trae su propio cobro (cotizacion + pago) desde que lo registra y,
   al final, en el envío solo se cobra la guía. Se recalcula si cambia el
   valor; si ya lo pagó o cambia a "por peso", no se toca / se quita. */
function ponerCruceAnticipado(p, rates) {
  if (p.crucePagado || (p.pago && ["pagado", "revision"].includes(p.pago.status))) return p;
  if (p.cobro !== "comision") {
    if (p.pago && p.pago.status === "pendiente") { delete p.cotizacion; delete p.pago; }
    return p;
  }
  // cruceYaPagado: lo que ya pagó antes de que se corrigiera el valor; solo se cobra la diferencia.
  const monto = Math.ceil(crucePorComision(valorEnPesos(p, rates || {}))) - Math.round(Number(p.cruceYaPagado) || 0);
  if (!(monto > 0)) return p;
  p.cotizacion = { cruce: monto, total: monto, at: new Date().toISOString() };
  p.pago = { status: "pendiente", monto, ...(p.cruceYaPagado ? { diferencia: true } : {}) };
  return p;
}

/* ¿Tiene algo por pagar? compra/envío: cotizado; paquete: su cruce anticipado. */
function porPagar(kind, r) {
  if (!r || !r.cotizacion || (r.pago && r.pago.status === "pagado")) return false;
  if (kind === "paquete") return !r.crucePagado && !!r.pago && r.status !== "cancelado";
  return r.status === "cotizado";
}

/* Cobro sugerido de un envío (Mae solo pone el envío nacional; puede
   cambiar cruce y consolidación si quiere). */
async function cotizacionSugerida(paquetes, consolidar) {
  const rates = await tiposDeCambio();
  const rate = rates.USD || 0;
  const cruce = paquetes.reduce((t, p) => t + crucePaquete(p, rates), 0);
  const kg = paquetes.reduce((t, p) => t + (p.cobrable || 0), 0);
  const consolidacion = consolidar && paquetes.length > 1 ? consolidacionPorPeso(kg) : 0;
  // Paquetes que llegaron sin que la clienta registrara su guía.
  const sinRegistro = paquetes.reduce((t, p) => t + (Number(p.cargoSinRegistro) || 0), 0);
  // Servicios extra pedidos (revisión con fotos, separar paquete).
  const extras = paquetes.reduce((t, p) => t + (p.cargos || []).reduce((s, c) => s + (Number(c.monto) || 0), 0), 0);
  return { cruce: Math.ceil(cruce), consolidacion, sinRegistro, extras, kg, rate };
}

/* Pedidos de la tienda y apartados del Sephora Sale que Mae metió en la caja
   de este envío (todavía sin salir). */
async function otrosEnCaja(envioId) {
  if (!envioId) return 0;
  let n = 0;
  try { n += (await listOrders()).filter((o) => o.cajaEnvioId === envioId && o.status === "paid" && !o.trackingNumber).length; } catch (err) { console.error("otrosEnCaja pedidos:", err.message); }
  try {
    const { listApartados } = require("./preventa-store.js");
    n += (await listApartados()).filter((a) => a.cajaEnvioId === envioId && a.status === "liquidado").length;
  } catch (err) { console.error("otrosEnCaja apartados:", err.message); }
  return n;
}

/* Consolidación sugerida de un envío: también se cobra cuando un paquete de
   la dirección americana se junta con pedidos de la tienda o apartados
   ($100 por cada 12 kg de la caja). */
async function consolidacionDeEnvio(envio, paquetes, sug) {
  if (sug.consolidacion > 0 || !paquetes.length) return sug.consolidacion;
  return paquetes.length + (await otrosEnCaja(envio && envio.id)) > 1 ? consolidacionPorPeso(sug.kg) : 0;
}

/* Vuelve a calcular la consolidación sugerida de un envío que todavía no se
   cotiza (al meter o sacar pedidos/apartados de su caja). */
async function refrescarConsolidacion(envioId) {
  try {
    const envio = await getRecord("envio", String(envioId || ""));
    if (!envio || !["solicitado", "en_mexico"].includes(envio.status)) return;
    const paquetes = (await Promise.all((envio.paqueteIds || []).map((x) => getRecord("paquete", x)))).filter(Boolean);
    const sug = await cotizacionSugerida(paquetes, envio.consolidar);
    const consolidacion = await consolidacionDeEnvio(envio, paquetes, sug);
    await mutateRecord("envio", envio.id, (e) => {
      e.sugerido = { ...(e.sugerido || {}), cruce: sug.cruce, consolidacion, sinRegistro: sug.sinRegistro || 0, extras: sug.extras || 0, kg: sug.kg };
      return e;
    });
  } catch (err) { console.error("refrescarConsolidacion:", err.message); }
}

const escHTML = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

/* Cotiza un envío y le avisa a la clienta. Lo vacío usa lo sugerido.
   opts: { envio (MXN), cruce?, consolidacion?, sinRegistro?, extras?, premioLealtad?, notaClienta?, kgCaja? }
   kgCaja = peso total de la(s) caja(s) que salen: con él se calcula la consolidación.
   Regresa { envio } o { error, status }. La usan "Mandar cotización" y
   "Generar guía" (que cotiza sola con el precio de la paquetería). */
async function cotizarEnvio(id, b = {}) {
  const envio0 = await getRecord("envio", id);
  if (!envio0) return { error: "No existe ese envío.", status: 404 };
  const paquetes = (await Promise.all((envio0.paqueteIds || []).map((x) => getRecord("paquete", x)))).filter(Boolean);
  const sug = await cotizacionSugerida(paquetes, envio0.consolidar);
  sug.consolidacion = await consolidacionDeEnvio(envio0, paquetes, sug);
  const num = (v) => (isFinite(Number(v)) ? Number(v) : 0);
  const val = (v, d) => (v === "" || v == null ? d : round2(num(v)));
  const envioMX = round2(num(b.envio));
  // Cruce con descuento por lealtad (si le toca y Mae lo marcó).
  let premioLealtad = !!envio0.premioLealtad;
  if (b.premioLealtad && !premioLealtad) {
    const suyos = (await listRecords("envio")).filter((e) => e.email === envio0.email);
    if (!lealtadDe(suyos).disponibles) return { error: "Esta clienta no tiene descuento de lealtad disponible.", status: 409 };
    premioLealtad = true;
  } else if (b.premioLealtad === false) premioLealtad = false;
  const cruceLleno = val(b.cruce, sug.cruce);
  const cruce = premioLealtad ? round2(cruceLleno * (100 - LEALTAD_PCT) / 100) : cruceLleno;
  // La consolidación se cobra por el peso de la caja que sale (lo que marca la
  // guía), no por lo que sumaban los paquetes al registrarlos.
  const kgCaja = Number(b.kgCaja) > 0 ? Number(b.kgCaja) : 0;
  const consolidacion = b.consolidacion !== "" && b.consolidacion != null ? val(b.consolidacion, sug.consolidacion)
    : kgCaja && sug.consolidacion > 0 ? consolidacionPorPeso(kgCaja) : sug.consolidacion;
  const sinRegistro = val(b.sinRegistro, sug.sinRegistro || 0);
  const extras = val(b.extras, sug.extras || 0);
  const at = new Date().toISOString();
  const rec = await mutateRecord("envio", id, (e) => {
    e.sugerido = { cruce: sug.cruce, consolidacion: sug.consolidacion, sinRegistro: sug.sinRegistro || 0, extras: sug.extras || 0, kg: sug.kg };
    e.cotizacion = { cruce, consolidacion, sinRegistro, extras, envio: envioMX, total: round2(cruce + consolidacion + sinRegistro + extras + envioMX), at, ...(premioLealtad ? { premioLealtad: true, lealtadPct: LEALTAD_PCT, cruceSinDescuento: cruceLleno } : {}) };
    e.premioLealtad = premioLealtad;
    if (kgCaja) e.kgCaja = kgCaja;
    if (b.notaClienta != null) e.notaClienta = String(b.notaClienta).slice(0, 1000);
    // Guía hecha por fuera (anotada a mano): sale sola en cuanto pague.
    const guia = String(b.guia ?? "").trim().slice(0, 80);
    if (guia) { e.guia = guia; e.paqueteria = String(b.paqueteria ?? "").trim().slice(0, 40) || "Estafeta"; }
    if (e.cotizacion.total > 0) {
      e.pago = { status: "pendiente", monto: e.cotizacion.total };
      e.status = "cotizado";
    } else {
      // Nada que cobrar (ej. ya pagó su cruce y se lo entregan en Juárez).
      e.pago = { status: "pagado", monto: 0, metodo: "sin_costo", paidAt: at };
      e.status = "pagado";
    }
    e.history = [...(e.history || []), { at, status: e.status }];
    e.updatedAt = at;
    return e;
  });
  const c = rec.cotizacion;
  // avisar:false → Mae le manda el cobro ella misma (no sale correo ni WhatsApp).
  if (b.avisar === false && c.total > 0) return { envio: rec };
  if (!(c.total > 0)) {
    if (rec.guia) return { envio: await despacharConGuia(rec) };
    await avisar(rec, `tu envío ${rec.folio} está listo`, `<h2 style="margin:0 0 8px;font-size:20px;">Tu envío está listo</h2><p style="font-size:14px;">No tienes nada que pagar: tu cruce ya estaba pagado.${rec.notaClienta ? ` ${escHTML(rec.notaClienta)}` : ""}</p>`);
    return { envio: rec };
  }
  await avisar(rec, `tu envío ${rec.folio} está listo para pagar`, `
    <h2 style="margin:0 0 8px;font-size:20px;">Tu envío a México está listo</h2>
    <p style="font-size:14px;">${c.cruce ? `Cruce a México: <b>${formatPriceMXN(c.cruce)}</b>${c.premioLealtad ? ` (${c.lealtadPct}% de descuento por tu lealtad 🎁)` : ""}<br>` : ""}${c.consolidacion ? `Consolidación: <b>${formatPriceMXN(c.consolidacion)}</b><br>` : ""}${c.sinRegistro ? `Paquete(s) sin registrar: <b>${formatPriceMXN(c.sinRegistro)}</b><br>` : ""}${c.extras ? `Servicios extra (revisión / separar): <b>${formatPriceMXN(c.extras)}</b><br>` : ""}${c.envio ? `Envío a tu casa${rec.paqueteria ? ` (${escHTML(rec.paqueteria)})` : ""}: <b>${formatPriceMXN(c.envio)}</b><br>` : ""}Total a pagar: <b>${formatPriceMXN(c.total)}</b></p>
    ${rec.notaClienta ? `<p style="font-size:14px;background:#fdf2f6;border-radius:10px;padding:10px 12px;">${escHTML(rec.notaClienta)}</p>` : ""}
    <p style="font-size:14px;">Págalo con tarjeta o transferencia desde tu casillero${rec.guia ? " y en cuanto se acredite te mando tu guía" : " y lo preparo"}.</p>`);
  return { envio: rec };
}

/* Envío automático: en cuanto un paquete está listo en México, se arma (o se
   le suma) su envío a casa con la dirección principal de su cuenta, sin que
   la clienta tenga que pedirlo. Mae solo hace la guía y le cobra.
   Regresa el envío o null (si falta su dirección o el paquete tiene algo
   pendiente: datos, corrección o separación). */
async function envioAutomatico(paqueteId) {
  const p = await getRecord("paquete", paqueteId);
  if (!p || !p.email || p.status !== "recibido" || !p.enMexicoAt || p.datosPendientes) return null;
  if ((p.correccion && p.correccion.estado === "pedida") || (p.separar && p.separar.estado === "pedida")) return null;
  const cuenta = await getCustomerByEmail(p.email);
  const dirs = (cuenta && Array.isArray(cuenta.direcciones)) ? cuenta.direcciones : [];
  const d = dirs.find((x) => x.principal) || dirs[0];
  if (!d || !d.calle || !/^\d{5}$/.test(String(d.cp || ""))) return null;
  const at = new Date().toISOString();
  // Si ya tiene un envío abierto (todavía sin cobrar), el paquete se le suma.
  const abierto = (await listRecords("envio", { email: p.email })).find((e) => e.status === "solicitado" && !e.guia);
  let envio;
  if (abierto) {
    const ids = [...new Set([...(abierto.paqueteIds || []), p.id])];
    const paquetes = (await Promise.all(ids.map((x) => getRecord("paquete", x)))).filter(Boolean);
    const sug = await cotizacionSugerida(paquetes, ids.length > 1);
    envio = await mutateRecord("envio", abierto.id, (e) => {
      e.paqueteIds = ids; e.consolidar = ids.length > 1;
      e.sugerido = { cruce: sug.cruce, consolidacion: sug.consolidacion, sinRegistro: sug.sinRegistro, extras: sug.extras, kg: sug.kg };
      e.history = [...(e.history || []), { at, status: "paquete_agregado", paquete: p.folio }];
      return e;
    });
  } else {
    const sug = await cotizacionSugerida([p], false);
    const direccion = Object.fromEntries(["nombre", "telefono", "calle", "colonia", "ciudad", "estado", "cp", "referencias"].map((k) => [k, String(d[k] || "")]));
    envio = {
      id: randomUUID(), folio: await nextFolio("envio"), email: p.email, name: p.name || (cuenta && cuenta.name) || "", phone: p.phone || (cuenta && cuenta.phone) || "",
      paqueteIds: [p.id], consolidar: false, direccion, automatico: true,
      status: "solicitado", sugerido: { cruce: sug.cruce, consolidacion: sug.consolidacion, sinRegistro: sug.sinRegistro, extras: sug.extras, kg: sug.kg },
      cotizacion: null, pago: null, paqueteria: "", guia: "", notaClienta: "", notaPrivada: "",
      history: [{ at, status: "solicitado", automatico: true }], createdAt: at, updatedAt: at,
    };
    await saveRecord("envio", envio);
  }
  await mutateRecord("paquete", p.id, (x) => {
    if (x.status !== "recibido") return null;
    x.status = "en_envio"; x.envioId = envio.id; return x;
  });
  return (await soltarNoAsignados(envio.id)) || envio;
}

/* Dos envíos creados casi al mismo tiempo (ej. la clienta pide su envío
   justo cuando se le crea uno automático) pueden quedarse con el mismo
   paquete. El paquete es del envío al que apunta su envioId: el otro lo
   suelta, y si se queda vacío se cancela sin avisarle a nadie. Solo toca
   envíos todavía sin cobrar ni guía. Regresa el envío actualizado. */
async function soltarNoAsignados(envioId) {
  const e0 = await getRecord("envio", envioId);
  if (!e0 || e0.status !== "solicitado" || e0.guia || e0.cotizacion) return e0;
  const paquetes = await Promise.all((e0.paqueteIds || []).map((x) => getRecord("paquete", x)));
  const quedan = (e0.paqueteIds || []).filter((x, i) => paquetes[i] && paquetes[i].envioId === envioId);
  if (quedan.length === (e0.paqueteIds || []).length) return e0;
  const sug = quedan.length ? await cotizacionSugerida(paquetes.filter((p) => p && quedan.includes(p.id)), quedan.length > 1) : null;
  return mutateRecord("envio", envioId, (e) => {
    if (e.status !== "solicitado" || e.guia || e.cotizacion) return null;
    const at = new Date().toISOString();
    e.paqueteIds = quedan; e.consolidar = quedan.length > 1;
    if (!quedan.length) { e.status = "cancelado"; e.notaPrivada = [e.notaPrivada, "Cancelado solo: sus paquetes quedaron en otro envío."].filter(Boolean).join(" "); }
    else e.sugerido = { cruce: sug.cruce, consolidacion: sug.consolidacion, sinRegistro: sug.sinRegistro, extras: sug.extras, kg: sug.kg };
    e.history = [...(e.history || []), { at, status: quedan.length ? "paquete_quitado" : "cancelado", automatico: true }];
    e.updatedAt = at;
    return e;
  });
}

/* Envío pagado que ya tiene guía: sale solo y se le manda la guía. */
/* Pedidos de la tienda que Mae metió en la misma caja que un envío de
   Dirección americana ("Por enviar" en el admin): cuando el envío sale con
   su guía, esos pedidos se marcan enviados con la misma guía (sin volver a
   avisar a la clienta: ya le llegó el aviso del envío). */
/* Cajas de un envío con su guía: la 1a guía es la caja 1, etc. Trae lo que
   lleva cada una si Mae las cerró en el checklist (cajasArmado). */
function cajasConGuia(envio) {
  if (!envio || !envio.guia) return [];
  const guias = [{ guia: envio.guia, paqueteria: envio.paqueteria || "" }, ...(envio.guiasExtra || []).map((x) => ({ guia: x.guia, paqueteria: x.paqueteria || "", porPagar: !!x.envioCobro && !x.pagadoAparte }))];
  const arm = envio.cajasArmado || envio.cajasContenido || [];
  if (!arm.length && guias.length < 2) return [];
  const n = Math.max(arm.length, guias.length);
  return Array.from({ length: n }, (_, i) => {
    const c = arm[i] || {}; const g = guias[i] || {};
    return { n: c.n || i + 1, guia: g.guia || "", paqueteria: g.paqueteria || "", porPagar: !!g.porPagar, piezas: Number(c.piezas) || 0, items: (c.items || []).slice(0, 200) };
  });
}

/* Envío que salió con solo una parte (falta la guía de otra caja): sus
   pedidos quedan "enviados parcialmente" con las guías y lo que lleva cada caja. */
async function marcarParcialDeCaja(envio) {
  if (!envio || !envio.guia) return;
  try {
    const cajas = cajasConGuia(envio).filter((c) => c.guia);
    for (const o of (await listOrders()).filter((x) => x.cajaEnvioId === envio.id && x.status === "paid" && !x.trackingNumber)) {
      await updateOrderFields(o.id, { envioParcial: { envioId: envio.id, folio: envio.folio || "", cajas, at: new Date().toISOString() } });
    }
  } catch (err) { console.error("swm marcarParcialDeCaja:", err); }
}

async function marcarOrdenesDeCaja(envio) {
  if (!envio || !envio.guia) return [];
  try {
    const at = new Date().toISOString();
    const out = [];
    const cajas = cajasConGuia(envio);
    for (const o of (await listOrders()).filter((x) => x.cajaEnvioId === envio.id && x.status === "paid" && !x.trackingNumber)) {
      out.push(await updateOrderFields(o.id, {
        trackingNumber: envio.guia, carrier: envio.paqueteria || "", shippedAt: at,
        ...(cajas.length ? { cajasEnvio: cajas } : {}), envioParcial: null,
        stage: "enviado", stageUpdatedAt: at, enEspera: null,
        stageHistory: [...(Array.isArray(o.stageHistory) ? o.stageHistory.slice(-30) : []), { stage: "enviado", at, caja: envio.folio }],
      }));
    }
    await marcarApartadosDeCaja(envio, at);
    return out.filter(Boolean);
  } catch (err) {
    console.error("swm marcarOrdenesDeCaja:", err);
    return [];
  }
}

/* Apartados del Sephora Sale que Mae metió en la caja de este envío: salen
   enviados con la misma guía. No se le avisa aparte: el aviso del envío ya
   le llega con la guía de la caja. */
async function marcarApartadosDeCaja(envio, at) {
  try {
    const { listApartados, mutateApartado } = require("./preventa-store.js");
    for (const a of (await listApartados()).filter((x) => x.cajaEnvioId === envio.id && x.status === "liquidado")) {
      await mutateApartado(a.id, (r) => {
        if (r.status !== "liquidado") return null;
        Object.assign(r, { status: "enviado", paqueteria: envio.paqueteria || "", guia: envio.guia, enviadoAt: at });
        r.history = [...(r.history || []), { at, status: "enviado", por: "mae", caja: envio.folio }];
        return r;
      });
    }
  } catch (err) {
    console.error("swm marcarApartadosDeCaja:", err);
  }
}

async function despacharConGuia(rec) {
  if (!rec || !rec.guia || rec.status !== "pagado") return rec;
  const at = new Date().toISOString();
  const out = await mutateRecord("envio", rec.id, (e) => {
    if (e.status !== "pagado") return null;
    e.status = "enviado"; e.enviadoAt = at;
    e.history = [...(e.history || []), { at, status: "enviado" }];
    return e;
  });
  if (!out) return rec;
  // Si todavía falta una caja por hacerle guía (no cupo todo y Mae no ha hecho
  // la guía de la otra), sus pedidos y paquetes se quedan en "Por enviar".
  if (!out.faltaCaja) {
    await Promise.all((out.paqueteIds || []).map((x) => mutateRecord("paquete", x, (p) => {
      p.status = "enviado"; p.history = [...(p.history || []), { at, status: "enviado" }]; return p;
    })));
    await marcarOrdenesDeCaja(out);
  } else await marcarParcialDeCaja(out);
  // Cobro aparte de otra caja (no cupo todo): al pagarlo, si era la última,
  // el envío original ya sale completo y sus pedidos se marcan enviados.
  if (out.cajaDe) {
    // La caja ya se pagó: en el envío original se marca su guía como pagada.
    const padre = await mutateRecord("envio", out.cajaDe, (e) => {
      const g = (e.guiasExtra || []).find((x) => x.envioCobro === out.id);
      if (g) g.pagadoAparte = true;
      if (out.cerrarPadre) delete e.faltaCaja;
      return e;
    });
    if (padre && padre.faltaCaja) await marcarParcialDeCaja(padre);
    if (padre && padre.status === "enviado" && !padre.faltaCaja) {
      await Promise.all((padre.paqueteIds || []).map((x) => mutateRecord("paquete", x, (p) => {
        p.status = "enviado"; p.history = [...(p.history || []), { at, status: "enviado" }]; return p;
      })));
      await marcarOrdenesDeCaja(padre);
    }
  }
  const extra = out.guiasExtra || [];
  // Skydropx todavía no da el número ("Revisa el número de guía en tu
  // panel…"): no se le avisa con ese texto; Mae busca el número y le escribe.
  if (/\s/.test(String(out.guia).trim())) return out;
  const contenido = htmlCajas(out);
  await avisar(out, `tu envío ${out.folio} va en camino 🚚`, contenido + (extra.length
    ? `<h2 style="margin:0 0 8px;font-size:20px;">¡Tu envío va en camino!</h2><p style="font-size:14px;">Va en ${1 + extra.length} cajas:<br>Caja 1 · ${escHTML(out.paqueteria)}: <b>${escHTML(out.guia)}</b>${extra.map((x, i) => `<br>Caja ${i + 2} · ${escHTML(x.paqueteria)}: <b>${escHTML(x.guia)}</b>`).join("")}</p>`
    : `<h2 style="margin:0 0 8px;font-size:20px;">¡Tu envío va en camino!</h2><p style="font-size:14px;">Paquetería: <b>${escHTML(out.paqueteria)}</b><br>Guía: <b>${escHTML(out.guia)}</b></p>`) + `<p style="font-size:14px;">También la ves cuando quieras en <a href="https://alpacca.mx/?ver=mis-pedidos">alpacca.mx &gt; Mi cuenta &gt; Mis envíos</a>.</p>`, null, textoEnCamino(out));
  return out;
}

function siteUrlFrom(event) {
  const host = ((event && event.headers && (event.headers["x-forwarded-host"] || event.headers.host)) || "").trim();
  return (host ? `https://${host}` : process.env.URL || "https://alpacca.mx").replace(/\/$/, "");
}

/* Crea la preferencia de Checkout Pro para pagar una compra o un envío.
   external_reference = "swm|<kind>|<id>" (así mp-webhook.js sabe que no
   es un pedido de la tienda). */
async function crearPreferenciaMP(kind, rec, event) {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("Mercado Pago no está configurado todavía en el sitio.");
  const site = siteUrlFrom(event);
  const titulo = kind === "compra" ? `Dirección americana ${rec.folio}: compra de productos` : kind === "paquete" ? `Dirección americana ${rec.folio}: cruce (15%)` : `Dirección americana ${rec.folio}: cruce y envío`;
  const body = {
    items: [{ title: titulo, quantity: 1, unit_price: round2(rec.cotizacion.total), currency_id: "MXN" }],
    external_reference: `swm|${kind}|${rec.id}`,
    payer: rec.name ? { name: rec.name, email: rec.email } : { email: rec.email },
    back_urls: {
      success: `${site}/?ver=direccion-americana&pago=ok`,
      failure: `${site}/?ver=direccion-americana&pago=error`,
      pending: `${site}/?ver=direccion-americana&pago=pendiente`,
    },
    auto_return: "approved",
    notification_url: `${site}/.netlify/functions/mp-webhook`,
  };
  const res = await fetch(`${MP_API}/checkout/preferences`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const pref = await res.json();
  if (!res.ok) {
    console.error("swm: Mercado Pago rechazó la preferencia", pref);
    throw new Error("Mercado Pago rechazó la solicitud de pago.");
  }
  return token.startsWith("TEST-") ? pref.sandbox_init_point : pref.init_point;
}

/* Marca pagada una compra o un envío (desde el webhook o cuando Mae
   aprueba el comprobante). Idempotente. */
/* Personal shopper en tienda: Mae ya tiene los productos en EE.UU. Se crea
   su paquete ya recibido (sin cruzar) y la compra queda "comprado".
   Idempotente: si ya tiene paquetes, no hace nada. */
async function compraEnMano(id) {
  const compra = await getRecord("compra", id);
  if (!compra || compra.status !== "pagado" || (compra.paqueteIds || []).length) return null;
  const now = new Date().toISOString();
  const resumen = ((compra.cotizacion && compra.cotizacion.items) || []).filter((i) => !i.envio).map((i) => `${i.cantidad > 1 ? `${i.cantidad}× ` : ""}${i.nombre}`).join(", ").slice(0, 300);
  const p = {
    id: randomUUID(), folio: await nextFolio("paquete"), email: compra.email, name: compra.name, phone: compra.phone,
    origen: "compra", compraId: compra.id, tienda: compra.tienda || "Personal shopper", rastreo: "", contenido: resumen, valorUSD: 0, cobro: compra.cobro,
    crucePagado: compra.cobro === "comision", status: "recibido", receivedAt: now, kg: 0, alto: 0, ancho: 0, largo: 0, cobrable: 0, fotos: [],
    notaClienta: "", notaPrivada: "", history: [{ at: now, status: "recibido_usa", por: "personal_shopper" }], createdAt: now, updatedAt: now,
  };
  await saveRecord("paquete", p);
  const rec = await mutateRecord("compra", id, (c) => {
    c.paqueteIds = [...(c.paqueteIds || []), p.id]; c.status = "comprado";
    c.history = [...(c.history || []), { at: now, status: "comprado" }]; return c;
  });
  return { compra: rec, paquete: p };
}

async function aplicarPago(kind, id, { metodo, paymentId, monto } = {}) {
  let changed = false;
  const rec = await mutateRecord(kind, id, (r) => {
    if (!r.pago || r.pago.status === "pagado") return null;
    if (monto != null && Math.abs(Number(monto) - Number(r.cotizacion && r.cotizacion.total)) > TOLERANCIA_MXN) {
      r.pago = { ...r.pago, status: "revision", motivo: `Mercado Pago cobró ${monto} y la cotización es ${r.cotizacion.total}`, paymentId };
      return r;
    }
    changed = true;
    r.pago = { ...r.pago, status: "pagado", metodo: metodo || r.pago.metodo, paymentId: paymentId || r.pago.paymentId, paidAt: new Date().toISOString() };
    // Un paquete no cambia de estado: solo queda su cruce pagado.
    if (kind === "paquete") r.crucePagado = true;
    else r.status = "pagado";
    r.history = [...(r.history || []), { at: r.pago.paidAt, status: kind === "paquete" ? "cruce_pagado" : "pagado" }];
    return r;
  });
  if (changed && rec) {
    await avisar(rec, `${rec.folio}: recibimos tu pago 💗`, `
      <h2 style="margin:0 0 8px;font-size:20px;">¡Pago recibido!</h2>
      <p style="font-size:14px;">Recibimos tu pago de ${formatPriceMXN(rec.pago.monto || (rec.cotizacion && rec.cotizacion.total))} de ${rec.folio}.
      ${kind === "compra" ? (rec.yaComprado ? "Ya tengo tus productos; te aviso cuando crucen a México. Si todavía no pones tu dirección de envío, ponla en tu casillero." : "Ya voy a hacer tu compra; te aviso cuando la registre.") : kind === "paquete" ? "Tu cruce ya quedó pagado; cuando pidas tu envío, solo pagas la guía." : rec.guia ? "Tu envío sale con esta guía; ahorita te la mando." : "Ya preparo tu envío; te mando la guía en cuanto salga."}</p>`);
    if (kind !== "paquete") await premiarReferido(kind, rec).catch((err) => console.error("swm premio referido:", err));
    if (kind === "envio" && rec.guia) return despacharConGuia(rec);
    // Personal shopper: la compra ya está hecha; al pagarse pasa sola a "por mandar".
    if (kind === "compra" && rec.yaComprado) {
      const r = await compraEnMano(rec.id).catch((err) => { console.error("swm compra en mano:", err); return null; });
      if (r) return r.compra;
    }
  }
  return rec;
}

/* Lealtad: cada LEALTAD_CADA envíos entregados, un cruce con LEALTAD_PCT % de descuento. */
function lealtadDe(envios) {
  const entregados = envios.filter((e) => e.status === "entregado").length;
  const usados = envios.filter((e) => e.premioLealtad && e.status !== "cancelado").length;
  return { cada: LEALTAD_CADA, pct: LEALTAD_PCT, entregados, avance: entregados % LEALTAD_CADA, disponibles: Math.max(0, Math.floor(entregados / LEALTAD_CADA) - usados) };
}

/* Código "invita a una amiga" de la clienta (se crea la primera vez). */
async function codigoReferido(email, casillero) {
  const me = String(email || "").toLowerCase();
  const raiz = normCode(String(casillero || me.split("@")[0]).replace(/^ALP-/i, "")).replace(/[-_]/g, "").slice(0, 18) || "MAE";
  for (let i = 0; i < 5; i++) {
    const code = `AMIGA-${raiz}${i ? i + 1 : ""}`;
    const c = await getCoupon(code);
    if (c && c.duena === me) return code;
    if (c) continue;
    await saveCoupon({ code, tipo: "monto", valor: REFERIDO_MXN, aplica: "swm", unaVez: true, soloNuevas: true, duena: me, nota: `Invita a una amiga · código de ${me}` });
    return code;
  }
  return "";
}

/* Cupones de premio que tiene disponibles la clienta. */
async function premiosDe(email) {
  const me = String(email || "").toLowerCase();
  return (await listCoupons()).filter((c) => c.soloPara === me && c.activo && !(c.usosMax && (c.usos || 0) >= c.usosMax)).map((c) => ({ code: c.code, valor: c.valor, nota: c.nota }));
}

/* Cuando una amiga paga con el código de alguien, a esa clienta le toca su
   premio (una sola vez por cotización). */
async function premiarReferido(kind, rec) {
  const code = rec && rec.cotizacion && rec.cotizacion.cupon;
  if (!code || rec.premioReferido) return;
  const c = await getCoupon(code);
  if (!c || !c.duena || c.duena === rec.email) return;
  const premio = `GRACIAS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  await saveCoupon({ code: premio, tipo: "monto", valor: REFERIDO_MXN, aplica: "swm", usosMax: 1, soloPara: c.duena, nota: `Premio por invitar a ${rec.name || rec.email}` });
  await mutateRecord(kind, rec.id, (r) => { r.premioReferido = premio; return r; });
  // Con su teléfono (de su cuenta o de sus paquetes) para que también le llegue por WhatsApp.
  const cuenta = await getCustomerByEmail(c.duena).catch(() => null);
  let phone = cuenta && cuenta.phone;
  if (!phone) {
    const suyos = (await Promise.all(["paquete", "envio", "compra"].map((k) => listRecords(k, { email: c.duena }).catch(() => [])))).flat();
    phone = (suyos.find((r) => r.phone) || {}).phone || "";
  }
  const duena = { email: c.duena, name: (cuenta && cuenta.name) || "", phone };
  await avisar(duena, `¡Ganaste ${formatPriceMXN(REFERIDO_MXN)} por invitar a una amiga! 💗`, `
    <h2 style="margin:0 0 8px;font-size:20px;">¡Gracias por invitar a una amiga!</h2>
    <p style="font-size:14px;">Tu amiga ya hizo su primer pago con tu código. Te regalamos <b>${formatPriceMXN(REFERIDO_MXN)}</b> para tu próximo envío o compra.</p>
    <p style="font-size:14px;">Tu cupón: <b>${premio}</b>. Ponlo en "¿Tienes un cupón?" cuando pagues tu siguiente cotización (también está en tu casillero).</p>`,
    null, `¡Gracias por invitar a una amiga! 💗 Ya hizo su primer pago con tu código y ganaste ${formatPriceMXN(REFERIDO_MXN)} para tu próximo envío o compra. Tu cupón es ${premio}: ponlo en "¿Tienes un cupón?" cuando pagues tu siguiente cotización. También lo ves en tu casillero.`);
}

/* Texto de WhatsApp de "tu envío va en camino", con la paquetería y la
   guía (o las guías, si va en varias cajas) para que la pueda rastrear. */
/* Lo que lleva cada caja, para el correo de "va en camino". */
function htmlCajas(envio) {
  const cajas = cajasConGuia(envio).filter((c) => c.items.length);
  if (!cajas.length) return "";
  return `<div style="font-size:14px;margin:0 0 12px;">${envio.faltaCaja ? "<p><b>Te mandamos tu pedido en partes:</b> esta(s) caja(s) ya van en camino y lo demás sale en otra caja.</p>" : ""}${cajas.map((c) => `<p style="margin:8px 0 2px;"><b>Caja ${c.n}</b>${c.guia ? ` · ${escHTML(c.paqueteria)} <b>${escHTML(c.guia)}</b>` : ""}${c.porPagar ? " (sale cuando pagues su envío)" : ""}</p><p style="margin:0;color:#555;">${c.items.map((x) => `${x.q} × ${escHTML(x.t)}`).join("<br>")}</p>`).join("")}</div>`;
}

function textoEnCamino(rec) {
  const extra = (rec && rec.guiasExtra) || [];
  const guias = rec && rec.guia
    ? (extra.length ? [`caja 1: ${rec.paqueteria || ""} ${rec.guia}`, ...extra.map((x, i) => `caja ${i + 2}: ${x.paqueteria || ""} ${x.guia}`)].join(", ")
      : `${rec.paqueteria || "paquetería"}, guía ${rec.guia}`)
    : (rec && rec.paqueteria) || "";
  return `tu envío ${rec.folio} va en camino 🚚${guias ? `. ${guias.replace(/\s+/g, " ").trim()}` : ""}${rec.faltaCaja ? ". Va en partes: lo demás sale en otra caja" : ""}. Lo que lleva cada caja y tus guías los ves en alpacca.mx > Mi cuenta > Mis envíos`;
}

/* Avisa a la clienta por correo y por WhatsApp. "to" es el registro
   (paquete, compra o envío, con email/phone/name) o solo un correo.
   "texto" es el aviso corto de WhatsApp; si no se da, se usa el asunto. */
async function avisar(to, subject, html, attachments, texto) {
  const email = typeof to === "string" ? to : to && to.email;
  if (!email) return;
  if (to && typeof to === "object" && to.phone) {
    const t = texto || subject;
    // Teléfono de Estados Unidos: lo dice el registro o su cuenta.
    const pais = to.phoneCountry || ((await getCustomerByEmail(email).catch(() => null)) || {}).phoneCountry || "";
    await notifyCustomerSwm({ phone: to.phone, name: to.name, texto: t.charAt(0).toUpperCase() + t.slice(1), pais });
  }
  await sendEmail({
    to: email,
    attachments,
    subject: `Dirección americana · ${subject}`,
    html: baseEmailHTML(`${html}
      <p style="margin-top:18px;"><a href="https://alpacca.mx/?ver=direccion-americana" style="background:#c4466e;color:#fff;padding:10px 16px;border-radius:999px;text-decoration:none;font-weight:600;">Ver mi casillero</a></p>`),
  }).catch((err) => console.error("swm: correo", err));
}

/* Quita lo que es solo para Mae. */
/* Revisión con fotos "hasta que pague": las fotos se le muestran cuando ya
   pagó el envío donde va ese paquete. */
function revisionDesbloqueada(p, envios) {
  const rv = p && p.revision;
  if (!rv || !rv.bloqueada) return true;
  const e = (envios || []).find((x) => x.id === p.envioId || (x.paqueteIds || []).includes(p.id));
  return !!e && (["pagado", "en_mexico", "enviado", "entregado"].includes(e.status) || (e.pago && e.pago.status === "pagado"));
}

/* ctx.envios: los envíos de la clienta (para saber si ya pagó y mostrarle
   las fotos de una revisión bloqueada). Sin ctx, esas fotos no se mandan. */
function publico(r, ctx) {
  if (!r) return r;
  const out = { ...r };
  if (out.revision && out.revision.bloqueada && !(ctx && ctx.envios && revisionDesbloqueada(r, ctx.envios))) {
    out.revision = { ...out.revision, fotos: [], fotosN: (r.revision.fotos || []).length };
  }
  delete out.notaPrivada;
  delete out.ordenTienda;
  // Lo que Mae compró por ella: el rastreo es de Mae, no se le muestra.
  if (out.origen === "compra") delete out.rastreo;
  delete out.guiasUSA;
  delete out.history;
  delete out.capturas;
  if (out.pago) out.pago = { ...out.pago, paymentId: undefined };
  // Envío con la guía ya hecha pero todavía sin pagar: la guía no se le
  // muestra hasta que pague (aplicarPago la manda sola al acreditarse).
  if (Array.isArray(out.paqueteIds) && out.guia && ["solicitado", "cotizado"].includes(out.status)) {
    delete out.guia; delete out.paqueteria; delete out.guiaAt;
    if (out.guiasExtra && out.guiasExtra.length) out.cajas = 1 + out.guiasExtra.length;
    delete out.guiasExtra;
    out.guiaLista = true;
  }
  return out;
}

async function todoDe(email) {
  const [paquetes, compras, envios] = await Promise.all([
    listRecords("paquete", { email }), listRecords("compra", { email }), listRecords("envio", { email }),
  ]);
  // Una compra "unida" (ej. el cobro de una diferencia) ya vive dentro de otra.
  return { paquetes, compras: compras.filter((c) => !c.unidaA), envios };
}

module.exports = {
  textoEnCamino,
  soltarNoAsignados,
  lealtadDe, codigoReferido, premiosDe,
  ALMACENAJE_DIAS, ALMACENAJE_ANTES, diasAlmacenaje, round2, compraEnMano, marcarOrdenesDeCaja, tipoDeCambio, tiposDeCambio, valorEnPesos, crucePaquete, cotizacionSugerida, cotizarEnvio, refrescarConsolidacion, otrosEnCaja, cajasConGuia, marcarParcialDeCaja, despacharConGuia, ponerCruceAnticipado, porPagar, envioAutomatico, crearPreferenciaMP, aplicarPago, avisar, publico, todoDe, getRecord,
  formatPriceMXN,
};
