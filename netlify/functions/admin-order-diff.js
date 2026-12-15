// Diferencia de un pedido editado (Mae le agregó cosas a un pedido ya
// pagado): la clienta sube el comprobante del pago extra desde Mis pedidos
// (upload-payment-proof.js) y aquí Mae lo aprueba o lo rechaza.
//
// Requiere el header "x-admin-key".
//   POST { orderId, pagado: true }           -> ya pagó la diferencia (con o sin
//        comprobante): montoPagado = grandTotal y se le avisa.
//   POST { orderId, rechazar: true, motivo } -> el comprobante no sirve; se le avisa.
//   POST { orderId, reembolsado: true, metodo?, nota? } -> Mae ya le devolvió lo que
//        sobraba (pagó más que el total nuevo): montoPagado = grandTotal y queda
//        registrado en "reembolsos". Sin aviso.

const { getOrder, updateOrderFields } = require("./lib/blob-store.js");
const { checkAdminKey } = require("./lib/admin-auth.js");
const { avisarPedido, numeroPedido, fmtMXN } = require("./lib/order-notify.js");
const { avisarPedidoEnviado, deudaDeCaja } = require("./lib/aviso-envio.js");
const { listOrders } = require("./lib/blob-store.js");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };
  const auth = checkAdminKey(event);
  if (!auth.configured) return json(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  if (!auth.valid) return json(401, { error: "Clave de administrador incorrecta." });
  let b;
  try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "JSON inválido." }); }

  try {
    const order = await getOrder(String(b.orderId || ""));
    if (!order) return json(404, { error: "No encontré ese pedido." });
    if (order.status !== "paid") return json(409, { error: "Solo aplica a pedidos pagados." });
    const n = numeroPedido(order);
    const at = new Date().toISOString();
    const pagado = order.montoPagado != null ? Number(order.montoPagado) : Number(order.grandTotal) || 0;
    const debe = Math.round(((Number(order.grandTotal) || 0) - pagado) * 100) / 100;

    if (b.pagado) {
      if (!(debe > 0.5)) return json(409, { error: "Este pedido no tiene nada pendiente de pagar." });
      const saved = await updateOrderFields(order.id, {
        montoPagado: Number(order.grandTotal) || 0,
        proofsExtra: (order.proofsExtra || []).map((p) => (p.status === "revision" ? { ...p, status: "aprobado", revisadoAt: at } : p)),
        diferenciaPagadaAt: at,
      });
      await avisarPedido(saved, {
        asunto: `Recibimos tu pago de ${fmtMXN(debe)} (pedido ${n}) ✅`,
        texto: `recibimos tu pago de ${fmtMXN(debe)} de la diferencia de tu pedido ${n}. ¡Ya quedó todo pagado! Te seguimos avisando cómo va`,
      });
      // Su caja ya tenía guía guardada esperando este pago: ahora sí se le manda.
      let guiaEnviada = false;
      if (saved && saved.guiaRetenida && saved.trackingNumber) {
        const caja = saved.envioJunto
          ? (await listOrders()).filter((o) => o.id === saved.id || (o.envioJunto === saved.envioJunto && o.guiaRetenida))
          : [saved];
        if (!(deudaDeCaja(caja.map((o) => (o.id === saved.id ? saved : o))).total > 0.5)) {
          for (const o of caja) await updateOrderFields(o.id, { guiaRetenida: false });
          await avisarPedidoEnviado(saved);
          guiaEnviada = true;
        }
      }
      return json(200, { orders: [saved], guiaEnviada });
    }

    // Mae ya le devolvió a la clienta lo que se le quitó al pedido (por
    // transferencia o Mercado Pago). No le avisa: Mae se lo dijo por WhatsApp.
    if (b.reembolsado) {
      const sobra = -debe;
      if (!(sobra > 0.5)) return json(409, { error: "Este pedido no tiene reembolso pendiente." });
      const saved = await updateOrderFields(order.id, {
        montoPagado: Number(order.grandTotal) || 0,
        reembolsos: [...(order.reembolsos || []), { monto: Math.round(sobra * 100) / 100, at, metodo: String(b.metodo || "transferencia").slice(0, 40), nota: String(b.nota || "").slice(0, 200) }],
      });
      return json(200, { orders: [saved], reembolsado: sobra });
    }

    if (b.rechazar) {
      const motivo = String(b.motivo || "").trim().slice(0, 300) || "No pudimos validar tu comprobante.";
      const saved = await updateOrderFields(order.id, {
        proofsExtra: (order.proofsExtra || []).map((p) => (p.status === "revision" ? { ...p, status: "rechazado", motivo, revisadoAt: at } : p)),
      });
      await avisarPedido(saved, {
        asunto: `Revisa tu comprobante del pedido ${n}`,
        texto: `no pudimos validar el comprobante de la diferencia de tu pedido ${n}: ${motivo}. Puedes volver a subirlo en Mis pedidos`,
      });
      return json(200, { orders: [saved] });
    }
    return json(400, { error: "No entendí qué hacer." });
  } catch (err) {
    console.error("admin-order-diff:", err);
    return json(500, { error: "No se pudo guardar." });
  }
};

function json(statusCode, obj) {
  return { statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(obj) };
}
