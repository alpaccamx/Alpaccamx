// Envía correos (confirmación de pedido, recuperación de contraseña, etc.)
// usando la API de Resend.
//
// Variables de entorno necesarias (Netlify → Site settings → Environment
// variables):
//   RESEND_API_KEY   -> API key de tu cuenta de Resend
//   RESEND_FROM_EMAIL -> remitente, ej. "Alpacca <pedidos@alpacca.mx>"
//                        (tiene que ser de un dominio ya verificado en
//                        Resend -- ver README). Si no lo configuras, se usa
//                        "Alpacca <onboarding@resend.dev>" solo como
//                        respaldo de pruebas (Resend limita a quién le
//                        puedes mandar con ese remitente).
//
// Si falta RESEND_API_KEY, sendEmail() simplemente no manda nada (igual
// que las funciones de WhatsApp) -- no rompe el resto del flujo.

const RESEND_API = "https://api.resend.com/emails";

// attachments (opcional): [{ filename, content: base64 }] -- p. ej. las
// fotos del paquete que acaba de llegar a la dirección americana.
async function sendEmail({ to, subject, html, attachments }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !to) return { sent: false };

  const from = process.env.RESEND_FROM_EMAIL || "Alpacca <onboarding@resend.dev>";

  try {
    const res = await fetch(RESEND_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ from, to, subject, html, ...(attachments && attachments.length ? { attachments } : {}) }),
    });
    const resBody = await res.text();
    if (!res.ok) {
      console.error("Error mandando correo:", res.status, resBody);
      return { sent: false };
    }
    console.log("Correo aceptado por Resend:", resBody);
    return { sent: true };
  } catch (err) {
    console.error("Error de red mandando correo:", err);
    return { sent: false };
  }
}

