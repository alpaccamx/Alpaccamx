const { withLock } = require("./blob-store.js");
// Escribe en tu Google Sheet de Stock (columna "Piezas Disponibles") cada
// vez que se confirma un pago o se edita un pedido -- para que el número
// que ves en tu Sheet sea siempre el que de verdad queda disponible, en
// vez de tener que restarlo tú a mano.
//
// Es "mejor esfuerzo": si algo falla (credenciales, Sheet no compartido,
// columna no encontrada, etc.) solo se ve en los logs de esta función --
// nunca rompe el flujo de pago ni el resto de los avisos (WhatsApp,
// correo). El número mostrado en el sitio SIEMPRE es correcto aunque este
// escrito falle, porque ese cálculo (Piezas Disponibles - vendidas) sigue
// pasando en vivo en app.js -- esto solo mantiene tu Sheet al día para
// que no te confunda.
//
// Variables de entorno necesarias (Netlify → Site settings → Environment
// variables), ver README:
//   GOOGLE_SHEETS_CLIENT_EMAIL   -> "client_email" del JSON de tu cuenta
//                                   de servicio de Google Cloud
//   GOOGLE_SHEETS_PRIVATE_KEY    -> "private_key" de ese mismo JSON
//   GOOGLE_SHEETS_SPREADSHEET_ID -> el ID de tu Sheet -- de la URL
//                                   cuando lo tienes abierto para EDITAR
//                                   (docs.google.com/spreadsheets/d/ESTE
//                                   ID/edit), NO el link de "Publicar en
//                                   la web" que usa el sitio para leer
//   GOOGLE_SHEETS_STOCK_TAB      -> nombre EXACTO de la pestaña de Stock
//                                   (ej. "Stock")
//   GOOGLE_SHEETS_BANK_TAB       -> (opcional) nombre EXACTO de la pestaña
//                                   con tus datos de depósito/transferencia
//                                   (ej. "DatosBancarios"), ver
//                                   readBankDetailsTab() más abajo
//
// Además, tienes que compartir tu Sheet (botón "Compartir") con el
// correo de la cuenta de servicio (GOOGLE_SHEETS_CLIENT_EMAIL) dándole
// permiso de Editor -- si no, Google rechaza la escritura aunque las
// credenciales estén bien.

const { randomBytes } = require("crypto");
const jwt = require("jsonwebtoken");
const { parseCSV } = require("./csv.js");

const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";

// Mismo link que CONFIG.GOOGLE_SHEET_CSV_URL en app.js (el catálogo
// principal, publicado como CSV) -- se usa SOLO para rellenar
// nombre/marca de las filas de Stock que los dejan vacíos a propósito
// porque el SKU ya existe en el catálogo principal (ver "Nombre (solo
// si es producto nuevo)" en el README). Si alguna vez cambias el link
// de "Publicar en la web" de tu catálogo en app.js, actualízalo aquí
// también para que el inventario del admin siga mostrando los nombres
// correctos.
const CATALOG_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=114583060&single=true&output=csv";
const SKU_ALIASES = ["sku", "codigo", "código"];
const PIEZAS_ALIASES = ["piezas disponibles", "piezas", "cantidad", "stock"];
const PRECIO_ALIASES = ["precio mxn", "precio", "price"];
const PRECIO_TARJETA_ALIASES = ["precio tarjeta mxn", "precio tarjeta", "preciotarjeta"];
const NOMBRE_ALIASES = ["nombre", "producto", "name"];
const MARCA_ALIASES = ["marca", "brand"];
const IMAGEN_ALIASES = ["imagen", "image", "foto", "imagen url"];
const DESCRIPCION_ALIASES = ["descripcion", "descripción", "description"];
const CATEGORIA_ALIASES = ["categoria", "categoría", "category"];
const PESO_ALIASES = ["peso", "peso (kg)", "peso kg", "weight", "pesokg"];
// Foto de la tarjeta cuando un producto tiene varios tonos en Stock (la
// que se ve antes de elegir uno). Si la columna no existe, se crea sola
// la primera vez que se guarda una (ver ensureStockColumn).
const IMAGEN_GENERAL_ALIASES = ["imagen general", "foto general"];
const IMAGEN_GENERAL_HEADER = "Imagen general (opcional, URL)";
// Fotos extra de la tarjeta (ej. la foto real con la talla): URLs separadas por "|".
const IMAGENES_EXTRA_ALIASES = ["fotos extra", "imagenes extra", "imágenes extra"];
const IMAGENES_EXTRA_HEADER = "Fotos extra (URLs separadas por |)";
// Precio de antes (tachado en la tienda, junto al precio rebajado).
const PRECIO_ANTES_ALIASES = ["precio antes", "precio anterior", "precio antes mxn"];
const PRECIO_ANTES_HEADER = "Precio antes (opcional, tachado)";

