// Avisos de envío de pedidos de la tienda (stock / Corea).
//
// - avisarPedidoEnviado: "tu pedido va en camino" con la guía (correo + WhatsApp).
// - deudaDeCaja / avisarCobroCaja: si en la caja hay pedidos con envío por
//   pagar (Mae subió el envío porque la caja pesó más), a la clienta le llega
//   primero el aviso de pago y la guía se queda guardada ("guiaRetenida")
//   hasta que Mae apruebe su pago (admin-order-diff.js).

const { notifyCustomerOrderShipped } = require("./whatsapp.js");
const { sendEmail, orderShippedEmailHTML } = require("./email.js");
const { avisarPedido, cuentaDelPedido, numeroPedido, fmtMXN, montoPagado, esc } = require("./order-notify.js");

const SITE = "https://alpacca.mx";

async function avisarPedidoEnviado(order) {
  const customer = await cuentaDelPedido(order);
  if (customer && customer.email) {
    await sendEmail({
      to: customer.email,
      subject: "Tu pedido de Alpacca ya va en camino 📦",
      html: orderShippedEmailHTML(order),
    }).catch((err) => console.error("aviso enviado (correo):", err));
  }
  return notifyCustomerOrderShipped(order).catch((err) => { console.error("aviso enviado (WhatsApp):", err); return false; });
}

/* Lo que falta pagar en los pedidos de la caja (solo pedidos pagados con montoPagado). */
function deudaDeCaja(orders) {
  const deudas = (orders || []).filter(Boolean).map((o) => ({
    order: o,
    debe: o.status === "paid" && o.montoPagado != null ? Math.round(((Number(o.grandTotal) || 0) - Number(o.montoPagado)) * 100) / 100 : 0,
  })).filter((x) => x.debe > 0.5);
  return { deudas, total: Math.round(deudas.reduce((t, x) => t + x.debe, 0) * 100) / 100 };
}

async function avisarCobroCaja({ deudas, total }) {
  if (!deudas.length) return;
  const principal = deudas[0].order;
  const n = numeroPedido(principal);
  const cuales = deudas.map((x) => `${numeroPedido(x.order)} (${fmtMXN(x.debe)})`).join(", ");
  await avisarPedido(principal, {
    asunto: `Tu caja está lista: falta pagar ${fmtMXN(total)} de envío 📦`,
    titulo: "¡Tu caja ya está lista!",
    texto: `tu caja ya está lista para enviarse. Falta pagar ${fmtMXN(total)} de envío${deudas.length > 1 ? ` (pedidos ${cuales})` : ` (pedido ${n})`}. Paga por transferencia y sube tu comprobante en Mis pedidos, o escríbenos por WhatsApp. En cuanto lo confirmemos te mandamos tu guía`,
    html: `<p style="margin:0;"><a href="${SITE}/?ver=mis-pedidos" style="display:inline-block;background:#c4466e;color:#fff;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:999px;">📤 Subir mi comprobante en Mis pedidos</a></p>
      <p style="margin:10px 0 0;font-size:14px;">${esc("En cuanto confirmemos tu pago te llega tu número de guía.")}</p>`,
  });
}

module.exports = { avisarPedidoEnviado, deudaDeCaja, avisarCobroCaja, montoPagado };
