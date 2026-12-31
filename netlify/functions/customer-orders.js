// Regresa los pedidos de la clienta que inició sesión -- para la sección
// "Mis pedidos" del sitio.
//
// Requiere el header "Authorization: Bearer <token>" (el que regresa
// customer-login / customer-signup).
//
// Los pedidos no se guardan con un id de cuenta -- se conectan por
// teléfono: se busca la cuenta por el correo del token, y se regresan
// todos los pedidos cuyo customer.phone coincida con el de esa cuenta.

const { tieneGuiaLista } = require("./lib/guia-lista.js");
const { listOrders } = require("./lib/blob-store.js");
const { loadCatalog, loadStock } = require("./lib/catalog-source.js");
const { getCustomerByEmail } = require("./lib/customer-store.js");
const { verifyCustomerToken } = require("./lib/customer-auth.js");

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const email = verifyCustomerToken(event);
  if (!email) return jsonResponse(401, { error: "Tu sesión no es válida o ya venció. Inicia sesión de nuevo." });

  const customer = await getCustomerByEmail(email).catch(() => null);
  if (!customer) return jsonResponse(401, { error: "Tu sesión no es válida o ya venció. Inicia sesión de nuevo." });

  const phone = String(customer.phone || "").replace(/[^0-9]/g, "");

  try {
    const allOrders = await listOrders({});
    const orders = phone
      ? allOrders.filter((o) => String(o.customer?.phone || "").replace(/[^0-9]/g, "") === phone)
      : [];
    const imgs = await fotosPorSku();
    return jsonResponse(200, { orders: orders.map((o) => publicOrder(o, imgs)), name: customer.name, phone: customer.phone, phoneCountry: customer.phoneCountry || "", email: customer.email });
  } catch (err) {
    console.error("Error listando los pedidos de la clienta:", err);
    return jsonResponse(500, { error: "No se pudieron cargar tus pedidos." });
  }
};

/* Quita del pedido lo que es solo para Mae (su costo en ABW, el tipo de
   cambio de ese día, su número de compra con el proveedor, el historial
   de etapas y marcas internas) antes de mandárselo a la clienta. La
   etapa ("stage") sí se manda: la clienta ve en qué va su pedido. */
const PRIVATE_ORDER_FIELDS = [
  "exchangeRate", "supplierOrderNumber", "stageHistory", "reviewReason", "paymentReceivedAfterStatus",
  "stockBlobAppliedAt", "sheetAppliedAt", "notifiedAt", "paymentId", "deliveryFollowupSentAt",
  "notaCaja",
];

const STAGE_ORDER = ["pagado", "pedido_abw", "llego", "enviado", "entregado"];

function publicOrder(o, imgs) {
  const rest = { ...o };
  // Misma regla que el admin (orderStage en admin.js): si Mae anotó el
  // número de compra con el proveedor, el pedido ya va en "Pedido a
  // Corea" aunque no haya tocado el botón de etapa. Se calcula aquí
  // porque ese número no se le manda a la clienta.
  if (o.status === "paid" && o.supplierOrderNumber && STAGE_ORDER.indexOf(o.stage) < 1) {
    rest.stage = "pedido_abw";
  }
  PRIVATE_ORDER_FIELDS.forEach((k) => delete rest[k]);
  // Guía hecha por adelantado: ve su número mientras se empaca. Si ya salió o
  // le falta pagar envío, no se manda.
  const debe = o.montoPagado != null && (Number(o.grandTotal) || 0) - Number(o.montoPagado) > 0.5;
  if (tieneGuiaLista(o) && !debe) rest.guiaLista = { guia: o.guiaLista.guia, paqueteria: o.guiaLista.paqueteria };
  else delete rest.guiaLista;
  delete rest.guiasQuitadas;
  // Guía guardada hasta que pague el envío que falta: todavía no la ve.
  if (o.guiaRetenida) {
    ["trackingNumber", "carrier", "shippedAt", "guiasExtra"].forEach((k) => delete rest[k]);
    if (STAGE_ORDER.indexOf(rest.stage) >= 3) rest.stage = "llego";
  }
  return {
    ...rest,
    items: (o.items || []).map(({ costoUSD, ...it }) => {
      // La foto sale del catálogo / stock por SKU (la tienda a veces no la
      // tiene cargada en el navegador de la clienta, sobre todo en
      // productos de stock que ya se agotaron).
      const img = it.imagen || (imgs && (imgs.get(it.sku) || imgs.get(String(it.sku || "").replace(/__stock$/, "")))) || "";
      return img ? { ...it, imagen: img } : it;
    }),
  };
}

/* SKU -> foto, del catálogo y de la tabla de Stock en México. */
async function fotosPorSku() {
  const m = new Map();
  const fix = (v) => { v = String(v || "").trim(); return !v ? "" : /^https?:/.test(v) ? v : `/${v.replace(/^\.?\//, "")}`; };
  try { (await loadCatalog()).rows.forEach((r) => { if (r.SKU && r.Imagen) m.set(r.SKU, fix(r.Imagen)); }); } catch (err) { console.error("customer-orders catálogo:", err.message); }
  try { (await loadStock()).rows.forEach((r) => { if (r.SKU && r.Imagen) m.set(r.SKU, fix(r.Imagen)); }); } catch (err) { console.error("customer-orders stock:", err.message); }
  return m;
}

function jsonResponse(statusCode, obj) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(obj),
  };
}