let cachedToken = null; // { token, expiresAt } -- se reusa mientras no venza

async function getAccessToken() {
  const clientEmail = process.env.GOOGLE_SHEETS_CLIENT_EMAIL;
  const privateKeyRaw = process.env.GOOGLE_SHEETS_PRIVATE_KEY;
  if (!clientEmail || !privateKeyRaw) return null;

  if (cachedToken && cachedToken.expiresAt > Date.now() + 60000) return cachedToken.token;

  // Al pegar una llave privada en una variable de entorno de una sola
  // línea, los saltos de línea reales se vuelven "\n" literales -- hay
  // que regresarlos a saltos de línea de verdad para que RS256 los pueda
  // usar.
  const privateKey = privateKeyRaw.replace(/\\n/g, "\n");

  const now = Math.floor(Date.now() / 1000);
  let assertion;
  try {
    assertion = jwt.sign(
      {
        iss: clientEmail,
        scope: "https://www.googleapis.com/auth/spreadsheets",
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600,
      },
      privateKey,
      { algorithm: "RS256" }
    );
  } catch (err) {
    console.error("Error firmando el token de Google Sheets (revisa GOOGLE_SHEETS_PRIVATE_KEY):", err.message);
    return null;
  }

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      console.error("Error obteniendo token de Google Sheets:", data);
      return null;
    }
    cachedToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 };
    return cachedToken.token;
  } catch (err) {
    console.error("Error de red obteniendo token de Google Sheets:", err);
    return null;
  }
}

