// "📦 Armar pedido" en /admin.html: Mae va palomeando lo que ya echó a la
// caja. Lo que no encontró (se vendió de más, no se descontó del stock...)
// se quita del pedido y se le avisa a la clienta que se le reembolsa.
//
// Requiere el header "x-admin-key".
//   POST { orderId, progreso: { "<i>": piezasEnCaja } }
//        -> guarda el avance (para seguir en otro momento o en otro aparato)
//   POST { orderId, faltantes: [{ i, qty }], restarStock?: true }
//        -> quita esas piezas del pedido, apunta el reembolso pendiente y le
//           avisa a la clienta por correo y WhatsApp. NO regresa las piezas
//           al stock (no existen); con restarStock, además resta esas
//           piezas de "Piezas Disponibles" (el stock decía que había más de
//           las que de verdad hay).
//        También en pedidos por confirmar con comprobante (antes de "Ya me pagó").
//   POST { orderId, deshacerFaltantes: true, regresarStock? } -> se equivocó: lo
//        último que marcó como faltante regresa al pedido, sin aviso.
//   (faltantes acepta avisar: false para no avisarle a la clienta)
//   POST { orderId, reembolsado: true } -> ya se hizo el reembolso
//   POST { cotizarEnvio: { orderIds, kg, alto?, ancho?, largo? } }
//        -> cuánto cobrarle de envío por la caja (tabla nacional − lo que
//           ya pagó de envío + consolidación si van varios pedidos)
//   POST { cobrarEnvio: { orderIds, monto, kg, alto?, ancho?, largo?, desglose, avisar? } }
//        -> suma ese cobro al primer pedido (le sale "Te falta pagar" en
//           Mis pedidos) y le avisa. Monto 0 quita el cobro.

