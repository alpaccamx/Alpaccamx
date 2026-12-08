// Cliente para la API de Envíos Perros (https://enviosperros.readme.io) --
// se usa para cotizar y generar guías de envío desde /admin.html.
//
// Variables de entorno necesarias (Netlify → Site settings → Environment
// variables):
//   ENVIOS_PERROS_API_KEY -> token de la sección "Conexión API Rest"
//   ENVIOS_PERROS_ORIGIN  -> JSON con los datos del remitente (tú), ej:
//     {"company":"Tu negocio","name":"Tu nombre","phone":"5512345678",
//      "email":"tu@correo.com","street":"Tu calle",
//      "exteriorNumber":"123","interiorNumber":"4","neighborhood":"Tu colonia",
//      "zipCode":"12345","references":"Referencias para el repartidor"}

const BASE_URL = "https://app.enviosperros.com/api/v3";

function getOrigin() {
  const raw = process.env.ENVIOS_PERROS_ORIGIN;
  if (!raw) throw new Error("Falta configurar ENVIOS_PERROS_ORIGIN en Netlify.");
  return JSON.parse(raw);
}

async function apiRequest(path, options) {
  const apiKey = process.env.ENVIOS_PERROS_API_KEY;
  if (!apiKey) throw new Error("Falta configurar ENVIOS_PERROS_API_KEY en Netlify.");

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(options && options.headers),
    },
  });

  const text = await res.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch (err) {
      body = text;
    }
  }

  if (!res.ok) {
    const err = new Error("Error en la API de Envíos Perros");
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

/* Caja fija de 2x2x2 cm -- solo el peso varía, lo captura el admin a mano. */
function buildPackage(weight, description, dims) {
  const d = dims || {};
  return {
    type: "Box",
    description: (description || "Productos de skincare").slice(0, 25),
    depth: Number(d.largo) || 2,
    width: Number(d.ancho) || 2,
    height: Number(d.alto) || 2,
    weight,
  };
}

/* originZipCode / dims: opcionales, para cotizar envíos que no salen de la
   dirección de Mae (cotizador libre del admin). */
async function quoteRates({ weight, destinationZipCode, originZipCode, dims }) {
  const origin = originZipCode ? { zipCode: originZipCode } : getOrigin();
  return apiRequest("/rates", {
    method: "POST",
    body: JSON.stringify({
      package: buildPackage(weight, null, dims),
      originZipCode: origin.zipCode,
      destinationZipCode,
    }),
  });
}

/* origin / dims: opcionales (guías que no salen de la dirección de Mae). */
async function createLabel({ weight, courier, service, destination, origin: origen, dims, description }) {
  const origin = origen || getOrigin();
  return apiRequest("/labels", {
    method: "POST",
    body: JSON.stringify({
      courier,
      service,
      origin,
      destination,
      package: buildPackage(weight, description, dims),
    }),
  });
}

/* Etiqueta en PDF de una guía ya hecha: { document: "<PDF en base64>" }.
   documentSize: "letter" (hoja carta) o "thermal" (4x6 para impresora térmica). */
async function downloadLabel(trackingNumber, documentSize = "letter") {
  const size = documentSize === "thermal" ? "thermal" : "letter";
  return apiRequest(`/labels/${encodeURIComponent(trackingNumber)}/download?documentSize=${size}`, { method: "GET" });
}

function defaultOrigin() {
  return getOrigin();
}

module.exports = { quoteRates, createLabel, downloadLabel, defaultOrigin };
