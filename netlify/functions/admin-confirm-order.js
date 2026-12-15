// Confirma o cancela manualmente un pedido pendiente (usado para las
// ventas por transferencia que llegan por WhatsApp, que Mercado Pago no
// puede confirmar solo). Al confirmar, descuenta las piezas vendidas del
// stock igual que lo hace el webhook de Mercado Pago.
//
// Requiere el header "x-admin-key" con el valor de ADMIN_KEY (Netlify →
// Site settings → Environment variables).
//
// Body esperado (JSON): { orderId, action: "confirm" | "cancel" | "cancel_paid" }
//   cancel_paid = cancelar completo un pedido YA pagado: regresa al stock lo
//   vendido y le avisa a la clienta que escriba para su reembolso.

const { transitionOrder, transitionOrderFrom, applyStockDecrement, adjustStockSold, getOrder, getReservedMap, holdAfterPayment, releaseOrderStock, getEffectiveSoldMap } = require("./lib/blob-store.js");
const { notifySellerOrderPaid, notifyCustomerOrderConfirmed } = require("./lib/whatsapp.js");
const { applySheetStockDelta, deltaFromItems, listStockProducts } = require("./lib/google-sheets.js");
const { loadPricingData } = require("./lib/pricing.js");
const { getCustomerByPhone } = require("./lib/customer-store.js");
const { sendEmail, orderConfirmedEmailHTML, orderCancelledEmailHTML } = require("./lib/email.js");
const { avisarPedido, numeroPedido, cuentaDelPedido, avisoCancelacionPagada, conDetalle } = require("./lib/order-notify.js");
const { checkAdminKey } = require("./lib/admin-auth.js");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const auth = checkAdminKey(event);
  if (!auth.configured) {
    return jsonResponse(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  }
  if (!auth.valid) {
    return jsonResponse(401, { error: "Clave de administrador incorrecta." });
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch (err) {
    return jsonResponse(400, { error: "JSON inválido." });
  }

  const { orderId, action } = body;
  if (!orderId || !["confirm", "cancel", "cancel_paid", "cancel_reembolso"].includes(action)) {
    return jsonResponse(400, { error: "Faltan orderId o action ('confirm'/'cancel')." });
  }

  try {
    if (action === "confirm") {
      const t0 = Date.now();
      const before = await getOrder(orderId);
      // Antes de confirmar: ¿todavía alcanzan las piezas de stock? Si otra
      // clienta ya se las llevó, se avisa a Mae y ella decide (forzar).
      if (before && before.status === "pending" && !body.forzar) {
        const faltan = await piezasQueFaltan(before).catch((err) => { console.error("No se pudo revisar el stock:", err); return []; });
        if (faltan.length) {
          return jsonResponse(409, {
            sinStock: faltan,
            error: `Ya no alcanzan las piezas de: ${faltan.map((f) => `${f.nombre} (pide ${f.qty}, quedan ${f.quedan})`).join(", ")}.`,
          });
        }
      }
      const { order, transitioned } = await transitionOrder(orderId, "paid", {
        paidAt: new Date().toISOString(),
        confirmedBy: "admin",
        // Si antes de confirmar se quitó algo (se agotó), lo que pagó ya quedó apuntado.
        montoPagado: before ? (before.montoPagado != null ? Number(before.montoPagado) : Number(before.grandTotal) || 0) : undefined,
      });
      if (!order) return jsonResponse(404, { error: "Pedido no encontrado." });
      if (transitioned) {
        // Todo al mismo tiempo (antes iba uno tras otro y tardaba 7-10 s,
        // pegado al límite de Netlify). Cada paso es independiente: stock
        // vendido, hoja de Stock, apartado, WhatsApps y correo.
        const pasos = await Promise.allSettled([
          applyStockDecrement(order.items),
          applySheetStockDelta(deltaFromItems(order.items)),
          holdAfterPayment(order),
          notifySellerOrderPaid(order),
          notifyCustomerOrderConfirmed(order),
          // Igual que al mandar la guía o cancelar: solo se manda si la
          // clienta tiene cuenta con ese teléfono (se usa el correo de la cuenta).
          cuentaDelPedido(order).then((customer) => customer?.email && sendEmail({
            to: customer.email,
            subject: "Tu pedido de Alpacca fue confirmado 🎉",
            html: orderConfirmedEmailHTML(order),
          })),
        ]);
        const nombres = ["stock vendido", "hoja de Stock (revisar a mano)", "apartado", "WhatsApp a Mae", "WhatsApp a la clienta", "correo a la clienta"];
        pasos.forEach((p, i) => { if (p.status === "rejected") console.error(`Confirmar ${orderId}: falló ${nombres[i]}:`, p.reason); });
      }
      console.log(`Confirmar ${orderId}: ${Date.now() - t0} ms`);
      return jsonResponse(200, { order });
    }

    // Por confirmar, pero ya subió su comprobante (sí pagó) y Mae ya no tiene
    // nada: se cancela todo y se le avisa que se le reembolsa lo que pagó.
    if (action === "cancel_reembolso") {
      const antes = await getOrder(orderId);
      if (!antes) return jsonResponse(404, { error: "Pedido no encontrado." });
      if (antes.status !== "pending") return jsonResponse(409, { error: "Ese pedido ya no está por confirmar." });
      const pagado = antes.montoPagado != null ? Number(antes.montoPagado) : Number(antes.grandTotal) || 0;
      const at = new Date().toISOString();
      const { order, transitioned } = await transitionOrderFrom(orderId, "pending", "cancelled", {
        cancelledAt: at,
        cancelledAfterPayment: true,
        montoPagado: pagado,
        reembolso: { monto: Math.round((pagado - ((antes.reembolso && antes.reembolso.status === "hecho" && Number(antes.reembolso.monto)) || 0)) * 100) / 100, status: "pendiente", at },
      });
      if (!order || !transitioned) return jsonResponse(409, { error: "Ese pedido ya no está por confirmar." });
      await releaseOrderStock(orderId).catch((err) => console.error("No se pudieron liberar las piezas:", err));
      await avisarPedido(order, avisoCancelacionPagada({ ...order, items: await conDetalle(order.items) }));
      return jsonResponse(200, { order });
    }

    // Un pedido ya pagado también se puede cancelar completo: regresa al
    // stock lo que se había descontado y se le avisa de su reembolso.
    if (action === "cancel_paid") {
      const { order, transitioned } = await transitionOrderFrom(orderId, "paid", "cancelled", {
        cancelledAt: new Date().toISOString(),
        cancelledAfterPayment: true,
      });
      if (!order) return jsonResponse(404, { error: "Pedido no encontrado." });
      if (!transitioned) return jsonResponse(409, { error: "Ese pedido ya no está pagado." });
      await releaseOrderStock(orderId).catch(() => {});
      const devolver = {};
      (order.items || []).forEach((it) => { if (it.enStock && it.sku && it.qty > 0) devolver[it.sku] = (devolver[it.sku] || 0) - it.qty; });
      await adjustStockSold(devolver).catch((err) => console.error("No se pudo regresar el stock vendido:", err));
      await applySheetStockDelta(devolver).catch((err) => console.error("Sheet de stock no actualizado (revisar a mano):", err));
      await avisarPedido(order, avisoCancelacionPagada({ ...order, items: await conDetalle(order.items) }));
      return jsonResponse(200, { order });
    }

    const { order } = await transitionOrder(orderId, "cancelled", {
      cancelledAt: new Date().toISOString(),
    });
    if (!order) return jsonResponse(404, { error: "Pedido no encontrado." });
    // Cancelado: sus piezas apartadas regresan al stock.
    if (order.status === "cancelled") await releaseOrderStock(orderId).catch((err) => console.error("No se pudieron liberar las piezas:", err));
    const n = numeroPedido(order);
    await avisarPedido(order, { asunto: `Tu pedido ${n} se canceló`, texto: `tu pedido ${n} se canceló. Si tienes dudas, escríbenos por WhatsApp`, soloWhatsApp: true });

    // Igual que al mandar la guía: solo se manda si la clienta tiene
    // cuenta con ese teléfono (se usa el correo de la cuenta con la que compró).
    const customer = await cuentaDelPedido(order);
    if (customer?.email) {
      await sendEmail({
        to: customer.email,
        subject: "Tu pedido de Alpacca se canceló",
        html: orderCancelledEmailHTML(order),
      });
    }

    return jsonResponse(200, { order });
  } catch (err) {
    console.error("Error actualizando el pedido:", err);
    return jsonResponse(500, { error: "No se pudo actualizar el pedido." });
  }
};

function jsonResponse(statusCode, obj) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(obj),
  };
}