function columnIndexToLetter(index) {
  let letter = "";
  let n = index;
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

/* Además del match exacto, prueba el encabezado sin su explicación entre
   paréntesis al final (ej. "Peso kg (opcional)" -> "peso kg"). Así
   funcionan tal cual los encabezados de las plantillas que se entregan
   (ver findCol en app.js, que hace exactamente esto para leer -- aquí es
   la misma lógica pero para escribir). Sin esto, columnas como "Nombre
   (solo si es producto nuevo)" o "Marca (opcional)" nunca hacían match y
   se quedaban vacías al agregar un producto desde /admin.html. */
function findColumnIndex(headers, aliases) {
  const normalized = headers.map((h) => String(h || "").trim().toLowerCase());
  const exact = normalized.findIndex((h) => aliases.includes(h));
  if (exact >= 0) return exact;
  const stripParens = (h) => h.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return normalized.findIndex((h) => aliases.includes(stripParens(h)));
}

/* Lee cualquier pestaña del Sheet (encabezados + filas) por nombre.
   Regresa null si falta configuración, credenciales, o la lectura falla
   (ya logueado el motivo); nunca truena. */
async function readTab(tab, { label = tab } = {}) {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  if (!spreadsheetId || !tab) return null;

  const token = await getAccessToken();
  if (!token) return null;

  try {
    const range = `${tab}!A:Z`;
    const res = await fetch(`${SHEETS_API}/${spreadsheetId}/values/${encodeURIComponent(range)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      console.error(`Error leyendo la pestaña de ${label}:`, data);
      return null;
    }
    const rows = data.values || [];
    if (!rows.length) return null;
    return { spreadsheetId, tab, token, headers: rows[0], rows };
  } catch (err) {
    console.error(`Error de red leyendo la pestaña de ${label}:`, err);
    return null;
  }
}

/* Lee toda la pestaña de Stock (encabezados + filas) -- usado tanto para
   restar piezas vendidas como para agregar productos nuevos. */
async function readStockTab() {
  return readTab(process.env.GOOGLE_SHEETS_STOCK_TAB, { label: "Stock" });
}

const BANK_ALIASES = {
  bankName: ["banco", "nombre del banco", "bank"],
  bankHolder: ["titular", "beneficiario", "nombre titular", "accountholder"],
  bankClabe: ["clabe", "clabe interbancaria"],
  bankAccount: ["numero de cuenta", "cuenta", "numero cuenta", "accountnumber"],
  bankNote: ["concepto sugerido", "referencia", "nota bancaria", "instrucciones deposito"],
};

/* Lee tus datos de depósito/transferencia (Banco, Titular, CLABE, Cuenta,
   Referencia) de una pestaña Clave/Valor (igual formato que "Config")
   que NO está publicada en la web -- a diferencia del resto de este
   archivo, esta pestaña se lee vía la API con la cuenta de servicio
   (que ya tiene permiso de Editor) en vez de un CSV público, para que tu
   CLABE/cuenta no queden como un link abierto que cualquiera puede ver
   sin pasar por tu carrito. Ver GOOGLE_SHEETS_BANK_TAB arriba.
   Si falta la variable de entorno o falla la lectura, regresa {} --
   nunca truena, el carrito simplemente no muestra el bloque de
   transferencia (ver bank-details.js). */
async function readBankDetailsTab() {
  const tabName = process.env.GOOGLE_SHEETS_BANK_TAB;
  if (!tabName) return {};
  const sheet = await readTab(tabName, { label: "Datos bancarios" });
  if (!sheet) return {};

  const details = {};
  sheet.rows.forEach((row) => {
    const key = String(row[0] || "").trim().toLowerCase();
    const value = String(row[1] || "").trim();
    if (!key || !value) return;
    for (const field in BANK_ALIASES) {
      if (BANK_ALIASES[field].includes(key)) details[field] = value;
    }
  });
  return details;
}

/* Genera un SKU corto y legible que no choque con ninguno ya existente
   en la pestaña de Stock -- para cuando Mae agrega un producto nuevo sin
   escribir uno ella misma. */
function generateStockSku(existingSkus) {
  const used = new Set(existingSkus);
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = randomBytes(4).toString("hex").toUpperCase(); // ej. "A1B2C3D4"
    const sku = `STOCK-${code}`;
    if (!used.has(sku)) return sku;
  }
  // Prácticamente imposible de alcanzar (colisión 20 veces seguidas),
  // pero por si acaso, se agrega la hora para garantizar que sea único.
  return `STOCK-${Date.now().toString(36).toUpperCase()}`;
}

/* Regresa el índice de la columna; si no existe, escribe su encabezado
   en la primera columna libre y actualiza sheet.headers. -1 si falla. */
async function ensureStockColumn(sheet, aliases, title) {
  const existing = findColumnIndex(sheet.headers, aliases);
  if (existing >= 0) return existing;
  const index = sheet.headers.length;
  try {
    const range = `${sheet.tab}!${columnIndexToLetter(index)}1`;
    const res = await fetch(
      `${SHEETS_API}/${sheet.spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sheet.token}` },
        body: JSON.stringify({ values: [[title]] }),
      }
    );
    if (!res.ok) {
      console.error(`No se pudo crear la columna "${title}" en Stock:`, await res.text());
      return -1;
    }
  } catch (err) {
    console.error(`Error de red creando la columna "${title}" en Stock:`, err);
    return -1;
  }
  sheet.headers = [...sheet.headers, title];
  return index;
}

/* Agrega un producto nuevo como fila al final de la pestaña de Stock --
   ver admin-add-stock-product.js. "fields" trae las mismas columnas que
   ya lee csvToStockData en app.js (sku, piezas, precio, precioTarjeta,
   nombre, marca, imagen, descripcion, categoria, peso); cualquiera que
   falte en la pestaña real de Mae simplemente se deja vacía en esa
   columna, no truena. Si fields.sku viene vacío, se genera uno solo y se
   regresa en el resultado.
   Regresa { ok: true, sku } o { ok: false, error } -- nunca truena. */
async function appendStockProduct(fields) {
  const sheet = await readStockTab();
  if (!sheet) {
    return { ok: false, error: "No se pudo conectar con tu Google Sheet (revisa la configuración de Google Sheets)." };
  }
  if (fields.imagenGeneral) await ensureStockColumn(sheet, IMAGEN_GENERAL_ALIASES, IMAGEN_GENERAL_HEADER);
  if (fields.imagenesExtra) await ensureStockColumn(sheet, IMAGENES_EXTRA_ALIASES, IMAGENES_EXTRA_HEADER);
  const { spreadsheetId, tab, token, headers, rows } = sheet;

  const iSku = findColumnIndex(headers, SKU_ALIASES);
  if (iSku < 0) {
    return { ok: false, error: 'No se encontró la columna "SKU" en la pestaña de Stock.' };
  }

  let sku = String(fields.sku || "").trim();
  if (!sku) {
    const existingSkus = rows.slice(1).map((r) => String(r[iSku] || "").trim()).filter(Boolean);
    sku = generateStockSku(existingSkus);
  } else {
    const collision = rows.slice(1).some((r) => String(r[iSku] || "").trim() === sku);
    if (collision) {
      return { ok: false, error: `Ya existe un producto con el SKU "${sku}" en tu Stock.` };
    }
  }

  const columnValues = {
    [iSku]: sku,
    [findColumnIndex(headers, PIEZAS_ALIASES)]: fields.piezas,
    [findColumnIndex(headers, PRECIO_ALIASES)]: fields.precio,
    [findColumnIndex(headers, PRECIO_TARJETA_ALIASES)]: fields.precioTarjeta || "",
    [findColumnIndex(headers, NOMBRE_ALIASES)]: fields.nombre || "",
    [findColumnIndex(headers, MARCA_ALIASES)]: fields.marca || "",
    [findColumnIndex(headers, IMAGEN_ALIASES)]: fields.imagen || "",
    [findColumnIndex(headers, DESCRIPCION_ALIASES)]: fields.descripcion || "",
    [findColumnIndex(headers, CATEGORIA_ALIASES)]: fields.categoria || "",
    [findColumnIndex(headers, PESO_ALIASES)]: fields.peso || "",
    [findColumnIndex(headers, IMAGEN_GENERAL_ALIASES)]: fields.imagenGeneral || "",
    [findColumnIndex(headers, IMAGENES_EXTRA_ALIASES)]: fields.imagenesExtra || "",
  };
  delete columnValues["-1"]; // columnas que no existen en esta pestaña -- se ignoran

  /* Se escribe en una fila exacta empezando en la columna A. Antes se usaba
     ":append", pero Google adivina dónde empieza "la tabla" y, desde que
     existe la columna "Precio antes", llegó a pegar productos corridos a
     la derecha (SKU en la columna L), así que la página no los veía.
     Si al final hay filas sin SKU ni datos del producto (como esas filas
     corridas), se reutiliza la primera y se limpia completa. */
  const core = [iSku, ...[PIEZAS_ALIASES, PRECIO_ALIASES, NOMBRE_ALIASES, MARCA_ALIASES, IMAGEN_ALIASES, DESCRIPCION_ALIASES]
    .map((a) => findColumnIndex(headers, a))].filter((i) => i >= 0);
  const vacia = (r) => core.every((i) => !String((r || [])[i] || "").trim());
  let rowIndex = rows.length;
  while (rowIndex > 1 && vacia(rows[rowIndex - 1])) rowIndex--;
  const width = Math.max(headers.length, (rows[rowIndex] || []).length);

  const newRow = new Array(width).fill("");
  for (const [index, value] of Object.entries(columnValues)) {
    newRow[Number(index)] = value;
  }

  try {
    const range = `${tab}!A${rowIndex + 1}`;
    const res = await fetch(
      `${SHEETS_API}/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ values: [newRow] }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      console.error("Error agregando el producto a la pestaña de Stock:", data);
      return { ok: false, error: "Google rechazó la escritura -- revisa que el Sheet esté compartido con la cuenta de servicio." };
    }
    console.log("Producto agregado a Stock:", JSON.stringify(newRow));
    return { ok: true, sku };
  } catch (err) {
    console.error("Error de red agregando el producto a la pestaña de Stock:", err);
    return { ok: false, error: "No se pudo conectar con Google Sheets. Intenta de nuevo." };
  }
}