function formatPriceMXN(n) {
  return (Number(n) || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}

/* Plantilla base compartida por todos los correos -- header con el
   nombre de la tienda y un pie de página simple. */
// URL pública del logo (mascota + nombre) para el encabezado de los
// correos -- tiene que ser una URL absoluta (no una ruta relativa como
// "./assets/...") porque el correo se ve fuera del sitio, en el cliente
// de correo de quien lo recibe.
const MASCOT_URL = "https://alpacca.mx/assets/email/alpaca-ayuda.png";
const HEADER_URL = "https://alpacca.mx/assets/email/encabezado-correo.png";
const WHATSAPP_URL = "https://wa.me/5216571920559";

/* Plantilla de todos los correos: franja rosa con la alpaca y el logo,
   tarjeta blanca redondeada y pie con botón de WhatsApp. Va en tablas
   (no divs con flex) porque así se ve igual en Gmail, Outlook y Apple Mail. */
function baseEmailHTML(bodyHTML) {
  // Nunito (redondeada, va con la alpaca). Gmail no carga fuentes externas
  // y usa Helvetica/Arial; Apple Mail, iPhone y Outlook sí la muestran.
  return `
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>@import url("https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap"); .alp, .alp td, .alp p, .alp a, .alp h2, .alp span, .alp b { font-family: 'Nunito', Helvetica, Arial, sans-serif; }</style>
  <div style="background:#fdf0f5;padding:24px 10px;margin:0;">
    <table class="alp" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;font-family:'Nunito',Helvetica,Arial,sans-serif;color:#2b2430;">
      <tr><td style="background:#f6cadb;border-radius:20px 20px 0 0;padding:16px 20px 10px;text-align:center;">
        <img src="${HEADER_URL}" alt="Alpacca" width="290" style="width:290px;max-width:100%;height:auto;display:inline-block;" />
      </td></tr>
      <tr><td style="background:#ffffff;border-radius:0 0 20px 20px;padding:26px 24px 28px;box-shadow:0 2px 10px rgba(196,70,110,.08);font-size:15px;line-height:1.5;">
        ${bodyHTML}
      </td></tr>
      <tr><td style="padding:22px 10px 6px;text-align:center;">
        <img src="${MASCOT_URL}" alt="" width="96" style="width:96px;height:auto;display:inline-block;margin:0 0 6px;" />
        <p style="margin:0 0 10px;font-size:13px;color:#6f6474;">¿Dudas? Estamos para ayudarte 💗</p>
        <a href="${WHATSAPP_URL}" style="display:inline-block;background:#25D366;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:10px 20px;border-radius:999px;">💬 Escríbenos por WhatsApp</a>
        <p style="margin:16px 0 0;font-size:12px;color:#9a8f9e;">Alpacca · Lo mejor de Corea, Japón y EE.UU. hasta tu puerta<br><a href="https://alpacca.mx" style="color:#c4466e;text-decoration:none;">alpacca.mx</a></p>
      </td></tr>
    </table>
  </div>`;
}

function resetPasswordEmailHTML(name, resetUrl) {
  return baseEmailHTML(`
    <p>¡Hola${name ? " " + name : ""}!</p>
    <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta en Alpacca. Si fuiste tú, da clic en el botón de abajo (el link es válido por 1 hora):</p>
    <p style="text-align: center; margin: 24px 0;">
      <a href="${resetUrl}" style="background: #e07a8f; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 999px; font-weight: 700; display: inline-block;">Restablecer mi contraseña</a>
    </p>
    <p style="font-size: 13px; color: #777;">Si tú no pediste esto, puedes ignorar este correo -- tu contraseña sigue igual.</p>
  `);
}

/* Desglosa subtotal + envío (Corea/nacional por separado si aplica, o un
   solo renglón de envío si no). A diferencia de totalsBreakdownHTML() en
   admin.js (que siempre muestra todo a precio de transferencia más la
   comisión aparte, para que Mae vea su costo real), aquí cada renglón se
   muestra YA al precio que de verdad se cobró: si se pagó con tarjeta, se
   usa el desglose de envío a precio de tarjeta (shippingKoreaMXNTarjeta /
   shippingNacionalMXNTarjeta) para que los renglones cuadren con
   order.subtotal/shippingMXN (ya tarjeta) sin necesidad de mostrar una
   comisión aparte -- cobrarla como renglón separado está prohibido en
   México. */
function orderBreakdownRowsHTML(order) {
  const isTarjeta = order.source === "mercadopago";
  const subtotal = Number(order.subtotal) || 0;
  const shippingMXN = Number(order.shippingMXN) || 0;
  const shippingKoreaMXN = isTarjeta
    ? Number(order.shippingKoreaMXNTarjeta) || 0
    : Number(order.shippingKoreaMXN) || 0;
  const shippingNacionalMXN = isTarjeta
    ? Number(order.shippingNacionalMXNTarjeta) || 0
    : Number(order.shippingNacionalMXN) || 0;

  const row = (label, amount) =>
    `<div style="display:flex;justify-content:space-between;font-size:14px;padding:2px 0;"><span>${label}</span><span>${formatPriceMXN(amount)}</span></div>`;

  const rows = [row("Subtotal productos", subtotal)];
  if (shippingKoreaMXN > 0 || shippingNacionalMXN > 0) {
    if (shippingKoreaMXN > 0) rows.push(row("🌏 Envío Corea", shippingKoreaMXN));
    if (shippingNacionalMXN > 0) rows.push(row("🚚 Envío nacional", shippingNacionalMXN));
  } else if (shippingMXN > 0) {
    rows.push(row("Envío", shippingMXN));
  }
  if (order.extras && Number(order.extras.embalajeMXN) > 0) rows.push(row("📦 Embalaje extra", Number(order.extras.embalajeMXN)));
  if (order.extras && Number(order.extras.seguroMXN) > 0) rows.push(row("🛡️ Seguro adicional del envío (de la paquetería)", Number(order.extras.seguroMXN)));
  if (order.pedidoCompartido) {
    rows.push(`<div style="display:flex;justify-content:space-between;font-size:14px;padding:2px 0;color:#5b3fa0;"><span>👯 Pedido compartido de Corea (${order.cupon || ""})</span><span>Sin mínimo</span></div>`);
  }
  if (order.descuento > 0) {
    rows.push(`<div style="display:flex;justify-content:space-between;font-size:14px;padding:2px 0;color:#9b2c4f;"><span>🎟️ Cupón ${order.cupon || ""}</span><span>−${formatPriceMXN(order.descuento)}</span></div>`);
  }
  if (order.customer && order.customer.entregaPersonal) {
    rows.push(`<div style="display:flex;justify-content:space-between;font-size:14px;padding:2px 0;"><span>📍 Entrega personal en Ciudad Juárez</span><span>Sin costo</span></div>`);
  }
  return rows.join("");
}

function paymentMethodLabel(order) {
  return order.source === "mercadopago" ? "💳 Pago con tarjeta" : "🏦 Pago por transferencia";
}

/* Se manda justo cuando el pedido se crea (ver create-order.js), ANTES
   de que Mae lo confirme -- para que la clienta sepa que ya llegó y está
   en revisión, en vez de quedarse sin ninguna señal hasta la
   confirmación. */
function orderPendingEmailHTML(order) {
  const itemsHTML = (order.items || [])
    .map((it) => `<li>${it.nombre} x${it.qty}</li>`)
    .join("");
  return baseEmailHTML(`
    <p>¡Hola${order.customer?.name ? " " + order.customer.name : ""}! 💗</p>
    <p>Recibimos tu pedido y lo estamos revisando. En cuanto confirme tu pago te aviso y lo preparo con mucho cariño para enviarlo.</p>
    <p style="font-weight: 700; margin-top: 16px;">Pedido #${order.id.slice(0, 8).toUpperCase()}</p>
    <ul style="padding-left: 18px; font-size: 14px;">${itemsHTML}</ul>
    <div style="margin-top: 12px; padding-top: 12px; border-top: 1px dashed #eee;">
      ${orderBreakdownRowsHTML(order)}
    </div>
    <p style="font-weight: 800; color: #e07a8f; font-size: 18px; margin-top: 8px;">Total: ${formatPriceMXN(order.grandTotal)}</p>
    <p style="font-size: 13px; color: #777;">${paymentMethodLabel(order)}</p>
    <p>¡Gracias por tu compra!</p>
  `);
}

function orderConfirmedEmailHTML(order) {
  const itemsHTML = (order.items || [])
    .map((it) => `<li>${it.nombre} x${it.qty}</li>`)
    .join("");
  return baseEmailHTML(`
    <p>¡Hola${order.customer?.name ? " " + order.customer.name : ""}! 💗</p>
    <p>Ya confirmé tu pedido y lo estoy preparando con mucho cariño. En cuanto lo envíe te aviso con tu número de guía.</p>
    <p style="font-weight: 700; margin-top: 16px;">Pedido #${order.id.slice(0, 8).toUpperCase()}</p>
    <ul style="padding-left: 18px; font-size: 14px;">${itemsHTML}</ul>
    <div style="margin-top: 12px; padding-top: 12px; border-top: 1px dashed #eee;">
      ${orderBreakdownRowsHTML(order)}
    </div>
    <p style="font-weight: 800; color: #e07a8f; font-size: 18px; margin-top: 8px;">Total: ${formatPriceMXN(order.grandTotal)}</p>
    <p style="font-size: 13px; color: #777;">${paymentMethodLabel(order)}</p>
    <p>¡Gracias por confiar en mí!</p>
  `);
}

function orderShippedEmailHTML(order) {
  const trackingLine = order.carrier
    ? `Guía: ${order.trackingNumber} · ${order.carrier}`
    : `Guía: ${order.trackingNumber}`;
  return baseEmailHTML(`
    <p>¡Hola${order.customer?.name ? " " + order.customer.name : ""}! 📦</p>
    <p>Tu pedido ya va en camino.</p>
    <p style="font-weight: 700; margin-top: 16px;">Pedido #${order.id.slice(0, 8).toUpperCase()}</p>
    <p style="font-size: 14px;">${trackingLine}</p>
    <p>Puedes ver el estatus y rastrear tu guía desde "Mi cuenta" en el sitio.</p>
    <p>¡Gracias por tu compra!</p>
  `);
}

/* Seguimiento post-entrega -- se manda cuando check-deliveries-scheduled.js
   detecta (vía Shippo) que una guía ya se marcó como entregada, para
   preguntarle a la clienta si todo llegó bien. */
function orderDeliveredEmailHTML(order) {
  return baseEmailHTML(`
    <p>¡Hola${order.customer?.name ? " " + order.customer.name : ""}! 📦💗</p>
    <p>Vimos que tu pedido ya fue entregado. ¿Todo llegó bien?</p>
    <p style="font-weight: 700; margin-top: 16px;">Pedido #${order.id.slice(0, 8).toUpperCase()}</p>
    <p>Si algo no llegó como esperabas, contáctame y lo resolvemos. ¡Gracias por confiar en Alpacca!</p>
  `);
}

function orderCancelledEmailHTML(order) {
  return baseEmailHTML(`
    <p>¡Hola${order.customer?.name ? " " + order.customer.name : ""}!</p>
    <p>Tu pedido se canceló y no se realizó ningún cobro.</p>
    <p style="font-weight: 700; margin-top: 16px;">Pedido #${order.id.slice(0, 8).toUpperCase()}</p>
    <p>Si crees que esto es un error o tienes dudas, contáctanos y con gusto te ayudamos.</p>
  `);
}

module.exports = {
  sendEmail,
  baseEmailHTML,
  formatPriceMXN,
  resetPasswordEmailHTML,
  orderPendingEmailHTML,
  orderConfirmedEmailHTML,
  orderShippedEmailHTML,
  orderDeliveredEmailHTML,
  orderCancelledEmailHTML,
};