/* Piezas de stock del pedido que ya no alcanzan: lo que hay en la hoja de
   Stock (leída directo, sin esperar al CSV publicado) menos lo que tienen
   apartado OTROS pedidos pendientes. Si no hay acceso a la hoja, usa el CSV
   publicado menos lo vendido y lo apartado. */
async function piezasQueFaltan(order) {
  const pide = {};
  const nombres = {};
  (order.items || []).forEach((it) => {
    if (!it.enStock || !it.sku || !(it.qty > 0)) return;
    pide[it.sku] = (pide[it.sku] || 0) + Number(it.qty);
    nombres[it.sku] = it.nombre || it.sku;
  });
  if (!Object.keys(pide).length) return [];

  const piezas = new Map();
  let directo = false;
  const hoja = await listStockProducts().catch(() => null);
  if (hoja && hoja.ok !== false && Array.isArray(hoja.products)) {
    hoja.products.forEach((p) => piezas.set(p.sku, Number(p.piezas) || 0));
    directo = true;
  } else {
    const { stock } = await loadPricingData();
    const vendidas = await getEffectiveSoldMap();
    for (const sku of Object.keys(pide)) {
      const e = stock.get(sku);
      piezas.set(sku, Math.max(0, (e ? e.piezas : 0) - (vendidas[sku] || 0)));
    }
  }
  // Lo apartado por otros pedidos. Con la hoja leída directo, lo que se
  // aparta "un rato" después de pagar ya está restado en la hoja: no se cuenta.
  const otros = {};
  for (const [id, r] of Object.entries(await getReservedMap())) {
    if (id === order.id || (directo && r.hastaMs)) continue;
    for (const [sku, qty] of Object.entries(r.items)) otros[sku] = (otros[sku] || 0) + (Number(qty) || 0);
  }
  const faltan = [];
  for (const [sku, qty] of Object.entries(pide)) {
    if (!piezas.has(sku)) continue; // no está en la hoja: no se puede revisar
    const quedan = Math.max(0, piezas.get(sku) - (otros[sku] || 0));
    if (qty > quedan) faltan.push({ sku, nombre: nombres[sku], qty, quedan });
  }
  return faltan;
}
