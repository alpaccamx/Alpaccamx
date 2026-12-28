// Genera una guía de envío (con Envíos Perros o Skydropx, según lo que
// haya elegido el admin de la lista de cotizaciones) para un pedido, y
// guarda el número de guía y la paquetería usada en el pedido.
//
// Requiere el header "x-admin-key" con el valor de ADMIN_KEY.
//
// Body esperado (JSON):
//   {
//     orderId | envioId | apartadoId, weight, provider: "enviosperros" | "skydropx",
//     destination,                          -- datos del destinatario
//     // solo si provider === "enviosperros":
//     courier, service,
//     // solo si provider === "skydropx":
//     quotationId, rateId, carrierSlug, serviceCode
//   }
//
// "destination" lo arma /admin.html a partir de los datos del cliente,
// pero el admin puede corregirlo antes de mandarlo (ej. número exterior
// que no venía en el pedido).

const { getOrder, updateOrderFields, listOrders } = require("./lib/blob-store.js");
const { propagarEnvioJunto } = require("./lib/envio-junto.js");
const enviosPerros = require("./lib/enviosperros.js");
const skydropx = require("./lib/skydropx.js");
const { notifyCustomerOrderShipped } = require("./lib/whatsapp.js");
const { getCustomerByPhone } = require("./lib/customer-store.js");
const { cuentaDelPedido } = require("./lib/order-notify.js");
const { sendEmail, orderShippedEmailHTML } = require("./lib/email.js");
const { tieneGuiaLista, motivoNoGuiaLista, guardarGuiaLista, avisarGuiaLista } = require("./lib/guia-lista.js");
const { checkAdminKey } = require("./lib/admin-auth.js");
const { avisarPedidoEnviado, deudaDeCaja, avisarCobroCaja } = require("./lib/aviso-envio.js");
const { randomUUID } = require("crypto");
const { getRecord, mutateRecord, saveRecord, nextFolio } = require("./lib/swm-store.js");
const { avisar, cotizarEnvio, marcarOrdenesDeCaja, marcarParcialDeCaja, textoEnCamino } = require("./lib/swm-core.js");
const { envioEstimado, avisar: avisarApartado, esc: escHtml } = require("./lib/preventa-core.js");
const { getApartado, mutateApartado } = require("./lib/preventa-store.js");
const { logGuia } = require("./lib/guias-log.js");
// CP fuera de la tabla de Mae: se le cobra la paquetería + esto (sin desglose).
const FUERA_TABLA_EXTRA = 100;

