// Para el checkout: ¿la clienta tiene algo pagado y sin enviar con lo que
// pueda juntar este pedido (y no pagar envío nacional otra vez)?
//
// Requiere "Authorization: Bearer <token>" (el de customer-login).
//   GET -> { pendientes: [{ tipo, id, label }] }

const { verifyCustomerToken } = require("./lib/customer-auth.js");
const { pendientesDeEnvio } = require("./lib/pendientes-envio.js");

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return { statusCode: 405, body: "Method Not Allowed" };
  const email = verifyCustomerToken(event);
  if (!email) return json(401, { error: "Inicia sesión para continuar." });
  try {
    const pendientes = await pendientesDeEnvio(email);
    return json(200, { pendientes: pendientes.map(({ tipo, label }) => ({ tipo, label })) });
  } catch (err) {
    console.error("customer-pendientes:", err);
    return json(200, { pendientes: [] });
  }
};

function json(statusCode, obj) {
  return { statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(obj) };
}
