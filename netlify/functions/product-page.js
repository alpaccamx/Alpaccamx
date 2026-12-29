// Ficha de producto: alpacca.mx/?p=SKU (ver netlify.toml). Sirve la misma
// página de la tienda, pero con el título, la descripción, la foto y los
// datos del producto (para Google y para la vista previa al compartir el
// link por WhatsApp o Facebook). La tienda, al cargar, abre la ficha sola.
//
// Con ?format=json regresa solo { descripcion, tipoPiel, pais } -- lo que
// la ficha pide al abrirse (el catálogo ligero no trae la descripción).
//
// También sirve los links de listados (?marca=, ?categoria=, ?pais=,
// ?ver=stock|catalogo|direccion-americana, ?q=) con su propio título, descripción e
// imagen, para que al pegarlos en WhatsApp la miniatura sea de esa marca y
// no la genérica. Las imágenes salen de assets/og/<tipo>-<slug>.jpg
// (scripts/og_images.py); si una marca no tiene, se usa la foto de uno de
// sus productos.

const { loadCatalog, loadStock, isAvailable } = require("./lib/catalog-source.js");

const SITE = "https://alpacca.mx";
const STOCK_SUFFIX = "__stock";
const HTML_TTL_MS = 5 * 60 * 1000;
let htmlCache = null; // { at, html }

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function loadIndexHtml() {
  if (htmlCache && Date.now() - htmlCache.at < HTML_TTL_MS) return htmlCache.html;
  const base = process.env.URL || SITE;
  const res = await fetch(`${base}/index.html`, { redirect: "follow" });
  if (!res.ok) throw new Error(`index.html respondió ${res.status}`);
  const html = await res.text();
  htmlCache = { at: Date.now(), html };
  return html;
}

function absUrl(src) {
  if (!src) return `${SITE}/assets/og-alpacca.jpg?v=2`;
  if (/^https?:\/\//.test(src)) return src;
  return `${SITE}/${src.replace(/^\.?\/+/, "")}`;
}

function price(v) {
  const cleaned = String(v || "").replace(/[^0-9.,]/g, "");
  const lastDot = cleaned.lastIndexOf(".");
  const lastComma = cleaned.lastIndexOf(",");
  let n = cleaned;
  if (lastComma > lastDot) n = cleaned.replace(/\./g, "").replace(",", ".");
  else n = cleaned.replace(/,/g, "");
  return parseFloat(n) || 0;
}

function setMeta(html, attr, key, value) {
  const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*">`);
  const tag = `<meta ${attr}="${key}" content="${esc(value)}">`;
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `${tag}\n</head>`);
}

/* La vista previa de WhatsApp lleva poca descripción: se queda con las
   frases completas que quepan; si ni la primera cabe, corta entre palabras. */
