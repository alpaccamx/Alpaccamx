// Shop with Mae para /admin.html (Más → Shop with Mae). Requiere el header
// "x-admin-key".
//
// GET                 → { paquetes, compras, envios, almacenajeDias }
// GET ?archivo=<key>  → el archivo (foto de paquete, comprobante o factura de un paquete)
// GET ?buscarClienta=<texto> → { clientas: [{ email, name, phone, casillero }] }  (acepta "ALP-ANA L")
// POST { accion, ... }:
//   recibir_paquete   { id, kg, alto, ancho, largo, fotos?: [{ dataBase64, contentType }], notaClienta?, enUSA?, llegoAt?, cobrarTarde? }
//                     (llegoAt = fecha/hora en que llegó a la dirección; si la clienta registró la guía
//                     después, se cobran $80. cobrarTarde true/false lo decide Mae)
//   registro_tarde    { id, llegoAt, cobrar }  (corregir hora de llegada y poner/quitar los $80 de un paquete ya recibido)
//                     (enUSA: llegó a la dirección americana pero todavía no cruza;
//                      después se marca con paquete_en_mexico y ahí se arma su envío)
//   sin_registrar     { email?, etiqueta, tienda?, rastreo?, kg, alto, ancho, largo, fotos?, notaClienta? }
//                     (llegó un paquete que nadie registró; sin email queda "sin dueña")
//   asignar_paquete   { id, email }   (un paquete sin dueña ya tiene dueña)
//   probar_avisos     {} (manda aviso_casillero y aviso_pedido de prueba al WhatsApp de Mae)
//   crear_envio       { email, paqueteIds[], direccion } (Mae junta paquetes de una clienta en una caja)
//   agregar_a_envio   { id, paqueteIds[] } (mete más paquetes en una caja sin cobrar ni guía; si ya estaba cotizada, se vuelve a cotizar)
//   editar_paquete    { id, tienda?, rastreo?, contenido?, valorUSD?, valorTotal?, moneda?, cobro?, kg?, alto?, ancho?, largo?, notaClienta?, notaPrivada? }
//   cotizar_compra    { id, productos, cruce?, notaClienta? }   (MXN)
//   crear_compra      { email, name?, phone?, tienda, items: [{ nombre, tono?, cantidad, precioUSD }], taxPct?, envioUSD?, cobro, cruce?, notaClienta?, fotos? }
//                     (Mae arma la cotización con lo que la clienta le mandó por WhatsApp;
//                      precioUSD = precio de la tienda por pieza, sin tax. Se pasa a pesos
//                      con el tipo de cambio + el tax (8.25% si no viene); el envío de la
//                      tienda va como un renglón aparte. Items viejos con "precio" (MXN) siguen sirviendo.
//                      Regresa la compra para mandarle el link)
//   editar_compra     { id, tienda?, items, taxPct?, envioUSD?, cobro, cruce?, notaClienta?, fotos?, avisar? }
//                     (avisar: false = guarda sin mandarle correo/WhatsApp a la clienta; igual en cancelar)
//                     (corrige una cotización que todavía no se paga; si tenía cupón,
//                      se recalcula el descuento)
//   compra_comprada   { id, paquetes: [{ tienda, orden?, rastreo?, contenido }] }  (orden = número de orden de la tienda, solo para Mae)
//   compra_en_mano    { id }  (Personal shopper en tienda: Mae ya tiene los productos en EE.UU.;
//                     se crea su paquete ya recibido, sin cruzar, y se le avisa a la clienta)
//   crear_compra/editar_compra aceptan además { ps: true, yaComprado?, fechaCompra?, totalMXN?, facturaFotos? }
//                     (factura de Personal shopper: Mae sube la foto de su factura, que sí ve la clienta,
//                      y el total a cobrar en pesos, que ya trae su comisión y el cruce)
//   cotizar_envio     { id, envio, cruce?, consolidacion?, sinRegistro?, extras?, notaClienta? }
//   quitar_guia_extra { id, guia, motivo? }  (quita la guía de una caja extra que salió mal; sin aviso)
//   quitar_guia_pendiente { id, direccion?, motivo? }  (quita una guía hecha por adelantado que salió mal; sin aviso)
//   revision_hecha    { id, fotos: [{ dataBase64, contentType }], nota?, cobrar?, hastaPagar?, avisar? }  (fotos del contenido;
//                     cobrar: agrega el cargo de la revisión al paquete (se cobra con su envío);
//                     hastaPagar: la clienta ve las fotos hasta que pague ese envío; avisar:false no le escribe)
//   llego_una_parte   { id, items?: [{ i, cantidad }], contenido?, rastreo? }  (paquete de una compra de Mae:
//                     la tienda lo mandó en varias cajas y solo llegó una parte; lo que llegó pasa a un
//                     paquete nuevo de la misma compra para mandarlo ya, y el resto se queda "por llegar")
//   separar_paquete   { id, nuevo: { contenido, valorUSD?, kg, alto, ancho, largo }, resto: { contenido?, valorUSD?, kg, alto, ancho, largo }, fotos? }
//   aprobar_pago      { kind, id, avisar? }  (avisar:false = solo registrarlo, sin aviso ni cambio de estado)
//   rechazar_pago     { kind, id, motivo }
//   marcar_enviado    { id, paqueteria, guia }
//   corregir_guia     { id, paqueteria, guia }
//   marcar_entregado  { id }
//   cancelar          { kind, id, motivo? }
//   notas             { kind, id, notaClienta?, notaPrivada? }
//   pedir_correccion  { id, motivo }  (la clienta debe corregir lo que declaró; no puede pedir envío hasta hacerlo)
//   quitar_correccion { id }          (ya está bien / ya lo revisaste)

const { randomUUID } = require("crypto");
const { checkAdminKey } = require("./lib/admin-auth.js");
const { detectFileType } = require("./lib/file-signature.js");
const { nextFolio, saveRecord, getRecord, listRecords, mutateRecord, saveFile, getFile, emailDeCasillero, todosLosCasilleros } = require("./lib/swm-store.js");
const { REVISION_FOTOS, pesoCobrable, crucePorComision, CARGO_SIN_REGISTRO, DIAS_SIN_DUENA, SEPARAR, COMISION_PCT, LEALTAD_PCT } = require("./lib/swm-pricing.js");
const { getCustomerByEmail, searchCustomers } = require("./lib/customer-store.js");
const { getCoupon, discountFor } = require("./lib/coupons.js");
const { ponerCruceAnticipado, valorEnPesos } = require("./lib/swm-core.js");
const { soltarNoAsignados, ALMACENAJE_DIAS, ALMACENAJE_ANTES, diasAlmacenaje, round2, compraEnMano, marcarOrdenesDeCaja, cotizacionSugerida, cotizarEnvio, refrescarConsolidacion, despacharConGuia, envioAutomatico, aplicarPago, avisar, textoEnCamino, formatPriceMXN, tiposDeCambio, lealtadDe } = require("./lib/swm-core.js");

const num = (v) => Math.max(0, parseFloat(v) || 0);
const clip = (v, n) => String(v ?? "").trim().slice(0, n);
const now = () => new Date().toISOString();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const KINDS = ["paquete", "compra", "envio"];
const push = (r, status, extra) => { r.history = [...(r.history || []), { at: now(), status, ...(extra || {}) }]; };

/* Fecha y hora en que el paquete llegó a la dirección americana (la que dice
   la paquetería). Si no viene o no es válida, ahora. No se acepta en el futuro. */
function leerLlegada(v) {
  const t = Date.parse(String(v || ""));
  if (!Number.isFinite(t)) return now();
  return new Date(Math.min(t, Date.now())).toISOString();
}

/* ¿La clienta registró su guía después de que el paquete llegó? Entonces se
   cobra el cargo de paquete sin registrar ($80). Solo para paquetes que
   registró ella (no compras de Mae ni los que ya llegaron "sin registro").
   cobrar: true/false lo decide Mae; si no viene, se cobra si fue tarde. */
function aplicarRegistroTarde(p, llegoAt, cobrar) {
  if (p.origen !== "propio") return p;
  p.llegoDireccionAt = llegoAt;
  const tarde = !!p.createdAt && String(p.createdAt) > String(llegoAt);
  p.registroTarde = tarde;
  if (cobrar === true || (cobrar == null && tarde)) p.cargoSinRegistro = CARGO_SIN_REGISTRO;
  else delete p.cargoSinRegistro;
  return p;
}

/* Correos de un paquete: llegó al almacén y ya cruzó a México (aquí empieza
   a contar el almacenaje gratis). Regresan [asunto, html]. */
function correoLlego(rec, yaEstaba, nFotos, envio) {
  const usa = !yaEstaba && !rec.enMexicoAt;
  return [yaEstaba ? `actualicé tu paquete ${rec.folio} (peso, fotos o nota)` : usa ? `tu paquete ${rec.folio} llegó a la dirección americana 🇺🇸` : `llegó tu paquete ${rec.folio} 📦`, `
    <h2 style="margin:0 0 8px;font-size:20px;">${yaEstaba ? "Actualicé tu paquete" : usa ? "¡Tu paquete llegó a la dirección americana! 🇺🇸" : "¡Tu paquete llegó a nuestro almacén!"}</h2>
    <p style="font-size:14px;">${esc([rec.tienda, rec.rastreo && `rastreo ${rec.rastreo}`].filter(Boolean).join(" · "))}${rec.cobrable ? ` · ${rec.cobrable} kg` : ""}.${nFotos ? ` Te adjuntamos ${nFotos === 1 ? "la foto" : `las ${nFotos} fotos`} de tu paquete (también las ves en tu casillero).` : ""}</p>
    ${rec.notaClienta ? `<p style="font-size:14px;background:#fdf2f6;border-radius:10px;padding:10px 12px;">${esc(rec.notaClienta)}</p>` : ""}
    ${!yaEstaba && rec.origen === "propio" && rec.cargoSinRegistro ? `<p style="font-size:14px;">⏰ Registraste tu guía después de que tu paquete llegó a la dirección, así que se suma un cargo de <b>${formatPriceMXN(rec.cargoSinRegistro)}</b> a tu envío.</p>` : ""}
    <p style="font-size:14px;">${yaEstaba ? "" : usa ? "Ya lo tenemos en Estados Unidos. Te aviso en cuanto cruce a México 🇲🇽." : envio ? "Ya está en México 🇲🇽 y ya estoy preparando tu envío a casa. En cuanto tenga tu guía te llega lo que tienes que pagar." : "Ya está en México 🇲🇽. Para mandártelo, pon tu dirección de envío en tu casillero."}</p>`];
}

function correoEnMexico(rec, envio) {
  const hasta = new Date(new Date(rec.enMexicoAt).getTime() + diasAlmacenaje(rec.enMexicoAt) * 864e5).toLocaleDateString("es-MX", { day: "numeric", month: "long" });
  return [`tu paquete ${rec.folio} ya está en México 🇲🇽`, `<h2 style="margin:0 0 8px;font-size:20px;">¡Tu paquete ya cruzó a México!</h2><p style="font-size:14px;">${esc([rec.tienda, rec.rastreo && `rastreo ${rec.rastreo}`].filter(Boolean).join(" · ") || rec.folio)}</p>
    <p style="font-size:14px;">${envio ? "Ya estoy preparando tu envío a casa. En cuanto tenga tu guía te llega lo que tienes que pagar." : `Lo guardamos gratis hasta el <b>${hasta}</b>. Entra a tu casillero y pide tu envío a casa (puedes juntarlo con otros paquetes).`}</p>`];
}

