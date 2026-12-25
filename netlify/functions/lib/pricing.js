// Recalcula en el servidor precios, stock y envío de un pedido, a partir de
// las mismas hojas publicadas (CSV) que lee el sitio. Nunca se confía en
// los precios que manda el navegador: el pedido se registra y se cobra con
// lo que sale de aquí.
//
// IMPORTANTE: las funciones de parseo y de cálculo de envío son una copia
// fiel de las de app.js (parseCSV, csvToProducts, csvToStockData,
// csvToNacionalRates, csvToKoreaShippingTiers, shippingEstimate, etc.).
// Si cambias una de allá, cambia la de aquí. test/pricing-parity.test.js
// compara ambas implementaciones con las hojas reales para detectar un
// desfase.

const CSV_URLS = {
  catalog:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=114583060&single=true&output=csv",
  shippingConfig:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=442348645&single=true&output=csv",
  shippingKorea:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=680436823&single=true&output=csv",
  shippingNacional:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=291380963&single=true&output=csv",
  stock:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=2144351337&single=true&output=csv",
};

// Debe coincidir con CONFIG.MIN_ORDER_MXN en app.js.
const MIN_ORDER_MXN = 6000;

// Tolerancia de redondeo entre el cálculo del navegador y el del servidor.
// Más de esto se trata como precio alterado o desactualizado.
const TOLERANCE_MXN = 1;

const CACHE_TTL_MS = 60 * 1000;
let cache = null;