function descripcionCorta(texto, max = 155) {
  const t = String(texto || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return /[.!?…]$/.test(t) ? t : `${t}.`;
  const fin = [...t.slice(0, max + 1).matchAll(/[.!?](?=\s)/g)].map((m) => m.index + 1).filter((i) => i >= 50 && i <= max).pop();
  if (fin) return t.slice(0, fin);
  return `${t.slice(0, max).replace(/\s+\S*$/, "").replace(/[\s,;:·(–-]+$/, "")}…`;
}

function productHtml(html, row, sku) {
  const nombre = row.Nombre;
  const marca = row.Marca || "";
  const pres = row.Presentacion || "";
  const precio = price(row.Precio);
  const title = `${marca && !nombre.toLowerCase().includes(marca.toLowerCase()) ? `${marca} ` : ""}${nombre}${pres && /^caja/i.test(pres) ? ` (${pres})` : ""} — Alpacca`;
  const desc = descripcionCorta(row.Descripcion || `${marca} ${nombre}`) +
    (precio ? ` Desde $${precio.toLocaleString("es-MX")} MXN. Envíos a todo México.` : "");
  const url = `${SITE}/?p=${encodeURIComponent(sku)}`;
  const img = absUrl(row.Imagen);
  let out = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  out = setMeta(out, "name", "description", desc);
  out = setMeta(out, "property", "og:type", "product");
  out = setMeta(out, "property", "og:title", title);
  out = setMeta(out, "property", "og:description", desc);
  out = setMeta(out, "property", "og:image", img);
  out = setMeta(out, "property", "og:url", url);
  out = setMeta(out, "name", "twitter:title", title);
  out = setMeta(out, "name", "twitter:description", desc);
  out = setMeta(out, "name", "twitter:image", img);
  // La foto del producto no es 1200x630: se quitan las medidas de la imagen genérica.
  out = out.replace(/<meta property="og:image:(width|height)" content="[^"]*">\n?/g, "");
  out = out.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${esc(url)}">`);
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: nombre,
    sku,
    image: [img],
    description: row.Descripcion || undefined,
    brand: marca ? { "@type": "Brand", name: marca } : undefined,
    offers: precio
      ? {
          "@type": "Offer",
          url,
          priceCurrency: "MXN",
          price: precio.toFixed(2),
          availability: isAvailable(row) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          itemCondition: "https://schema.org/NewCondition",
        }
      : undefined,
  };
  const json = JSON.stringify(ld).replace(/</g, "\\u003c");
  return out.replace("</head>", `<script type="application/ld+json">${json}</script>\n</head>`);
}

const slug = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const ogExists = new Map(); // url -> { at, ok }
async function ogImage(tipo, name) {
  const url = `${SITE}/assets/og/${tipo}-${slug(name)}.jpg`;
  const c = ogExists.get(url);
  if (c && Date.now() - c.at < HTML_TTL_MS) return c.ok ? url : null;
  let ok = false;
  try { ok = (await fetch(url, { method: "HEAD" })).ok; } catch (err) { ok = false; }
  ogExists.set(url, { at: Date.now(), ok });
  return ok ? `${url}?v=${OG_VERSION}` : null;
}
// Sube este número cuando se cambien las imágenes de assets/og: WhatsApp y
// Facebook guardan la miniatura por URL y si no cambia siguen con la vieja.
const OG_VERSION = 8;
// Accesos "preocupación de piel" del inicio (CONFIG.SKIN_CONCERNS en app.js).
const PREOCUPACIONES = {
  acne: ["Acné y granitos", "Skincare coreano para piel con acné: ácido salicílico, árbol de té y centella. Envíos a todo México."],
  manchas: ["Manchas y opacidad", "Vitamina C, niacinamida y más para un tono parejo y luminoso. Envíos a todo México."],
  madura: ["Piel madura", "Péptidos, colágeno y retinol para líneas y firmeza. Envíos a todo México."],
  poros: ["Poros dilatados", "Productos para poros y brillo: BHA, niacinamida y arcillas. Envíos a todo México."],
  hidratacion: ["Hidratación profunda", "Ácido hialurónico, ceramidas y mucina de caracol para piel reseca. Envíos a todo México."],
};
const fam = (n) => String(n || "").replace(/\s*\(.*\)$/, "").toLowerCase();

/* País de la MARCA (el que más se repite en sus productos), igual que
   brandCountry() en app.js -- "?pais=" agrupa por marca, no por dónde se
   fabricó cada producto. */
