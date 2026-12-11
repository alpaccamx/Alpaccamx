// Manda un aviso de WhatsApp al dueño del negocio (1) en cuanto un
// cliente hace un pedido nuevo -- aunque todavía no haya pagado -- y (2)
// cuando ese pago se confirma (Mercado Pago aprobado, o transferencia
// confirmada a mano en /admin.html), usando la API de WhatsApp Business
// Cloud de Meta. También manda, en ese mismo momento (2), un mensaje de
// plantilla al CLIENTE confirmándole su pedido.
//
// Los avisos al DUEÑO usan una plantilla aprobada por Meta primero
// (aviso_pedido_nuevo / aviso_pedido_pagado, ver README sección 4) --
// esas se pueden mandar en cualquier momento. Si todavía no existen o
// Meta no las ha aprobado, cae de vuelta a un mensaje de texto libre
// (que solo llega si le escribiste tú al número de WhatsApp Business en
// las últimas 24 horas -- limitación de Meta, no de este código).
//
// Variables de entorno necesarias (Netlify → Site settings →
// Environment variables), ver README sección 4:
//   WHATSAPP_ACCESS_TOKEN   -> token permanente de tu app de WhatsApp Business
//   WHATSAPP_PHONE_NUMBER_ID -> Phone Number ID (número de prueba) para tus
//                              propios avisos como dueña del negocio
//   NOTIFY_WHATSAPP_NUMBER  -> A qué número avisarte a ti, con código de
//                              país, solo dígitos, sin "+" (ej. 5216571920559)
//   WHATSAPP_CUSTOMER_PHONE_NUMBER_ID -> Phone Number ID del número de
//                              producción, para mandarle la confirmación
//                              de pedido al cliente con la plantilla
//                              "confirmacion_pedido" (ver README)
//
// Si falta alguna variable, simplemente no manda ese aviso en particular
// -- no rompe el resto del flujo de pago.

const GRAPH_API_VERSION = "v21.0";

/* Número de WhatsApp de la clienta: México (52) salvo que su teléfono
   sea de Estados Unidos (pais "US" -> 1). */
function waTo(digits, pais) {
  return `${pais === "US" ? "1" : "52"}${digits}`;
}

function formatPriceMXN(n) {
  return (Number(n) || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}

/* Detalle del pedido (productos, total, datos del cliente) que comparten
   el aviso de "pedido nuevo" y el de "pedido pagado" -- solo cambia el
   título de arriba. */
function orderDetailLines(order) {
  const lines = [
    ...(order.items || []).map((it) => `• ${it.nombre} x${it.qty}${it.enStock ? " (en stock)" : ""}`),
    "",
    `Total: ${formatPriceMXN(order.grandTotal)}`,
    `Cliente: ${order.customer?.name || "(sin nombre)"}`,
  ];
  if (order.customer?.phone) lines.push(`Teléfono: ${order.customer.phone}`);
  const direccion = [order.customer?.street, order.customer?.colonia].filter(Boolean).join(", ");
  const direccion2 = [order.customer?.municipio, order.customer?.estado].filter(Boolean).join(", ");
  if (direccion || direccion2 || order.customer?.cp) {
    const cpTxt = order.customer?.cp ? `CP ${order.customer.cp}` : "";
    lines.push(`Dirección: ${[direccion, direccion2, cpTxt].filter(Boolean).join(", ")}`);
  }
  if (order.customer?.referencias) lines.push(`Referencias: ${order.customer.referencias}`);
  if (order.customer?.notes) lines.push(`Notas: ${order.customer.notes}`);
  return lines;
}

function sourceLabel(order) {
  return order.source === "mercadopago" ? "Mercado Pago" : "transferencia";
}

/* Aviso al crear el pedido -- se manda de inmediato, ANTES de que se
   confirme el pago (con Mercado Pago puede que el cliente ni siquiera
   termine de pagar). Sirve para que sepas que alguien está comprando. */
function orderCreatedMessage(order) {
  const lines = [
    `🆕 *Pedido nuevo (${sourceLabel(order)}) -- aún sin confirmar*`,
    "",
    ...orderDetailLines(order),
  ];
  return lines.join("\n");
}

function orderPaidMessage(order) {
  const lines = [
    `🛒 *Nuevo pedido pagado (${sourceLabel(order)})*`,
    "",
    ...orderDetailLines(order),
  ];
  return lines.join("\n");
}

/* Respaldo: si el número de avisos de Mae (WHATSAPP_PHONE_NUMBER_ID) no
   funciona -- Meta lo dio de baja o el token ya no tiene permiso --, el
   aviso le llega por el número de producción con la plantilla aprobada
   "aviso_pedido" (la misma de los avisos a clientas). */
async function avisoMaeRespaldo(text) {
  const to = process.env.NOTIFY_WHATSAPP_NUMBER || "5216571920559";
  const r = await notifyCustomerTemplate("aviso_pedido", { phone: to, name: "Mae", texto: text });
  if (!r.ok) console.error("Tampoco salió el aviso a Mae por el número de producción:", r.error);
  return r.ok;
}

async function notifySellerWhatsApp(text) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const to = process.env.NOTIFY_WHATSAPP_NUMBER;
  if (!accessToken || !phoneNumberId || !to) return avisoMaeRespaldo(text);

  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: text },
      }),
    });
    const resBody = await res.text();
    if (!res.ok) {
      console.error("Error enviando aviso de WhatsApp:", res.status, resBody);
      return avisoMaeRespaldo(text);
    }
    console.log("Aviso de WhatsApp aceptado por Meta:", resBody);
    return true;
  } catch (err) {
    console.error("Error de red enviando aviso de WhatsApp:", err);
    return avisoMaeRespaldo(text);
  }
}