exports.handler = async (event) => {
  const auth = checkAdminKey(event);
  if (!auth.configured) return json(500, { error: "Falta configurar ADMIN_KEY en Netlify." });
  if (!auth.valid) return json(401, { error: "Clave de administrador incorrecta." });

  if (event.httpMethod === "GET") {
    const qs = event.queryStringParameters || {};
    if (qs.buscarClienta != null) {
      try {
        // "ALP-ANA L" (o "alp ana l"): busca por código de casillero.
        const m = /^\s*alp[\s-]+(.+)$/i.exec(qs.buscarClienta);
        if (m) {
          const code = `ALP-${m[1].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 ]+/g, " ").replace(/\s+/g, " ").trim()}`;
          const email = await emailDeCasillero(code);
          if (email) {
            const found = (await searchCustomers(email)).filter((c) => c.email === email);
            return json(200, { clientas: found.map((c) => ({ ...c, casillero: code })) });
          }
          qs.buscarClienta = m[1];
        }
        const [clientas, cas] = await Promise.all([searchCustomers(qs.buscarClienta), todosLosCasilleros()]);
        return json(200, { clientas: clientas.map((c) => ({ ...c, casillero: cas[c.email] || "" })) });
      } catch (err) { console.error(err); return json(500, { error: "No se pudo buscar." }); }
    }
    const key = qs.archivo;
    if (key) {
      if (!/^(foto\/[0-9a-f-]{36}|comprobante\/(compra|envio|paquete)\/[0-9a-f-]{36}|factura\/paquete\/[0-9a-f-]{36}(\/\d{1,2})?)$/.test(key)) return json(400, { error: "Archivo inválido." });
      const f = await getFile(key);
      if (!f) return json(404, { error: "No existe." });
      return { statusCode: 200, headers: { "Content-Type": f.contentType, "Cache-Control": "private, no-store" }, body: f.buffer.toString("base64"), isBase64Encoded: true };
    }
    try {
      const juntar = (await listRecords("juntar").catch(() => [])).filter((j) => j.status === "pendiente");
      const [paquetes, compras, envios, casilleros, tiposCambio] = await Promise.all([listRecords("paquete"), listRecords("compra"), listRecords("envio"), todosLosCasilleros(), tiposDeCambio()]);
      return json(200, { paquetes, compras: compras.filter((c) => !c.unidaA), envios, juntar, casilleros, tiposCambio, comisionPct: COMISION_PCT, almacenajeDias: ALMACENAJE_DIAS, almacenajeAntes: ALMACENAJE_ANTES, cargoSinRegistro: CARGO_SIN_REGISTRO, diasSinDuena: DIAS_SIN_DUENA });
    } catch (err) {
      console.error("admin-swm GET:", err);
      return json(500, { error: "No se pudo cargar la dirección americana." });
    }
  }
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };

  let b;
  try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "JSON inválido." }); }
  const id = String(b.id || "");

  try {
    switch (b.accion) {
      case "recibir_paquete": {
        const fotos = await guardarFotos(b.fotos);
        let yaEstaba = false;
        const rec = await mutateRecord("paquete", id, (p) => {
          yaEstaba = p.status !== "registrado";
          p.kg = num(b.kg); p.alto = num(b.alto); p.ancho = num(b.ancho); p.largo = num(b.largo);
          p.cobrable = pesoCobrable(p.kg, p.alto, p.ancho, p.largo);
          p.fotos = [...(p.fotos || []), ...fotos];
          if (b.notaClienta != null) p.notaClienta = clip(b.notaClienta, 1000);
          // Recibir = cruzar (ya cuenta como en México), salvo que Mae diga
          // que apenas llegó a la dirección americana.
          if (p.status === "registrado") {
            const llego = leerLlegada(b.llegoAt);
            p.status = "recibido"; p.receivedAt = llego;
            aplicarRegistroTarde(p, llego, typeof b.cobrarTarde === "boolean" ? b.cobrarTarde : null);
            if (b.enUSA) push(p, "recibido_usa");
            else { p.enMexicoAt = p.enMexicoAt || now(); push(p, "recibido"); }
          }
          return p;
        });
        if (!rec) return json(404, { error: "No existe ese paquete." });
        // Y su envío a casa se arma solo (si ya tiene su dirección guardada).
        const envio = yaEstaba || !rec.enMexicoAt ? null : await envioAutomatico(rec.id).catch((err) => { console.error("swm envío automático:", err); return null; });
        // sinAviso: Mae guarda el peso justo antes de cruzarlo; el aviso va
        // con "ya cruzó" (paquete_en_mexico), para no mandarle dos.
        if (!b.sinAviso) await avisar(rec, ...correoLlego(rec, yaEstaba, fotos.length, envio), fotosAdjuntas(b.fotos, `paquete-${rec.folio}`));
        return json(200, { paquete: rec, envio });
      }

      // Mae marcó "llegó" por error: el paquete vuelve a "en camino" (sin avisar).
      case "deshacer_recibido": {
        const rec = await mutateRecord("paquete", id, (p) => {
          if (p.status !== "recibido" || p.enMexicoAt) return p;
          p.status = "registrado"; delete p.receivedAt;
          if (p.origen === "propio") { delete p.llegoDireccionAt; delete p.registroTarde; delete p.cargoSinRegistro; }
          push(p, "recibido_deshecho");
          return p;
        });
        if (!rec) return json(404, { error: "No existe ese paquete." });
        if (rec.status !== "registrado") return json(409, { error: "Ese paquete ya cruzó a México o ya va en un envío: no se puede regresar." });
        return json(200, { paquete: rec });
      }

      // Corregir a qué hora llegó a la dirección y si se cobran los $80 por
      // registrar la guía tarde (paquete ya recibido y sin envío pagado).
      case "registro_tarde": {
        const antes = await getRecord("paquete", id);
        if (!antes) return json(404, { error: "No existe ese paquete." });
        if (antes.origen !== "propio") return json(409, { error: "Este cargo solo aplica a paquetes que registró la clienta." });
        if (!["recibido", "en_envio", "en_mexico"].includes(antes.status)) return json(409, { error: "Ese paquete todavía no llega o ya se envió." });
        const envio = antes.envioId ? await getRecord("envio", antes.envioId) : null;
        if (envio && ((envio.pago && envio.pago.status === "pagado") || ["enviado", "entregado"].includes(envio.status))) return json(409, { error: `Su envío ${envio.folio} ya está pagado: el cargo ya no se puede cambiar desde aquí.` });
        const llego = leerLlegada(b.llegoAt);
        const rec = await mutateRecord("paquete", id, (p) => {
          aplicarRegistroTarde(p, llego, typeof b.cobrar === "boolean" ? b.cobrar : null);
          p.receivedAt = llego;
          push(p, "llegada_corregida", { llegoAt: llego, cargo: p.cargoSinRegistro || 0 });
          return p;
        });
        // Si su envío todavía no se cotiza, el cobro sugerido se actualiza solo.
        if (envio) await refrescarConsolidacion(envio.id);
        const yaCotizado = !!(envio && envio.status === "cotizado");
        return json(200, { paquete: rec, yaCotizado, envioFolio: envio ? envio.folio : "" });
      }
      case "sin_registrar": {
        let dueña = null;
        if (b.email) {
          dueña = await getCustomerByEmail(b.email);
          if (!dueña) return json(404, { error: "No hay ninguna cuenta con ese correo." });
        }
        const fotos = await guardarFotos(b.fotos);
        const kg = num(b.kg), alto = num(b.alto), ancho = num(b.ancho), largo = num(b.largo);
        const p = {
          id: randomUUID(), folio: await nextFolio("paquete"),
          email: dueña ? dueña.email : "", name: dueña ? dueña.name || "" : "", phone: dueña ? dueña.phone || "" : "",
          origen: "sin_registro", etiqueta: clip(b.etiqueta, 120), tienda: clip(b.tienda, 80), rastreo: clip(b.rastreo, 80),
          contenido: "", valorUSD: 0, cobro: "auto", status: dueña ? "recibido" : "sin_dueña",
          kg, alto, ancho, largo, cobrable: pesoCobrable(kg, alto, ancho, largo), fotos,
          datosPendientes: true, cargoSinRegistro: CARGO_SIN_REGISTRO,
          notaClienta: clip(b.notaClienta, 1000), notaPrivada: "",
          receivedAt: now(), enMexicoAt: now(), history: [{ at: now(), status: dueña ? "recibido_sin_registro" : "sin_dueña" }], createdAt: now(), updatedAt: now(),
        };
        await saveRecord("paquete", p);
        if (dueña) await avisarSinRegistro(p);
        return json(200, { paquete: p });
      }

      case "asignar_paquete": {
        const dueña = await getCustomerByEmail(b.email || "");
        if (!dueña) return json(404, { error: "No hay ninguna cuenta con ese correo." });
        const rec = await mutateRecord("paquete", id, (p) => {
          if (p.status !== "sin_dueña") return null;
          p.email = dueña.email; p.name = dueña.name || ""; p.phone = dueña.phone || "";
          p.status = "recibido"; push(p, "asignado"); return p;
        });
        if (!rec || rec.status !== "recibido") return json(409, { error: "Ese paquete ya tiene dueña." });
        await avisarSinRegistro(rec);
        return json(200, { paquete: rec });
      }

      case "editar_paquete": {
        const antes = await getRecord("paquete", id);
        const ratesEP = (b.valorTotal != null || b.valorUSD != null || b.cobro != null) ? await tiposDeCambio() : null;
        const rec = await mutateRecord("paquete", id, (p) => {
          ["tienda", "rastreo"].forEach((k) => { if (b[k] != null) p[k] = clip(b[k], 80); });
          if (b.contenido != null) p.contenido = clip(b.contenido, 300);
          if (b.valorUSD != null) p.valorUSD = num(b.valorUSD);
          // Valor declarado (con tax) en la moneda en que pagó: el cruce del 15% sale de aquí.
          if (b.valorTotal != null) {
            p.valorTotal = num(b.valorTotal);
            if (b.moneda) p.moneda = clip(b.moneda, 5).toUpperCase();
            if ((p.moneda || "USD") === "USD") p.valorUSD = p.valorTotal;
          }
          if (b.cobro === "peso" || b.cobro === "comision") p.cobro = b.cobro;
          if (["kg", "alto", "ancho", "largo"].some((k) => b[k] != null)) {
            ["kg", "alto", "ancho", "largo"].forEach((k) => { if (b[k] != null) p[k] = num(b[k]); });
            p.cobrable = pesoCobrable(p.kg, p.alto, p.ancho, p.largo);
          }
          if (b.notaClienta != null) p.notaClienta = clip(b.notaClienta, 1000);
          if (b.notaPrivada != null) p.notaPrivada = clip(b.notaPrivada, 2000);
          if (ratesEP && p.cobro === "comision") {
            // Cruce del 15% por adelantado: si todavía no lo paga, se recalcula
            // con el valor nuevo. Si ya lo pagó y sube el valor, la diferencia se cobra de una vez
            // (no con el envío): lo pagado queda en cruceYaPagado y se abre un
            // pago nuevo solo por la diferencia.
            p.cargos = (p.cargos || []).filter((c) => !c.difCruce);
            if (!p.cargos.length) delete p.cargos;
            const yaPago = p.pago && p.pago.status === "pagado" && !p.envioId;
            if (yaPago) {
              const nuevo = Math.ceil(crucePorComision(valorEnPesos(p, ratesEP)));
              const pagadoTotal = Math.round((Number(p.cruceYaPagado) || 0) + (Number(p.pago.monto) || 0));
              if (nuevo - pagadoTotal > 0) {
                p.pagosCruce = [...(p.pagosCruce || []), p.pago];
                p.cruceYaPagado = pagadoTotal;
                p.crucePagado = false;
                delete p.pago;
                ponerCruceAnticipado(p, ratesEP);
              }
            } else if (!(p.pago && p.pago.status === "revision")) {
              if (!p.crucePagado) ponerCruceAnticipado(p, ratesEP);
            }
          }
          return p;
        });
        if (!rec) return json(404, { error: "No existe ese paquete." });
        await avisarCambios(rec, antes, "tu paquete");
        return json(200, { paquete: rec });
      }

      // Notas solo para Mae en un paquete de una compra de Personal shopper: número de
      // orden de la tienda y guía de EE.UU. con la que le llega a ella. No se avisa a la clienta.
      case "nota_paquete": {
        const rec = await mutateRecord("paquete", id, (p) => {
          if (p.origen !== "compra") return null;
          if (b.ordenTienda != null) p.ordenTienda = clip(b.ordenTienda, 80);
          if (Array.isArray(b.rastreos) || b.rastreo != null) {
            const g = [...new Set((Array.isArray(b.rastreos) ? b.rastreos : [b.rastreo]).map((x) => clip(x, 80)).filter(Boolean))].slice(0, 10);
            p.rastreo = g[0] || "";
            if (g.length > 1) p.guiasUSA = g; else delete p.guiasUSA;
          }
          return p;
        });
        if (!rec) return json(404, { error: "No existe ese paquete de compra." });
        return json(200, { paquete: rec });
      }

      case "crear_compra":
      case "editar_compra": {
        const editar = b.accion === "editar_compra";
        const psFoto = !!b.ps && num(b.totalMXN) > 0;
        if (psFoto) {
          b.items = [{ nombre: "Compra de personal shopper (ver tu factura)", cantidad: 1, precio: round2(num(b.totalMXN)) }];
          b.envioUSD = 0; b.cobro = "comision"; b.cruce = 0;
        }
        const enUSD = (Array.isArray(b.items) ? b.items : []).some((x) => num(x.precioUSD) > 0) || num(b.envioUSD) > 0;
        const tc = enUSD ? (await tiposDeCambio()).USD : 0;
        if (enUSD && !tc) return json(500, { error: "No pude leer el tipo de cambio (Config → Tipo de cambio)." });
        const taxPct = b.taxPct === "" || b.taxPct == null ? 8.25 : Math.max(0, num(b.taxPct));
        const items = leerItems(b.items, tc, taxPct);
        if (num(b.envioUSD) > 0) items.push({ nombre: "Envío de la tienda", tono: "", cantidad: 1, precioUSD: round2(num(b.envioUSD)), precio: round2(num(b.envioUSD) * tc), envio: true });
        if (!items.some((x) => !x.envio)) return json(400, { error: "Pon al menos un artículo con su precio." });
        const extraUSD = enUSD ? { tipoCambio: tc, taxPct } : {};
        const cobro = b.cobro === "comision" ? "comision" : "peso";
        const productos = round2(items.reduce((t, x) => t + x.precio * x.cantidad, 0));
        const cruceManual = cobro === "comision" && b.cruce !== "" && b.cruce != null;
        const cruce = cobro === "comision" ? (cruceManual ? round2(num(b.cruce)) : crucePorComision(productos)) : 0;
        const marcaCruce = cruceManual ? { cruceManual: true } : {};
        if (editar) {
          const actual = await getRecord("compra", id);
          if (!actual) return json(404, { error: "No existe esa compra." });
          const cup = actual.cotizacion && actual.cotizacion.cupon ? await getCoupon(actual.cotizacion.cupon) : null;
          const fotos = await guardarFotos(b.fotos);
          const facturaFotos = await guardarFotos(b.facturaFotos);
          let error = "";
          // También se puede editar si ya mandó su comprobante o ya pagó (y Mae
          // todavía no hace la compra): su pago se queda como está y, si el
          // total cambia, la diferencia se le cobra aparte o se le reembolsa.
          let pagoEnCurso = false, dif = 0, pagado = 0;
          const rec = await mutateRecord("compra", id, (c) => {
            pagoEnCurso = false; dif = 0; error = "";
            if (!["cotizado", "pagado"].includes(c.status) || (c.pago && !["pendiente", "revision", "pagado"].includes(c.pago.status))) { error = "Ya no se puede editar: la compra ya se hizo o se canceló."; return null; }
            pagoEnCurso = !!(c.pago && ["revision", "pagado"].includes(c.pago.status));
            const base = round2(productos + cruce);
            const viejo = c.cotizacion || {};
            const descuento = viejo.cupon && cup ? discountFor(cup, base) : viejo.cupon ? Math.min(viejo.descuento || 0, base) : 0;
            c.cotizacion = { items, productos, cruce, total: round2(base - descuento), at: now(), ...extraUSD, ...marcaCruce,
              ...(viejo.cupon ? { cupon: viejo.cupon, descuento, totalSinDescuento: base } : {}) };
            c.cobro = cobro;
            if (b.tienda != null) c.tienda = clip(b.tienda, 80);
            if (b.notaClienta != null) c.notaClienta = clip(b.notaClienta, 1000);
            if (b.yaComprado != null) c.yaComprado = !!b.yaComprado;
            if (b.fechaCompra != null) c.fechaCompra = clip(b.fechaCompra, 20);
            c.capturas = [...(c.capturas || []), ...fotos];
            if (facturaFotos.length) c.facturaFotos = [...(b.quitarFactura ? [] : c.facturaFotos || []), ...facturaFotos];
            if (pagoEnCurso) {
              pagado = round2(Number(c.pago.monto) || 0);
              dif = round2(c.cotizacion.total - pagado);
              c.ajustePago = dif > 0 ? { tipo: "falta", monto: dif, at: now() } : dif < 0 ? { tipo: "reembolso", monto: round2(-dif), status: "pendiente", at: now() } : null;
              if (!c.ajustePago) delete c.ajustePago;
            } else {
              c.pago = { status: "pendiente", monto: c.cotizacion.total };
              delete c.ajustePago;
            }
            push(c, "editado", pagoEnCurso ? { pagado, dif } : undefined);
            return c;
          });
          if (!rec || error) return json(409, { error: error || "No se pudo editar." });
          if (pagoEnCurso) {
            // Lo que falta se cobra en una cotización aparte ligada a esta.
            let extra = null;
            if (dif > 0) {
              extra = {
                id: randomUUID(), folio: await nextFolio("compra"), email: rec.email, name: rec.name, phone: rec.phone,
                origen: "whatsapp", tienda: rec.tienda || "", links: "", notas: "", capturas: [], cobro: "comision", status: "cotizado",
                diferenciaDe: rec.folio, diferenciaDeId: rec.id,
                cotizacion: { items: [{ nombre: `Diferencia por cambios en tu pedido ${rec.folio}`, tono: "", cantidad: 1, precio: dif }], productos: dif, cruce: 0, total: dif, at: now() },
                pago: { status: "pendiente", monto: dif }, paqueteIds: [], notaClienta: "", notaPrivada: "",
                history: [{ at: now(), status: "cotizado", diferenciaDe: rec.folio }], createdAt: now(), updatedAt: now(),
              };
              await saveRecord("compra", extra);
              await mutateRecord("compra", rec.id, (c) => { if (c.ajustePago) { c.ajustePago.compraId = extra.id; c.ajustePago.folio = extra.folio; } return c; });
            }
            if (b.avisar !== false) await avisar(rec, `actualicé tu pedido ${rec.folio}`, `
            <h2 style="margin:0 0 8px;font-size:20px;">Actualicé tu pedido</h2>
            <p style="font-size:14px;">${rec.cotizacion.items.map((x) => `${x.cantidad} × ${esc(x.nombre)}${x.tono ? ` · ${esc(x.tono)}` : ""}`).join("<br>")}</p>
            <p style="font-size:14px;">Total nuevo: <b>${formatPriceMXN(rec.cotizacion.total)}</b> · Ya pagaste: <b>${formatPriceMXN(pagado)}</b></p>
            <p style="font-size:14px;">${dif > 0 ? `Te falta pagar <b>${formatPriceMXN(dif)}</b>: <a href="https://alpacca.mx/?ver=direccion-americana&compra=${extra.id}">págalo aquí</a>.` : dif < 0 ? `Te reembolso <b>${formatPriceMXN(-dif)}</b>. Escríbeme por WhatsApp para hacerte tu reembolso.` : "No tienes que pagar nada más 💗"}</p>`,
            undefined, `actualicé tu pedido ${rec.folio}: total nuevo ${formatPriceMXN(rec.cotizacion.total)}${dif > 0 ? `, te falta pagar ${formatPriceMXN(dif)} en alpacca.mx > Dirección americana` : dif < 0 ? `, te reembolso ${formatPriceMXN(-dif)}` : ", no tienes que pagar nada más"}`).catch(() => {});
            return json(200, { compra: rec, diferencia: dif, extra });
          }
          if (b.avisar !== false) await avisar(rec, `actualicé tu cotización ${rec.folio}`, `
            <h2 style="margin:0 0 8px;font-size:20px;">Actualicé tu cotización</h2>
            <p style="font-size:14px;">${rec.cotizacion.items.map((x) => `${x.cantidad} × ${esc(x.nombre)}${x.tono ? ` · ${esc(x.tono)}` : ""}`).join("<br>")}</p>
            <p style="font-size:14px;">Total a pagar: <b>${formatPriceMXN(rec.cotizacion.total)}</b></p>
            <p style="font-size:14px;"><a href="https://alpacca.mx/?ver=direccion-americana&compra=${rec.id}">Ver y pagar mi cotización</a></p>`).catch(() => {});
          return json(200, { compra: rec });
        }
        const email = clip(b.email, 200).toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(400, { error: "Pon el correo de la clienta (el de su cuenta)." });
        const cuenta = await getCustomerByEmail(email);
        const fotos = await guardarFotos(b.fotos);
        const facturaFotos = await guardarFotos(b.facturaFotos);
        if (b.ps && psFoto && !facturaFotos.length) return json(400, { error: "Sube la foto de la factura." });
        const rec = {
          id: randomUUID(), folio: await nextFolio("compra"), email,
          name: (cuenta && cuenta.name) || clip(b.name, 120), phone: (cuenta && cuenta.phone) || clip(b.phone, 30),
          origen: "whatsapp", tienda: clip(b.tienda, 80), links: "", notas: "", capturas: fotos, cobro, status: "cotizado",
          ...(b.ps ? { ps: true, yaComprado: true } : b.yaComprado ? { yaComprado: true } : {}), ...(b.fechaCompra ? { fechaCompra: clip(b.fechaCompra, 20) } : {}),
          ...(facturaFotos.length ? { facturaFotos } : {}),
          cotizacion: { items, productos, cruce, total: round2(productos + cruce), at: now(), ...extraUSD, ...marcaCruce },
          pago: { status: "pendiente", monto: round2(productos + cruce) }, paqueteIds: [],
          notaClienta: clip(b.notaClienta, 1000), notaPrivada: "",
          history: [{ at: now(), status: "cotizado", por: "whatsapp" }], createdAt: now(), updatedAt: now(),
        };
        await saveRecord("compra", rec);
        await avisar(rec, psFoto ? `tu factura ${rec.folio} de personal shopper` : `tu cotización ${rec.folio} está lista`, psFoto ? `
          <h2 style="margin:0 0 8px;font-size:20px;">Tu factura de personal shopper 🛍️</h2>
          <p style="font-size:14px;">${rec.tienda ? `${esc(rec.tienda)} · ` : ""}Te adjunto la foto de tu factura (también la ves en tu casillero).</p>
          <p style="font-size:14px;">Total a pagar: <b>${formatPriceMXN(rec.cotizacion.total)}</b></p>` : `
          <h2 style="margin:0 0 8px;font-size:20px;">Tu cotización está lista</h2>
          <p style="font-size:14px;">${rec.tienda ? `${esc(rec.tienda)} · ` : ""}${items.length} artículo${items.length > 1 ? "s" : ""}</p>
          <p style="font-size:14px;">Productos: <b>${formatPriceMXN(productos)}</b>${cruce ? `<br>Cruce a México (15%): <b>${formatPriceMXN(cruce)}</b>` : ""}<br>Total a pagar: <b>${formatPriceMXN(rec.cotizacion.total)}</b></p>
          ${rec.notaClienta ? `<p style="font-size:14px;background:#fdf2f6;border-radius:10px;padding:10px 12px;">${esc(rec.notaClienta)}</p>` : ""}
          <p style="font-size:14px;"><a href="https://alpacca.mx/?ver=direccion-americana&compra=${rec.id}">Ver y pagar mi ${psFoto ? "factura" : "cotización"}</a></p>`, psFoto ? fotosAdjuntas(b.facturaFotos, `factura-${rec.folio}`) : undefined).catch(() => {});
        return json(200, { compra: rec, tieneCuenta: Boolean(cuenta) });
      }

      // Cambiar aromas/nombres de artículos sin tocar cantidades, precios ni el
      // pago (ej. en la tienda ya no había un aroma y la clienta escogió otro).
      //   { id, cambios: [{ i, nombre?, tono? }], avisar? }
      case "cambiar_aromas": {
        const cambios = (Array.isArray(b.cambios) ? b.cambios : []).map((x) => ({ i: Math.floor(num(x.i)), nombre: x.nombre != null ? clip(x.nombre, 200) : null, tono: x.tono != null ? clip(x.tono, 600) : null })).filter((x) => x.i >= 0);
        if (!cambios.length) return json(400, { error: "No dijiste qué cambiar." });
        let error = "";
        const lista = [];
        const rec = await mutateRecord("compra", id, (c) => {
          lista.length = 0; error = "";
          if (c.status === "cancelado" || !c.cotizacion) { error = "Esa compra no se puede cambiar."; return null; }
          const items = (c.cotizacion.items || []).map((x) => ({ ...x }));
          for (const ch of cambios) {
            const it = items[ch.i];
            if (!it || it.envio) { error = "Un artículo no coincide; recarga la página."; return null; }
            const antes = `${it.nombre}${it.tono ? ` · ${it.tono}` : ""}`;
            if (ch.nombre) it.nombre = ch.nombre;
            if (ch.tono != null) it.tono = ch.tono;
            lista.push(`${antes} → ${it.nombre}${it.tono ? ` · ${it.tono}` : ""}`);
          }
          c.cotizacion = { ...c.cotizacion, items };
          push(c, c.status, { aromas: lista.slice() });
          return c;
        });
        if (!rec || error) return json(409, { error: error || "No se pudo cambiar." });
        if (b.avisar !== false) {
          await avisar(rec, `actualicé los aromas de tu pedido ${rec.folio}`, `
            <h2 style="margin:0 0 8px;font-size:20px;">Actualicé los aromas de tu pedido</h2>
            <p style="font-size:14px;">${lista.map(esc).join("<br>")}</p>
            <p style="font-size:14px;">El total no cambia: <b>${formatPriceMXN(rec.cotizacion.total)}</b>.</p>
            <p style="font-size:14px;"><a href="https://alpacca.mx/?ver=direccion-americana&compra=${rec.id}">Ver mi pedido</a></p>`).catch(() => {});
        }
        return json(200, { compra: rec, lista });
      }

      case "corregir_pagada": {
        // Compra ya pagada, todavía sin comprar: Mae ve los precios reales en
        // la tienda y corrige los artículos. Lo pagado no cambia: si lo real
        // sale más caro, la diferencia queda como "ajuste a tu favor".
        const actual = await getRecord("compra", id);
        if (!actual) return json(404, { error: "No existe esa compra." });
        const tc = (actual.cotizacion && actual.cotizacion.tipoCambio) || (await tiposDeCambio()).USD;
        const taxPct = b.taxPct === "" || b.taxPct == null ? 8.25 : Math.max(0, num(b.taxPct));
        const items = leerItems(b.items, tc, taxPct);
        if (!items.length) return json(400, { error: "Pon al menos un artículo con su precio." });
        const productos = round2(items.reduce((t, x) => t + x.precio * x.cantidad, 0));
        let error = "";
        const rec = await mutateRecord("compra", id, (c) => {
          if (c.status !== "pagado" || !c.pago || c.pago.status !== "pagado") { error = "Solo se corrige una compra pagada que todavía no se compra."; return null; }
          const cruce = c.cobro === "comision" ? crucePorComision(productos) : 0;
          const pagado = round2(c.pago.monto || (c.cotizacion && c.cotizacion.total) || 0);
          const base = round2(productos + cruce);
          if (base < pagado) { error = `Con estos precios sale en ${formatPriceMXN(base)}, menos de lo que pagó (${formatPriceMXN(pagado)}).`; return null; }
          c.cotizacion = { ...(c.cotizacion || {}), items, productos, cruce, tipoCambio: tc, taxPct, at: now(),
            ajuste: round2(base - pagado), totalSinAjuste: base, total: pagado };
          push(c, "corregido");
          return c;
        });
        if (!rec || error) return json(409, { error: error || "No se pudo corregir." });
        const q = rec.cotizacion;
        await avisar(rec, `corregí tu compra ${rec.folio}`, `
          <h2 style="margin:0 0 8px;font-size:20px;">Corregí tu compra con los precios reales</h2>
          <p style="font-size:14px;">${q.items.map((x) => `${x.cantidad} × ${esc(x.nombre)}${x.tono ? ` · ${esc(x.tono)}` : ""}`).join("<br>")}</p>
          <p style="font-size:14px;">Productos: <b>${formatPriceMXN(q.productos)}</b>${q.cruce ? `<br>Cruce a México (15%): <b>${formatPriceMXN(q.cruce)}</b>` : ""}${q.ajuste ? `<br>Ajuste a tu favor: <b>−${formatPriceMXN(q.ajuste)}</b>` : ""}<br>Total: <b>${formatPriceMXN(q.total)}</b> (ya pagado ✅)</p>
          <p style="font-size:14px;">No tienes que pagar nada más 💗</p>
          <p style="font-size:14px;"><a href="https://alpacca.mx/?ver=direccion-americana&compra=${rec.id}">Ver mi compra</a></p>`).catch(() => {});
        return json(200, { compra: rec });
      }

      case "unir_compra": {
        // Una compra aparte que en realidad es parte de otra (ej. la
        // diferencia de precio que se cobró después): su pago se suma a la
        // compra principal y la aparte deja de mostrarse.
        const extra = await getRecord("compra", id);
        const principal = await getRecord("compra", String(b.a || ""));
        if (!extra || !principal) return json(404, { error: "No existe esa compra." });
        if (extra.id === principal.id || extra.email !== principal.email) return json(400, { error: "Tienen que ser dos compras de la misma clienta." });
        if (!extra.pago || extra.pago.status !== "pagado" || !principal.pago || principal.pago.status !== "pagado") return json(409, { error: "Las dos compras tienen que estar pagadas." });
        if (extra.unidaA) return json(409, { error: `Ya está unida a ${extra.unidaA}.` });
        const monto = round2(extra.pago.monto || 0);
        const rec = await mutateRecord("compra", principal.id, (c) => {
          const q = c.cotizacion || {};
          const ajuste = round2(Math.max(0, (q.ajuste || 0) - monto));
          c.cotizacion = { ...q, total: round2((q.total || 0) + monto), ...(q.ajuste ? { ajuste } : {}) };
          if (c.cotizacion.ajuste === 0) { delete c.cotizacion.ajuste; delete c.cotizacion.totalSinAjuste; }
          c.pago = { ...c.pago, monto: round2((c.pago.monto || 0) + monto),
            extras: [...(c.pago.extras || []), { folio: extra.folio, id: extra.id, monto, metodo: extra.pago.metodo || "", paidAt: extra.pago.paidAt || "" }] };
          push(c, c.status, { unida: extra.folio, monto });
          return c;
        });
        await mutateRecord("compra", extra.id, (c) => { c.unidaA = principal.folio; push(c, c.status, { unidaA: principal.folio }); return c; });
        return json(200, { compra: rec });
      }

      case "cotizar_compra": {
        const productos = round2(num(b.productos));
        if (!productos) return json(400, { error: "Pon el costo de los productos." });
        const rec = await mutateRecord("compra", id, (c) => {
          const cruce = c.cobro === "comision" ? (b.cruce !== "" && b.cruce != null ? round2(num(b.cruce)) : crucePorComision(productos)) : 0;
          c.cotizacion = { productos, cruce, total: round2(productos + cruce), at: now() };
          c.pago = { status: "pendiente", monto: c.cotizacion.total };
          if (b.notaClienta != null) c.notaClienta = clip(b.notaClienta, 1000);
          c.status = "cotizado"; push(c, "cotizado");
          return c;
        });
        if (!rec) return json(404, { error: "No existe esa compra." });
        await avisar(rec, `tu cotización ${rec.folio} está lista`, `
          <h2 style="margin:0 0 8px;font-size:20px;">Tu cotización está lista</h2>
          <p style="font-size:14px;">Productos: <b>${formatPriceMXN(rec.cotizacion.productos)}</b>${rec.cotizacion.cruce ? `<br>Cruce a México (15%): <b>${formatPriceMXN(rec.cotizacion.cruce)}</b>` : ""}<br>Total a pagar: <b>${formatPriceMXN(rec.cotizacion.total)}</b></p>
          ${rec.notaClienta ? `<p style="font-size:14px;background:#fdf2f6;border-radius:10px;padding:10px 12px;">${esc(rec.notaClienta)}</p>` : ""}
          <p style="font-size:14px;">Págala con tarjeta o transferencia desde tu casillero y hago tu compra.</p>`);
        return json(200, { compra: rec });
      }

      case "compra_comprada": {
        const compra = await getRecord("compra", id);
        if (!compra) return json(404, { error: "No existe esa compra." });
        // ordenTienda: número de orden de la tienda, solo para Mae (no se le muestra a la clienta).
        // Varias guías de EE.UU.: la tienda a veces divide un mismo pedido en varias cajas.
        const guiasDe = (x) => [...new Set((Array.isArray(x.rastreos) ? x.rastreos : [x.rastreo]).map((g) => clip(g, 80)).filter(Boolean))].slice(0, 10);
        const lista = (Array.isArray(b.paquetes) ? b.paquetes : []).map((x) => { const g = guiasDe(x); return { tienda: clip(x.tienda, 80), rastreo: g[0] || "", ...(g.length > 1 ? { guiasUSA: g } : {}), ordenTienda: clip(x.orden, 80), contenido: clip(x.contenido, 300) }; }).filter((x) => x.tienda || x.rastreo || x.ordenTienda);
        if (!lista.length) return json(400, { error: "Pon al menos un paquete (tienda o número de orden)." });
        // El contenido sale del resumen de la compra (ya no se escribe a mano).
        const resumen = clip(((compra.cotizacion && compra.cotizacion.items) || []).filter((i) => !i.envio).map((i) => `${i.cantidad > 1 ? `${i.cantidad}× ` : ""}${i.nombre}`).join(", "), 300);
        const ids = [];
        for (const x of lista) {
          if (!x.contenido) x.contenido = resumen;
          const p = {
            id: randomUUID(), folio: await nextFolio("paquete"), email: compra.email, name: compra.name, phone: compra.phone,
            origen: "compra", compraId: compra.id, ...x, valorUSD: 0, cobro: compra.cobro,
            crucePagado: compra.cobro === "comision", status: "registrado", kg: 0, alto: 0, ancho: 0, largo: 0, cobrable: 0, fotos: [],
            notaClienta: "", notaPrivada: "", history: [{ at: now(), status: "registrado" }], createdAt: now(), updatedAt: now(),
          };
          await saveRecord("paquete", p);
          ids.push(p.id);
        }
        const rec = await mutateRecord("compra", id, (c) => { c.paqueteIds = [...(c.paqueteIds || []), ...ids]; c.status = "comprado"; push(c, "comprado"); return c; });
        await avisar(rec, `ya hice tu compra ${rec.folio} 🛍️`, `
          <h2 style="margin:0 0 8px;font-size:20px;">¡Compra hecha!</h2>
          <p style="font-size:14px;">Ya compré tus productos. Va${lista.length > 1 ? "n" : ""} en camino a nuestro almacén ${lista.length} paquete${lista.length > 1 ? "s" : ""}; te aviso cuando llegue${lista.length > 1 ? "n" : ""}.</p>`);
        return json(200, { compra: rec });
      }

      // La clienta pidió "mándame todo junto" y Mae ya lo atendió.
      case "juntar_atendida": {
        const rec = await mutateRecord("juntar", String(b.email || "").toLowerCase(), (j) => { j.status = "atendida"; j.atendidaAt = now(); return j; });
        return rec ? json(200, { juntar: rec }) : json(404, { error: "No existe esa solicitud." });
      }

      // El "reembolso pendiente" / "le falta" salió por un error al teclear lo
      // pagado: se deja lo pagado igual al total y se quita el ajuste. Sin aviso.
      case "quitar_ajuste": {
        let error = "";
        const rec = await mutateRecord("compra", id, (c) => {
          if (!c.ajustePago) { error = "Esa compra no tiene ajuste."; return null; }
          if (c.pago && c.cotizacion) c.pago.monto = c.cotizacion.total;
          const quitado = c.ajustePago;
          delete c.ajustePago;
          push(c, "ajuste_quitado", { tipo: quitado.tipo, monto: quitado.monto });
          return c;
        });
        return rec && !error ? json(200, { compra: rec }) : json(409, { error: error || "No se pudo." });
      }

      case "compra_en_mano": {
        // (Ya casi no se usa: al pagarse una factura de Personal shopper esto pasa solo.)
        const r = await compraEnMano(id);
        if (!r) return json(409, { error: "Esa compra no está pagada o ya estaba marcada." });
        return json(200, r);
      }

      case "cotizar_envio": {
        const r = await cotizarEnvio(id, b);
        return r.error ? json(r.status || 400, { error: r.error }) : json(200, { envio: r.envio });
      }

      case "revision_hecha": {
        const fotos = await guardarFotos(b.fotos);
        if (!fotos.length) return json(400, { error: "Sube al menos una foto del contenido." });
        const rec = await mutateRecord("paquete", id, (p) => {
          if (!p.revision) p.revision = { estado: "pedida", at: now(), fotos: [], nota: "" };
          p.revision = { ...p.revision, estado: "hecha", hechaAt: now(), fotos: [...(p.revision.fotos || []), ...fotos], nota: clip(b.nota, 1000) };
          if (b.hastaPagar) p.revision.bloqueada = true;
          if (b.cobrar && !(p.cargos || []).some((c) => /revisi/i.test(c.concepto || ""))) p.cargos = [...(p.cargos || []), { concepto: "Revisión con fotos", monto: REVISION_FOTOS }];
          push(p, "revision_hecha");
          return p;
        });
        if (!rec) return json(404, { error: "No existe ese paquete." });
        if (b.avisar === false) return json(200, { paquete: rec });
        if (rec.revision.bloqueada) {
          await avisar(rec, `revisamos tu paquete ${rec.folio} 📸`, `
          <h2 style="margin:0 0 8px;font-size:20px;">Ya revisamos tu paquete</h2>
          <p style="font-size:14px;">Abrimos ${esc(rec.folio)} y le tomamos ${rec.revision.fotos.length} foto${rec.revision.fotos.length === 1 ? "" : "s"} al contenido. Las ves en tu casillero en cuanto pagues tu envío.</p>`);
          return json(200, { paquete: rec });
        }
        await avisar(rec, `revisamos tu paquete ${rec.folio} 📸`, `
          <h2 style="margin:0 0 8px;font-size:20px;">Ya revisamos tu paquete</h2>
          <p style="font-size:14px;">Abrimos ${esc(rec.folio)} y le tomamos ${rec.revision.fotos.length} foto${rec.revision.fotos.length === 1 ? "" : "s"} al contenido. Te las adjuntamos (también las ves en tu casillero).</p>
          ${rec.revision.nota ? `<p style="font-size:14px;background:#fdf2f6;border-radius:10px;padding:10px 12px;">${esc(rec.revision.nota)}</p>` : ""}`, fotosAdjuntas(b.fotos, `revision-${rec.folio}`));
        return json(200, { paquete: rec });
      }

      case "llego_una_parte": {
        const orig = await getRecord("paquete", id);
        if (!orig || orig.origen !== "compra") return json(404, { error: "Ese paquete no es de una compra." });
        if (!["registrado", "recibido"].includes(orig.status) || orig.enMexicoAt) return json(409, { error: "Ese paquete ya cruzó o ya salió; ya no se puede dividir." });
        const compra = orig.compraId ? await getRecord("compra", orig.compraId) : null;
        const actuales = itemsDePaqueteCompra(orig, compra);
        const texto = (lst) => clip(lst.map((x) => `${x.cantidad > 1 ? `${x.cantidad}× ` : ""}${x.nombre}${x.tono ? ` · ${x.tono}` : ""}`).join(", "), 600);
        let llegaron = [], quedan = actuales;
        if (actuales.length && Array.isArray(b.items)) {
          const pide = new Map();
          b.items.forEach((x) => { const i = Math.floor(num(x.i)), q = Math.floor(num(x.cantidad)); if (i >= 0 && i < actuales.length && q > 0) pide.set(i, Math.min(q, actuales[i].cantidad)); });
          llegaron = actuales.map((x, i) => (pide.has(i) ? { ...x, cantidad: pide.get(i) } : null)).filter(Boolean);
          quedan = actuales.map((x, i) => ({ ...x, cantidad: x.cantidad - (pide.get(i) || 0) })).filter((x) => x.cantidad > 0);
          if (!llegaron.length) return json(400, { error: "Palomea lo que ya llegó." });
          if (!quedan.length) return json(400, { error: "Palomeaste todo: si ya llegó todo, usa \"Ya llegó a la dirección americana\"." });
        } else if (!clip(b.contenido, 600)) {
          return json(400, { error: "Escribe qué fue lo que ya llegó." });
        }
        const rastreo = clip(b.rastreo, 80);
        const nuevo = {
          id: randomUUID(), folio: await nextFolio("paquete"), email: orig.email, name: orig.name, phone: orig.phone,
          origen: "compra", compraId: orig.compraId, tienda: orig.tienda, rastreo, ordenTienda: orig.ordenTienda || "",
          ...(llegaron.length ? { items: llegaron } : {}), contenido: llegaron.length ? texto(llegaron) : clip(b.contenido, 600),
          valorUSD: 0, cobro: orig.cobro, crucePagado: orig.crucePagado, status: "registrado", divididoDe: orig.folio,
          kg: 0, alto: 0, ancho: 0, largo: 0, cobrable: 0, fotos: [], notaClienta: "", notaPrivada: "",
          history: [{ at: now(), status: "registrado", divididoDe: orig.folio }], createdAt: now(), updatedAt: now(),
        };
        await saveRecord("paquete", nuevo);
        const rec = await mutateRecord("paquete", id, (p) => {
          if (llegaron.length) { p.items = quedan; p.contenido = texto(quedan); }
          if (rastreo && p.rastreo === rastreo) p.rastreo = "";
          p.partes = [...(p.partes || []), nuevo.folio];
          push(p, "parte_separada", { nuevo: nuevo.folio });
          return p;
        });
        if (compra) await mutateRecord("compra", compra.id, (c) => { c.paqueteIds = [...new Set([...(c.paqueteIds || []), nuevo.id])]; return c; });
        return json(200, { paquete: rec, nuevo });
      }

      // Mae parte un paquete en dos cajas (ej. 800 geles: 600 salen ya y 200
      // después). Sin cargo y sin aviso. La parte nueva queda "recibido",
      // lista para armarle su propio envío; el original se queda donde está.
      //   { id, parte: { contenido, kg, alto, ancho, largo }, resto: { contenido, kg } }
      case "partir_paquete": {
        const orig = await getRecord("paquete", id);
        if (!orig || !["recibido", "en_envio"].includes(orig.status)) return json(409, { error: "Solo se parten paquetes que están en el almacén (sin salir)." });
        const nu = b.parte || {}, re = b.resto || {};
        if (!(num(nu.kg) > 0) || !(num(re.kg) > 0) || !nu.contenido || !re.contenido) return json(400, { error: "Pon qué lleva y cuánto pesa cada parte." });
        const kg = num(nu.kg), alto = num(nu.alto), ancho = num(nu.ancho), largo = num(nu.largo);
        const nuevo = {
          id: randomUUID(), folio: await nextFolio("paquete"), email: orig.email, name: orig.name, phone: orig.phone,
          origen: orig.origen, parentId: orig.id, compraId: orig.compraId, tienda: orig.tienda, rastreo: orig.rastreo,
          contenido: clip(nu.contenido, 300), valorUSD: 0, cobro: orig.cobro, crucePagado: orig.crucePagado, status: "recibido",
          kg, alto, ancho, largo, cobrable: pesoCobrable(kg, alto, ancho, largo), fotos: [], cargos: [],
          notaClienta: `Parte de ${orig.folio}.`, notaPrivada: "",
          receivedAt: orig.receivedAt || now(), enMexicoAt: orig.enMexicoAt, history: [{ at: now(), status: "partido", de: orig.folio }], createdAt: now(), updatedAt: now(),
        };
        await saveRecord("paquete", nuevo);
        const rec = await mutateRecord("paquete", id, (p) => {
          p.kg = num(re.kg); p.alto = num(re.alto); p.ancho = num(re.ancho); p.largo = num(re.largo);
          p.cobrable = pesoCobrable(p.kg, p.alto, p.ancho, p.largo);
          p.contenido = clip(re.contenido, 300);
          p.partes = [...(p.partes || []), nuevo.folio];
          push(p, "partido", { nuevo: nuevo.folio });
          return p;
        });
        if (orig.compraId) await mutateRecord("compra", orig.compraId, (c) => { c.paqueteIds = [...new Set([...(c.paqueteIds || []), nuevo.id])]; return c; }).catch(() => {});
        return json(200, { paquete: rec, nuevo });
      }

      case "separar_paquete": {
        const orig = await getRecord("paquete", id);
        if (!orig || orig.status !== "recibido") return json(409, { error: "Solo se separan paquetes que están en el almacén." });
        const nu = b.nuevo || {}, re = b.resto || {};
        if (!(num(nu.kg) > 0) || !(num(re.kg) > 0)) return json(400, { error: "Pon el peso de las dos partes." });
        const fotos = await guardarFotos(b.fotos);
        const kg = num(nu.kg), alto = num(nu.alto), ancho = num(nu.ancho), largo = num(nu.largo);
        const nuevo = {
          id: randomUUID(), folio: await nextFolio("paquete"), email: orig.email, name: orig.name, phone: orig.phone,
          origen: "separado", parentId: orig.id, tienda: orig.tienda, rastreo: orig.rastreo,
          contenido: clip(nu.contenido, 300) || (orig.separar && orig.separar.nota) || "", valorUSD: num(nu.valorUSD),
          cobro: orig.cobro, crucePagado: orig.crucePagado, status: "recibido",
          kg, alto, ancho, largo, cobrable: pesoCobrable(kg, alto, ancho, largo), fotos,
          cargos: [{ concepto: "Separar paquete", monto: SEPARAR }], notaClienta: `Separado de ${orig.folio}.`, notaPrivada: "",
          receivedAt: orig.receivedAt || now(), history: [{ at: now(), status: "separado" }], createdAt: now(), updatedAt: now(),
        };
        await saveRecord("paquete", nuevo);
        const rec = await mutateRecord("paquete", id, (p) => {
          ["kg", "alto", "ancho", "largo"].forEach((k) => { p[k] = num(re[k]); });
          p.cobrable = pesoCobrable(p.kg, p.alto, p.ancho, p.largo);
          if (re.contenido != null && re.contenido !== "") p.contenido = clip(re.contenido, 300);
          if (re.valorUSD != null && re.valorUSD !== "") p.valorUSD = num(re.valorUSD);
          p.separar = { ...(p.separar || {}), estado: "hecha", hechaAt: now(), nuevoId: nuevo.id, nuevoFolio: nuevo.folio };
          push(p, "separado");
          return p;
        });
        await avisar(orig, `separamos tu paquete ${orig.folio}`, `
          <h2 style="margin:0 0 8px;font-size:20px;">Ya separamos tu paquete</h2>
          <p style="font-size:14px;">Lo que pediste quedó en el paquete <b>${esc(nuevo.folio)}</b> (${nuevo.cobrable} kg), listo para que pidas su envío. El resto sigue guardado en <b>${esc(orig.folio)}</b>.</p>`);
        return json(200, { paquete: rec, nuevo });
      }

      case "aprobar_pago": {
        const kind = ["compra", "paquete"].includes(b.kind) ? b.kind : "envio";
        // avisar:false -> solo deja el pago como recibido (ej. uno que se quedó en revisión
        // aunque el envío ya salió): no le avisa a la clienta ni cambia el estado del envío.
        if (b.avisar === false) {
          const rec = await mutateRecord(kind, id, (r) => {
            if (!r.pago || r.pago.status === "pagado") return null;
            const at = new Date().toISOString();
            r.pago = { ...r.pago, status: "pagado", metodo: r.pago.metodo || "transferencia", paidAt: at };
            if (kind === "paquete") r.crucePagado = true;
            push(r, kind === "paquete" ? "cruce_pagado" : r.status, { pago: "aprobado_sin_aviso" });
            return r;
          });
          return rec ? json(200, { [kind]: rec }) : json(409, { error: "Ese pago no existe o ya estaba aprobado." });
        }
        const rec = await aplicarPago(kind, id, { metodo: "transferencia" });
        return rec ? json(200, { [kind]: rec }) : json(404, { error: "No existe." });
      }

      case "rechazar_pago": {
        const kind = ["compra", "paquete"].includes(b.kind) ? b.kind : "envio";
        const motivo = clip(b.motivo, 500) || "No pudimos validar tu comprobante.";
        const rec = await mutateRecord(kind, id, (r) => {
          if (!r.pago || r.pago.status === "pagado") return null;
          r.pago = { ...r.pago, status: "pendiente", rechazo: motivo }; r.notaClienta = motivo; push(r, "pago_rechazado"); return r;
        });
        if (rec) await avisar(rec, `revisa tu pago de ${rec.folio}: ${motivo}`, `<h2 style="margin:0 0 8px;font-size:20px;">No pudimos validar tu pago</h2><p style="font-size:14px;">${esc(motivo)}</p><p style="font-size:14px;">Puedes volver a subir tu comprobante o pagar con tarjeta desde tu casillero.</p>`);
        return rec ? json(200, { [kind]: rec }) : json(404, { error: "No existe." });
      }

      // Prueba de las plantillas de WhatsApp: solo al número de Mae.
      // Prueba del aviso "pedido nuevo" que le llega a Mae (plantilla y, si
      // falla, texto libre). Regresa lo que contestó Meta para ver por qué
      // no llegó (token vencido, plantilla sin aprobar, fuera de 24 h...).
      case "probar_aviso_mae": {
        const tok = process.env.WHATSAPP_ACCESS_TOKEN, pid = process.env.WHATSAPP_PHONE_NUMBER_ID, to = process.env.NOTIFY_WHATSAPP_NUMBER;
        const falta = [!tok && "WHATSAPP_ACCESS_TOKEN", !pid && "WHATSAPP_PHONE_NUMBER_ID", !to && "NOTIFY_WHATSAPP_NUMBER"].filter(Boolean);
        if (falta.length) return json(200, { falta });
        const manda = async (payload) => {
          try {
            const r = await fetch(`https://graph.facebook.com/v21.0/${pid}/messages`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` }, body: JSON.stringify({ messaging_product: "whatsapp", to, ...payload }) });
            return { status: r.status, body: (await r.text()).slice(0, 600) };
          } catch (err) { return { error: err.message }; }
        };
        const plantilla = await manda({ type: "template", template: { name: "aviso_pedido_nuevo", language: { code: "es_MX" }, components: [{ type: "body", parameters: ["PRUEBA", "Mae", "$0.00"].map((text) => ({ type: "text", text })) }] } });
        const texto = await manda({ type: "text", text: { body: "PRUEBA: aviso de pedido nuevo de Alpacca." } });
        // El respaldo que se usa cuando lo de arriba falla (número de producción).
        const { notifyCustomerTemplate } = require("./lib/whatsapp.js");
        const respaldo = await notifyCustomerTemplate("aviso_pedido", { phone: to, name: "Mae", texto: "PRUEBA del aviso de pedido nuevo: así te van a llegar los pedidos nuevos y pagados." });
        return json(200, { destino: String(to).replace(/\d(?=\d{4})/g, "•"), plantilla, texto, respaldo });
      }

      case "probar_avisos": {
        const { notifyCustomerTemplate } = require("./lib/whatsapp.js");
        const { WHATSAPP_MAE } = require("./lib/order-notify.js");
        const a = { phone: WHATSAPP_MAE, name: "Mae" };
        const casillero = await notifyCustomerTemplate("aviso_casillero", { ...a, texto: "Esto es una PRUEBA del aviso de la dirección americana. Así le llega a tu clienta cuando su paquete llega, se cotiza, cruza a México o se envía." });
        const pedido = await notifyCustomerTemplate("aviso_pedido", { ...a, texto: "Esto es una PRUEBA del aviso de pedidos de la tienda. Así le llega a tu clienta cuando cambias su pedido, le reembolsas o lo cancelas." });
        // Con "correo": también los correos de "llegó al almacén" y "ya
        // cruzó a México", iguales a los de las clientas, a ese correo.
        if (b.correo) {
          const correo = clip(b.correo, 200).toLowerCase();
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return json(400, { error: "Correo no válido." });
          const ej = { folio: "P-PRUEBA", tienda: "Sephora", rastreo: "1Z999PRUEBA", cobrable: 2, email: correo, enMexicoAt: now() };
          await avisar(ej, ...correoLlego(ej, false, 0));
          await avisar(ej, ...correoEnMexico(ej));
        }
        return json(200, { aviso_casillero: casillero, aviso_pedido: pedido });
      }

      // Mae junta varios paquetes de una clienta en una sola caja (un solo
      // envío nacional con una guía). Sigue el flujo normal: cotizar → pago.
      case "crear_envio": {
        const email = clip(b.email, 200).toLowerCase();
        const ids = [...new Set((Array.isArray(b.paqueteIds) ? b.paqueteIds : []).map(String))].slice(0, 40);
        if (!email || !ids.length) return json(400, { error: "Elige al menos un paquete." });
        const d = b.direccion || {};
        const direccion = {
          nombre: clip(d.nombre, 100), telefono: clip(d.telefono, 30), calle: clip(d.calle, 150), colonia: clip(d.colonia, 100),
          ciudad: clip(d.ciudad, 80), estado: clip(d.estado, 60), cp: clip(d.cp, 10), referencias: clip(d.referencias, 200),
        };
        if (!direccion.nombre || !direccion.calle || !direccion.ciudad || !/^\d{5}$/.test(direccion.cp) || !direccion.telefono) {
          return json(400, { error: "Completa la dirección: nombre, teléfono, calle y número, ciudad y código postal de 5 dígitos." });
        }
        const paquetes = await Promise.all(ids.map((x) => getRecord("paquete", x)));
        // mover:true → también paquetes que ya están en otra caja todavía sin
        // guía ni pago (ej. una caja que se dividió en varias). Se sacan de esa caja.
        const viejos = new Set();
        if (b.mover) {
          for (const p of paquetes) {
            if (!p || p.status !== "en_envio" || !p.envioId) continue;
            const ev = await getRecord("envio", p.envioId);
            if (!ev || ev.status !== "solicitado" || ev.guia || ev.cotizacion) return json(409, { error: `${p.folio} ya va en una caja cotizada o con guía.` });
            viejos.add(p.envioId);
          }
        }
        const libre = (p) => p.status === "recibido" || (b.mover && p.status === "en_envio" && viejos.has(p.envioId));
        if (paquetes.some((p) => !p || p.email !== email || !libre(p))) return json(409, { error: "Solo se pueden juntar paquetes de la misma clienta que estén en el almacén o en México (sin envío)." });
        const pendiente = paquetes.find((p) => p.datosPendientes || (p.separar && p.separar.estado === "pedida"));
        if (pendiente) return json(409, { error: `${pendiente.folio} tiene datos o una separación pendiente.` });
        const consolidar = paquetes.length > 1;
        const sug = await cotizacionSugerida(paquetes, consolidar);
        const p0 = paquetes[0];
        const rec = {
          id: randomUUID(), folio: await nextFolio("envio"), email, name: p0.name || "", phone: p0.phone || "",
          paqueteIds: ids, consolidar, direccion, creadoPor: "mae",
          status: "solicitado", sugerido: { cruce: sug.cruce, consolidacion: sug.consolidacion, sinRegistro: sug.sinRegistro, extras: sug.extras, kg: sug.kg },
          cotizacion: null, pago: null, paqueteria: "", guia: "", notaClienta: "", notaPrivada: "",
          history: [{ at: now(), status: "solicitado", por: "mae" }], createdAt: now(), updatedAt: now(),
        };
        await saveRecord("envio", rec);
        await Promise.all(ids.map((x) => mutateRecord("paquete", x, (p) => {
          if (!libre(p)) return null;
          p.status = "en_envio"; p.envioId = rec.id; return p;
        })));
        for (const v of viejos) await soltarNoAsignados(v).catch((err) => console.error("soltar paquetes:", err));
        const otros = (await listRecords("envio", { email })).filter((e) => e.id !== rec.id && e.status === "solicitado" && !e.guia && !e.cotizacion && (e.paqueteIds || []).some((x) => ids.includes(x)));
        for (const e of otros) await soltarNoAsignados(e.id).catch((err) => console.error("soltar paquetes:", err));
        const final = (await soltarNoAsignados(rec.id).catch(() => null)) || rec;
        if (final.status === "cancelado") return json(409, { error: "Esos paquetes ya están en otro envío. Recarga la página." });
        return json(200, { envio: final });
      }

      // Meter más paquetes de la clienta en una caja que ya existe (todavía
      // sin cobrar ni guía). Si ya estaba cotizada, se vuelve a cotizar.
      //   { id: envioId, paqueteIds: [...] }
      case "agregar_a_envio": {
        const ids = [...new Set((Array.isArray(b.paqueteIds) ? b.paqueteIds : []).map(String))].slice(0, 40);
        if (!ids.length) return json(400, { error: "Elige al menos un paquete." });
        const env0 = await getRecord("envio", id);
        if (!env0) return json(404, { error: "No existe ese envío." });
        if (!["solicitado", "cotizado"].includes(env0.status) || env0.guia || (env0.pago && ["revision", "pagado"].includes(env0.pago.status))) {
          return json(409, { error: `La caja ${env0.folio} ya tiene pago o guía: arma una caja nueva.` });
        }
        const nuevos = await Promise.all(ids.map((x) => getRecord("paquete", x)));
        if (nuevos.some((p) => !p || p.email !== env0.email || p.status !== "recibido")) return json(409, { error: "Solo se pueden agregar paquetes de la misma clienta que estén en el almacén o en México (sin envío)." });
        const pendiente = nuevos.find((p) => p.datosPendientes || (p.separar && p.separar.estado === "pedida"));
        if (pendiente) return json(409, { error: `${pendiente.folio} tiene datos o una separación pendiente.` });
        const todosIds = [...new Set([...(env0.paqueteIds || []), ...ids])];
        const todos = (await Promise.all(todosIds.map((x) => getRecord("paquete", x)))).filter(Boolean);
        const consolidar = todos.length > 1;
        const sug = await cotizacionSugerida(todos, consolidar);
        let error = "";
        const rec = await mutateRecord("envio", id, (e) => {
          if (!["solicitado", "cotizado"].includes(e.status) || e.guia || (e.pago && ["revision", "pagado"].includes(e.pago.status))) { error = `La caja ${e.folio} ya tiene pago o guía: arma una caja nueva.`; return null; }
          const recotizar = e.status === "cotizado";
          e.paqueteIds = todosIds; e.consolidar = consolidar;
          e.sugerido = { cruce: sug.cruce, consolidacion: sug.consolidacion, sinRegistro: sug.sinRegistro, extras: sug.extras, kg: sug.kg };
          if (recotizar) { e.status = "solicitado"; e.cotizacion = null; e.pago = null; }
          e.history = [...(e.history || []), { at: now(), status: e.status, por: "mae", agregados: nuevos.map((p) => p.folio) }];
          return e;
        });
        if (error) return json(409, { error });
        await Promise.all(ids.map((x) => mutateRecord("paquete", x, (p) => {
          if (p.status !== "recibido") return null;
          p.status = "en_envio"; p.envioId = id; return p;
        })));
        return json(200, { envio: rec });
      }

      // Ya cruzó: está en México, antes de mandarlo por paquetería.
      case "marcar_en_mexico": {
        const rec = await mutateRecord("envio", id, (e) => {
          if (e.status !== "pagado") return null;
          e.status = "en_mexico"; e.enMexicoAt = now(); push(e, "en_mexico"); return e;
        });
        if (!rec) return json(409, { error: "Ese envío no está pagado o ya avanzó." });
        await Promise.all((rec.paqueteIds || []).map((x) => mutateRecord("paquete", x, (p) => { if (!p.enMexicoAt) { p.enMexicoAt = now(); push(p, "en_mexico"); } return p; })));
        await avisar(rec, `tu envío ${rec.folio} ya está en México 🇲🇽`, `<h2 style="margin:0 0 8px;font-size:20px;">¡Tu envío ya está en México!</h2><p style="font-size:14px;">Ya cruzó la frontera. En cuanto lo mandemos te llega la guía de la paquetería.</p>`);
        return json(200, { envio: rec });
      }

      // Un paquete ya cruzó a México (sigue disponible para pedir su envío:
      // el status no cambia, solo se marca la fecha del cruce).
      case "paquete_en_mexico": {
        const rec = await mutateRecord("paquete", id, (p) => {
          if (!["recibido", "en_envio"].includes(p.status) || p.enMexicoAt) return null;
          p.enMexicoAt = now(); push(p, "en_mexico"); return p;
        });
        if (!rec) return json(409, { error: "Ese paquete no está en el almacén o ya estaba en México." });
        // Y su envío a casa se arma solo (si ya tiene su dirección guardada).
        const envio = await envioAutomatico(rec.id).catch((err) => { console.error("swm envío automático:", err); return null; });
        await avisar(rec, ...correoEnMexico(rec, envio));
        return json(200, { paquete: rec, envio });
      }

      case "marcar_enviado": {
        const rec = await mutateRecord("envio", id, (e) => {
          e.paqueteria = clip(b.paqueteria, 40) || "Estafeta"; e.guia = clip(b.guia, 80);
          e.status = "enviado"; e.enviadoAt = now(); push(e, "enviado"); return e;
        });
        if (!rec) return json(404, { error: "No existe ese envío." });
        await Promise.all((rec.paqueteIds || []).map((x) => mutateRecord("paquete", x, (p) => { p.status = "enviado"; push(p, "enviado"); return p; })));
        await marcarOrdenesDeCaja(rec);
        await avisar(rec, `tu envío ${rec.folio} va en camino 🚚`, `<h2 style="margin:0 0 8px;font-size:20px;">¡Tu envío va en camino!</h2><p style="font-size:14px;">Paquetería: <b>${esc(rec.paqueteria)}</b>${rec.guia ? `<br>Guía: <b>${esc(rec.guia)}</b>` : ""}</p>`, null, textoEnCamino(rec));
        return json(200, { envio: rec });
      }

      // Mae ya mandó paquetes (guía hecha por fuera, cobro por WhatsApp…):
      // los marca como enviados con la guía a mano. Los que ya tenían envío
      // usan ese envío; los sueltos van en un envío nuevo ya "enviado".
      case "enviar_directo": {
        const email = clip(b.email, 200).toLowerCase();
        const ids = [...new Set((Array.isArray(b.paqueteIds) ? b.paqueteIds : []).map(String))].slice(0, 40);
        // Entrega personal (Juárez): sin guía y directo a "entregado".
        const personal = !!b.personal;
        const paqueteria = personal ? "Entrega en persona" : clip(b.paqueteria, 40) || "Estafeta";
        const guia = personal ? "" : clip(b.guia, 80);
        if (!email || !ids.length) return json(400, { error: "Elige al menos un paquete." });
        if (!personal && !guia) return json(400, { error: "Pon el número de guía." });
        const paquetes = await Promise.all(ids.map((x) => getRecord("paquete", x)));
        if (paquetes.some((p) => !p || p.email !== email || !["recibido", "en_envio"].includes(p.status))) {
          return json(409, { error: "Solo se pueden marcar paquetes de la misma clienta que sigan en el almacén o en México." });
        }
        const envioIds = [...new Set(paquetes.filter((p) => p.status === "en_envio" && p.envioId).map((p) => p.envioId))];
        const sueltos = paquetes.filter((p) => p.status === "recibido");
        const marcar = (e) => {
          e.paqueteria = paqueteria; e.guia = guia;
          if (personal) { e.entrega = "personal"; e.status = "entregado"; e.entregadoAt = now(); push(e, "entregado", { por: "mae", enPersona: true }); return e; }
          e.status = "enviado"; e.enviadoAt = now(); push(e, "enviado", { por: "mae", aMano: true }); return e;
        };
        const envios = [];
        for (const eid of envioIds) {
          const rec = await mutateRecord("envio", eid, (e) => (["cancelado", "entregado"].includes(e.status) ? null : marcar(e)));
          if (rec) envios.push(rec);
        }
        if (sueltos.length) {
          const p0 = sueltos[0];
          const rec = marcar({
            id: randomUUID(), folio: await nextFolio("envio"), email, name: p0.name || "", phone: p0.phone || "",
            paqueteIds: sueltos.map((p) => p.id), consolidar: sueltos.length > 1, direccion: null, creadoPor: "mae",
            status: "solicitado", sugerido: null, cotizacion: null, pago: null, notaClienta: "", notaPrivada: "Enviado a mano (cobrado por fuera).",
            history: [{ at: now(), status: "solicitado", por: "mae" }], createdAt: now(), updatedAt: now(),
          });
          await saveRecord("envio", rec);
          envios.push(rec);
        }
        const todos = envios.flatMap((e) => e.paqueteIds || []);
        await Promise.all(todos.map((x) => mutateRecord("paquete", x, (p) => {
          const e = envios.find((en) => (en.paqueteIds || []).includes(p.id));
          p.status = personal ? "entregado" : "enviado"; if (e) p.envioId = e.id; push(p, p.status); return p;
        })));
        if (b.avisar !== false && personal) {
          for (const rec of envios) {
            await avisar(rec, `tu envío ${rec.folio} fue entregado 🎁`, `<h2 style="margin:0 0 8px;font-size:20px;">¡Te entregamos tus paquetes!</h2><p style="font-size:14px;">Gracias por recogerlos en persona 💗 Si algo llegó mal, escríbenos por WhatsApp.</p>`);
          }
        } else if (b.avisar !== false) {
          for (const rec of envios) {
            await avisar(rec, `tu envío ${rec.folio} va en camino 🚚`, `<h2 style="margin:0 0 8px;font-size:20px;">¡Tu envío va en camino!</h2><p style="font-size:14px;">Paquetería: <b>${esc(rec.paqueteria)}</b><br>Guía: <b>${esc(rec.guia)}</b></p>`, null, textoEnCamino(rec));
          }
        }
        return json(200, { envios });
      }

      // Corregir la paquetería o el número de guía de un envío que ya salió.
      // Guía hecha por adelantado que salió mal (ej. dirección incompleta) y el
      // envío todavía no se paga: se quita la guía (Mae la cancela en la
      // paquetería) y, si viene, se corrige la dirección. Sin aviso a la clienta;
      // cuando pague, Mae hace la guía nueva desde "Por enviar".
      case "quitar_guia_extra": {
        // Quita la guía de una caja extra (caja 2, 3…) que salió mal, sin tocar
        // la de la caja 1 y sin avisarle. La caja vuelve a quedar sin guía.
        const vieja = clip(b.guia, 200);
        let error = "";
        const rec = await mutateRecord("envio", id, (e) => {
          const lista = e.guiasExtra || [];
          const i = lista.findIndex((x) => x.guia === vieja);
          if (i < 0) { error = "No encontré esa guía en sus cajas extra."; return null; }
          if (lista[i].envioCobro) { error = "Esa caja ya tiene un cobro aparte: cancélalo primero."; return null; }
          const g = lista[i];
          e.guiasExtra = lista.filter((_, k) => k !== i);
          if (!e.guiasExtra.length) delete e.guiasExtra;
          e.faltaCaja = true;
          e.notaPrivada = [e.notaPrivada, `Guía de caja extra ${g.guia} (${g.paqueteria || ""}) quitada ${now().slice(0, 10)}: ${clip(b.motivo, 120) || "salió mal"}. Cancelarla en la paquetería.`].filter(Boolean).join(" ");
          push(e, e.status, { guiaExtraQuitada: g.guia, por: "mae" });
          return e;
        });
        if (!rec) return json(error ? 409 : 404, { error: error || "No existe ese envío." });
        return json(200, { envio: rec });
      }
      case "quitar_guia_pendiente": {
        const dir = b.direccion && typeof b.direccion === "object" ? b.direccion : null;
        let error = "";
        const rec = await mutateRecord("envio", id, (e) => {
          if (!["solicitado", "cotizado", "pagado", "en_mexico"].includes(e.status)) { error = "Ese envío ya salió: usa corregir guía."; return null; }
          const vieja = e.guia;
          if (vieja) e.notaPrivada = [e.notaPrivada, `Guía ${vieja} (${e.paqueteria || ""}) quitada ${now().slice(0, 10)}: ${clip(b.motivo, 120) || "salió mal"}. Cancelarla en la paquetería.`].filter(Boolean).join(" ");
          e.guia = ""; e.paqueteria = ""; delete e.guiaAt; delete e.guiasExtra; delete e.labelUrl;
          if (dir) e.direccion = { ...(e.direccion || {}), ...Object.fromEntries(["nombre", "telefono", "calle", "colonia", "ciudad", "estado", "cp", "referencias"].filter((k) => dir[k] != null).map((k) => [k, clip(dir[k], 120)])) };
          push(e, "guia_quitada", { por: "mae", guia: vieja || "" });
          return e;
        });
        if (!rec) return json(error ? 409 : 404, { error: error || "No existe ese envío." });
        return json(200, { envio: rec });
      }

      // Se marcó enviado pero la caja no salió (ej. la clienta prefirió esperar a
      // que llegue algo más): vuelve a pendiente, sin guía, con sus paquetes y
      // los pedidos de su caja otra vez por enviar. No avisa a la clienta.
      case "deshacer_enviado": {
        let vieja = "";
        const rec = await mutateRecord("envio", id, (e) => {
          if (e.status !== "enviado") return null;
          vieja = e.guia || "";
          if (vieja) e.notaPrivada = [e.notaPrivada, `Guía ${vieja} (${e.paqueteria || ""}) quitada ${now().slice(0, 10)}: ${clip(b.motivo, 120) || "la caja no salió"}. Cancelarla en la paquetería.`].filter(Boolean).join(" ");
          e.guia = ""; e.paqueteria = ""; delete e.guiaAt; delete e.guiasExtra; delete e.labelUrl; delete e.enviadoAt;
          // Si no se le cobró nada (total 0), queda para volver a cotizar con lo que se agregue.
          const cobrado = Number((e.cotizacion && e.cotizacion.total) || 0) > 0;
          e.status = cobrado ? "pagado" : "solicitado";
          if (!cobrado) { e.cotizacion = null; e.pago = null; }
          push(e, "envio_regresado", { por: "mae", guia: vieja });
          return e;
        });
        if (!rec) return json(409, { error: "Ese envío no está marcado como enviado." });
        await Promise.all((rec.paqueteIds || []).map((x) => mutateRecord("paquete", x, (p) => { if (p.status === "enviado") { p.status = "en_envio"; push(p, "envio_regresado"); } return p; })));
        const { listOrders: lo, updateOrderFields: uo } = require("./lib/blob-store.js");
        const ords = [];
        for (const o of (await lo()).filter((x) => x.cajaEnvioId === rec.id && x.trackingNumber && (!vieja || x.trackingNumber === vieja))) {
          const hist = Array.isArray(o.stageHistory) ? o.stageHistory : [];
          const antes = [...hist].reverse().find((h) => h.stage && h.stage !== "enviado");
          ords.push(await uo(o.id, { trackingNumber: null, carrier: null, shippedAt: null, stage: (antes && antes.stage) || null, stageUpdatedAt: now(),
            stageHistory: [...hist.slice(-30), { stage: (antes && antes.stage) || "pagado", at: now(), regresado: rec.folio }] }));
        }
        return json(200, { envio: rec, orders: ords.filter(Boolean) });
      }

      case "corregir_guia": {
        if (!clip(b.guia, 80)) return json(400, { error: "Pon el número de guía." });
        const rec = await mutateRecord("envio", id, (e) => {
          if (!["enviado", "entregado"].includes(e.status)) return null;
          e.paqueteria = clip(b.paqueteria, 40) || "Estafeta"; e.guia = clip(b.guia, 80); e.updatedAt = now(); return e;
        });
        if (!rec) return json(409, { error: "Ese envío todavía no sale." });
        await avisar(rec, `corregimos la guía de tu envío ${rec.folio} 🚚`, `<h2 style="margin:0 0 8px;font-size:20px;">Tu guía correcta</h2><p style="font-size:14px;">Paquetería: <b>${esc(rec.paqueteria)}</b><br>Guía: <b>${esc(rec.guia)}</b></p>`, null,
          `cambió la guía de tu envío ${rec.folio} 🚚. La nueva es ${rec.paqueteria}, guía ${rec.guia}. También la ves en alpacca.mx > Mi cuenta > Mis envíos`);
        return json(200, { envio: rec });
      }

      // Qué lleva cada caja de un envío (cerradas en el checklist de "Por enviar").
      case "cajas_contenido": {
        const cajas = (Array.isArray(b.cajas) ? b.cajas : []).slice(0, 8).map((c, i) => ({
          n: Number(c.n) || i + 1, guia: clip(c.guia, 80), paqueteria: clip(c.paqueteria, 40), piezas: Number(c.piezas) || 0,
          items: (Array.isArray(c.items) ? c.items : []).slice(0, 200).map((x) => ({ t: clip(x.t, 140), q: Number(x.q) || 0 })).filter((x) => x.t && x.q > 0),
        }));
        const rec = await mutateRecord("envio", id, (e) => { e.cajasContenido = cajas; return e; });
        if (!rec) return json(404, { error: "No existe ese envío." });
        return json(200, { envio: rec });
      }

      case "marcar_entregado": {
        const rec = await mutateRecord("envio", id, (e) => { e.status = "entregado"; e.entregadoAt = now(); push(e, "entregado"); return e; });
        if (!rec) return json(404, { error: "No existe ese envío." });
        await Promise.all((rec.paqueteIds || []).map((x) => mutateRecord("paquete", x, (p) => { p.status = "entregado"; push(p, "entregado"); return p; })));
        await avisar(rec, `tu envío ${rec.folio} fue entregado 🎁`, `<h2 style="margin:0 0 8px;font-size:20px;">¡Tu envío fue entregado!</h2><p style="font-size:14px;">Esperamos que te encante todo 💗 Si algo llegó mal, escríbenos por WhatsApp.</p>`);
        return json(200, { envio: rec });
      }

      case "cancelar": {
        const kind = KINDS.includes(b.kind) ? b.kind : null;
        if (!kind) return json(400, { error: "Inválido." });
        const motivo = clip(b.motivo, 500);
        const rec = await mutateRecord(kind, id, (r) => { r.status = "cancelado"; if (motivo) r.notaClienta = motivo; push(r, "cancelado", { por: "mae" }); return r; });
        if (!rec) return json(404, { error: "No existe." });
        if (kind === "envio") {
          await Promise.all((rec.paqueteIds || []).map((x) => mutateRecord("paquete", x, (p) => {
            if (p.envioId !== rec.id || p.status !== "en_envio") return null;
            p.status = "recibido"; p.envioId = null; return p;
          })));
        }
        if (b.avisar !== false) await avisar(rec, `${rec.folio} fue cancelado`, `<h2 style="margin:0 0 8px;font-size:20px;">${esc(rec.folio)} fue cancelado</h2>${motivo ? `<p style="font-size:14px;">${esc(motivo)}</p>` : ""}<p style="font-size:14px;">Si tienes dudas, escríbenos por WhatsApp.</p>`, null, `${rec.folio} fue cancelado${motivo ? `: ${motivo}` : ""}`);
        return json(200, { [kind]: rec });
      }

      case "pedir_correccion": {
        const motivo = clip(b.motivo, 500);
        if (!motivo) return json(400, { error: "Dile qué tiene que corregir." });
        const rec = await mutateRecord("paquete", id, (p) => {
          p.correccion = { estado: "pedida", motivo, at: now() };
          push(p, "correccion_pedida");
          return p;
        });
        if (!rec) return json(404, { error: "No existe ese paquete." });
        await avisar(rec, `corrige los datos de tu paquete ${rec.folio}`, `
          <h2 style="margin:0 0 8px;font-size:20px;">Necesito que corrijas tu paquete</h2>
          <p style="font-size:14px;">Revisé ${esc(rec.folio)}${rec.tienda ? ` (${esc(rec.tienda)})` : ""} y hay algo que no coincide con lo que registraste:</p>
          <p style="font-size:14px;background:#fdf2f6;border-radius:10px;padding:10px 12px;">${esc(motivo)}</p>
          <p style="font-size:14px;">Entra a tu casillero y corrige tus datos ahí mismo. Hasta que lo corrijas no podrás pedir el envío de este paquete.</p>`, null,
          `necesito que corrijas los datos de tu paquete ${rec.folio}: ${motivo}`);
        return json(200, { paquete: rec });
      }

      case "quitar_correccion": {
        let estaba = "";
        const rec = await mutateRecord("paquete", id, (p) => {
          estaba = p.correccion ? p.correccion.estado : "";
          delete p.correccion;
          push(p, "correccion_cerrada");
          return p;
        });
        if (rec && estaba === "pedida") await avisar(rec, `ya no necesitas corregir tu paquete ${rec.folio}`, `<p style="font-size:14px;">Ya revisé ${esc(rec.folio)} y todo está bien; no tienes que corregir nada. Ya puedes pedir su envío cuando quieras.</p>`);
        return rec ? json(200, { paquete: rec }) : json(404, { error: "No existe ese paquete." });
      }

      case "notas": {
        const kind = KINDS.includes(b.kind) ? b.kind : null;
        if (!kind) return json(400, { error: "Inválido." });
        let notaAntes = "";
        const rec = await mutateRecord(kind, id, (r) => {
          notaAntes = r.notaClienta || "";
          if (b.notaClienta != null) r.notaClienta = clip(b.notaClienta, 1000);
          if (b.notaPrivada != null) r.notaPrivada = clip(b.notaPrivada, 2000);
          return r;
        });
        if (rec && rec.notaClienta && rec.notaClienta !== notaAntes) {
          await avisar(rec, `tienes un mensaje de Mae sobre ${rec.folio}`, `<h2 style="margin:0 0 8px;font-size:20px;">Mensaje de Mae</h2><p style="font-size:14px;background:#fdf2f6;border-radius:10px;padding:10px 12px;">${esc(rec.notaClienta)}</p>`, null, `mensaje de Mae sobre ${rec.folio}: ${rec.notaClienta}`);
        }
        return rec ? json(200, { [kind]: rec }) : json(404, { error: "No existe." });
      }

      default:
        return json(400, { error: "Acción inválida." });
    }
  } catch (err) {
    console.error("admin-swm POST:", b && b.accion, err);
    return json(500, { error: "No se pudo guardar." });
  }
};

/* Precio por pieza en pesos. Con precioUSD (precio de la tienda sin tax) se
   calcula: USD × (1 + tax) × tipo de cambio. */
function leerItems(lista, tc = 0, taxPct = 0) {
  return (Array.isArray(lista) ? lista : []).slice(0, 60)
    .filter((x) => !x.envio)
    .map((x) => {
      const it = { nombre: clip(x.nombre, 200), tono: clip(x.tono, 600), cantidad: Math.max(1, Math.floor(num(x.cantidad)) || 1) };
      const usd = round2(num(x.precioUSD));
      if (usd > 0 && tc > 0) return { ...it, precioUSD: usd, precio: round2(usd * (1 + taxPct / 100) * tc) };
      return { ...it, precio: round2(num(x.precio)) };
    })
    .filter((x) => x.nombre && x.precio > 0);
}

/* Las mismas fotos que se guardan, como adjuntos del correo a la clienta. */
function fotosAdjuntas(lista, prefijo) {
  const out = [];
  for (const f of (Array.isArray(lista) ? lista : []).slice(0, 6)) {
    const buf = Buffer.from(String(f.dataBase64 || ""), "base64");
    if (!buf.length || buf.length > 5 * 1024 * 1024) continue;
    const t = detectFileType(buf);
    if (!t || t === "pdf") continue;
    const ext = /png/i.test(f.contentType || "") ? "png" : /webp/i.test(f.contentType || "") ? "webp" : "jpg";
    out.push({ filename: `${prefijo}-${out.length + 1}.${ext}`, content: buf.toString("base64") });
  }
  return out;
}

/* Lo que trae un paquete de una compra de Mae: su propia lista (si ya se
   dividió) o, si es el único paquete de la compra, lo que se compró. */
function itemsDePaqueteCompra(p, compra) {
  if (Array.isArray(p.items)) return p.items.map((x) => ({ nombre: String(x.nombre || ""), tono: String(x.tono || ""), cantidad: Math.max(1, Math.floor(Number(x.cantidad) || 1)) }));
  const activos = ((compra && compra.paqueteIds) || []).length;
  if (!compra || activos > 1) return [];
  return ((compra.cotizacion && compra.cotizacion.items) || []).filter((x) => !x.envio)
    .map((x) => ({ nombre: String(x.nombre || ""), tono: String(x.tono || ""), cantidad: Math.max(1, Math.floor(Number(x.cantidad) || 1)) }));
}

async function guardarFotos(lista) {
  const fotos = [];
  for (const f of (Array.isArray(lista) ? lista : []).slice(0, 6)) {
    const buf = Buffer.from(String(f.dataBase64 || ""), "base64");
    if (!buf.length || buf.length > 5 * 1024 * 1024) continue;
    const t = detectFileType(buf);
    if (!t || t === "pdf") continue;
    const fid = randomUUID();
    await saveFile(`foto/${fid}`, buf, /^image\/[a-z0-9.+-]+$/i.test(f.contentType || "") ? f.contentType : "image/jpeg");
    fotos.push(fid);
  }
  return fotos;
}

/* Mae editó un paquete: si cambió algo que la clienta ve, se le avisa
   qué cambió. */
async function avisarCambios(rec, antes, que) {
  if (!antes) return;
  const etiquetas = { tienda: "tienda", rastreo: "guía", contenido: "contenido", valorUSD: "valor", cobro: "forma de pagar el cruce", cobrable: "peso cobrado", notaClienta: "mensaje de Mae" };
  const cambios = Object.keys(etiquetas).filter((k) => String(antes[k] ?? "") !== String(rec[k] ?? ""));
  if (!cambios.length) return;
  const lista = cambios.map((k) => etiquetas[k]).join(", ");
  await avisar(rec, `actualicé ${que} ${rec.folio}`, `
    <h2 style="margin:0 0 8px;font-size:20px;">Actualicé ${esc(que)} ${esc(rec.folio)}</h2>
    <p style="font-size:14px;">Cambié: <b>${esc(lista)}</b>.</p>
    ${rec.notaClienta && cambios.includes("notaClienta") ? `<p style="font-size:14px;background:#fdf2f6;border-radius:10px;padding:10px 12px;">${esc(rec.notaClienta)}</p>` : ""}`,
    null, `actualicé ${que} ${rec.folio} (${lista})${rec.notaClienta && cambios.includes("notaClienta") ? `: ${rec.notaClienta}` : ""}`);
}

async function avisarSinRegistro(p) {
  await avisar(p, `llegó un paquete tuyo sin registrar (${p.folio})`, `
    <h2 style="margin:0 0 8px;font-size:20px;">Llegó un paquete a tu nombre que no registraste</h2>
    <p style="font-size:14px;">${esc([p.tienda, p.rastreo && `rastreo ${p.rastreo}`].filter(Boolean).join(" · ") || "Paquete")}${p.cobrable ? ` · ${p.cobrable} kg` : ""}.</p>
    <p style="font-size:14px;">Entra a tu casillero y dime <b>qué trae y cuánto costó</b> para poder enviártelo. Por no haber registrado la guía antes de que llegara se cobra un cargo de <b>${formatPriceMXN(p.cargoSinRegistro)}</b>, que se suma a tu envío.</p>
    <p style="font-size:13px;color:#666;">Tip: registra siempre tu número de rastreo en cuanto hagas tu compra para evitar este cargo.</p>`);
}

function json(statusCode, obj) {
  return { statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(obj) };
}