const { getOrder, updateOrderFields, reserveOrderStock } = require("./lib/blob-store.js");
const { checkAdminKey } = require("./lib/admin-auth.js");
const { avisarPedido, numeroPedido, fmtMXN, esc, conDetalle, WHATSAPP_MAE, avisarMae } = require("./lib/order-notify.js");
const { applySheetStockDelta } = require("./lib/google-sheets.js");
const { loadPricingData, nacionalShippingMXN } = require("./lib/pricing.js");
const { pesoVolumetrico, pesoCobrable, consolidacionPorPeso } = require("./lib/swm-pricing.js");

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };
  const auth = checkAdminKey(event);
  if (!auth.configured) return json(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  if (!auth.valid) return json(401, { error: "Clave de administrador incorrecta." });
  let b;
  try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "JSON inválido." }); }

  try {
    // 🚚 Cobro de envío de la caja (paso al final del checklist): con el
    // peso y las medidas se calcula lo que cuesta mandarla según la tabla
    // de envío nacional, se le resta lo que ya pagó de envío en esos
    // pedidos y se suma la consolidación si van varios. Mae puede cambiar
    // el monto antes de cobrarlo.
    if (b.cotizarEnvio) {
      const q = await cotizarCaja(b.cotizarEnvio);
      return q.error ? json(400, q) : json(200, q);
    }
    if (b.cobrarEnvio) return await cobrarCaja(b.cobrarEnvio);

    const order = await getOrder(String(b.orderId || ""));
    if (!order) return json(404, { error: "No encontré ese pedido." });
    const items = order.items || [];

    if (b.progreso && typeof b.progreso === "object") {
      const progreso = {};
      items.forEach((it, i) => {
        const n = Math.max(0, Math.min(Number(it.qty) || 0, Math.floor(Number(b.progreso[i]) || 0)));
        if (n) progreso[i] = n;
      });
      const saved = await updateOrderFields(order.id, { armado: { progreso, at: new Date().toISOString() } });
      return json(200, { orders: [saved] });
    }

    if (Array.isArray(b.faltantes)) {
      // También antes de confirmar el pago, si ya subió su comprobante (lo que
      // pagó es el total que tenía el pedido).
      const porConfirmar = order.status === "pending" && order.hasPaymentProof;
      if (order.status !== "paid" && !porConfirmar) return json(400, { error: "Solo se puede en pedidos pagados o con comprobante." });
      const quitar = new Map();
      for (const f of b.faltantes) {
        const i = Number(f.i);
        const it = items[i];
        const q = Math.min(Number(it && it.qty) || 0, Math.floor(Number(f.qty) || 0));
        if (it && q > 0) quitar.set(i, q);
      }
      if (!quitar.size) return json(400, { error: "No marcaste nada que falte." });

      const at = new Date().toISOString();
      const faltan = [];
      let reembolso = 0;
      let menosBase = 0;
      const nuevos = [];
      items.forEach((it, i) => {
        const q = quitar.get(i) || 0;
        if (q) {
          faltan.push({ ...it, qty: q });
          reembolso += (Number(it.precio) || 0) * q;
          menosBase += (Number(it.precioBase != null ? it.precioBase : it.precio) || 0) * q;
        }
        if ((Number(it.qty) || 0) - q > 0) nuevos.push({ ...it, qty: it.qty - q });
      });
      reembolso = r2(reembolso);

      // El avance de armado se recorre: los índices cambian al quitar renglones.
      const prog = (order.armado && order.armado.progreso) || {};
      const progreso = {};
      let j = 0;
      items.forEach((it, i) => {
        if ((Number(it.qty) || 0) - (quitar.get(i) || 0) > 0) {
          const n = Math.min(Number(prog[i]) || 0, it.qty - (quitar.get(i) || 0));
          if (n) progreso[j] = n;
          j++;
        }
      });

      const pagado = order.montoPagado != null ? Number(order.montoPagado) : Number(order.grandTotal) || 0;
      const previo = (order.reembolso && Number(order.reembolso.monto)) || 0;
      const saved = await updateOrderFields(order.id, {
        items: nuevos,
        subtotal: r2((Number(order.subtotal) || 0) - reembolso),
        ...(order.subtotalBase != null ? { subtotalBase: r2(Number(order.subtotalBase) - menosBase) } : {}),
        grandTotal: r2((Number(order.grandTotal) || 0) - reembolso),
        montoPagado: pagado,
        faltantes: [...(order.faltantes || []), ...faltan.map((it) => ({ sku: it.sku || "", nombre: it.nombre, marca: it.marca || "", qty: it.qty, precio: it.precio, at }))],
        reembolso: { monto: r2(previo + reembolso), status: "pendiente", at },
        armado: { progreso, at },
        editedAt: at,
      });

      // Por confirmar: lo apartado sigue a lo que quedó en el pedido.
      if (porConfirmar) await reserveOrderStock(saved).catch((err) => console.error("admin-pack-order apartado:", err));

      // Restar del stock de la tienda lo que en realidad no hay (solo
      // productos de stock).
      let stockAjustado = false;
      if (b.restarStock) {
        const delta = {};
        faltan.filter((it) => it.enStock && it.sku).forEach((it) => { delta[it.sku] = (delta[it.sku] || 0) + it.qty; });
        if (Object.keys(delta).length) {
          stockAjustado = await applySheetStockDelta(delta).then(() => true).catch((err) => { console.error("admin-pack-order stock:", err); return false; });
        }
      }

      if (b.avisar === false) return json(200, { orders: [saved], reembolso, stockAjustado });

      // Aviso a la clienta.
      const n = numeroPedido(order);
      const conNombre = await conDetalle(faltan).catch(() => faltan);
      const lista = conNombre.map((it) => `${it.detalle || `${it.marca ? `${it.marca} ` : ""}${it.nombre}`}${it.qty > 1 ? ` ×${it.qty}` : ""}`);
      const tarjeta = order.source === "mercadopago";
      const comoReembolso = tarjeta ? "Te lo regresamos a tu tarjeta por Mercado Pago" : "Escríbenos por WhatsApp para hacerte tu reembolso";
      const seguir = nuevos.length ? "El resto de tu pedido sigue su camino normal" : "";
      await avisarPedido(saved, {
        asunto: `Tu pedido ${n}: se nos agotó un producto y te lo reembolsamos`,
        titulo: "Se nos agotó un producto de tu pedido 🙏",
        texto: [`al ${porConfirmar ? "revisar" : "armar"} tu pedido ${n} nos dimos cuenta de que ya no teníamos: ${lista.join(", ")}. Perdón por el inconveniente`, `Te reembolsamos ${fmtMXN(reembolso)}`, comoReembolso, seguir].filter(Boolean).join(" · "),
        intro: `<p style="font-size:15px;margin:0 0 12px;">Al ${porConfirmar ? "revisar" : "armar"} tu pedido nos dimos cuenta de que ya no teníamos:</p>
          <ul style="font-size:15px;margin:0 0 12px;padding-left:20px;">${lista.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
          <p style="font-size:15px;margin:0 0 12px;">Perdón por el inconveniente. <b>Te reembolsamos ${esc(fmtMXN(reembolso))}</b>.${seguir ? ` ${esc(seguir)}.` : ""}</p>`,
        html: tarjeta
          ? `<p style="font-size:14px;margin:0;">${esc(comoReembolso)}; puede tardar unos días en verse en tu estado de cuenta.</p>`
          : `<p style="margin:0;"><a href="https://wa.me/${WHATSAPP_MAE}" style="display:inline-block;background:#25D366;color:#fff;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:999px;">💬 ${esc(comoReembolso)}</a></p>`,
      });

      // Recordatorio a Mae: el reembolso lo hace ella (con tarjeta, desde
      // Mercado Pago; la clienta no va a escribir porque se le dijo que le
      // regresa solo a su tarjeta).
      const quien = (order.customer && order.customer.name) || "la clienta";
      await avisarMae(tarjeta
        ? `reembolso pendiente de ${fmtMXN(reembolso)} a ${quien} (pedido ${n}). Pagó con tarjeta: hazlo tú en Mercado Pago > Actividad > pago ${order.paymentId || ""} > Devolver dinero (parcial). A ella se le dijo que le llega solo a su tarjeta. Luego toca "Ya le reembolsé" en el admin`
        : `reembolso pendiente de ${fmtMXN(reembolso)} a ${quien} (pedido ${n}). Pagó por transferencia: te va a escribir con su cuenta. Luego toca "Ya le reembolsé" en el admin`);

      return json(200, { orders: [saved], reembolso, lista, stockAjustado });
    }

    // Mae se equivocó al marcar lo que faltó: las piezas del último grupo que
    // marcó regresan al pedido (y su reembolso se quita). Sin aviso a la
    // clienta. Con regresarStock, también regresan al stock de la tienda
    // (si al marcarlas se restaron).
    if (b.deshacerFaltantes) {
      const falt = order.faltantes || [];
      if (!falt.length) return json(400, { error: "Este pedido no tiene productos marcados como faltantes." });
      const ultimo = falt.reduce((m, f) => (String(f.at || "") > m ? String(f.at || "") : m), "");
      const regresan = falt.filter((f) => String(f.at || "") === ultimo);
      const quedan = falt.filter((f) => String(f.at || "") !== ultimo);
      const nuevos = items.map((it) => ({ ...it }));
      let monto = 0;
      for (const f of regresan) {
        monto += (Number(f.precio) || 0) * (Number(f.qty) || 0);
        const ya = nuevos.find((it) => f.sku && it.sku === f.sku && Number(it.precio) === Number(f.precio));
        if (ya) ya.qty = (Number(ya.qty) || 0) + (Number(f.qty) || 0);
        else nuevos.push({ sku: f.sku || "", nombre: f.nombre, marca: f.marca || "", qty: f.qty, precio: f.precio, precioBase: f.precio, enStock: !!f.sku && /^STOCK-/i.test(f.sku) });
      }
      monto = r2(monto);
      const r = order.reembolso || null;
      const at = new Date().toISOString();
      const resto = r ? r2((Number(r.monto) || 0) - monto) : 0;
      const saved = await updateOrderFields(order.id, {
        items: nuevos,
        subtotal: r2((Number(order.subtotal) || 0) + monto),
        ...(order.subtotalBase != null ? { subtotalBase: r2(Number(order.subtotalBase) + monto) } : {}),
        grandTotal: r2((Number(order.grandTotal) || 0) + monto),
        faltantes: quedan,
        reembolso: r && r.status === "pendiente" && resto > 0.5 ? { ...r, monto: resto } : (r && r.status === "pendiente" ? null : r),
        editedAt: at,
      });
      if (order.status === "pending") await reserveOrderStock(saved).catch((err) => console.error("admin-pack-order apartado:", err));
      let stockRegresado = false;
      if (b.regresarStock) {
        const delta = {};
        regresan.filter((f) => f.sku).forEach((f) => { delta[f.sku] = (delta[f.sku] || 0) - (Number(f.qty) || 0); });
        if (Object.keys(delta).length) stockRegresado = await applySheetStockDelta(delta).then(() => true).catch((err) => { console.error("admin-pack-order deshacer stock:", err); return false; });
      }
      return json(200, { orders: [saved], regresaron: regresan, monto, stockRegresado });
    }

    if (b.reembolsado) {
      if (!order.reembolso) return json(400, { error: "Este pedido no tiene reembolso pendiente." });
      const saved = await updateOrderFields(order.id, { reembolso: { ...order.reembolso, status: "hecho", hechoAt: new Date().toISOString() } });
      return json(200, { orders: [saved] });
    }

    return json(400, { error: "No entendí qué hacer." });
  } catch (err) {
    console.error("admin-pack-order:", err);
    return json(500, { error: "No se pudo guardar." });
  }
};