// soloGuia: true (con orderId) = guía por adelantado, sin marcarlo enviado; avisar: true le avisa a la clienta.

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const auth = checkAdminKey(event);
  if (!auth.configured) {
    return jsonResponse(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  }
  if (!auth.valid) {
    return jsonResponse(401, { error: "Clave de administrador incorrecta." });
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch (err) {
    return jsonResponse(400, { error: "JSON inválido." });
  }

  const { orderId, envioId, weight, provider, destination } = body;
  // Apartados de la Preventa (Sephora Sale) que salen en esta misma guía.
  const apartadoIds = [...new Set([...(Array.isArray(body.apartadoIds) ? body.apartadoIds : []), ...(body.apartadoId ? [body.apartadoId] : [])].map(String))];
  const weightNum = Number(weight);
  if ((!orderId && !envioId && !apartadoIds.length) || !weightNum || weightNum <= 0 || !provider || !destination) {
    return jsonResponse(400, { error: "Faltan datos para generar la guía." });
  }

  let envioPagado = false;
  // Correo de la clienta para la guía: la paquetería (FedEx, Estafeta...) le
  // manda sus avisos de rastreo a ella. Sin esto Envíos Perros pone el de Mae.
  let correoClienta = "";
  if (envioId) {
    const envio = await getRecord("envio", String(envioId));
    if (envio) correoClienta = envio.email || "";
    if (!envio) return jsonResponse(404, { error: "Envío no encontrado." });
    if (!["solicitado", "cotizado", "pagado", "en_mexico", ...(body.cajaExtra || body.reemplazar ? ["enviado"] : [])].includes(envio.status)) return jsonResponse(409, { error: "Ese envío ya se mandó o está cancelado." });
    if (body.reemplazar && !envio.guia) return jsonResponse(409, { error: "Ese envío no tiene guía que reemplazar." });
    if (body.cajaExtra) {
      // Otra caja del mismo envío (no cupo todo en una): necesita la guía de la primera.
      if (!envio.guia) return jsonResponse(409, { error: "Primero haz la guía de la primera caja." });
      if (envio.pago && envio.pago.status === "revision") return jsonResponse(409, { error: "Ya subió su comprobante: apruébalo o recházalo antes de agregar otra caja." });
    } else if (envio.guia && !body.reemplazar) return jsonResponse(409, { error: `Ese envío ya tiene guía (${envio.guia}). Si no cupo todo, usa "Guía de otra caja".` });
    if (body.cajaExtra && !["cotizado", "pagado", "en_mexico", "enviado"].includes(envio.status)) return jsonResponse(409, { error: "Ese envío ya se entregó o está cancelado." });
    envioPagado = ["pagado", "en_mexico", "enviado"].includes(envio.status);
  } else if (orderId) {
    const existing = await getOrder(orderId);
    if (!existing) return jsonResponse(404, { error: "Pedido no encontrado." });
    // Pedidos con SEGURO adicional (casilla del checkout): la guía se hace a
    // mano en la paquetería para poder contratar el seguro, así que aquí no
    // se genera -- para que no se le pase a Mae. Aplica también a los
    // pedidos que van en la misma caja (envioJunto).
    const grupoJunto = existing.envioJunto ? (await listOrders().catch(() => [])).filter((x) => x.envioJunto === existing.envioJunto) : [];
    const conSeguro = [existing, ...grupoJunto].filter((x, i, a) => x && x.extras && x.extras.seguro && x.status === "paid" && a.findIndex((y) => y.id === x.id) === i);
    if (conSeguro.length) {
      return jsonResponse(409, {
        error: `🛡️ ${conSeguro.map((x) => `#${String(x.id).slice(0, 8).toUpperCase()}`).join(", ")} lleva${conSeguro.length > 1 ? "n" : ""} SEGURO adicional: la guía se hace A MANO en la paquetería para contratar el seguro (no desde aquí). Luego pega el número de guía en el pedido.`,
        conSeguro: true,
      });
    }
    correoClienta = existing.customerEmail || (existing.customer && existing.customer.email) || "";
    // Pedidos viejos (sep-oct) no guardaban el correo: se busca su cuenta por teléfono.
    if (!correoClienta && existing.customer && existing.customer.phone) {
      const cuenta = await getCustomerByPhone(existing.customer.phone).catch(() => null);
      correoClienta = (cuenta && cuenta.email) || "";
    }
    // Otra caja de un pedido que ya salió (ej. se quedó algo sin mandar):
    // necesita la guía original, que no se toca.
    if (body.cajaExtra && !existing.trackingNumber) return jsonResponse(409, { error: "Ese pedido todavía no tiene su primera guía." });
    // Ya tiene una guía pagada esperando a que se empaque: no se paga otra.
    const conGuia = body.cajaExtra ? null : [existing, ...grupoJunto].find(tieneGuiaLista);
    if (conGuia) return jsonResponse(409, { error: `Ya tiene una guía lista (${conGuia.guiaLista.paqueteria} ${conGuia.guiaLista.guia}). Cuando salga la caja toca "Ya la mandé"; si la guía ya no sirve, quítala primero.` });
    if (body.soloGuia) {
      const no = provider !== "enviosperros" ? "Para dejar la guía lista sin marcarlo enviado, elige una opción de Envíos Perros." : body.cajaExtra || apartadoIds.length ? "La guía por adelantado es solo para pedidos de la tienda." : await motivoNoGuiaLista(existing);
      if (no) return jsonResponse(409, { error: no });
    }
  }
  for (const aid of apartadoIds) {
    const ap = await getApartado(aid);
    if (!ap) return jsonResponse(404, { error: "Apartado no encontrado." });
    if (!correoClienta) correoClienta = ap.email || "";
    if (!["liquidado", "enviado"].includes(ap.status)) return jsonResponse(409, { error: `El apartado ${ap.folio} todavía no está liquidado.` });
  }

  const correoValido = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(correoClienta).trim()) ? String(correoClienta).trim() : "";
  try {
    let trackingNumber;
    let carrierLabel;
    let labelUrl = "";
    let skydropxId = "";

    if (provider === "enviosperros") {
      const { courier, service } = body;
      if (!courier || !service) return jsonResponse(400, { error: "Falta la paquetería elegida." });

      const nd = (x) => Math.min(300, Math.max(0, Number(x) || 0));
      const dims = body.dims && nd(body.dims.largo) && nd(body.dims.ancho) && nd(body.dims.alto)
        ? { largo: Math.ceil(nd(body.dims.largo)), ancho: Math.ceil(nd(body.dims.ancho)), alto: Math.ceil(nd(body.dims.alto)) } : null;
      const label = await enviosPerros.createLabel({
        weight: weightNum,
        dims,
        courier,
        service,
        destination: {
          company: destination.name || "Cliente",
          ...(correoValido ? { email: correoValido } : {}),
          name: destination.name || "Cliente",
          phone: destination.phone,
          street: destination.street,
          exteriorNumber: destination.exteriorNumber || "S/N",
          interiorNumber: destination.interiorNumber || undefined,
          neighborhood: destination.neighborhood,
          zipCode: destination.zipCode,
          references: destination.references || "Sin referencias",
        },
      });
      trackingNumber = label.trackingNumber;
      carrierLabel = `${courier} ${service}`;
    } else if (provider === "skydropx") {
      const { quotationId, rateId, carrierSlug, serviceCode } = body;
      if (!quotationId || !rateId) return jsonResponse(400, { error: "Falta la paquetería elegida." });

      const shipment = await skydropx.createShipment({ rateId, destination: correoValido ? { ...destination, email: correoValido } : destination, declaredValue: body.declaredValue });
      console.log("Skydropx guía:", JSON.stringify(shipment));
      if (shipment.failed) return jsonResponse(502, { error: `Skydropx no pudo generar la guía (estado: ${shipment.status}). Revisa tu panel de Skydropx.` });
      trackingNumber = shipment.trackingNumber || `Revisa el número de guía en tu panel de Skydropx (envío ${shipment.id || ""})`.trim();
      labelUrl = shipment.labelUrl || "";
      skydropxId = shipment.id || "";
      carrierLabel = `${carrierSlug || "Skydropx"} ${serviceCode || ""}`.trim();
    } else {
      return jsonResponse(400, { error: "Paquetería no reconocida." });
    }

    // Skydropx tardó en dar el número: la guía sí se hizo, pero todavía no
    // se le avisa a la clienta (Mae lo busca con "Buscar número de guía").
    const guiaPendiente = /\s/.test(String(trackingNumber || "").trim());

    // Para "Envíos del día" (todas las etiquetas de hoy en un PDF). Si falla, la guía ya está hecha igual.
    await logGuia({ guia: trackingNumber, provider, paqueteria: carrierLabel, labelUrl, skydropxId, kg: weightNum, quien: destination.name,
      ref: orderId ? `pedido ${orderId}` : envioId ? `envío ${envioId}` : `apartado ${apartadoIds[0] || ""}` }).catch((err) => console.error("guias-log:", err.message));

    // Reemplazar la guía de un envío (Mae canceló la anterior para hacerla
    // más barata): se cambia la guía en el envío y en sus pedidos, sin
    // avisarle a la clienta (Mae le manda la guía nueva).
    if (envioId && body.reemplazar) {
      const at = new Date().toISOString();
      let vieja = "";
      const rec = await mutateRecord("envio", String(envioId), (e) => {
        vieja = e.guia || "";
        e.notaPrivada = [e.notaPrivada, `Guía anterior ${vieja} (${e.paqueteria || ""}) cancelada el ${at.slice(0, 10)}.`].filter(Boolean).join("\n").slice(0, 2000);
        e.paqueteria = carrierLabel; e.guia = trackingNumber; e.guiaAt = at;
        if (skydropxId) e.skydropxId = skydropxId; else delete e.skydropxId;
        delete e.labelUrl;
        e.history = [...(e.history || []), { at, status: e.status, guiaReemplazada: vieja, guiaGenerada: provider }];
        return e;
      });
      const { listOrders } = require("./lib/blob-store.js");
      const pedidos = [];
      for (const o of (await listOrders()).filter((x) => vieja && x.trackingNumber === vieja)) {
        await updateOrderFields(o.id, { trackingNumber, carrier: carrierLabel });
        pedidos.push(o.id);
      }
      return jsonResponse(200, { envio: rec, reemplazada: vieja, guia: trackingNumber, pedidos, guiaPendiente });
    }

    // Otra caja del mismo envío: se guarda su guía junto a la primera. Si
    // todavía no paga, su envío se suma al cobro (se vuelve a cotizar con los
    // mismos montos de cruce); si ya pagó y ya salió, se le avisa.
    if (envioId && body.cajaExtra) {
      const at = new Date().toISOString();
      const tabla = await envioEstimado(destination.zipCode, weightNum);
      const aMano = body.cobrarEnvio != null && body.cobrarEnvio !== "" && Number(body.cobrarEnvio) >= 0 ? Math.round(Number(body.cobrarEnvio) * 100) / 100 : null;
      const cobroCaja = aMano != null ? aMano : tabla != null ? tabla : (Number(body.total) > 0 ? Math.ceil(Number(body.total)) + FUERA_TABLA_EXTRA : 0);
      // Ya pagó su envío: el de esta caja le llega como un cobro aparte (un
      // envío nuevo ligado a este) y la caja sale cuando lo pague.
      const aparte = envioPagado && cobroCaja > 0;
      const cobro = envioPagado ? 0 : cobroCaja;
      let completo = false;
      const rec = await mutateRecord("envio", String(envioId), (e) => {
        completo = !aparte && !!e.faltaCaja && !body.faltanPiezas;
        if (body.faltanPiezas || aparte) e.faltaCaja = true; else delete e.faltaCaja;
        e.guiasExtra = [...(e.guiasExtra || []), { guia: trackingNumber, paqueteria: carrierLabel, kg: weightNum, cobro, at, ...(aparte ? { cobroAparte: cobroCaja } : {}) }];
        e.history = [...(e.history || []), { at, status: e.status, guiaExtra: trackingNumber, guiaGenerada: provider }];
        return e;
      });
      if (!envioPagado && rec.status === "cotizado" && cobro > 0) {
        const q = rec.cotizacion || {};
        const r = await cotizarEnvio(String(envioId), {
          envio: Math.round(((Number(q.envio) || 0) + cobro) * 100) / 100,
          cruce: q.premioLealtad ? q.cruceSinDescuento : q.cruce, sinRegistro: q.sinRegistro, extras: q.extras,
          kgCaja: (Number(rec.kgCaja) || 0) + weightNum, // la consolidación se recalcula con la caja nueva
          premioLealtad: !!rec.premioLealtad,
        });
        if (r.error) return jsonResponse(200, { cajaExtra: true, error: `La guía ${trackingNumber} quedó lista, pero no se pudo sumar al cobro: ${r.error}` });
        return jsonResponse(200, { envio: r.envio, cajaExtra: true, guia: trackingNumber, cobro });
      }
      if (aparte) {
        const n = 1 + (rec.guiasExtra || []).length;
        const nuevo = {
          id: randomUUID(), folio: await nextFolio("envio"), email: rec.email, name: rec.name || "", phone: rec.phone || "",
          paqueteIds: [], consolidar: false, direccion: rec.direccion, creadoPor: "mae",
          cajaDe: rec.id, cajaN: n, cerrarPadre: !body.faltanPiezas,
          status: "solicitado", sugerido: { cruce: 0, consolidacion: 0, sinRegistro: 0, extras: 0, kg: weightNum },
          cotizacion: null, pago: null, paqueteria: carrierLabel, guia: trackingNumber, guiaAt: at, kgCaja: weightNum,
          cajasArmado: rec.cajasArmado && rec.cajasArmado[n - 1] ? [{ ...rec.cajasArmado[n - 1], n }] : [],
          notaClienta: `Envío de la caja ${n} de tu envío ${rec.folio} (no cupo todo en una caja).`, notaPrivada: "",
          history: [{ at, status: "solicitado", por: "mae", cajaDe: rec.folio }], createdAt: at, updatedAt: at,
        };
        await saveRecord("envio", nuevo);
        await mutateRecord("envio", rec.id, (e) => {
          const g = (e.guiasExtra || []).find((x) => x.guia === trackingNumber);
          if (g) g.envioCobro = nuevo.id;
          return e;
        });
        const q = await cotizarEnvio(nuevo.id, { envio: cobroCaja, kgCaja: weightNum });
        if (q.error) return jsonResponse(200, { cajaExtra: true, error: `La guía ${trackingNumber} quedó lista, pero no se pudo mandar el cobro: ${q.error}` });
        return jsonResponse(200, { envio: rec, cajaExtra: true, guia: trackingNumber, cobro: cobroCaja, aparte: true, envioCobro: q.envio });
      }
      if (rec.status === "enviado" && rec.faltaCaja) await marcarParcialDeCaja(rec);
      // Ya tiene guía la última caja: ahora sí sus pedidos y paquetes salen como enviados.
      if (completo && rec.status === "enviado") {
        await Promise.all((rec.paqueteIds || []).map((x) => mutateRecord("paquete", x, (p) => {
          p.status = "enviado"; p.history = [...(p.history || []), { at, status: "enviado" }]; return p;
        })));
        await marcarOrdenesDeCaja(rec);
      }
      if (rec.status === "enviado") {
        const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
        await avisar(rec, `tu envío ${rec.folio}: va en ${1 + rec.guiasExtra.length} cajas 📦`, `<h2 style="margin:0 0 8px;font-size:20px;">Tu envío va en ${1 + rec.guiasExtra.length} cajas</h2><p style="font-size:14px;">No cupo todo en una, así que te llega en varias:<br>Caja 1 · ${esc(rec.paqueteria)}: <b>${esc(rec.guia)}</b>${rec.guiasExtra.map((x, i) => `<br>Caja ${i + 2} · ${esc(x.paqueteria)}: <b>${esc(x.guia)}</b>`).join("")}</p>`);
      }
      return jsonResponse(200, { envio: rec, cajaExtra: true, guia: trackingNumber, cobro: 0 });
    }

    // Envío de Dirección americana todavía sin pagar: se guarda la guía y se
    // le cobra a la clienta (cruce + envío según la tabla de Mae; si su CP no
    // está en la tabla, el precio de la paquetería + $100, que ella ve como
    // un solo "envío") en un solo paso. En
    // cuanto paga, sale sola con esta guía (aplicarPago).
    if (envioId && !envioPagado) {
      const at = new Date().toISOString();
      await mutateRecord("envio", String(envioId), (e) => {
        e.paqueteria = carrierLabel; e.guia = trackingNumber; e.guiaAt = at; if (skydropxId) e.skydropxId = skydropxId;
        if (body.faltanPiezas) e.faltaCaja = true; else delete e.faltaCaja;
        e.history = [...(e.history || []), { at, status: e.status, guiaGenerada: provider }];
        return e;
      });
      const tabla = await envioEstimado(destination.zipCode, weightNum);
      // cobrarEnvio: Mae puso a mano cuánto cobrarle de envío; si no, la tabla.
      const aMano = body.cobrarEnvio != null && body.cobrarEnvio !== "" && Number(body.cobrarEnvio) >= 0 ? Math.round(Number(body.cobrarEnvio) * 100) / 100 : null;
      const envio = aMano != null ? aMano : tabla != null ? tabla : (Number(body.total) > 0 ? Math.ceil(Number(body.total)) + FUERA_TABLA_EXTRA : 0);
      const kgCaja = Number(body.kgTotal) > 0 ? Number(body.kgTotal) : weightNum; // todas las cajas que salen
      const r = await cotizarEnvio(String(envioId), { envio, premioLealtad: !!body.premioLealtad, kgCaja, ...(body.avisar === false ? { avisar: false } : {}) });
      if (r.error) return jsonResponse(200, { guiaAnticipada: true, error: `La guía ${trackingNumber} quedó lista, pero no se pudo cobrar: ${r.error}` });
      return jsonResponse(200, { envio: r.envio, guiaAnticipada: true });
    }

    // Envío de Dirección americana pagado: igual que "Marcar enviado" en admin-swm.
    if (envioId) {
      const at = new Date().toISOString();
      const rec = await mutateRecord("envio", String(envioId), (e) => {
        e.paqueteria = carrierLabel; e.guia = trackingNumber; e.status = "enviado"; e.enviadoAt = at; if (skydropxId) e.skydropxId = skydropxId;
        if (body.faltanPiezas) e.faltaCaja = true; else delete e.faltaCaja;
        e.history = [...(e.history || []), { at, status: "enviado", guiaGenerada: provider }];
        return e;
      });
      if (!rec.faltaCaja) {
        await Promise.all((rec.paqueteIds || []).map((x) => mutateRecord("paquete", x, (p) => {
          p.status = "enviado"; p.history = [...(p.history || []), { at, status: "enviado" }]; return p;
        })));
        await marcarOrdenesDeCaja(rec);
      } else await marcarParcialDeCaja(rec);
      const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
      if (!guiaPendiente) await avisar(rec, `tu envío ${rec.folio} va en camino 🚚`, `<h2 style="margin:0 0 8px;font-size:20px;">¡Tu envío va en camino!</h2><p style="font-size:14px;">Paquetería: <b>${esc(rec.paqueteria)}</b><br>Guía: <b>${esc(rec.guia)}</b></p>`, null, textoEnCamino(rec));
      return jsonResponse(200, { envio: rec, guiaPendiente });
    }

    // Solo apartados de la preventa: se marcan enviados con esta guía.
    if (!orderId) {
      const aps = await marcarApartadosEnviados(apartadoIds, carrierLabel, trackingNumber, !guiaPendiente);
      return jsonResponse(200, { apartados: aps, trackingNumber, carrier: carrierLabel });
    }

    // Otra caja del pedido: la guía se suma a guiasExtra sin pisar la
    // original y sin avisarle a la clienta (Mae le manda el mensaje ella).
    if (body.cajaExtra) {
      const existing = await getOrder(orderId);
      const at = new Date().toISOString();
      const order = await updateOrderFields(orderId, {
        guiasExtra: [...(existing.guiasExtra || []), { guia: trackingNumber, paqueteria: carrierLabel, kg: weightNum, at, nota: String(body.nota || "").slice(0, 200) }],
      });
      return jsonResponse(200, { order, cajaExtra: true, guia: trackingNumber, carrier: carrierLabel });
    }

    // Solo la guía: el pedido NO se marca enviado, pasa a "Guía lista · falta empacar".
    if (body.soloGuia) {
      const dims = body.dims && Number(body.dims.largo) ? { largo: Number(body.dims.largo), ancho: Number(body.dims.ancho), alto: Number(body.dims.alto) } : null;
      const orders = await guardarGuiaLista(await getOrder(orderId), { guia: trackingNumber, paqueteria: carrierLabel, kg: weightNum, dims });
      let avisado = false;
      if (body.avisar === true) {
        avisado = await avisarGuiaLista(orders[0]).catch((err) => { console.error("aviso guía lista:", err); return false; });
        if (avisado) orders[0] = await updateOrderFields(orderId, { guiaLista: { ...orders[0].guiaLista, avisadoAt: new Date().toISOString() } });
      }
      return jsonResponse(200, { orders, order: orders[0], soloGuia: true, guia: trackingNumber, carrier: carrierLabel, avisado });
    }

    const order = await updateOrderFields(orderId, {
      trackingNumber,
      carrier: carrierLabel,
      shippedAt: new Date().toISOString(),
    });
    const ligados = await propagarEnvioJunto(order, "enviado");

    // Igual que en admin-add-tracking.js: solo se manda si la clienta
    // tiene cuenta con ese teléfono (se usa el correo de la cuenta con la que compró).
    if (guiaPendiente) {
      const aps = apartadoIds.length ? await marcarApartadosEnviados(apartadoIds, carrierLabel, trackingNumber, false) : [];
      return jsonResponse(200, { order, whatsappSent: false, ligados, apartados: aps, guiaPendiente, skydropxId });
    }
    // Falta pagar envío en la caja: le llega el aviso de pago y la guía se
    // guarda hasta que Mae apruebe su pago (admin-order-diff.js se la manda).
    const deuda = deudaDeCaja([order, ...ligados]);
    if (deuda.total > 0.5) {
      const caja = [order, ...ligados];
      for (const o of caja) await updateOrderFields(o.id, { guiaRetenida: true });
      await avisarCobroCaja(deuda).catch((err) => console.error("aviso de cobro de caja:", err));
      const aps = apartadoIds.length ? await marcarApartadosEnviados(apartadoIds, carrierLabel, trackingNumber, false) : [];
      return jsonResponse(200, { order: { ...order, guiaRetenida: true }, whatsappSent: false, ligados, apartados: aps, guiaRetenida: true, debe: deuda.total });
    }
    const whatsappSent = await avisarPedidoEnviado(order);
    const aps = apartadoIds.length ? await marcarApartadosEnviados(apartadoIds, carrierLabel, trackingNumber) : [];

    return jsonResponse(200, { order, whatsappSent, ligados, apartados: aps });
  } catch (err) {
    console.error(`Error generando guía con ${provider}:`, err.status, JSON.stringify(err.body || err.message));
    // Se muestra lo que respondió la paquetería (antes solo salía "No se
    // pudo generar la guía" y no había forma de saber por qué).
    const b = err.body;
    const detail = b && (typeof b === "string" ? b : b.message || b.error || b.errors || b);
    const texto = typeof detail === "string" ? detail : detail ? JSON.stringify(detail) : err.message;
    // Envíos Perros contesta "No fue posible procesar la orden" sin decir qué
    // dato le molestó; casi siempre es la dirección.
    const pista = provider === "enviosperros" && /procesar la orden/i.test(String(texto || ""))
      ? " Casi siempre es la dirección: deja la calle corta (sin colonia ni fraccionamiento), pon el número en \"Núm. exterior\" y referencias cortas. Si sigue igual, elige una opción de Skydropx."
      : "";
    return jsonResponse(502, { error: `No se pudo generar la guía${err.status ? ` (HTTP ${err.status})` : ""}: ${String(texto || "").slice(0, 400)}${pista}` });
  }
};

/* Marca enviados (con la guía) los apartados de la preventa y le avisa a la clienta. */
async function marcarApartadosEnviados(ids, paqueteria, guia, aviso = true) {
  const out = [];
  for (const id of ids) {
    const rec = await mutateApartado(id, (a) => {
      if (!["liquidado", "enviado"].includes(a.status)) return null;
      Object.assign(a, { status: "enviado", paqueteria, guia, enviadoAt: new Date().toISOString() });
      a.history = [...(a.history || []), { at: new Date().toISOString(), status: "enviado", por: "mae" }];
      return a;
    });
    if (!rec) continue;
    out.push(rec);
    if (aviso) await avisarApartado(rec, `${rec.folio}: tu preventa va en camino 🚚`, `<h2 style="margin:0 0 8px;font-size:20px;">¡Tu preventa va en camino!</h2>
      <p style="font-size:14px;">Paquetería: <b>${escHtml(paqueteria)}</b><br>Guía: <b>${escHtml(guia)}</b></p>`,
    `${rec.folio}: tu preventa va en camino. ${paqueteria}, guía ${guia}`).catch((err) => console.error("guía apartado aviso:", err));
  }
  return out;
}

function jsonResponse(statusCode, obj) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(obj),
  };
}