/* Igual que notifySellerWhatsApp(), pero con una PLANTILLA aprobada por
   Meta en vez de texto libre -- estas sí se pueden mandar en cualquier
   momento, sin depender de la regla de "el destinatario te escribió en
   las últimas 24 horas" (ver README sección 4). Regresa true/false según
   si Meta la aceptó, para que quien la llame pueda usar un respaldo si
   la plantilla todavía no existe/no está aprobada. */
async function notifySellerWhatsAppTemplate(templateName, params) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const to = process.env.NOTIFY_WHATSAPP_NUMBER;
  if (!accessToken || !phoneNumberId || !to) return false;

  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: templateName,
          language: { code: "es_MX" },
          components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text: String(text) })) }],
        },
      }),
    });
    const resBody = await res.text();
    if (!res.ok) {
      console.error(`Error mandando la plantilla "${templateName}" al dueño:`, res.status, resBody);
      return false;
    }
    console.log(`Plantilla "${templateName}" aceptada por Meta:`, resBody);
    return true;
  } catch (err) {
    console.error(`Error de red mandando la plantilla "${templateName}" al dueño:`, err);
    return false;
  }
}

/* Estas dos son las que hay que llamar desde el resto del código (en vez
   de notifySellerWhatsApp + orderCreatedMessage/orderPaidMessage
   directo): intentan primero la plantilla aprobada (aviso_pedido_nuevo /
   aviso_pedido_pagado -- ver README sección 4) y, si todavía no existe o
   no está aprobada, caen de vuelta al mensaje de texto libre de siempre
   -- así el aviso nunca se pierde mientras Meta aprueba la plantilla, y
   en cuanto la apruebe empieza a usarla sola, sin necesidad de otro
   deploy. */
async function notifySellerOrderCreated(order) {
  const params = [sourceLabel(order), order.customer?.name || "cliente", formatPriceMXN(order.grandTotal)];
  const sent = await notifySellerWhatsAppTemplate("aviso_pedido_nuevo", params);
  if (!sent) await notifySellerWhatsApp(orderCreatedMessage(order));
}

async function notifySellerOrderPaid(order) {
  const params = [sourceLabel(order), order.customer?.name || "cliente", formatPriceMXN(order.grandTotal)];
  const sent = await notifySellerWhatsAppTemplate("aviso_pedido_pagado", params);
  if (!sent) await notifySellerWhatsApp(orderPaidMessage(order));
}

/* Confirmación de pedido para el CLIENTE (no para ti) -- se manda con la
   plantilla de WhatsApp "confirmacion_pedido" (tiene que estar ya
   aprobada por Meta, ver README) porque es un mensaje que inicia el
   negocio, no una respuesta dentro de una conversación abierta. Usa el
   número de PRODUCCIÓN (WHATSAPP_CUSTOMER_PHONE_NUMBER_ID), no el de
   prueba que se usa para tus propios avisos. */
