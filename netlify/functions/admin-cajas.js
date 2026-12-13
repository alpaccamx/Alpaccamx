// Cajas que Mae cierra en el checklist de "Por enviar" (no cupo todo en una):
// qué lleva cada caja. Se guarda en el envío (casillero) o en el pedido
// principal (caja solo con pedidos de la tienda), para verlo desde cualquier
// dispositivo y ligar cada caja con su guía.
//
// Requiere el header "x-admin-key".
// POST { envioId? | orderId?, cajas: [{ n, at, piezas, total, filas: {clave: n}, items: [{ t, q }] }] }

const { checkAdminKey } = require("./lib/admin-auth.js");
const { mutateRecord } = require("./lib/swm-store.js");
const { getOrder, updateOrderFields } = require("./lib/blob-store.js");

const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const clip = (v, n) => String(v ?? "").trim().slice(0, n);

function limpiar(cajas) {
  return (Array.isArray(cajas) ? cajas : []).slice(0, 10).map((c, i) => {
    const filas = {};
    Object.entries(c && typeof c.filas === "object" && c.filas ? c.filas : {}).slice(0, 400).forEach(([k, v]) => {
      const q = Math.max(0, Math.floor(Number(v) || 0));
      if (q) filas[clip(k, 400)] = q;
    });
    return {
      n: Number(c.n) || i + 1, at: clip(c.at, 40), piezas: Math.max(0, Number(c.piezas) || 0), total: Math.max(0, Number(c.total) || 0), filas,
      items: (Array.isArray(c.items) ? c.items : []).slice(0, 200).map((x) => ({ t: clip(x && x.t, 140), q: Math.max(0, Number(x && x.q) || 0) })).filter((x) => x.t && x.q),
    };
  });
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method Not Allowed" });
  const auth = checkAdminKey(event);
  if (!auth.configured) return json(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  if (!auth.valid) return json(401, { error: "Clave de administrador incorrecta." });
  let b;
  try { b = JSON.parse(event.body || "{}"); } catch (err) { return json(400, { error: "JSON inválido." }); }
  const cajas = limpiar(b.cajas);
  try {
    if (b.envioId) {
      const envio = await mutateRecord("envio", String(b.envioId), (e) => { e.cajasArmado = cajas; return e; });
      return envio ? json(200, { envio }) : json(404, { error: "No existe ese envío." });
    }
    if (b.orderId) {
      if (!(await getOrder(String(b.orderId)))) return json(404, { error: "No existe ese pedido." });
      return json(200, { order: await updateOrderFields(String(b.orderId), { cajasArmado: cajas }) });
    }
    return json(400, { error: "Falta el envío o el pedido." });
  } catch (err) {
    console.error("admin-cajas:", err);
    return json(500, { error: "No se pudieron guardar las cajas." });
  }
};
