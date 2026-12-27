// Dirección americana: detecta solo cuándo llegó un paquete a la dirección
// (según la paquetería) y, si la clienta lo registró DESPUÉS de que llegó,
// le pone el cargo de $80 que se suma a su envío (sin avisarle a la clienta;
// a Mae sí le llega un aviso). Lo corre swm-arrival-scheduled.js.

const { CARGO_SIN_REGISTRO } = require("./swm-pricing.js");
const { carrierTokenFor } = require("./shippo.js");

// Si la clienta lo registró hasta 60 min después de la hora de entrega no se
// cobra: la hora de la paquetería a veces se marca con retraso.
const TOLERANCIA_MIN = 60;

// Si lo registró sin guía (solo con su número de pedido), cuenta la hora en
// que puso la guía: la regla es registrar la GUÍA antes de que llegue.
const registradoAt = (p) => {
  if (p.guiaAt) return p.guiaAt;
  const h = (p.history || []).find((x) => x.status === "registrado");
  return (h && h.at) || p.createdAt || "";
};

/* ¿A este paquete hay que revisarle la llegada? */
function porRevisar(p) {
  return p.status === "registrado" && !p.llegoDireccionAt && p.rastreo && p.paqueteria
    && p.origen !== "compra" && p.origen !== "sin_registro" && !p.datosPendientes
    && Boolean(carrierTokenFor(p.paqueteria));
}

/* Decide qué se le pone a un paquete que ya se entregó. */
function evaluarLlegada(p, deliveredAtIso) {
  const llego = new Date(deliveredAtIso);
  const reg = new Date(registradoAt(p));
  if (isNaN(llego.getTime())) return null;
  const minTarde = isNaN(reg.getTime()) ? 0 : Math.round((reg - llego) / 60000);
  return { llegoAt: llego.toISOString(), tarde: minTarde > TOLERANCIA_MIN, minTarde };
}

/* Aplica el resultado al paquete (ya dentro de mutateRecord). */
function aplicarLlegada(p, ev) {
  p.llegoDireccionAt = ev.llegoAt;
  p.llegoAuto = true;
  if (ev.tarde) { p.registroTardio = true; p.registroTardioAuto = true; p.cargoSinRegistro = CARGO_SIN_REGISTRO; }
  p.history = [...(p.history || []), { at: new Date().toISOString(), status: "llegada_auto", llegoAt: ev.llegoAt, tarde: ev.tarde }];
  return p;
}

/* La clienta le pone la guía a un paquete que registró sin ella. */
function ponerGuia(p, at = new Date().toISOString()) {
  delete p.sinGuia;
  p.guiaAt = at;
  p.history = [...(p.history || []), { at, status: "guia_agregada", guia: p.rastreo || "" }];
  return p;
}

/* Llegó y ella nunca puso la guía: mismo cargo que un paquete sin registrar.
   Si Mae ya decidió a mano (llegada_registro), se respeta. */
function cobrarSinGuia(p) {
  if (!p.sinGuia || p.rastreo || p.origen === "compra" || p.cargoRevisado) return false;
  p.registroTardio = true; p.llegoSinGuia = true; p.cargoSinRegistro = CARGO_SIN_REGISTRO;
  return true;
}

/* Mae marcó "llegó" por error: se quita el cargo que se puso solo. */
function quitarCargoSinGuia(p) {
  if (!p.llegoSinGuia) return;
  delete p.llegoSinGuia; delete p.registroTardio; delete p.cargoSinRegistro;
}

/* Revisa todos los paquetes por llegar. Las dependencias se pasan para
   poder probarlo sin red. */
async function revisarLlegadas({ listRecords, mutateRecord, getTrackingDetails, avisarMae }) {
  const paquetes = (await listRecords("paquete")).filter(porRevisar);
  const out = { revisados: 0, llegaron: 0, cobrados: 0 };
  for (const p of paquetes) {
    out.revisados++;
    let det = null;
    try { det = await getTrackingDetails(p.paqueteria, p.rastreo); } catch (err) { console.error("swm-arrival:", p.folio, err.message); }
    if (!det || det.status !== "DELIVERED" || !det.deliveredAt) continue;
    const ev = evaluarLlegada(p, det.deliveredAt);
    if (!ev) continue;
    let aplicado = false;
    await mutateRecord("paquete", p.id, (r) => {
      if (!porRevisar(r)) return r; // Mae lo movió/cambió mientras tanto
      aplicado = true;
      return aplicarLlegada(r, ev);
    });
    if (!aplicado) continue;
    out.llegaron++;
    if (ev.tarde) {
      out.cobrados++;
      try {
        await avisarMae(`el paquete ${p.folio} (${p.name || "clienta"}) llegó a la dirección americana ANTES de que lo registrara (lo registró ${Math.round(ev.minTarde / 60)} h después). Le puse el cargo de $${CARGO_SIN_REGISTRO} que se suma a su envío. Si no estás de acuerdo, quítalo en el admin (Dirección americana > Por llegar > ${p.folio}).`);
      } catch (err) { console.error("swm-arrival aviso a Mae:", err.message); }
    }
  }
  return out;
}

module.exports = { revisarLlegadas, evaluarLlegada, aplicarLlegada, porRevisar, registradoAt, ponerGuia, cobrarSinGuia, quitarCargoSinGuia, TOLERANCIA_MIN };