async function notifyCustomerOrderConfirmed(order) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_CUSTOMER_PHONE_NUMBER_ID;
  const phoneDigits = String(order.customer?.phone || "").replace(/[^0-9]/g, "");
  if (!accessToken || !phoneNumberId || phoneDigits.length !== 10) return;

  const to = waTo(phoneDigits, order.customer?.phoneCountry);
  const orderNumber = order.id.slice(0, 8).toUpperCase();
  const total = formatPriceMXN(order.grandTotal);
  const name = order.customer?.name || "cliente";

  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: "confirmacion_pedido",
          language: { code: "es_MX" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: name },
                { type: "text", text: orderNumber },
                { type: "text", text: total },
              ],
            },
          ],
        },
      }),
    });
    const resBody = await res.text();
    if (!res.ok) {
      console.error("Error mandando confirmación de pedido al cliente:", res.status, resBody);
    } else {
      console.log("Confirmación de pedido al cliente aceptada por Meta:", resBody);
    }
  } catch (err) {
    console.error("Error de red mandando confirmación de pedido al cliente:", err);
  }
}

/* Aviso de texto libre al dueño cuando un pago aprobado necesita revisión
   manual (monto distinto al pedido, o pago llegó a un pedido cancelado). */
async function notifySellerPaymentNeedsReview(order, reason) {
  const text = `⚠️ Pago de Mercado Pago que necesita revisión. Pedido #${String(order.id).slice(0, 8)} de ${order.customer?.name || "cliente"}, total ${formatPriceMXN(order.grandTotal)}. Motivo: ${reason}. Revísalo en /admin.html antes de surtir.`;
  await notifySellerWhatsApp(text);
}

/* Aviso de "ya recibimos tu pedido, lo estamos revisando" para el
   CLIENTE -- se manda justo cuando se crea el pedido (ver
   create-order.js), antes de que se confirme el pago. Mismo mecanismo
   que notifyCustomerOrderConfirmed() (plantilla de Meta, número de
   PRODUCCIÓN). Requiere la plantilla "pedido_recibido" aprobada por Meta
   (ver README sección 4). */
async function notifyCustomerOrderPending(order) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_CUSTOMER_PHONE_NUMBER_ID;
  const phoneDigits = String(order.customer?.phone || "").replace(/[^0-9]/g, "");
  if (!accessToken || !phoneNumberId || phoneDigits.length !== 10) return;

  const to = waTo(phoneDigits, order.customer?.phoneCountry);
  const orderNumber = order.id.slice(0, 8).toUpperCase();
  const total = formatPriceMXN(order.grandTotal);
  const name = order.customer?.name || "cliente";

  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: "pedido_recibido",
          language: { code: "es_MX" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: name },
                { type: "text", text: orderNumber },
                { type: "text", text: total },
              ],
            },
          ],
        },
      }),
    });
    const resBody = await res.text();
    if (!res.ok) {
      console.error("Error mandando aviso de pedido recibido al cliente:", res.status, resBody);
    } else {
      console.log("Aviso de pedido recibido al cliente aceptado por Meta:", resBody);
    }
  } catch (err) {
    console.error("Error de red mandando aviso de pedido recibido al cliente:", err);
  }
}

/* Aviso de "tu pedido ya va en camino" para el CLIENTE, con la guía y la
   paquetería -- mismo mecanismo que notifyCustomerOrderConfirmed() (usa
   una plantilla de Meta porque es un mensaje que inicia el negocio, y el
   número de PRODUCCIÓN). Se manda solo cuando se guarda/genera una guía
   (ver admin-add-tracking.js y admin-generate-guide.js); el botón manual
   "Actualizar y avisar por WhatsApp" de /admin.html sigue disponible como
   respaldo, por si la plantilla todavía no está aprobada o el teléfono no
   tiene el formato esperado. Requiere la plantilla "pedido_enviado"
   aprobada por Meta (ver README sección 4). */
async function notifyCustomerOrderShipped(order) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_CUSTOMER_PHONE_NUMBER_ID;
  const phoneDigits = String(order.customer?.phone || "").replace(/[^0-9]/g, "");
  if (!accessToken || !phoneNumberId || phoneDigits.length !== 10) return false;

  const to = waTo(phoneDigits, order.customer?.phoneCountry);
  const name = order.customer?.name || "cliente";
  const trackingNumber = order.trackingNumber || "";
  const carrier = order.carrier || "tu paquetería";

  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: "pedido_enviado",
          language: { code: "es_MX" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: name },
                { type: "text", text: trackingNumber },
                { type: "text", text: carrier },
              ],
            },
          ],
        },
      }),
    });
    const resBody = await res.text();
    if (!res.ok) {
      console.error("Error mandando aviso de envío al cliente:", res.status, resBody);
      return false;
    }
    console.log("Aviso de envío al cliente aceptado por Meta:", resBody);
    return true;
  } catch (err) {
    console.error("Error de red mandando aviso de envío al cliente:", err);
    return false;
  }
}