/* Catálogo principal (nombre/marca por SKU) -- "mejor esfuerzo": si
   falla, regresa un Map vacío y listStockProducts() simplemente deja
   esas filas con el nombre/marca que ya tuvieran (puede que vacío).
   Nunca truena. */
async function fetchCatalogNameLookup() {
  const lookup = new Map();
  try {
    const res = await fetch(CATALOG_CSV_URL);
    if (!res.ok) return lookup;
    const text = await res.text();
    const rows = parseCSV(text);
    if (!rows.length) return lookup;
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const iSku = findColumnIndex(headers, SKU_ALIASES);
    const iNombre = findColumnIndex(headers, NOMBRE_ALIASES);
    const iMarca = findColumnIndex(headers, MARCA_ALIASES);
    if (iSku < 0) return lookup;
    rows.slice(1).forEach((row) => {
      const sku = String(row[iSku] || "").trim();
      if (!sku) return;
      lookup.set(sku, {
        nombre: iNombre >= 0 ? String(row[iNombre] || "").trim() : "",
        marca: iMarca >= 0 ? String(row[iMarca] || "").trim() : "",
      });
    });
  } catch (err) {
    console.error("Error leyendo el catálogo principal para el inventario:", err);
  }
  return lookup;
}

/* Lee toda la pestaña de Stock y la regresa como lista de objetos (uno
   por producto), para mostrarla en una tabla editable en /admin.html --
   ver admin-list-stock.js. Filas sin SKU se ignoran (igual que
   csvToStockData en app.js). Si un producto no tiene nombre/marca
   propios en Stock (lo normal para un SKU que ya existe en el catálogo
   principal, ver "Nombre (solo si es producto nuevo)" en el README), se
   completan con los del catálogo principal -- para que la tabla no
   muestre renglones en blanco. */
