// Lo que una clienta tiene pagado y todavía SIN ENVIAR: pedidos de la
// tienda (por su teléfono o su correo), compras de personal shopper ya
// pagadas que Mae aún no compra, y paquetes de su casillero que no han
// salido. Lo usa el checkout para la opción "📦 Juntarlo con lo que ya
// tengo pendiente" (sin volver a pagar envío nacional).

const { listOrders, updateOrderFields } = require("./blob-store.js");
const { listRecords, getRecord, saveRecord } = require("./swm-store.js");
const { getCustomerByEmail } = require("./customer-store.js");

const digits = (v) => String(v || "").replace(/[^0-9]/g, "").slice(-10);
const corto = (id) => String(id || "").slice(0, 8).toUpperCase();

function pedidoSinEnviar(o) {
  if (!o || o.status !== "paid") return false;
  if (o.trackingNumber) return false;
  return !["enviado", "entregado"].includes(o.stage);
}

async function pendientesDeEnvio(email) {
  const me = String(email || "").toLowerCase();
  if (!me) return [];
  // Todo en paralelo para que el checkout no espere de más.
  const [customer, orders, compras, paquetes] = await Promise.all([
    getCustomerByEmail(me).catch(() => null),
    listOrders({}).catch(() => []),
    listRecords("compra").catch(() => []),
    listRecords("paquete").catch(() => []),
  ]);
  const phone = digits(customer && customer.phone);
  const out = [];

  orders
    .filter((o) => pedidoSinEnviar(o) && (String(o.customerEmail || "").toLowerCase() === me || (phone && digits(o.customer && o.customer.phone) === phone)))
    .forEach((o) => out.push({ tipo: "pedido", id: o.id, label: `Pedido #${corto(o.id)}` }));

  // Compras y paquetes por su correo o por su teléfono: hay clientas con
  // dos cuentas (p. ej. Hotmail y Gmail) y su paquete quedó en la otra.
  const esSuyo = (r) => String(r.email || "").toLowerCase() === me || (phone && digits(r.phone) === phone);

  compras
    .filter((c) => esSuyo(c) && c.status === "pagado" && c.pago && c.pago.status === "pagado")
    .forEach((c) => out.push({ tipo: "compra", id: c.id, label: `Compra ${c.folio}${c.tienda ? ` (${c.tienda})` : ""}` }));

  paquetes
    .filter((p) => esSuyo(p) && ["registrado", "recibido", "en_envio"].includes(p.status))
    .forEach((p) => out.push({ tipo: "paquete", id: p.id, label: `Paquete${p.tienda ? ` de ${p.tienda}` : ""}${p.folio ? ` ${p.folio}` : ""}` }));

  return out;
}

/* Ya guardado el pedido nuevo: lo liga con los pedidos de la tienda que
   tenía pendientes (mismo "envioJunto", ver admin-link-orders.js), deja la
   solicitud de "Mándame todo junto" para que Mae lo vea en "Por enviar" y
   le avisa por WhatsApp. Nunca revienta: el pedido ya quedó guardado. */
async function ligarAlPendiente(order, pendientes) {
  try {
    const pedidos = pendientes.filter((p) => p.tipo === "pedido");
    if (pedidos.length) {
      const todos = await listOrders({});
      const ligados = todos.filter((o) => pedidos.some((p) => p.id === o.id));
      const grupo = (ligados.find((o) => o.envioJunto) || {}).envioJunto || `g-${corto(order.id).toLowerCase()}`;
      for (const o of [order, ...ligados]) if (o.envioJunto !== grupo) await updateOrderFields(o.id, { envioJunto: grupo });
    }
    const me = String(order.customerEmail || "").toLowerCase();
    const rec = await getRecord("juntar", me).catch(() => null);
    if (!rec || rec.status !== "pendiente") {
      const now = new Date().toISOString();
      await saveRecord("juntar", {
        id: me, email: me, name: (order.customer && order.customer.name) || "", phone: (order.customer && order.customer.phone) || "",
        status: "pendiente", createdAt: now, updatedAt: now, desdeCheckout: order.id,
      });
    }
    const { avisarMae } = require("./order-notify.js");
    await avisarMae(`${(order.customer && order.customer.name) || me} hizo el pedido #${corto(order.id)} y pidió juntarlo con: ${pendientes.map((p) => p.label).join(", ")}. No pagó envío nacional. Al armar la caja cóbrale la consolidación ($100) y, si pasa de 5 kg, la diferencia. Lo ves en "Por enviar"`);
  } catch (err) {
    console.error("ligarAlPendiente:", err);
  }
}

module.exports = { pendientesDeEnvio, pedidoSinEnviar, ligarAlPendiente };