/* Seguimiento post-entrega para el CLIENTE -- se manda cuando
   check-deliveries-scheduled.js detecta (vía Shippo) que la guía ya se
   entregó, preguntando si todo llegó bien. Mismo mecanismo que las
   demás (plantilla de Meta, número de PRODUCCIÓN). Requiere la
   plantilla "pedido_entregado" aprobada por Meta (ver README sección 4). */
async function notifyCustomerOrderDelivered(order) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_CUSTOMER_PHONE_NUMBER_ID;
  const phoneDigits = String(order.customer?.phone || "").replace(/[^0-9]/g, "");
  if (!accessToken || !phoneNumberId || phoneDigits.length !== 10) return;

  const to = waTo(phoneDigits, order.customer?.phoneCountry);
  const orderNumber = order.id.slice(0, 8).toUpperCase();
  const name = order.customer?.name || "cliente";

  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: "pedido_entregado",
          language: { code: "es_MX" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: name },
                { type: "text", text: orderNumber },
              ],
            },
          ],
        },
      }),
    });
    const resBody = await res.text();
    if (!res.ok) {
      console.error("Error mandando aviso de pedido entregado al cliente:", res.status, resBody);
    } else {
      console.log("Aviso de pedido entregado al cliente aceptado por Meta:", resBody);
    }
  } catch (err) {
    console.error("Error de red mandando aviso de pedido entregado al cliente:", err);
  }
}

/* Aviso de la dirección americana (Shop with Mae) para la CLIENTA: cada
   vez que Mae cambia algo de su paquete, compra o envío. Plantilla
   "aviso_casillero" aprobada por Meta (ver README), con 2 variables:
   nombre y el texto del aviso. Mismo número de PRODUCCIÓN que los demás
   avisos al cliente. Si falta configuración o el teléfono no tiene 10
   dígitos, no hace nada. */
async function notifyCustomerSwm(aviso) {
  return notifyCustomerTemplate("aviso_casillero", aviso);
}

/* Igual que arriba pero para cualquier plantilla de aviso con 2 variables
   (nombre y texto): "aviso_casillero" (dirección americana) y
   "aviso_pedido" (pedidos de la tienda). */
async function notifyCustomerTemplate(template, { phone, name, texto, pais }) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_CUSTOMER_PHONE_NUMBER_ID;
  const digits = String(phone || "").replace(/[^0-9]/g, "").replace(/^(?:52)?1?(\d{10})$/, "$1");
  if (!accessToken || !phoneNumberId || digits.length !== 10 || !texto) return { ok: false, error: "Falta configuración, teléfono o texto." };
  // Meta no acepta saltos de línea ni muchos espacios seguidos en las variables.
  const limpio = (t, n) => String(t).replace(/\s+/g, " ").trim().slice(0, n);
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: waTo(digits, pais),
        type: "template",
        template: {
          name: template,
          language: { code: "es_MX" },
          components: [{ type: "body", parameters: [
            { type: "text", text: limpio(name || "", 40).split(" ")[0] || "hola" },
            // La plantilla completa no puede pasar de 1024 caracteres.
            { type: "text", text: limpio(texto, 850) },
          ] }],
        },
      }),
    });
    const body = await res.text();
    if (!res.ok) console.error(`Error mandando ${template}:`, res.status, body);
    return { ok: res.ok, status: res.status, error: res.ok ? "" : body.slice(0, 500) };
  } catch (err) {
    console.error(`Error de red mandando ${template}:`, err);
    return { ok: false, error: String(err && err.message || err) };
  }
}

module.exports = {
  notifyCustomerSwm,
  notifyCustomerTemplate,
  notifySellerOrderCreated,
  notifySellerOrderPaid,
  notifyCustomerOrderPending,
  notifyCustomerOrderConfirmed,
  notifySellerPaymentNeedsReview,
  notifyCustomerOrderShipped,
  notifyCustomerOrderDelivered,
};
