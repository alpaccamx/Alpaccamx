// Corre solo cada 3 horas (ver netlify.toml): revisa con la paquetería (Shippo)
// si los paquetes que las clientas registraron ya llegaron a la dirección
// americana y, si los registraron después de que llegaron, les pone el cargo
// de $80. Ver lib/swm-arrival.js. Necesita SHIPPO_API_KEY.

const { listRecords, mutateRecord } = require("./lib/swm-store.js");
const { getTrackingDetails } = require("./lib/shippo.js");
const { avisarMae } = require("./lib/order-notify.js");
const { revisarLlegadas } = require("./lib/swm-arrival.js");

exports.handler = async () => {
  if (!process.env.SHIPPO_API_KEY) { console.log("swm-arrival: falta SHIPPO_API_KEY, no se revisa nada."); return { statusCode: 200, body: "sin SHIPPO_API_KEY" }; }
  const res = await revisarLlegadas({ listRecords, mutateRecord, getTrackingDetails, avisarMae });
  console.log("swm-arrival", JSON.stringify(res));
  return { statusCode: 200, body: JSON.stringify(res) };
};
