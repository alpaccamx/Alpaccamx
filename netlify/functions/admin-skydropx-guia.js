// Busca en Skydropx el número de guía real de un envío cuya guía quedó
// como "Revisa el número de guía en tu panel de Skydropx (envío <id>)"
// (Skydropx tardó en generarla al momento de hacerla).
//
// Requiere el header "x-admin-key".
// POST { envioId? | orderId?, shipmentId? }
// Pone el número real en el envío, en los pedidos que traían el mismo texto
// y en "Envíos del día". No le avisa a la clienta: Mae le escribe.

const { checkAdminKey } = require("./lib/admin-auth.js");
const skydropx = require("./lib/skydropx.js");
const { getRecord, mutateRecord } = require("./lib/swm-store.js");
const { getOrder, listOrders, updateOrderFields } = require("./lib/blob-store.js");
const { logGuia } = require("./lib/guias-log.js");

const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const idDeTexto = (t) => (String(t || "").match(/envío\s+([0-9a-f-]{20,})/i) || [])[1] || "";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method Not Allowed" });
  const auth = checkAdminKey(event);
  if (!auth.configured) return json(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  if (!auth.valid) return json(401, { error: "Clave de administrador incorrecta." });
  let b;
  try { b = JSON.parse(event.body || "{}"); } catch (err) { return json(400, { error: "JSON inválido." }); }

  try {
    const envio = b.envioId ? await getRecord("envio", String(b.envioId)) : null;
    const order = !envio && b.orderId ? await getOrder(String(b.orderId)) : null;
    const viejo = envio ? envio.guia : order ? order.trackingNumber : "";
    const shipmentId = String(b.shipmentId || (envio && envio.skydropxId) || idDeTexto(viejo) || "").trim();
    if (!shipmentId) return json(400, { error: "No encontré el envío de Skydropx de esa guía." });

    const info = await skydropx.getShipment(shipmentId);
    if (!info.trackingNumber) {
      return json(200, { pendiente: true, status: info.status, error: info.failed ? `Skydropx no pudo generar la guía (estado: ${info.status}).` : "Skydropx todavía no da el número de guía. Intenta en un minuto." });
    }
    const guia = info.trackingNumber;
    let rec = null;
    if (envio) {
      rec = await mutateRecord("envio", envio.id, (e) => {
        e.guia = guia; e.skydropxId = shipmentId; if (info.labelUrl) e.labelUrl = info.labelUrl;
        e.history = [...(e.history || []), { at: new Date().toISOString(), status: e.status, guiaSkydropx: guia }];
        return e;
      });
    }
    // Pedidos que se quedaron con el mismo texto (los de la caja, o el pedido solo).
    const cambiados = [];
    if (viejo && /\s/.test(viejo)) {
      for (const o of (await listOrders()).filter((x) => x.trackingNumber === viejo || (order && x.id === order.id))) {
        await updateOrderFields(o.id, { trackingNumber: guia });
        cambiados.push(o.id);
      }
    }
    await logGuia({ guia, provider: "skydropx", paqueteria: (rec && rec.paqueteria) || (order && order.carrier) || "Skydropx", labelUrl: info.labelUrl,
      kg: (rec && rec.kgCaja) || 0, quien: (rec && rec.name) || (order && order.customer && order.customer.name) || "",
      ref: rec ? `envío ${rec.id}` : `pedido ${order ? order.id : ""}` }).catch((err) => console.error("guias-log:", err.message));
    return json(200, { guia, labelUrl: info.labelUrl || "", envio: rec, pedidos: cambiados });
  } catch (err) {
    console.error("admin-skydropx-guia:", err);
    return json(502, { error: err.message || "No se pudo consultar Skydropx." });
  }
};
