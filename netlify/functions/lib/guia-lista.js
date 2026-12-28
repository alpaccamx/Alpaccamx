// Guía hecha por adelantado ("Guía lista · falta empacar"): Mae ya pagó la
// guía, pero la caja todavía no está armada. Se guarda en "guiaLista", NO en
// trackingNumber: así el pedido no cuenta como enviado en ningún lado (admin,
// revisión de entregas, juntar pedidos). Cuando sale la caja, se pasa a
// trackingNumber y le llega el aviso de "va en camino" (admin-guia-lista.js).

const { getOrder, listOrders, updateOrderFields } = require("./blob-store.js");
const { listoParaEnviar, propagarEnvioJunto } = require("./envio-junto.js");
const { avisarPedidoEnviado, deudaDeCaja, avisarCobroCaja } = require("./aviso-envio.js");
const { avisarPedido, numeroPedido } = require("./order-notify.js");

const tieneGuiaLista = (o) => !!(o && o.guiaLista && o.guiaLista.guia && !o.trackingNumber && !["enviado", "entregado"].includes(o.stage));

/* Los pedidos ligados a este que ya están listos: van en la misma caja. */
async function ligadosListos(order) {
  if (!order.envioJunto) return [];
  return (await listOrders()).filter((x) => x.id !== order.id && x.envioJunto === order.envioJunto && listoParaEnviar(x));
}

/* Por qué no se puede hacer (texto para Mae), o "" si sí. */
async function motivoNoGuiaLista(order) {
  if (order.status !== "paid") return "Ese pedido todavía no está pagado.";
  if (order.customer && order.customer.entregaPersonal) return "Ese pedido es de entrega personal: no lleva guía.";
  if (order.trackingNumber || ["enviado", "entregado"].includes(order.stage)) return "Ese pedido ya se envió.";
  if (order.cajaEnvioId) return "Ese pedido va en una caja de Dirección americana: haz la guía desde esa caja.";
  if (!listoParaEnviar({ ...order, enEspera: null })) return "Ese pedido todavía no llega completo a México.";
  return "";
}

async function guardarGuiaLista(order, { guia, paqueteria, kg, dims }) {
  const at = new Date().toISOString();
  const guiaLista = { guia, paqueteria, kg, ...(dims ? { dims } : {}), at };
  const out = [];
  for (const o of [order, ...(await ligadosListos(order))]) out.push(await updateOrderFields(o.id, { guiaLista }));
  return out;
}

/* "Ya la mandé": ahora sí se marca enviado, igual que al hacer una guía normal. */
async function despachar(order) {
  const { guia, paqueteria } = order.guiaLista;
  const at = new Date().toISOString();
  const saved = await updateOrderFields(order.id, { trackingNumber: guia, carrier: paqueteria, shippedAt: at });
  const ligados = await propagarEnvioJunto(saved, "enviado");
  const caja = [saved, ...ligados];
  const deuda = deudaDeCaja(caja);
  if (deuda.total > 0.5) {
    const out = [];
    for (const o of caja) out.push(await updateOrderFields(o.id, { guiaRetenida: true }));
    await avisarCobroCaja(deuda).catch((err) => console.error("aviso de cobro de caja:", err));
    return { orders: out, guiaRetenida: true, debe: deuda.total };
  }
  const whatsappSent = await avisarPedidoEnviado(saved);
  return { orders: caja, whatsappSent };
}

/* Quita la guía (salió mal o Mae la canceló en la paquetería). */
async function quitar(order, motivo) {
  const vieja = order.guiaLista;
  const at = new Date().toISOString();
  const out = [];
  const iguales = order.envioJunto ? (await listOrders()).filter((x) => x.id !== order.id && x.envioJunto === order.envioJunto && tieneGuiaLista(x) && x.guiaLista.guia === vieja.guia) : [];
  for (const o of [order, ...iguales]) {
    out.push(await updateOrderFields(o.id, { guiaLista: null, guiasQuitadas: [...(o.guiasQuitadas || []), { guia: vieja.guia, paqueteria: vieja.paqueteria, at, motivo: String(motivo || "").slice(0, 200) }] }));
  }
  return { orders: out };
}

/* Le avisa que su guía ya está hecha y que su caja se está preparando. No
   dice que ya salió. Si debe envío, no se le manda la guía. */
async function avisarGuiaLista(order) {
  if (deudaDeCaja([order]).total > 0.5) return false;
  const g = order.guiaLista;
  const n = numeroPedido(order);
  await avisarPedido(order, {
    asunto: `Tu guía ya está lista: estamos empacando tu pedido ${n} 📦`,
    titulo: "¡Tu guía ya está lista!",
    texto: `tu pedido ${n} ya tiene guía: ${g.paqueteria} ${g.guia}. Ya estamos empacando tu paquete; el rastreo empieza a moverse cuando la paquetería lo recoja, y te avisamos cuando salga`,
  });
  return true;
}

module.exports = { tieneGuiaLista, motivoNoGuiaLista, ligadosListos, guardarGuiaLista, despachar, quitar, avisarGuiaLista, getOrder, updateOrderFields };