const US_BRANDS = ["Bath & Body Works", "Juicy Couture", "True Religion", "e.l.f.", "elf", "rhode", "Victoria's Secret", "Victoria Secret", "DAISE", "Gisou", "Patrick Ta", "Huda Beauty", "Rare Beauty", "Target", "Real Techniques", "Good Molecules", "Starface", "BYOMA", "Unlockt Brands", "Pixi", "Morphe", "Dermasil", "Summer Fridays", "Sol de Janeiro", "Fenty Beauty", "Hourglass", "NARS", "KIKO Milano", "YSL Beauty", "NYX", "ONE/SIZE"];
const COUNTRY_BRAND_OVERRIDES = { Shiseido: "Japón", "SK-II": "Japón", "Ishizawa-Lab": "Japón", ...Object.fromEntries(US_BRANDS.map((m) => [m, "Estados Unidos"])) };
function brandCountryMap(rows) {
  const votes = new Map();
  rows.forEach((r) => {
    if (!r.Marca || !r["País"]) return;
    const v = votes.get(r.Marca) || new Map();
    v.set(r["País"], (v.get(r["País"]) || 0) + 1);
    votes.set(r.Marca, v);
  });
  const map = new Map();
  votes.forEach((v, m) => map.set(m, [...v.entries()].sort((a, b) => b[1] - a[1])[0][0]));
  Object.entries(COUNTRY_BRAND_OVERRIDES).forEach(([m, c]) => map.set(m, c));
  return map;
}

