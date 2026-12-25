// Lista TODOS los pedidos (pendientes, pagados, cancelados, fallidos)
// para el panel /admin.html -- ahí se dividen en "Pedidos pendientes"
// (los que necesitan que confirmes a mano) y "Historial de pedidos"
// (todo, de más reciente a más antiguo).
//
// Requiere el header "x-admin-key" con el valor de la variable de
// entorno ADMIN_KEY configurada en Netlify.

const { listOrders, reconcileReservations } = require("./lib/blob-store.js");
const { checkAdminKey } = require("./lib/admin-auth.js");
const { getCustomerByEmail } = require("./lib/customer-store.js");

/* Nombre de la dueña de la cuenta con la que se hizo cada pedido (puede ser
   distinto del de quien recibe el envío). Se buscan las cuentas de 60 en 60. */
async function nombresDeCuentas(orders) {
  const emails = [...new Set(orders.map((o) => String(o.customerEmail || "").toLowerCase()).filter(Boolean))];
  const nombres = new Map();
  for (let i = 0; i < emails.length; i += 60) {
    await Promise.all(emails.slice(i, i + 60).map(async (e) => {
      const c = await getCustomerByEmail(e).catch(() => null);
      if (c && c.name) nombres.set(e, String(c.name).trim());
    }));
  }
  orders.forEach((o) => { const n = nombres.get(String(o.customerEmail || "").toLowerCase()); if (n) o.cuentaNombre = n; });
}

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const auth = checkAdminKey(event);
  if (!auth.configured) {
    return jsonResponse(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  }
  if (!auth.valid) {
    return jsonResponse(401, { error: "Clave de administrador incorrecta." });
  }

  try {
    const orders = await listOrders({});
    await Promise.all([
      reconcileReservations(orders).catch((err) => console.error("No se pudo revisar lo apartado:", err)),
      nombresDeCuentas(orders).catch((err) => console.error("No se pudieron leer los nombres de las cuentas:", err)),
    ]);
    return jsonResponse(200, { orders });
  } catch (err) {
    console.error("Error listando pedidos:", err);
    return jsonResponse(500, { error: "No se pudieron cargar los pedidos." });
  }
};

function jsonResponse(statusCode, obj) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(obj),
  };
}