/* ======================================================================
   Parser de CSV (copia de app.js)
   ====================================================================== */
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field); field = "";
    } else if (c === "\n") {
      row.push(field); rows.push(row); row = []; field = "";
    } else if (c === "\r") {
      // ignorar
    } else {
      field += c;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

function findCol(headers, aliases) {
  const exact = headers.findIndex((h) => aliases.includes(h));
  if (exact >= 0) return exact;
  const stripParens = (h) => h.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return headers.findIndex((h) => aliases.includes(stripParens(h)));
}

function normalizeKey(s) {
  return (s || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

const SHIPPING_SETTING_ALIASES = {
  exchangeRate: ["tipodecambio", "tipocambio", "exchangerate", "dolar", "usdmxn"],
  transferDiscountPct: ["descuentoportransferencia", "descuentotransferencia", "descuentoportransferenciaporciento"],
  // Para el 15% de la dirección americana cuando la clienta declara en otra moneda.
  krwRate: ["pesospor1won", "pesosporwon"],
  eurRate: ["pesospor1euro", "pesosporeuro"],
  jpyRate: ["pesospor1yen", "pesosporyen"],
  cnyRate: ["pesospor1yuan", "pesosporyuan"],
};

/* ======================================================================
   Parsers de hojas (copias de app.js)
   ====================================================================== */
/* Convierte la celda de precio a texto numérico. El último separador (punto
   o coma) es el decimal; los demás son de miles. Así "1,234.50" -> 1234.50 y
   "1.234,50" -> 1234.50, y "56,32" -> 56.32 como antes. */
function normalizeMoneyCell(raw) {
  const cleaned = String(raw || "").replace(/[^0-9.,]/g, "");
  const lastDot = cleaned.lastIndexOf(".");
  const lastComma = cleaned.lastIndexOf(",");
  if (lastDot === -1 && lastComma === -1) return cleaned;
  if (lastComma > lastDot) return cleaned.replace(/\./g, "").replace(",", ".");
  return cleaned.replace(/,/g, "");
}

function csvToProducts(text) {
  const rows = parseCSV(text);
  if (!rows.length) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());

  const iNombre = findCol(headers, ["nombre", "producto", "name"]);
  const iMarca = findCol(headers, ["marca", "brand"]);
  const iPrecio = findCol(headers, ["precio", "price"]);
  const iPrecioTarjeta = findCol(headers, ["precio tarjeta", "preciotarjeta", "precio con tarjeta", "card price"]);
  const iDisponible = findCol(headers, ["disponible", "stock", "available"]);
  const iSku = findCol(headers, ["sku", "codigo", "código"]);
  const iPeso = findCol(headers, ["peso", "peso (kg)", "peso kg", "weight", "pesokg"]);
  const iPresentacion = findCol(headers, ["presentacion", "presentación", "empaque", "variante", "unidad"]);
  // Solo del servidor (no está en app.js): el costo en ABW, que se guarda
  // en cada pedido para calcular la ganancia en /admin.html.
  const iPrecioUsd = findCol(headers, ["precio usd"]);
  const iPreDias = findCol(headers, ["dias preorden", "días preorden"]);

  return rows
    .slice(1)
    .map((r, n) => {
      const get = (i) => (i >= 0 && r[i] != null ? r[i].trim() : "");
      const disponibleRaw = get(iDisponible).toLowerCase();
      // "PREORDEN" se puede pedir (ABW lo surte en ~21 días), igual que en app.js.
      const preorden = disponibleRaw === "preorden";
      const disponible =
        disponibleRaw === ""
          ? true
          : preorden || ["si", "sí", "yes", "true", "1", "disponible"].includes(disponibleRaw);
      const precioRaw = normalizeMoneyCell(get(iPrecio));
      const precioTarjetaRaw = normalizeMoneyCell(get(iPrecioTarjeta));
      const pesoRaw = get(iPeso).replace(/[^0-9.,]/g, "").replace(",", ".");
      const precio = parseFloat(precioRaw) || 0;
      const precioTarjeta = parseFloat(precioTarjetaRaw) || precio;
      return {
        id: get(iSku) || `row${n}`,
        nombre: get(iNombre) || "Producto sin nombre",
        marca: get(iMarca),
        precio,
        precioTarjeta,
        peso: parseFloat(pesoRaw) || 0,
        presentacion: get(iPresentacion),
        disponible,
        preorden,
        preordenDias: get(iPreDias).replace(/[^0-9-]/g, "").slice(0, 10),
        costoUSD: parseFloat(normalizeMoneyCell(get(iPrecioUsd))) || 0,
      };
    })
    .filter((p) => p.nombre && p.nombre !== "Producto sin nombre");
}

function csvToStockData(text) {
  const rows = parseCSV(text);
  const map = new Map();
  if (!rows.length) return map;
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const iSku = findCol(headers, ["sku", "codigo", "código"]);
  const iPiezas = findCol(headers, ["piezas disponibles", "piezas", "cantidad", "stock"]);
  const iPrecio = findCol(headers, ["precio mxn", "precio", "price"]);
  const iPrecioTarjeta = findCol(headers, ["precio tarjeta mxn", "precio tarjeta", "preciotarjeta"]);
  const iNombre = findCol(headers, ["nombre", "producto", "name"]);
  const iMarca = findCol(headers, ["marca", "brand"]);
  const iPeso = findCol(headers, ["peso", "peso (kg)", "peso kg", "weight", "pesokg"]);
  if (iSku < 0) return map;

  rows.slice(1).forEach((r) => {
    const sku = (r[iSku] || "").trim();
    if (!sku) return;
    const get = (i) => (i >= 0 && r[i] != null ? r[i].trim() : "");
    const piezas = parseInt(get(iPiezas).replace(/[^0-9]/g, ""), 10) || 0;
    const precioMXN = parseFloat(normalizeMoneyCell(get(iPrecio))) || 0;
    // Sin precio de tarjeta en el Sheet: queda en 0 y se calcula solo (precio + el % de comisión).
    const precioTarjetaMXN = parseFloat(normalizeMoneyCell(get(iPrecioTarjeta))) || 0;
    const pesoKg = parseFloat(get(iPeso).replace(/[^0-9.,]/g, "").replace(",", ".")) || 0;
    if (piezas > 0) {
      map.set(sku, {
        piezas,
        precioMXN,
        precioTarjetaMXN,
        nombre: get(iNombre),
        marca: get(iMarca),
        pesoKg,
      });
    }
  });
  return map;
}

function csvToShippingSettings(text) {
  const rows = parseCSV(text);
  const settings = { exchangeRate: 0, transferDiscountPct: 0 };
  rows.forEach((r) => {
    const key = normalizeKey(r[0]);
    const rawValue = (r[1] || "").trim();
    const numValue = parseFloat(rawValue.replace(/[^0-9.,-]/g, "").replace(",", ".")) || 0;
    for (const field in SHIPPING_SETTING_ALIASES) {
      if (SHIPPING_SETTING_ALIASES[field].includes(key)) settings[field] = numValue;
    }
  });
  return settings;
}

function csvToNacionalRates(text) {
  const rows = parseCSV(text);
  if (!rows.length) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const iEstado = findCol(headers, ["estado"]);
  const iCp = findCol(headers, ["cp destino", "codigo postal", "cp"]);
  const iPeso = findCol(headers, ["peso (kg)", "peso"]);
  const iCosto = findCol(headers, ["costo estafeta terrestre (mxn)", "costo estafeta terrestre", "costo estafeta", "costo"]);
  const iCostoTarjeta = findCol(headers, [
    "costo estafeta terrestre tarjeta (mxn)",
    "costo estafeta terrestre tarjeta",
    "costo tarjeta (mxn)",
    "costo tarjeta",
  ]);

  const rates = [];
  rows.slice(1).forEach((r) => {
    const estado = (r[iEstado] || "").trim();
    const cpRange = (r[iCp] || "").trim();
    const peso = parseFloat((r[iPeso] || "").replace(",", "."));
    const costo = parseFloat((r[iCosto] || "").replace(/[^0-9.,]/g, "").replace(",", "."));
    const costoTarjetaRaw = iCostoTarjeta >= 0 ? (r[iCostoTarjeta] || "").replace(/[^0-9.,]/g, "").replace(",", ".") : "";
    const costoTarjetaParsed = parseFloat(costoTarjetaRaw);
    const m = cpRange.match(/(\d{4,5})\s*-\s*(\d{4,5})/);
    if (!estado || !m || isNaN(peso) || isNaN(costo)) return;
    rates.push({
      estado,
      cpMin: parseInt(m[1], 10),
      cpMax: parseInt(m[2], 10),
      pesoKg: peso,
      costoMXN: costo,
      costoTarjetaMXN: isNaN(costoTarjetaParsed) ? null : costoTarjetaParsed,
    });
  });
  return rates;
}

function csvToKoreaShippingTiers(text) {
  const rows = parseCSV(text);
  if (!rows.length) return { tiers: [], extraPerKgUSD: 0, extraPerKgTarjetaUSD: null };
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const iPeso = findCol(headers, ["peso total de la unidad", "peso hasta", "peso hasta (kg)", "peso (kg)", "peso"]);
  const iCosto = findCol(headers, ["costo (usd)", "costo usd", "costo"]);
  const iCostoTarjeta = findCol(headers, ["costo tarjeta (usd)", "costo tarjeta usd", "costo tarjeta"]);

  const tiers = [];
  let extraPerKgUSD = 0;
  let extraPerKgTarjetaUSD = null;

  rows.slice(1).forEach((r) => {
    const pesoRaw = (r[iPeso] || "").trim().toLowerCase();
    const costo = parseFloat((r[iCosto] || "").replace(/[^0-9.,]/g, "").replace(",", ".")) || 0;
    const costoTarjetaRaw = iCostoTarjeta >= 0 ? (r[iCostoTarjeta] || "").replace(/[^0-9.,]/g, "").replace(",", ".") : "";
    const costoTarjetaParsed = parseFloat(costoTarjetaRaw);
    const costoTarjetaUSD = isNaN(costoTarjetaParsed) ? null : costoTarjetaParsed;

    if (pesoRaw.includes("adicional") || pesoRaw.includes("extra")) {
      extraPerKgUSD = costo;
      extraPerKgTarjetaUSD = costoTarjetaUSD;
      return;
    }
    const maxKg = parseFloat(pesoRaw.replace(/[^0-9.,]/g, "").replace(",", "."));
    if (!isNaN(maxKg)) tiers.push({ maxKg, costoUSD: costo, costoTarjetaUSD });
  });

  tiers.sort((a, b) => a.maxKg - b.maxKg);
  return { tiers, extraPerKgUSD, extraPerKgTarjetaUSD };
}

/* ======================================================================
   Cálculo de envío (copia de app.js). "state" reemplaza a los globales
   shippingSettings, shippingNacionalRates y shippingKoreaRates.
   ====================================================================== */
function ceilTo(value, step) {
  return Math.ceil(value / step) * step;
}

function nacionalShippingMXN(state, cp, pesoKg, useTarjeta = false) {
  const cpNum = parseInt((cp || "").trim(), 10);
  if (isNaN(cpNum) || pesoKg <= 0 || !state.nacional.length) return null;

  const zonesInRange = state.nacional.filter((r) => cpNum >= r.cpMin && cpNum <= r.cpMax);
  if (!zonesInRange.length) return null;

  const narrowestSpan = Math.min(...zonesInRange.map((r) => r.cpMax - r.cpMin));
  const zoneRows = zonesInRange.filter((r) => r.cpMax - r.cpMin === narrowestSpan);

  const sorted = zoneRows.slice().sort((a, b) => a.pesoKg - b.pesoKg);
  const tier = sorted.find((r) => pesoKg <= r.pesoKg);
  const pct = state.settings.transferDiscountPct || 0;
  if (!tier) {
    // Más pesado que el último renglón de la tabla (15 kg): se sigue hasta 30 kg con lo
    // que sube el último kilo de la tabla por cada kilo extra. Más de 30 kg: sin precio.
    const last = sorted[sorted.length - 1];
    const prev = sorted[sorted.length - 2];
    if (!last || pesoKg > NACIONAL_MAX_KG) return null;
    const extraKg = Math.ceil(pesoKg - last.pesoKg);
    const porKilo = prev && last.costoMXN > prev.costoMXN ? last.costoMXN - prev.costoMXN : 0;
    const transfer = last.costoMXN + extraKg * porKilo;
    if (!useTarjeta) return transfer;
    if (last.costoTarjetaMXN != null) {
      const porKiloT = prev && prev.costoTarjetaMXN != null && last.costoTarjetaMXN > prev.costoTarjetaMXN ? last.costoTarjetaMXN - prev.costoTarjetaMXN : 0;
      return last.costoTarjetaMXN + extraKg * porKiloT;
    }
    return ceilTo(transfer * (1 + pct / 100), 1);
  }
  if (!useTarjeta) return tier.costoMXN;
  if (tier.costoTarjetaMXN != null) return tier.costoTarjetaMXN;
  return ceilTo(tier.costoMXN * (1 + pct / 100), 1);
}
const NACIONAL_MAX_KG = 30;

function koreaShippingUSD(state, pesoKg, useTarjeta = false) {
  const { tiers, extraPerKgUSD, extraPerKgTarjetaUSD } = state.korea;
  if (!tiers.length || pesoKg <= 0) return 0;
  const pct = state.settings.transferDiscountPct || 0;

  const inRange = tiers.find((t) => pesoKg <= t.maxKg);
  if (inRange) {
    if (!useTarjeta) return inRange.costoUSD;
    return inRange.costoTarjetaUSD != null ? inRange.costoTarjetaUSD : ceilTo(inRange.costoUSD * (1 + pct / 100), 1);
  }

  const last = tiers[tiers.length - 1];
  const extraKg = Math.ceil(pesoKg - last.maxKg);
  if (!useTarjeta) return last.costoUSD + extraKg * extraPerKgUSD;

  const baseTarjeta = last.costoTarjetaUSD != null ? last.costoTarjetaUSD : ceilTo(last.costoUSD * (1 + pct / 100), 1);
  const extraTarjeta = extraPerKgTarjetaUSD != null ? extraPerKgTarjetaUSD : ceilTo(extraPerKgUSD * (1 + pct / 100), 1);
  return baseTarjeta + extraKg * extraTarjeta;
}

/* Igual que koreaParcelWeights() en app.js: cada caja ("Caja con N
   piezas") viaja en su propio envío desde Corea y las piezas individuales
   juntas en otro. */
function koreaParcelWeights(lines) {
  const parcels = [];
  let loose = 0;
  for (const l of lines) {
    const peso = l.peso || 0;
    if (/^caja/i.test(l.presentacion || "")) {
      for (let i = 0; i < l.qty; i++) if (peso > 0) parcels.push(peso);
    } else {
      loose += peso * l.qty;
    }
  }
  if (loose > 0) parcels.unshift(loose);
  return parcels;
}

function koreaParcelsUSD(state, parcels, useTarjeta = false) {
  return parcels.reduce((sum, kg) => sum + koreaShippingUSD(state, kg, useTarjeta), 0);
}

/* Envío Corea→México con tarifa fija por kg (pedido compartido): el peso
   de todo lo de Corea redondeado al kilo completo hacia arriba × la
   tarifa, sin la tabla de envíos. Con tarjeta, la tarifa sube el mismo %
   que el resto. Igual en app.js. */
const koreaKgCompletos = (parcels) => Math.ceil(parcels.reduce((s, x) => s + x, 0) - 1e-9);
function koreaFlatMXN(state, parcels, porKgMXN, useTarjeta = false) {
  const kg = koreaKgCompletos(parcels);
  const pct = state.settings.transferDiscountPct || 0;
  const rate = useTarjeta ? ceilTo(porKgMXN * (1 + pct / 100), 1) : porKgMXN;
  return Math.ceil(kg * rate - 1e-9);
}

function shippingEstimate(state, pesoKg, cp, korea = pesoKg, koreaPorKgMXN = 0) {
  if (pesoKg <= 0) return null;
  const parcels = (Array.isArray(korea) ? korea : [korea]).filter((kg) => kg > 0);
  const flat = koreaPorKgMXN > 0;
  const hasKorea = parcels.length > 0 && (flat || (state.korea.tiers.length > 0 && state.settings.exchangeRate > 0));
  const nacionalMXN = nacionalShippingMXN(state, cp, pesoKg);
  const hasNacional = nacionalMXN !== null;
  if (!hasKorea && !hasNacional) return null;

  const coreaUSD = hasKorea && !flat ? koreaParcelsUSD(state, parcels) : 0;
  const coreaMXN = !hasKorea ? 0 : flat ? koreaFlatMXN(state, parcels, koreaPorKgMXN) : Math.ceil(coreaUSD * (state.settings.exchangeRate || 0) - 1e-9);
  const totalMXN = coreaMXN + (nacionalMXN || 0);

  const nacionalMXNTarjeta = hasNacional ? nacionalShippingMXN(state, cp, pesoKg, true) || 0 : 0;
  const coreaUSDTarjeta = hasKorea && !flat ? koreaParcelsUSD(state, parcels, true) : 0;
  const coreaMXNTarjeta = !hasKorea ? 0 : flat ? koreaFlatMXN(state, parcels, koreaPorKgMXN, true) : Math.ceil(coreaUSDTarjeta * (state.settings.exchangeRate || 0) - 1e-9);
  const totalMXNTarjeta = coreaMXNTarjeta + nacionalMXNTarjeta;

  return {
    hasKorea, hasNacional, coreaUSD,
    coreaMXN, nacionalMXN: nacionalMXN || 0, totalMXN,
    coreaMXNTarjeta, nacionalMXNTarjeta, totalMXNTarjeta,
    coreaEnvios: hasKorea ? (flat ? 1 : parcels.length) : 0,
  };
}

/* ======================================================================
   Carga de hojas (con caché corta y reintento: Google a veces responde
   400 si varias pestañas del mismo archivo se piden al mismo tiempo, así
   que se piden de una en una)
   ====================================================================== */
async function fetchText(url, { retries = 2, delayMs = 700 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}

/* Solo los ajustes (tipo de cambio, etc.), sin bajar el catálogo ni las demás
   hojas: es lo único que necesita la dirección americana y así abre rápido.
   Es la misma hoja y la misma lectura que usa loadPricingData. */
let settingsCache = null;
async function loadSettings() {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.data.state.settings;
  if (settingsCache && Date.now() - settingsCache.at < CACHE_TTL_MS) return settingsCache.settings;
  const settings = csvToShippingSettings(await fetchText(CSV_URLS.shippingConfig));
  settingsCache = { at: Date.now(), settings };
  return settings;
}

async function loadPricingData() {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.data;

  const catalogText = await fetchText(CSV_URLS.catalog);
  const stockText = await fetchText(CSV_URLS.stock);
  const settingsText = await fetchText(CSV_URLS.shippingConfig);
  const nacionalText = await fetchText(CSV_URLS.shippingNacional);
  const koreaText = await fetchText(CSV_URLS.shippingKorea);

  const data = {
    catalog: new Map(csvToProducts(catalogText).map((p) => [p.id, p])),
    stock: csvToStockData(stockText),
    state: {
      settings: csvToShippingSettings(settingsText),
      nacional: csvToNacionalRates(nacionalText),
      korea: csvToKoreaShippingTiers(koreaText),
    },
  };
  cache = { at: Date.now(), data };
  return data;
}

/* ======================================================================
   Precio del pedido
   ====================================================================== */
/* Ciudad Juárez: Mae entrega en persona y no se cobra el envío nacional
   (misma regla que isJuarezAddress en app.js): CP 32000-32799, o
   municipio "Juárez" en Chihuahua. */
function isJuarezAddress(c) {
  const cpText = String((c && c.cp) || "").trim();
  if (/^\d{5}$/.test(cpText)) return Number(cpText) >= 32000 && Number(cpText) <= 32799;
  const n = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return n(c && c.municipio).includes("juarez") && n(c && c.estado).includes("chihuahua");
}

const round2 = (n) => Math.round(n * 100) / 100;

/* Regresa { ok: true, ...totales } o { ok: false, status, error }.
   items: [{ sku, qty, enStock }] tal como los manda el navegador (solo se
   usan sku, qty y enStock; el precio y el peso se buscan aquí).
   soldMap: Map(sku -> piezas vendidas) para descontar del stock. */
/* Extras opcionales del checkout:
   - Embalaje extra: $50.
   - Seguro adicional en la guía (lo da la paquetería, no Alpacca): 10% del
     valor de los productos del pedido + $50.
   A precio de tarjeta se les suma la misma comisión que a todo lo demás
   (precio x 1.06, redondeado hacia arriba). app.js tiene la misma cuenta
   (cartExtrasMXN): si cambia una, hay que cambiar la otra. */
const EMBALAJE_EXTRA_MXN = 50;
const SEGURO_PCT = 10;
const SEGURO_FIJO_MXN = 50;

function extrasCargos(extras, { subtotalBase, tarjetaPct = 0, useTarjeta = false } = {}) {
  const e = extras && typeof extras === "object" ? extras : {};
  const embalajeBase = e.embalaje === true ? EMBALAJE_EXTRA_MXN : 0;
  const seguroBase = e.seguro === true ? Math.ceil(((Number(subtotalBase) || 0) * SEGURO_PCT) / 100) + SEGURO_FIJO_MXN : 0;
  const conTarjeta = (n) => (n > 0 ? ceilTo(n * (1 + (tarjetaPct || 0) / 100), 1) : 0);
  return {
    embalaje: e.embalaje === true,
    seguro: e.seguro === true,
    embalajeMXNBase: embalajeBase,
    seguroMXNBase: seguroBase,
    embalajeMXN: useTarjeta ? conTarjeta(embalajeBase) : embalajeBase,
    seguroMXN: useTarjeta ? conTarjeta(seguroBase) : seguroBase,
  };
}

async function priceOrder({ source, items, customer, soldMap, sinMinimo = false, koreaPorKgMXN = 0, extras = null }) {
  const { catalog, stock, state } = await loadPricingData();
  const useTarjeta = source === "mercadopago";

  const lines = [];
  for (const it of items) {
    const sku = String(it.sku || "");
    const qty = Number(it.qty);
    // Nombre que ve la clienta en su carrito, para decirle CUÁL producto ya no está.
    const nombreCarrito = String(it.nombre || "").replace(/[<>]/g, "").trim().slice(0, 120);
    if (!sku || !Number.isInteger(qty) || qty < 1 || qty > 999) {
      return { ok: false, status: 400, error: "Hay una cantidad inválida en tu carrito." };
    }

    const main = catalog.get(sku);
    if (it.enStock) {
      const entry = stock.get(sku);
      if (!entry) {
        return { ok: false, status: 409, error: nombreCarrito ? `“${nombreCarrito}” ya se agotó. Quítalo de tu carrito para poder hacer tu pedido.` : "Uno de los productos en stock ya no está disponible. Recarga la página." };
      }
      const disponibles = Math.max(0, entry.piezas - ((soldMap && soldMap.get(sku)) || 0));
      if (qty > disponibles) {
        return { ok: false, status: 409, error: disponibles ? `De “${entry.nombre || (main && main.nombre) || nombreCarrito || sku}” solo queda${disponibles === 1 ? "" : "n"} ${disponibles} pieza${disponibles === 1 ? "" : "s"}. Baja la cantidad en tu carrito para poder hacer tu pedido.` : `“${entry.nombre || (main && main.nombre) || nombreCarrito || sku}” ya se agotó. Quítalo de tu carrito para poder hacer tu pedido.` };
      }
      // Misma regla que applyStockData() en app.js: el precio de stock
      // sustituye al del catálogo, y el peso también si la hoja lo trae.
      const base = entry.precioMXN || (main && main.precio) || 0;
      const tarjeta = entry.precioTarjetaMXN || ceilTo(base * (1 + (state.settings.transferDiscountPct || 0) / 100), 1);
      const peso = entry.pesoKg || (main && main.peso) || 0;
      lines.push({
        sku,
        qty,
        enStock: true,
        nombre: entry.nombre || (main && main.nombre) || sku,
        marca: entry.marca || (main && main.marca) || "",
        precioBase: base,
        precio: useTarjeta ? tarjeta : base,
        peso,
        presentacion: (main && main.presentacion) || "",
        costoUSD: (main && main.costoUSD) || 0,
      });
      continue;
    }

    if (!main || !main.disponible) {
      const nom = (main && main.nombre) || nombreCarrito;
      return { ok: false, status: 409, error: nom ? `“${nom}” ya no está disponible. Quítalo de tu carrito para poder hacer tu pedido.` : "Uno de los productos de tu carrito ya no está disponible. Recarga la página." };
    }
    const base = main.precio;
    const tarjeta = main.precioTarjeta ?? main.precio;
    lines.push({
      sku,
      qty,
      enStock: false,
      nombre: main.nombre,
      marca: main.marca || "",
      precioBase: base,
      precio: useTarjeta ? tarjeta : base,
      peso: main.peso || 0,
      presentacion: main.presentacion || "",
      costoUSD: main.costoUSD || 0,
      ...(main.preorden ? { preorden: true, ...(main.preordenDias ? { preordenDias: main.preordenDias } : {}) } : {}),
    });
  }

  if (!lines.length) {
    return { ok: false, status: 400, error: "El pedido no tiene productos válidos." };
  }
  if (lines.some((l) => !(l.precio > 0))) {
    return { ok: false, status: 409, error: "Hay un producto sin precio en el catálogo. Avísanos por WhatsApp." };
  }

  const hasNonStock = lines.some((l) => !l.enStock);
  const nonStockBaseTotal = lines.reduce((s, l) => s + (l.enStock ? 0 : l.precioBase * l.qty), 0);
  if (hasNonStock && !sinMinimo && nonStockBaseTotal < MIN_ORDER_MXN) {
    return { ok: false, status: 400, error: `Tu pedido todavía no llega al mínimo de $${MIN_ORDER_MXN.toLocaleString("es-MX")} en productos de Corea.` };
  }

  const subtotal = lines.reduce((s, l) => s + l.precio * l.qty, 0);
  const subtotalBase = lines.reduce((s, l) => s + l.precioBase * l.qty, 0);
  const weight = lines.reduce((s, l) => s + l.peso * l.qty, 0);
  const koreaParcels = koreaParcelWeights(lines.filter((l) => !l.enStock));

  const cp = String((customer && customer.cp) || "");
  const entregaPersonal = !!(customer && customer.entregaPersonal) && isJuarezAddress(customer);
  // "Juntarlo con lo que ya tengo pendiente": va en la misma caja que algo
  // que la clienta ya pagó y no se ha enviado, así que no paga envío
  // nacional otra vez. create-order.js revisa que de verdad tenga algo
  // pendiente antes de aceptarlo.
  const juntarPendiente = !entregaPersonal && !!(customer && customer.juntarPendiente);
  let shipping = null;
  if (weight > 0) {
    shipping = shippingEstimate(state, weight, cp, koreaParcels, koreaPorKgMXN);
    if (!shipping && !entregaPersonal) {
      return { ok: false, status: 400, error: "No pudimos calcular el envío para tu código postal. Revisa que esté bien escrito." };
    }
    if (shipping && (entregaPersonal || juntarPendiente)) {
      shipping = {
        ...shipping,
        totalMXN: shipping.totalMXN - shipping.nacionalMXN,
        totalMXNTarjeta: shipping.totalMXNTarjeta - shipping.nacionalMXNTarjeta,
        nacionalMXN: 0,
        nacionalMXNTarjeta: 0,
      };
    }
  }
  const shippingMXN = shipping ? (useTarjeta ? shipping.totalMXNTarjeta : shipping.totalMXN) : 0;
  const shippingMXNBase = shipping ? shipping.totalMXN : 0;
  const extrasCobro = extrasCargos(extras, { subtotalBase, tarjetaPct: state.settings.transferDiscountPct || 0, useTarjeta });
  const extrasTotal = extrasCobro.embalajeMXN + extrasCobro.seguroMXN;
  const extrasTotalBase = extrasCobro.embalajeMXNBase + extrasCobro.seguroMXNBase;

  return {
    ok: true,
    items: lines,
    subtotal: round2(subtotal),
    subtotalBase: round2(subtotalBase),
    shippingMXN: round2(shippingMXN),
    shippingMXNBase: round2(shippingMXNBase),
    grandTotal: round2(subtotal + shippingMXN + extrasTotal),
    extras: extrasCobro,
    entregaPersonal,
    juntarPendiente,
    exchangeRate: state.settings.exchangeRate || 0,
    shippingKoreaMXN: shipping ? shipping.coreaMXN : 0,
    shippingNacionalMXN: shipping ? shipping.nacionalMXN : 0,
    // Mismo desglose pero a precio de tarjeta -- lo usa el correo de
    // confirmación (lib/email.js) para que sus renglones cuadren con lo
    // que de verdad se cobró cuando source="mercadopago".
    shippingKoreaMXNTarjeta: shipping ? shipping.coreaMXNTarjeta : 0,
    shippingNacionalMXNTarjeta: shipping ? shipping.nacionalMXNTarjeta : 0,
    // Cuántos envíos desde Corea se cotizaron (cada caja va aparte).
    shippingKoreaEnvios: shipping ? shipping.coreaEnvios : 0,
    weightKg: round2(weight),
    cardFeeMXN: round2(Math.max(0, (subtotal - subtotalBase) + (shippingMXN - shippingMXNBase) + (extrasTotal - extrasTotalBase))),
  };
}

/* Compara lo que mandó el navegador con lo calculado aquí. Si algo difiere
   más de la tolerancia, el pedido no se registra. */
function matchesClientTotals(priced, client) {
  const diffs = [
    Math.abs(priced.subtotal - Number(client.subtotal || 0)),
    Math.abs(priced.shippingMXN - Number(client.shippingMXN || 0)),
    Math.abs(priced.grandTotal - Number(client.grandTotal || 0)),
  ];
  return diffs.every((d) => d <= TOLERANCE_MXN);
}

module.exports = {
  isJuarezAddress,
  priceOrder,
  extrasCargos,
  EMBALAJE_EXTRA_MXN,
  SEGURO_PCT,
  SEGURO_FIJO_MXN,
  matchesClientTotals,
  loadPricingData,
  loadSettings,
  // Expuestos para la prueba de paridad con app.js.
  parseCSV,
  csvToProducts,
  csvToStockData,
  csvToShippingSettings,
  csvToNacionalRates,
  csvToKoreaShippingTiers,
  shippingEstimate,
  nacionalShippingMXN,
  koreaParcelWeights,
  CSV_URLS,
  TOLERANCE_MXN,
  MIN_ORDER_MXN,
};
