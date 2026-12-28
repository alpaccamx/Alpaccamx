// Pedidos con la guía hecha por adelantado (ver lib/guia-lista.js).
//
// Requiere el header "x-admin-key" con el valor de ADMIN_KEY.
//
// POST { orderId, accion }
//   "salio"  -> la caja ya se mandó: se marca enviado y le llega "va en camino"
//   "quitar" -> { motivo? } quita la guía y el pedido regresa a "Por enviar" (sin aviso)
//   "avisar" -> le manda a la clienta el aviso de que su guía ya está lista
// La guía se hace en admin-generate-guide con soloGuia: true.

const { checkAdminKey } = require("./lib/admin-auth.js");
const { getOrder, updateOrderFields } = require("./lib/blob-store.js");
const { tieneGuiaLista, despachar, quitar, avisarGuiaLista } = require("./lib/guia-lista.js");

const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method Not Allowed" });
  const auth = checkAdminKey(event);
  if (!auth.configured) return json(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  if (!auth.valid) return json(401, { error: "Clave de administrador incorrecta." });
  let b;
  try { b = JSON.parse(event.body || "{}"); } catch (err) { return json(400, { error: "JSON inválido." }); }
  if (!["salio", "quitar", "avisar"].includes(b.accion)) return json(400, { error: "Acción no válida." });
  try {
    const order = await getOrder(String(b.orderId || ""));
    if (!order) return json(404, { error: "Pedido no encontrado." });
    if (!tieneGuiaLista(order)) return json(409, { error: "Ese pedido no tiene una guía esperando (quizá ya lo marcaste enviado)." });
    if (b.accion === "salio") return json(200, await despachar(order));
    if (b.accion === "quitar") return json(200, await quitar(order, b.motivo));
    if (!(await avisarGuiaLista(order))) return json(409, { error: "Le falta pagar envío: no se le manda la guía hasta que pague." });
    return json(200, { orders: [await updateOrderFields(order.id, { guiaLista: { ...order.guiaLista, avisadoAt: new Date().toISOString() } })] });
  } catch (err) {
    console.error("admin-guia-lista:", err);
    return json(500, { error: "No se pudo guardar. Recarga y revisa el pedido." });
  }
};