async function listStockProducts({ sinCatalogo = false } = {}) {
  // sinCatalogo: no baja el catálogo completo (25,000 productos) solo para
  // ponerle nombre a los pocos que no lo traen; /admin.html los completa con
  // el catálogo que ya tiene.
  const [sheet, catalogLookup] = await Promise.all([readStockTab(), sinCatalogo ? new Map() : fetchCatalogNameLookup()]);
  if (!sheet) return { ok: false, error: "No se pudo conectar con tu Google Sheet (revisa la configuración de Google Sheets)." };
  const { headers, rows } = sheet;

  const iSku = findColumnIndex(headers, SKU_ALIASES);
  if (iSku < 0) return { ok: false, error: 'No se encontró la columna "SKU" en la pestaña de Stock.' };
  const iPiezas = findColumnIndex(headers, PIEZAS_ALIASES);
  const iPrecio = findColumnIndex(headers, PRECIO_ALIASES);
  const iPrecioTarjeta = findColumnIndex(headers, PRECIO_TARJETA_ALIASES);
  const iNombre = findColumnIndex(headers, NOMBRE_ALIASES);
  const iMarca = findColumnIndex(headers, MARCA_ALIASES);
  const iImagen = findColumnIndex(headers, IMAGEN_ALIASES);
  const iDescripcion = findColumnIndex(headers, DESCRIPCION_ALIASES);
  const iCategoria = findColumnIndex(headers, CATEGORIA_ALIASES);
  const iPeso = findColumnIndex(headers, PESO_ALIASES);
  const iImagenGeneral = findColumnIndex(headers, IMAGEN_GENERAL_ALIASES);
  const iImagenesExtra = findColumnIndex(headers, IMAGENES_EXTRA_ALIASES);

  const get = (row, i) => (i >= 0 && row[i] != null ? String(row[i]).trim() : "");
  const products = [];
  rows.slice(1).forEach((row) => {
    const sku = get(row, iSku);
    if (!sku) return;
    const fromCatalog = catalogLookup.get(sku);
    products.push({
      sku,
      nombre: get(row, iNombre) || (fromCatalog && fromCatalog.nombre) || "",
      marca: get(row, iMarca) || (fromCatalog && fromCatalog.marca) || "",
      piezas: parseInt(get(row, iPiezas).replace(/[^0-9-]/g, ""), 10) || 0,
      precio: parseFloat(get(row, iPrecio).replace(/[^0-9.]/g, "")) || 0,
      precioTarjeta: parseFloat(get(row, iPrecioTarjeta).replace(/[^0-9.]/g, "")) || 0,
      categoria: get(row, iCategoria),
      peso: parseFloat(get(row, iPeso).replace(/[^0-9.]/g, "")) || 0,
      imagen: get(row, iImagen),
      descripcion: get(row, iDescripcion),
      imagenGeneral: get(row, iImagenGeneral),
      imagenesExtra: get(row, iImagenesExtra),
    });
  });
  return { ok: true, products };
}

/* Actualiza una o varias columnas de la fila que coincide con "sku" --
   ver admin-update-stock-product.js. "fields" trae solo las columnas que
   cambiaron (las demás de esa fila se quedan tal cual). "piezas" se
   manda como el valor NUEVO ya calculado (sumar/restar se resuelve del
   lado de /admin.html antes de llamar esto), no como un delta.
   Regresa { ok: true } o { ok: false, error } -- nunca truena. */