/* Título, descripción e imagen de un listado (marca, categoría, país...). */
async function listingMeta(q) {
  const norm = (s) => String(s || "").trim().toLowerCase();
  const fields = [["marca", "Marca"], ["categoria", "Categoria"], ["pais", "País"]];
  const hit = fields.find(([k]) => q[k]);
  if (hit) {
    const [tipo, col] = hit;
    let rows = [];
    try {
      const all = (await loadCatalog()).rows;
      if (tipo === "pais") {
        const bc = brandCountryMap(all);
        rows = all.filter((r) => r.Nombre && norm(bc.get(r.Marca) || "Corea del Sur") === norm(q.pais)).map((r) => ({ ...r, "País": bc.get(r.Marca) || "Corea del Sur" }));
      } else {
        rows = all.filter((r) => r.Nombre && norm(r[col]) === norm(q[tipo]));
      }
    } catch (err) { console.error("product-page: catálogo", err); }
    if (!rows.length) return null;
    const name = rows[0][col];
    const pieces = rows.filter((r) => r.Presentacion === "Pieza individual");
    const n = new Set((pieces.length ? pieces : rows).map((r) => fam(r.Nombre))).size;
    const min = Math.min(...(pieces.length ? pieces : rows).map((r) => price(r.Precio)).filter((v) => v > 0));
    const desde = isFinite(min) ? ` desde $${min.toLocaleString("es-MX")} MXN` : "";
    const title = tipo === "marca" ? `${name} en México — Alpacca` : tipo === "categoria" ? `${name} coreano y asiático — Alpacca` : `Marcas de ${name} — Alpacca`;
    const desc = `${n} producto${n === 1 ? "" : "s"} ${tipo === "pais" ? "de marcas de" : "de"} ${name}${desde}. Pieza individual o caja, compra en línea y envíos a todo México.`;
    const sample = rows.find((r) => r.Imagen && String(r.Disponible || "SI").toUpperCase() !== "NO") || rows.find((r) => r.Imagen);
    const image = (await ogImage(tipo, name)) || (sample ? absUrl(sample.Imagen) : null);
    return { title, desc, image, url: `${SITE}/?${tipo}=${encodeURIComponent(name)}`, ogSize: Boolean(image && image.includes("/assets/og/")) };
  }
  if (q.ver === "stock") {
    const image = await ogImage("ver", "stock");
    if (/^skincare$/i.test(q.filtro || "")) return { title: "Skincare en stock en México — Alpacca", desc: "Skincare que ya está en México: se envía sin pedido mínimo.", url: `${SITE}/?ver=stock&filtro=skincare`, image, ogSize: Boolean(image) };
    return { title: "Stock en México, entrega inmediata — Alpacca", desc: "Productos que ya están en México: se envían de inmediato, sin pedido mínimo.", url: `${SITE}/?ver=stock`, image, ogSize: Boolean(image) };
  }
  if (q.ver === "catalogo") {
    const image = await ogImage("ver", "catalogo");
    return { title: "Catálogo completo — Alpacca", desc: "Todo el skincare y maquillaje coreano y asiático: pieza individual o caja, envíos a todo México.", url: `${SITE}/?ver=catalogo`, image, ogSize: Boolean(image) };
  }
  if (q.ver === "tipo-de-piel") {
    const image = await ogImage("ver", "tipo-de-piel");
    return { title: "¿Cuál es tu tipo de piel? Test gratis — Alpacca", desc: "Contesta 5 preguntas y te armamos tu rutina coreana paso a paso, con productos para tu tipo de piel.", url: `${SITE}/?ver=tipo-de-piel`, image, ogSize: Boolean(image) };
  }
  if (q.ver === "como-comprar") {
    const image = await ogImage("ver", "como-comprar");
    return { title: "Cómo comprar en Alpacca · Video de 1 minuto", desc: "Skincare coreano por mayoreo para emprendedoras, directo de nuestra bodega en Corea: busca, agrega al carrito, paga y recíbelo en tu casa.", url: `${SITE}/?ver=como-comprar`, image, ogSize: Boolean(image) };
  }
  if (q.ver === "como-comprar-stock") {
    const image = await ogImage("ver", "como-comprar-stock");
    return { title: "Cómo pedir lo que ya está en México · Video de 1 minuto", desc: "Stock en México paso a paso: elige tu producto, pon tu dirección, paga, sube tu comprobante y recibe tu guía.", url: `${SITE}/?ver=como-comprar-stock`, image, ogSize: Boolean(image) };
  }
  if (q.ver === "kits") {
    const image = await ogImage("ver", "kits");
    return { title: "Kit Emprende · Skincare y maquillaje coreano para surtir tu negocio · Alpacca", desc: "Kits armados con lo más vendido de Corea y México, en tres presupuestos. Ve cuánto te sale cada pieza con envío y en cuánto venderla.", url: `${SITE}/?ver=kits`, image, ogSize: Boolean(image) };
  }
  if (q.ver === "personal-shopper") {
    const image = await ogImage("ver", "personal-shopper");
    return { title: "Personal shopper en EE.UU. · Alpacca", desc: "Compras en línea (tú armas tu carrito y yo lo compro) o compras en vivo en tiendas de EE.UU. por videollamada. Todo cruzado a México.", url: `${SITE}/?ver=personal-shopper`, image, ogSize: Boolean(image) };
  }
  if (["personal-shopper-en-usa", "personalshopperenusa", "compras-en-vivo"].includes(q.ver)) {
    const image = await ogImage("ver", "compras-en-vivo");
    return { title: "Personal shopper en USA · Compras en vivo · Alpacca", desc: "Yo voy a la tienda y tú eliges en vivo por videollamada: Guess, Louis Vuitton, Gucci, BaByliss y más, a precio americano y cruzado a México.", url: `${SITE}/?ver=personal-shopper-en-usa`, image, ogSize: Boolean(image) };
  }
  if (q.ver === "shopwithmae" || q.ver === "direccion-americana") {
    const image = await ogImage("ver", "shopwithmae");
    return { title: "Dirección americana · Alpacca", desc: "Compra en tiendas de EE.UU. (Sephora, Ulta, Amazon...) con tu dirección americana y recíbelo en México.", url: `${SITE}/?ver=direccion-americana`, image, ogSize: Boolean(image) };
  }
  if (q.ver === "favoritos") {
    const image = await ogImage("ver", "favoritos");
    return { title: "Mis favoritos — Alpacca", desc: "Guarda los productos que te encantan y pídelos cuando quieras. Envíos a todo México.", url: `${SITE}/?ver=favoritos`, image, ogSize: Boolean(image) };
  }
  if (q.ver === "mis-pedidos") {
    const image = await ogImage("ver", "mis-pedidos");
    return { title: "Mis pedidos — Alpacca", desc: "Revisa tus pedidos y en qué paso van, desde tu cuenta de Alpacca.", url: `${SITE}/?ver=mis-pedidos`, image, ogSize: Boolean(image) };
  }
  if (q.preocupacion && PREOCUPACIONES[q.preocupacion]) {
    const [label, desc] = PREOCUPACIONES[q.preocupacion];
    const image = await ogImage("preocupacion", q.preocupacion);
    return { title: `${label}: skincare coreano — Alpacca`, desc, url: `${SITE}/?preocupacion=${encodeURIComponent(q.preocupacion)}`, image, ogSize: Boolean(image) };
  }
  if (q.q) {
    const image = await ogImage("ver", "busqueda");
    return { title: `"${String(q.q).slice(0, 60)}" — Alpacca`, desc: `Resultados de "${String(q.q).slice(0, 60)}" en Alpacca: skincare coreano, asiático y americano con envíos a todo México.`, url: `${SITE}/?q=${encodeURIComponent(q.q)}`, image, ogSize: Boolean(image) };
  }
  return null;
}