async function pedidosDeCaja(ids) {
  const lista = [];
  for (const id of [...new Set((Array.isArray(ids) ? ids : []).map(String))].slice(0, 30)) {
    const o = await getOrder(id);
    if (o && o.status === "paid") lista.push(o);
  }
  return lista;
}

/* { orderIds, kg, alto?, ancho?, largo? } -> desglose del cobro sugerido. */
async function cotizarCaja(d) {
  const orders = await pedidosDeCaja(d.orderIds);
  if (!orders.length) return { error: "No encontré pedidos pagados en esta caja." };
  const kgReal = Math.max(0, Number(d.kg) || 0);
  const kgVol = pesoVolumetrico(d.alto, d.ancho, d.largo);
  const kg = pesoCobrable(kgReal, d.alto, d.ancho, d.largo);
  if (!kg) return { error: "Pon el peso de la caja." };
  const conCp = orders.find((o) => o.customer && /^\d{5}$/.test(String(o.customer.cp || "").trim()));
  const cp = conCp ? String(conCp.customer.cp).trim() : "";
  if (!cp) return { error: "Ningún pedido de la caja tiene código postal." };
  const { state } = await loadPricingData();
  const costo = nacionalShippingMXN(state, cp, kg);
  if (costo == null) return { error: `No hay precio de envío para ${kg} kg al CP ${cp} (la tabla llega a 30 kg).` };
  // Lo que ya pagó de envío en estos pedidos (sin contar un cobro de caja anterior).
  const pagado = r2(orders.reduce((s, o) => s + (Number(o.shippingNacionalMXN) || 0), 0));
  // Regla de Mae: juntar varios pedidos cobra consolidación, excepto si todos
  // son de stock (ahí solo se cobra la diferencia de envío si pesa más).
  const soloStock = (o) => (o.items || []).length > 0 && (o.items || []).every((it) => it.enStock || /^STOCK-/i.test(String(it.sku || "")));
  // Un apartado del Sephora Sale en la caja cuenta como otro pedido (no es stock).
  const apartados = Math.max(0, Number(d.apartados) || 0);
  const consolidacion = orders.length + apartados > 1 && (apartados > 0 || !orders.every(soloStock)) ? consolidacionPorPeso(kg) : 0;
  const diferencia = r2(Math.max(0, costo - pagado));
  return { kg, kgReal, kgVol: r2(kgVol), cp, costo, pagado, consolidacion, diferencia, sugerido: r2(diferencia + consolidacion), pedidos: orders.length };
}