async function updateStockProductFields(sku, fields) {
  const sheet = await readStockTab();
  if (!sheet) return { ok: false, error: "No se pudo conectar con tu Google Sheet (revisa la configuración de Google Sheets)." };
  if (fields.imagenGeneral) await ensureStockColumn(sheet, IMAGEN_GENERAL_ALIASES, IMAGEN_GENERAL_HEADER);
  if (fields.imagenesExtra) await ensureStockColumn(sheet, IMAGENES_EXTRA_ALIASES, IMAGENES_EXTRA_HEADER);
  if (fields.precioAntes != null) await ensureStockColumn(sheet, PRECIO_ANTES_ALIASES, PRECIO_ANTES_HEADER);
  const { spreadsheetId, tab, token, headers, rows } = sheet;

  const iSku = findColumnIndex(headers, SKU_ALIASES);
  if (iSku < 0) return { ok: false, error: 'No se encontró la columna "SKU" en la pestaña de Stock.' };

  const rowIndex = rows.findIndex((row, idx) => idx > 0 && String(row[iSku] || "").trim() === sku);
  if (rowIndex < 0) return { ok: false, error: `No se encontró ningún producto con el SKU "${sku}" en tu Stock.` };

  const columnIndexByField = {
    piezas: findColumnIndex(headers, PIEZAS_ALIASES),
    precio: findColumnIndex(headers, PRECIO_ALIASES),
    precioTarjeta: findColumnIndex(headers, PRECIO_TARJETA_ALIASES),
    nombre: findColumnIndex(headers, NOMBRE_ALIASES),
    marca: findColumnIndex(headers, MARCA_ALIASES),
    imagen: findColumnIndex(headers, IMAGEN_ALIASES),
    descripcion: findColumnIndex(headers, DESCRIPCION_ALIASES),
    categoria: findColumnIndex(headers, CATEGORIA_ALIASES),
    peso: findColumnIndex(headers, PESO_ALIASES),
    imagenGeneral: findColumnIndex(headers, IMAGEN_GENERAL_ALIASES),
    imagenesExtra: findColumnIndex(headers, IMAGENES_EXTRA_ALIASES),
    precioAntes: findColumnIndex(headers, PRECIO_ANTES_ALIASES),
  };

  const currentRow = rows[rowIndex].slice();
  while (currentRow.length < headers.length) currentRow.push("");
  const updates = [];
  for (const [field, value] of Object.entries(fields)) {
    const colIndex = columnIndexByField[field];
    if (colIndex == null || colIndex < 0) continue;
    currentRow[colIndex] = value;
    updates.push({
      range: `${tab}!${columnIndexToLetter(colIndex)}${rowIndex + 1}`,
      values: [[value]],
    });
  }
  if (!updates.length) return { ok: false, error: "No hay ningún cambio que guardar." };

  try {
    const batchRes = await fetch(`${SHEETS_API}/${spreadsheetId}/values:batchUpdate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ valueInputOption: "RAW", data: updates }),
    });
    const batchData = await batchRes.json();
    if (!batchRes.ok) {
      console.error(`Error actualizando el producto "${sku}" en Stock:`, batchData);
      return { ok: false, error: "Google rechazó la escritura -- revisa que el Sheet esté compartido con la cuenta de servicio." };
    }
    console.log(`Producto "${sku}" actualizado en Stock:`, JSON.stringify(fields));
    return { ok: true };
  } catch (err) {
    console.error(`Error de red actualizando el producto "${sku}" en Stock:`, err);
    return { ok: false, error: "No se pudo conectar con Google Sheets. Intenta de nuevo." };
  }
}

/* "Quita" un producto de Stock sin borrar la fila de verdad (evita
   mover/desfasar el resto de las filas si algo sale mal a medio
   camino) -- simplemente deja todas sus columnas vacías. Una fila sin
   SKU se ignora tanto en csvToStockData (app.js) como en
   listStockProducts() de arriba, así que el producto desaparece del
   sitio y de esta tabla igual que si se hubiera borrado. */
async function deleteStockProduct(sku) {
  const sheet = await readStockTab();
  if (!sheet) return { ok: false, error: "No se pudo conectar con tu Google Sheet (revisa la configuración de Google Sheets)." };
  const { spreadsheetId, tab, token, headers, rows } = sheet;

  const iSku = findColumnIndex(headers, SKU_ALIASES);
  if (iSku < 0) return { ok: false, error: 'No se encontró la columna "SKU" en la pestaña de Stock.' };

  const rowIndex = rows.findIndex((row, idx) => idx > 0 && String(row[iSku] || "").trim() === sku);
  if (rowIndex < 0) return { ok: false, error: `No se encontró ningún producto con el SKU "${sku}" en tu Stock.` };

  try {
    const lastCol = columnIndexToLetter(headers.length - 1);
    const range = `${tab}!A${rowIndex + 1}:${lastCol}${rowIndex + 1}`;
    const res = await fetch(`${SHEETS_API}/${spreadsheetId}/values/${encodeURIComponent(range)}:clear`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      console.error(`Error quitando el producto "${sku}" de Stock:`, data);
      return { ok: false, error: "Google rechazó la escritura -- revisa que el Sheet esté compartido con la cuenta de servicio." };
    }
    console.log(`Producto "${sku}" quitado de Stock.`);
    return { ok: true };
  } catch (err) {
    console.error(`Error de red quitando el producto "${sku}" de Stock:`, err);
    return { ok: false, error: "No se pudo conectar con Google Sheets. Intenta de nuevo." };
  }
}

/* Construye { sku: qty } a partir de items de un pedido, con el mismo
   filtro que applyStockDecrement en blob-store.js (solo artículos "en
   stock" con SKU y cantidad > 0) -- para llamar applySheetStockDelta con
   el mismo criterio. */
function deltaFromItems(items) {
  const delta = {};
  (items || []).forEach((it) => {
    if (it.enStock && it.sku && it.qty > 0) {
      delta[it.sku] = (delta[it.sku] || 0) + it.qty;
    }
  });
  return delta;
}

/* Resta (o suma, si el delta es negativo -- ver admin-update-order-items.js)
   piezas vendidas en cada fila del Sheet de Stock que coincida por SKU.
   deltaBySku: { sku: qty }, positivo = se vendieron más piezas. Nunca
   deja el número en negativo. */
async function applySheetStockDelta(deltaBySku) {
  const entries = Object.entries(deltaBySku || {}).filter(([, delta]) => delta);
  if (!entries.length) return;

  // Lectura y escritura dentro de un bloqueo: dos pagos a la vez no pueden
  // leer el mismo valor y perder uno de los descuentos.
  await withLock("stock-sheet", async () => {
    const sheet = await readStockTab();
    if (!sheet) return;
    const { spreadsheetId, tab, token, headers, rows } = sheet;

    const iSku = findColumnIndex(headers, SKU_ALIASES);
    const iPiezas = findColumnIndex(headers, PIEZAS_ALIASES);
    if (iSku < 0 || iPiezas < 0) {
      throw new Error('No se encontraron las columnas "SKU" / "Piezas Disponibles" en la pestaña de Stock.');
    }

    const deltaMap = new Map(entries);
    const colLetter = columnIndexToLetter(iPiezas);
    const updates = [];
    rows.forEach((row, rowIndex) => {
      if (rowIndex === 0) return; // encabezado
      const sku = String(row[iSku] || "").trim();
      if (!sku || !deltaMap.has(sku)) return;
      const current = parseInt(String(row[iPiezas] || "").replace(/[^0-9]/g, ""), 10) || 0;
      const next = Math.max(0, current - deltaMap.get(sku));
      updates.push({ range: `${tab}!${colLetter}${rowIndex + 1}`, values: [[next]] });
    });

    if (!updates.length) return;

    // Si esto falla se lanza el error: quien llama decide si reintentar (el
    // webhook de Mercado Pago sí lo hace; ver sus marcas de aplicado).
    const batchRes = await fetch(`${SHEETS_API}/${spreadsheetId}/values:batchUpdate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ valueInputOption: "RAW", data: updates }),
    });
    const batchData = await batchRes.json().catch(() => ({}));
    if (!batchRes.ok) {
      throw new Error("Error actualizando la pestaña de Stock: " + JSON.stringify(batchData));
    }
    console.log("Pestaña de Stock actualizada:", JSON.stringify(updates));
  });
}

module.exports = {
  getAccessToken,
  applySheetStockDelta,
  deltaFromItems,
  appendStockProduct,
  readBankDetailsTab,
  listStockProducts,
  updateStockProductFields,
  deleteStockProduct,
};