function listingHtml(html, m) {
  let out = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(m.title)}</title>`);
  out = setMeta(out, "name", "description", m.desc);
  out = setMeta(out, "property", "og:title", m.title);
  out = setMeta(out, "property", "og:description", m.desc);
  out = setMeta(out, "property", "og:url", m.url);
  out = setMeta(out, "name", "twitter:title", m.title);
  out = setMeta(out, "name", "twitter:description", m.desc);
  if (m.image) {
    out = setMeta(out, "property", "og:image", m.image);
    out = setMeta(out, "name", "twitter:image", m.image);
    if (!m.ogSize) out = out.replace(/<meta property="og:image:(width|height)" content="[^"]*">\n?/g, "");
  }
  return out.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${esc(m.url)}">`);
}

const HTML_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Netlify-CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
  "Netlify-Vary": "query=p|sku|marca|categoria|pais|ver|q",
};

exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  if (!q.p && !q.sku) {
    // Link de un listado (marca, categoría, país, stock...).
    const qs = new URLSearchParams(q).toString();
    let html;
    try {
      html = await loadIndexHtml();
    } catch (err) {
      console.error("product-page: no se pudo leer index.html", err);
      return { statusCode: 302, headers: { Location: `/index.html${qs ? `?${qs}` : ""}` }, body: "" };
    }
    const m = await listingMeta(q);
    return { statusCode: 200, headers: HTML_HEADERS, body: m ? listingHtml(html, m) : html };
  }
  const raw = String(q.sku || q.p || "").trim();
  const sku = raw.endsWith(STOCK_SUFFIX) ? raw.slice(0, -STOCK_SUFFIX.length) : raw;

  let row = null;
  try {
    const { rows } = await loadCatalog();
    row = rows.find((r) => r.SKU === sku && r.Nombre) || null;
  } catch (err) {
    console.error("product-page: no se pudo leer el catálogo", err);
  }
  if (!row) {
    // Producto que solo está en "Stock en México" (SKU STOCK-...).
    try {
      const { rows } = await loadStock();
      row = rows.find((r) => r.SKU === sku && r.Nombre) || null;
    } catch (err) {
      console.error("product-page: no se pudo leer el stock", err);
    }
  }

  if (q.format === "json") {
    return {
      statusCode: row ? 200 : 404,
      headers: {
        "Content-Type": "application/json",
        "Netlify-CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
        "Netlify-Vary": "query=sku|format",
      },
      body: JSON.stringify(row ? { descripcion: row.Descripcion || "", tipoPiel: row.TipoPiel || "", pais: row["País"] || "" } : {}),
    };
  }

  let html;
  try {
    html = await loadIndexHtml();
  } catch (err) {
    console.error("product-page: no se pudo leer index.html", err);
    return { statusCode: 302, headers: { Location: "/" }, body: "" };
  }
  const body = row ? productHtml(html, row, sku) : html.replace("</head>", '<meta name="robots" content="noindex">\n</head>');
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Netlify-CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
      "Netlify-Vary": "query=p|sku",
    },
    body,
  };
};