/* { orderIds, monto, kg, alto?, ancho?, largo?, desglose?, avisar? }
   El cobro se suma al primer pedido de la caja: le sale "Te falta pagar"
   en Mis pedidos y sube su comprobante como con cualquier diferencia. Si ya
   había un cobro de caja, se reemplaza. Monto 0 = quitar el cobro. */
async function cobrarCaja(d) {
  const orders = await pedidosDeCaja(d.orderIds);
  if (!orders.length) return json(400, { error: "No encontré pedidos pagados en esta caja." });
  const monto = Math.ceil(Math.max(0, Number(d.monto) || 0));
  if (monto > 20000) return json(400, { error: "Ese monto se ve muy alto; revísalo." });
  const principal = orders.find((o) => o.cargoEnvio) || orders[0];
  const previo = Number(principal.cargoEnvio && principal.cargoEnvio.monto) || 0;
  const pagadoAntes = principal.montoPagado != null ? Number(principal.montoPagado) : Number(principal.grandTotal) - previo;
  if (previo && monto === previo && !d.reenviar) return json(400, { error: "Ese cobro ya está puesto." });
  const at = new Date().toISOString();
  const des = d.desglose || {};
  const cargo = monto ? {
    monto, at, kg: Number(d.kg) || 0,
    medidas: [d.alto, d.ancho, d.largo].map((x) => Number(x) || 0),
    costo: Number(des.costo) || 0, pagado: Number(des.pagado) || 0, consolidacion: Number(des.consolidacion) || 0,
    sugerido: Number(des.sugerido) || 0, manual: monto !== Math.ceil(Number(des.sugerido) || 0),
    pedidos: orders.map((o) => o.id),
  } : null;
  const saved = await updateOrderFields(principal.id, {
    grandTotal: r2((Number(principal.grandTotal) || 0) - previo + monto),
    montoPagado: r2(pagadoAntes),
    cargoEnvio: cargo,
    editedAt: at,
  });
  if (cargo && d.avisar !== false) {
    const n = numeroPedido(principal);
    const partes = [];
    if (cargo.costo && cargo.costo > cargo.pagado) partes.push(`diferencia de envío ${fmtMXN(r2(cargo.costo - cargo.pagado))}`);
    if (cargo.consolidacion) partes.push(`consolidación ${fmtMXN(cargo.consolidacion)}`);
    const det = !cargo.manual && partes.length ? ` (${partes.join(" + ")})` : "";
    const otros = orders.length > 1 ? ` con tus pedidos ${orders.map((o) => numeroPedido(o)).join(", ")}` : "";
    await avisarPedido(saved, {
      asunto: `Tu caja está lista: falta pagar ${fmtMXN(monto)} de envío`,
      titulo: "Tu caja ya está armada 📦",
      texto: `ya armamos tu caja${otros}${cargo.kg ? ` y pesó ${cargo.kg} kg` : ""}. Falta pagar ${fmtMXN(monto)} de envío${det}. Entra a Mis pedidos, paga la diferencia y sube tu comprobante; en cuanto lo confirmemos te mandamos tu guía`,
    }).catch((err) => console.error("aviso cobro de caja:", err));
  }
  return json(200, { orders: [saved], cargo });
}

function json(statusCode, obj) {
  return { statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(obj) };
}
