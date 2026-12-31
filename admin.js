  const KEY_STORAGE = "alpacca_admin_key";
  let adminKey = "";

  const loginBox = document.getElementById("login-box");
  const toolbar = document.getElementById("toolbar");
  const ordersEl = document.getElementById("orders");
  const statusEl = document.getElementById("status");
  const emptyEl = document.getElementById("empty");
  const historyEl = document.getElementById("history");
  const historyTitleEl = document.getElementById("history-title");
  const historyEmptyEl = document.getElementById("history-empty");
  const filtersEl = document.getElementById("filters");
  const filterSearchEl = document.getElementById("filter-search");
  const filterCountEl = document.getElementById("filter-count");
  const statusTabsEl = document.getElementById("status-tabs");
  const timeTabsEl = document.getElementById("time-tabs");
  const bucketTabsEl = document.getElementById("bucket-tabs");

  let allOrders = [];
  let filteredOrders = [];
  let currentStatus = "";
  let currentRange = "all";
  // Lo que hay escrito en el buscador (ya en minúsculas), para resaltar en
  // amarillo el producto que coincide dentro de cada pedido -- si no, con
  // pedidos de muchos artículos es difícil ver cuál fue el que hizo match.
  let currentSearchTerm = "";
  // Tarjetas que la usuaria abrió (historial) o cerró (por confirmar), para
  // que no se reacomoden solas cada vez que se vuelve a pintar la lista.
  const openCards = new Set();
  const closedPendingCards = new Set();

  // SKU -> { marca, precio (de transferencia) }, para pedidos guardados
  // ANTES de que el sitio empezara a guardar esos datos en cada artículo
  // (ver app.js cartItemsForOrder). Se arma leyendo el mismo catálogo (y
  // la hoja de Stock) que usa la tienda -- si un SKU ya no existe en
  // ninguna de las dos, ese artículo se queda con lo que ya traía guardado
  // (o sin marca / con el precio que se cobró, en el peor caso). Nota: es
  // el precio ACTUAL del catálogo, así que en pedidos muy viejos donde ya
  // cambiaste el precio puede no coincidir exacto con el de ese día.
  const CATALOG_CSV_URL_FOR_MARCA = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=114583060&single=true&output=csv";
  const STOCK_CSV_URL_FOR_MARCA = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=2144351337&single=true&output=csv";
  let skuToInfo = new Map();

  // Mismo CSV "Config" (clave | valor) que usa app.js para calcular el
  // "Precio Tarjeta" del catálogo -- aquí se lee el mismo % para
  // autocompletar el campo "Precio tarjeta" del formulario de "Agregar
  // producto en Stock" en cuanto se escribe el precio de transferencia.
  const CONFIG_CSV_URL_FOR_CARD_PCT = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=442348645&single=true&output=csv";
  const CARD_PCT_KEY_ALIASES = ["descuentoportransferencia", "descuentotransferencia", "descuentoportransferenciaporciento"];
  let cardSurchargePct = null;
  // Tipo de cambio, comisión y arancel de Config: para estimar el costo y
  // la ganancia de cada pedido, y el precio al editar el catálogo.
  // costRate: "Dólar que pagas a ABW" (Config). Si está, la ganancia usa
  // ese dólar para el costo; exchangeRate es el que ven las clientas.
  const pricingConfig = { exchangeRate: 0, costRate: 0, comisionPct: 0, arancelPct: 0 };
  // true en cuanto la usuaria escribe algo ELLA MISMA en "Precio tarjeta"
  // -- a partir de ahí se deja de autocompletar ese campo, para no pisar
  // un precio que decidió poner a mano. Se resetea al abrir/limpiar el
  // formulario (ver toggleAddStockForm/resetStockForm más abajo).
  let tarjetaManuallyEdited = false;

  async function loadCardSurchargePct() {
    try {
      const res = await fetch(CONFIG_CSV_URL_FOR_CARD_PCT, { cache: "no-store" });
      if (!res.ok) return;
      const rows = parseCSVForMarca(await res.text());
      for (const r of rows) {
        const key = (r[0] || "").toString().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
        const num = parseFloat((r[1] || "").replace(/[^0-9.,-]/g, "").replace(",", "."));
        if (Number.isNaN(num)) continue;
        if (CARD_PCT_KEY_ALIASES.includes(key)) cardSurchargePct = num;
        if (["tipodecambio", "tipocambio", "exchangerate", "dolar", "usdmxn"].includes(key)) pricingConfig.exchangeRate = num;
        if (key.startsWith("comisionkbeauty")) pricingConfig.comisionPct = num;
        if (key.startsWith("arancel")) pricingConfig.arancelPct = num;
        if (key === "dolarquepagasaabw") pricingConfig.costRate = num;
      }
      refrescarInicio();
      // Para que las tarjetas de pedido ya muestren la ganancia.
      if (allOrders.length && currentView !== "pedidos" && currentView !== "corea") applyFilters();
    } catch (err) {
      // Sin esto, el campo "Precio tarjeta" simplemente se sigue llenando
      // a mano como antes -- no rompe nada.
    }
  }

  function autoFillPrecioTarjeta() {
    if (tarjetaManuallyEdited || cardSurchargePct == null) return;
    const precioEl = document.getElementById("stock-precio");
    const tarjetaEl = document.getElementById("stock-precio-tarjeta");
    const precio = Number(precioEl.value);
    if (!precio || precio <= 0) { tarjetaEl.value = ""; return; }
    tarjetaEl.value = Math.ceil(precio * (1 + cardSurchargePct / 100));
  }

  function resetTarjetaAutoFill() {
    tarjetaManuallyEdited = false;
  }

  // Lista para el autocompletado de "+ Agregar producto" (ver
  // editItemRowHTML / initProductAutocomplete más abajo) -- se arma con
  // los mismos dos CSV de arriba, sin pedir nada extra por separado.
  let productSearchList = [];
  // Renglones del catálogo principal (para la sección Catálogo).
  let catalogRows = [];

  /* "1,234.50" -> "1234.50" y "56,32" -> "56.32" (igual que app.js). */
  function normalizeMoneyText(raw) {
    const cleaned = String(raw || "").replace(/[^0-9.,]/g, "");
    const lastDot = cleaned.lastIndexOf(".");
    const lastComma = cleaned.lastIndexOf(",");
    if (lastDot === -1 && lastComma === -1) return cleaned;
    if (lastComma > lastDot) return cleaned.replace(/\./g, "").replace(",", ".");
    return cleaned.replace(/,/g, "");
  }

  function normalizeForSearch(s) {
    return (s || "").toString().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  /* Calle para la guía: las paqueterías rechazan calles largas o con el
     número adentro ("fraccionamiento X, circuito Y #209"). Si no pusieron
     número exterior, se saca de la calle; si la calle es larga y trae
     comas, se queda la última parte (la calle de verdad). Máx. 35 letras. */
  function calleParaGuia(calle, ext) {
    let street = String(calle || "").replace(/\s+/g, " ").trim();
    let num = String(ext || "").trim();
    if (!num) {
      const m = street.match(/(?:#|\bn[uú]m(?:ero)?\.?|\bno\.?)\s*(\d+[a-z]?)\b/i) || street.match(/\s(\d+[a-z]?)\s*$/i);
      if (m) { num = m[1]; street = street.replace(m[0], " ").replace(/\s+/g, " ").replace(/[\s,]+$/, "").trim(); }
    }
    if (street.length > 35 && street.includes(",")) {
      const partes = street.split(",").map((x) => x.trim()).filter(Boolean);
      street = partes[partes.length - 1] || street;
    }
    return { street: street.slice(0, 35), exteriorNumber: num.slice(0, 10) || "S/N" };
  }

  /* ---------- "Ordenar por" de cada sección (Por enviar, Dirección
     americana, Personal shopper, Preventa, Inventario). Lo que elige Mae se
     recuerda por sección en este celular. ---------- */
  // El Sephora Sale ya terminó: la sección no sale en el admin (menú, Inicio,
  // aviso en Pedidos, Por enviar ni búsqueda). Los datos se quedan guardados;
  // para volver a usarla, pon esto en true.
  const PREVENTA_ACTIVA = false;
  // Cajas de Mae (medidas por fuera, en cm) para cotizar y hacer guías con
  // medidas reales; si no, la paquetería cotiza con una caja de 2x2x2 cm.
  const CAJAS = [
    { id: "grande", nombre: "📦 Caja grande USPS · 32×31×22 cm · 5 kg", largo: 32, ancho: 31, alto: 22, kg: 5 },
  ];
  const CAJA_DEF = "grande";
  // Menú "cm / pulgadas" para las medidas de una caja: en pulgadas se muestran
  // otros campos y los de cm (los que se guardan) se llenan solos.
  const unidadSelHTML = () => `<label class="unidad-l">Medidas en<select data-unidad aria-label="Unidad de las medidas"><option value="cm">cm</option><option value="in">pulgadas</option></select></label>`;
  const UNIDAD_DIMS = '[data-f="alto"],[data-f="ancho"],[data-f="largo"],[data-g="alto"],[data-g="ancho"],[data-g="largo"],[data-pe="alto"],[data-pe="ancho"],[data-pe="largo"]';
  // "12-1/4", "12 1/4", "12.25", "8,5" o "3/4" -> número de pulgadas.
  function pulgadasNum(t) {
    const x = String(t || "").trim().replace(/["”″]|in\b|pulg\w*/gi, "").trim();
    let m = x.match(/^(\d+(?:[.,]\d+)?)\s*(?:[-\s]\s*(\d+)\s*\/\s*(\d+))?$/);
    if (m) return Number(m[1].replace(",", ".")) + (m[2] && Number(m[3]) ? Number(m[2]) / Number(m[3]) : 0);
    m = x.match(/^(\d+)\s*\/\s*(\d+)$/);
    return m && Number(m[2]) ? Number(m[1]) / Number(m[2]) : NaN;
  }
  function unidadAplicar(sel) {
    const box = sel.closest(".grid, .pe-row, .pack-envio, details, form") || sel.parentElement.parentElement;
    const enIn = sel.value === "in";
    box.querySelectorAll(UNIDAD_DIMS).forEach((cm) => {
      const lab = cm.closest("label");
      let pul = cm.parentElement.querySelector("[data-pulgadas]");
      if (lab) lab.childNodes.forEach((n) => { if (n.nodeType === 3) n.textContent = n.textContent.replace(/\((cm|in)\)/, enIn ? "(in)" : "(cm)"); });
      if (enIn) {
        if (!pul) {
          pul = document.createElement("input");
          pul.type = "text"; pul.inputMode = "decimal"; pul.dataset.pulgadas = "1";
          pul.placeholder = "pulgadas";
          const n = parseFloat(cm.value); if (n > 0) pul.value = String(Math.round((n / 2.54) * 100) / 100);
          const hint = document.createElement("span"); hint.className = "meta"; hint.dataset.pulgadasHint = "1"; hint.style.display = "block";
          const sync = () => {
            const t = String(pul.value).trim();
            const v = pulgadasNum(t);
            cm.value = v > 0 ? String(Math.ceil(v * 2.54 * 10) / 10) : "";
            hint.textContent = v > 0 ? `= ${cm.value} cm` : "";
            cm.dispatchEvent(new Event("input", { bubbles: true }));
          };
          pul.addEventListener("input", sync);
          cm.insertAdjacentElement("afterend", pul); pul.insertAdjacentElement("afterend", hint);
          if (pul.value) sync();
        }
        cm.style.display = "none";
      } else {
        if (pul) pul.remove();
        const h = cm.parentElement.querySelector("[data-pulgadas-hint]"); if (h) h.remove();
        cm.style.display = "";
      }
    });
  }
  document.addEventListener("change", (e) => { const sel = e.target.closest && e.target.closest("select[data-unidad]"); if (sel) unidadAplicar(sel); });
  // Si Mae cambia a mano una medida, la caja pasa a "Otras medidas".
  document.addEventListener("input", (e) => {
    const box = e.target.closest && e.target.closest("[data-caja-box]");
    if (!box || !e.target.matches("[data-caja-dims] input") || !e.isTrusted) return;
    const sel = box.querySelector('select[data-g="caja"]'); if (sel && sel.value !== "otra") sel.value = "otra";
  });
  document.addEventListener("change", (e) => {
    const sel = e.target.closest && e.target.closest('select[data-g="caja"], select[data-guide-caja]');
    if (!sel) return;
    const box = sel.closest("[data-caja-box]");
    if (box) {
      const op = sel.selectedOptions[0];
      const dims = box.querySelector("[data-caja-dims]");
      dims.style.display = sel.value === "" ? "none" : "";
      const uni = dims.querySelector("select[data-unidad]");
      if (uni && uni.value !== "cm") { uni.value = "cm"; unidadAplicar(uni); }
      if (op && op.dataset.l) { [["largo", "l"], ["ancho", "a"], ["alto", "h"]].forEach(([k, a]) => { dims.querySelector(`[data-g="${k}"]`).value = String(Math.round(Number(op.dataset[a]) * 10) / 10); }); }
      else if (sel.value === "otra") { dims.querySelectorAll('[data-g="largo"],[data-g="ancho"],[data-g="alto"]').forEach((i) => { i.value = ""; }); const f = dims.querySelector('[data-g="largo"]'); if (f) f.focus(); }
      if (sel.value === "reg" && op.dataset.kg) { const peso = (sel.closest("[data-swm-id]") || document).querySelector('[data-g="peso"]'); if (peso) peso.value = String(Math.max(1, Math.ceil(Number(op.dataset.kg)))); return; }
    }
    const kg = cajaKg(sel.value); if (!kg) return;
    const peso = sel.dataset.guideCaja ? document.querySelector(`[data-guide-weight="${CSS.escape(sel.dataset.guideCaja)}"]`) : (sel.closest("[data-swm-id]") || document).querySelector('[data-g="peso"]');
    if (peso && !(parseFloat(peso.value) > kg)) peso.value = String(kg);
  }, true);
  // Peso volumétrico (largo × ancho × alto ÷ 5000) debajo de las medidas, al
  // momento: se calcula solo en cuanto están las 3 medidas, y dice si la
  // paquetería cobrará eso o el peso de la báscula.
  const VOL_GRID = '[data-caja-dims], .grid';
  const VOL_PESO = '[data-g="peso"],[data-g="kg"],[data-f="kg"],[data-guide-weight]';
  function volActualizar(grid) {
    if (!grid || !grid.querySelector('[data-g="largo"],[data-f="largo"]')) return;
    const num = (sel) => { const i = grid.querySelector(sel); return i ? parseFloat(String(i.value || "").replace(",", ".")) : NaN; };
    const l = num('[data-g="largo"],[data-f="largo"]'), a = num('[data-g="ancho"],[data-f="ancho"]'), h = num('[data-g="alto"],[data-f="alto"]');
    let out = grid.nextElementSibling && grid.nextElementSibling.matches("[data-vol-kg]") ? grid.nextElementSibling : null;
    const oculto = grid.style.display === "none";
    if (!(l > 0 && a > 0 && h > 0) || oculto) { if (out) out.textContent = ""; return; }
    if (!out) { out = document.createElement("div"); out.className = "meta"; out.dataset.volKg = "1"; out.style.cssText = "margin:2px 0 6px;"; grid.insertAdjacentElement("afterend", out); }
    const vol = Math.round((l * a * h) / 5000 * 10) / 10;
    const card = grid.closest("[data-swm-id], details, form, .card, .order-card") || grid.parentElement;
    const pesoInp = (grid.querySelector(VOL_PESO) || (card && card.querySelector(VOL_PESO)));
    const peso = pesoInp ? parseFloat(String(pesoInp.value || "").replace(",", ".")) : NaN;
    let cobra = "";
    if (peso > 0) cobra = vol > peso ? ` · <b style="color:#8a5a00;">pesa más por tamaño: la paquetería cobra ${vol} kg</b> (báscula ${peso} kg)` : ` · se cobra con la báscula (${peso} kg)`;
    out.innerHTML = `⚖️ Peso volumétrico: <b>${vol} kg</b> <span style="opacity:.75;">(${l}×${a}×${h} ÷ 5000)</span>${cobra}`;
  }
  const volDeCampo = (el) => {
    if (el.matches(UNIDAD_DIMS)) return volActualizar(el.closest(VOL_GRID));
    if (el.matches(VOL_PESO)) {
      const card = el.closest("[data-swm-id], details, form, .card, .order-card") || el.parentElement;
      if (card) card.querySelectorAll(VOL_GRID).forEach(volActualizar);
    }
  };
  document.addEventListener("input", (e) => { if (e.target.matches) volDeCampo(e.target); });
  document.addEventListener("change", (e) => { if (!e.target.closest) return; const sel = e.target.closest('select[data-g="caja"]'); if (sel) setTimeout(() => sel.closest("[data-caja-box]").querySelectorAll("[data-caja-dims]").forEach(volActualizar), 0); });
  // Formularios que se dibujan ya con medidas (ej. la caja grande): lo calcula al aparecer.
  let volPend = false;
  new MutationObserver(() => {
    if (volPend) return; volPend = true;
    requestAnimationFrame(() => { volPend = false; document.querySelectorAll("[data-caja-dims], .grid").forEach((g) => { if (g.querySelector('[data-g="largo"],[data-f="largo"]') && !(g.nextElementSibling && g.nextElementSibling.matches("[data-vol-kg]"))) volActualizar(g); }); });
  }).observe(document.body, { childList: true, subtree: true });
  const cajaDims = (id) => { const c = CAJAS.find((x) => x.id === id); return c ? { largo: c.largo, ancho: c.ancho, alto: c.alto } : null; };
  const cajaKg = (id) => (CAJAS.find((x) => x.id === id) || {}).kg || 0;
  const cajaVolKg = (id) => { const d = cajaDims(id); return d ? Math.round((d.largo * d.ancho * d.alto) / 5000 * 10) / 10 : 0; };
  // Caja de la guía: la medida al cruzar (si hay), las plantillas, otras
  // medidas o sin medidas. Las medidas quedan en recuadros que se pueden editar.
  function cajaElegirHTML(reg) {
    const def = reg ? "reg" : CAJA_DEF;
    const d = reg || cajaDims(def) || {};
    const r1 = (n) => Math.round(Number(n) * 10) / 10;
    const opt = (v, l, x) => `<option value="${v}"${v === def ? " selected" : ""}${x ? ` data-l="${x.largo}" data-a="${x.ancho}" data-h="${x.alto}" data-kg="${x.kg || ""}"` : ""}>${l}</option>`;
    return `<div data-caja-box style="margin:4px 0 8px;">
      <label style="max-width:100%;">Caja<select data-g="caja" aria-label="Caja" style="display:block;width:100%;padding:9px 10px;border-radius:8px;border:1px solid #ddd;font-size:14px;background:#fff;margin-top:4px;">
        ${reg ? opt("reg", `📏 La que registré al cruzar (${escapeHtml(reg.folio)}) · ${r1(reg.largo)}×${r1(reg.ancho)}×${r1(reg.alto)} cm${reg.kg ? ` · ${reg.kg} kg` : ""}`, reg) : ""}
        ${CAJAS.map((c) => opt(c.id, c.nombre, c)).join("")}
        ${opt("otra", "✏️ Otras medidas (las escribo yo)")}
        ${opt("", "Sin medidas")}
      </select></label>
      <div class="grid" data-caja-dims style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr));margin-top:6px;${def === "" ? "display:none;" : ""}">
        ${unidadSelHTML()}
        <label>Largo (cm)<input data-g="largo" type="text" inputmode="decimal" value="${d.largo ? r1(d.largo) : ""}"></label>
        <label>Ancho (cm)<input data-g="ancho" type="text" inputmode="decimal" value="${d.ancho ? r1(d.ancho) : ""}"></label>
        <label>Alto (cm)<input data-g="alto" type="text" inputmode="decimal" value="${d.alto ? r1(d.alto) : ""}"></label>
      </div>
    </div>`;
  }
  // Medidas escritas en los recuadros (cm); null si falta alguna o es "Sin medidas".
  function cajaDimsDe(card) {
    const sel = card.querySelector('select[data-g="caja"]');
    if (!sel || sel.value === "") return null;
    const v = (k) => parseFloat(String((card.querySelector(`[data-g="${k}"]`) || {}).value || "").replace(",", "."));
    const d = { largo: v("largo"), ancho: v("ancho"), alto: v("alto") };
    return d.largo > 0 && d.ancho > 0 && d.alto > 0 ? d : null;
  }
  const cajaSelectHTML = (attr) => `<select ${attr} aria-label="Caja" style="padding:9px 10px;border-radius:8px;border:1px solid #ddd;font-size:14px;background:#fff;max-width:100%;">${CAJAS.map((c) => `<option value="${c.id}"${c.id === CAJA_DEF ? " selected" : ""}>${c.nombre}</option>`).join("")}<option value="">Otra caja (sin medidas)</option></select>`;
  const ordenElegido = {};
  function ordenDe(sec, opciones, def) {
    if (!(sec in ordenElegido)) {
      let v = def;
      try { v = localStorage.getItem(`alpacca_orden_${sec}`) || def; } catch (e) {}
      ordenElegido[sec] = v;
    }
    if (!(ordenElegido[sec] in opciones)) ordenElegido[sec] = def;
    return ordenElegido[sec];
  }
  function ordenSelectHTML(sec, opciones, def) {
    const v = ordenDe(sec, opciones, def);
    return `<label style="display:flex;align-items:center;gap:6px;font-size:13px;color:#5f5866;flex:none;">Ordenar:
      <select data-orden="${sec}" aria-label="Ordenar por" style="padding:9px 10px;border-radius:8px;border:1px solid #ddd;font-size:14px;background:#fff;max-width:240px;">
        ${Object.entries(opciones).map(([k, [l]]) => `<option value="${k}"${k === v ? " selected" : ""}>${l}</option>`).join("")}
      </select></label>`;
  }
  function ordenarCon(sec, list, opciones, def) {
    const cmp = opciones[ordenDe(sec, opciones, def)][1];
    return cmp ? [...list].sort(cmp) : list;
  }
  /* Opciones comunes para registros con fecha, monto, piezas y nombre. */
  function ordenOpciones(get) {
    const f = (x) => String(get.fecha(x) || "");
    const fMin = (x) => String((get.fechaMin || get.fecha)(x) || "");
    return {
      reciente: ["🆕 Más reciente primero", (a, b) => f(b).localeCompare(f(a))],
      antiguo: ["📅 Más antiguo primero", (a, b) => fMin(a).localeCompare(fMin(b))],
      grande: [get.grandeTxt || "💰 Más grande primero", (a, b) => (get.total(b) - get.total(a)) || ((get.kg ? get.kg(b) - get.kg(a) : 0)) || f(b).localeCompare(f(a))],
      chico: [get.chicoTxt || "🪙 Más chico primero", (a, b) => (get.total(a) - get.total(b)) || ((get.kg ? get.kg(a) - get.kg(b) : 0)) || f(b).localeCompare(f(a))],
      piezas: [get.piezasTxt || "📦 Más piezas primero", (a, b) => (get.piezas(b) - get.piezas(a)) || f(b).localeCompare(f(a))],
      pocas: [get.pocasTxt || "🤏 Más pequeño → más extenso (piezas)", (a, b) => (get.piezas(a) - get.piezas(b)) || fMin(a).localeCompare(fMin(b))],
      nombre: ["🔤 Clienta (A → Z)", (a, b) => normalizeForSearch(get.nombre(a)).localeCompare(normalizeForSearch(get.nombre(b)), "es") || f(b).localeCompare(f(a))],
    };
  }
  const ordenRender = {}; // sección -> cómo volver a pintarla
  document.addEventListener("change", (e) => {
    const sel = e.target && e.target.closest ? e.target.closest("select[data-orden]") : null;
    if (!sel) return;
    const sec = sel.dataset.orden;
    ordenElegido[sec] = sel.value;
    try { localStorage.setItem(`alpacca_orden_${sec}`, sel.value); } catch (err) {}
    if (ordenRender[sec]) ordenRender[sec]();
  });

  function parseCSVForMarca(text) {
    const rows = [];
    let row = [], field = "", inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
        else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else if (c === "\r") { /* ignorar */ }
      else field += c;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows.filter((r) => r.some((f) => f.trim() !== ""));
  }

  function addSkuInfoFromCSV(text, { isStock = false } = {}) {
    const rows = parseCSVForMarca(text);
    if (!rows.length) return;
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const iSku = headers.findIndex((h) => ["sku", "codigo", "código"].includes(h));
    const iMarca = headers.findIndex((h) => ["marca", "brand", "marca (opcional)"].includes(h));
    const iPrecio = headers.findIndex((h) => ["precio", "precio mxn", "price"].includes(h));
    const iPeso = headers.findIndex((h) => ["peso", "peso (kg)", "peso kg", "peso kg (opcional)"].includes(h));
    const iNombre = headers.findIndex((h) => ["nombre", "producto", "nombre (solo si es producto nuevo)"].includes(h));
    const iUsd = headers.indexOf("precio usd");
    const iCostoMxn = headers.indexOf("costo mxn");
    const iTarjeta = headers.indexOf("precio tarjeta");
    const iDisp = headers.indexOf("disponible");
    const iImg = headers.indexOf("imagen");
    const iImgAny = iImg >= 0 ? iImg : headers.findIndex((h) => h.startsWith("imagen (opcional"));
    const iPres = headers.indexOf("presentacion");
    if (iSku < 0) return;
    rows.slice(1).forEach((r) => {
      const sku = (r[iSku] || "").trim();
      if (!sku) return;
      const marca = iMarca >= 0 ? (r[iMarca] || "").trim() : "";
      const precioRaw = iPrecio >= 0 ? (r[iPrecio] || "").replace(/[^0-9.,]/g, "").replace(",", ".") : "";
      const precio = parseFloat(precioRaw) || 0;
      const pesoRaw = iPeso >= 0 ? (r[iPeso] || "").replace(/[^0-9.,]/g, "").replace(",", ".") : "";
      const peso = parseFloat(pesoRaw) || 0;
      const prev = skuToInfo.get(sku) || {};
      const num = (i) => (i >= 0 ? parseFloat(normalizeMoneyText(r[i])) || 0 : 0);
      skuToInfo.set(sku, {
        marca: marca || prev.marca || "",
        precio: precio || prev.precio || 0,
        peso: peso || prev.peso || 0,
        costoUSD: prev.costoUSD || num(iUsd),
        costoMXN: prev.costoMXN || num(iCostoMxn),
        imagen: prev.imagen || (iImgAny >= 0 ? (r[iImgAny] || "").trim() : ""),
      });
      if (!isStock && iNombre >= 0 && (r[iNombre] || "").trim()) {
        catalogRows.push({
          sku,
          nombre: (r[iNombre] || "").trim(),
          marca,
          precioUSD: num(iUsd),
          precio,
          precioTarjeta: num(iTarjeta),
          disponible: iDisp >= 0 ? ((r[iDisp] || "").trim().toUpperCase() || "SI") : "SI",
          imagen: iImg >= 0 ? (r[iImg] || "").trim() : "",
          presentacion: iPres >= 0 ? (r[iPres] || "").trim() : "",
        });
      }

      const nombre = iNombre >= 0 ? (r[iNombre] || "").trim() : "";
      if (nombre) {
        productSearchList.push({ nombre, sku, marca, precio, enStock: isStock });
      }
    });
  }

  async function loadSkuMarcaMap() {
    // allSettled a propósito: si una de las dos hojas falla o tarda, la
    // otra igual se aprovecha -- no queremos perder TODO por un solo
    // fetch fallido.
    const results = await Promise.allSettled([
      fetch(CATALOG_CSV_URL_FOR_MARCA, { cache: "no-store" }).then((r) => (r.ok ? r.text() : null)),
      fetch(STOCK_CSV_URL_FOR_MARCA, { cache: "no-store" }).then((r) => (r.ok ? r.text() : null)),
    ]);
    productSearchList = [];
    catalogRows = [];
    if (results[0].status === "fulfilled" && results[0].value) addSkuInfoFromCSV(results[0].value, { isStock: false });
    if (results[1].status === "fulfilled" && results[1].value) addSkuInfoFromCSV(results[1].value, { isStock: true });
    // Ya con el mapa listo, se vuelve a pintar lo que esté en pantalla
    // para que los pedidos viejos (sin marca/precio base guardados) los
    // muestren.
    if (allOrders.length) {
      applyFilters();
    }
    refrescarInicio();
    if (completarNombresStock() && currentView === "inventario") renderInventoryList();
    if (currentView === "catalogo") renderCatalogList();
  }

  const STATUS_TAB_COLORS = {
    "": "#e07a8f",
    paid: "#2fa968",
    pending: "#f0ad4e",
    cancelled: "#6b6370999",
    failed: "#d9534f",
  };

  const STATUS_BORDER_COLORS = {
    pending: "#f0ad4e",
    paid: "#2fa968",
    cancelled: "#bbbbbb",
    failed: "#d9534f",
    review: "#c0392b",
    refunded: "#5f5866777",
  };

  function formatPrice(n) {
    return (n || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
  }

  // Sin centavos, para reportes y resúmenes ($154,733).
  function precioCorto(n) {
    return "$" + Math.round(n || 0).toLocaleString("es-MX");
  }

  // Con centavos solo si los tiene ($155, $651.43).
  const precioLimpio = (n) => (Number.isInteger(Number(n) || 0) ? precioCorto(n) : formatPrice(n));

  function formatFecha(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    const fecha = d.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
    const hora = d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
    return `${fecha}, ${hora}`;
  }

  function setStatus(msg) {
    statusEl.textContent = msg;
    statusEl.style.display = msg ? "block" : "none";
  }

  /* Lo que se pide desde que tocas "Entrar" (mientras se revisa la clave), para
     no esperar uno por uno: quien lo necesita primero toma esa respuesta. */
  const adelantado = {};
  function pedirAdmin(url) {
    const p = adelantado[url];
    delete adelantado[url];
    return p || fetch(url, { headers: { "x-admin-key": adminKey } });
  }

  async function fetchOrders() {
    setStatus("Cargando...");
    emptyEl.style.display = "none";
    ordersEl.innerHTML = "";
    historyEmptyEl.style.display = "none";
    historyEl.innerHTML = "";
    try {
      const res = await pedirAdmin("/.netlify/functions/admin-orders");
      if (res.status === 401) {
        setStatus("Clave incorrecta.");
        logout();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "Error cargando pedidos.");
        return;
      }
      setStatus("");
      allOrders = data.orders || [];
      rememberOrders(allOrders);
      filtersEl.style.display = "flex";
      applyFilters();
      refrescarInicio();
      if (currentView === "clientas") renderClients();
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  function dateStr(d) {
    return d.toISOString().slice(0, 10);
  }

  function getRangeBounds(range) {
    const today = new Date();
    const todayStr = dateStr(today);
    if (range === "today") return { from: todayStr, to: todayStr };
    if (range === "week") {
      const d = new Date(today);
      d.setDate(d.getDate() - 6);
      return { from: dateStr(d), to: todayStr };
    }
    if (range === "month") {
      const d = new Date(today);
      d.setDate(d.getDate() - 29);
      return { from: dateStr(d), to: todayStr };
    }
    return null;
  }

  /* ---------- Buscador global: si lo que buscas está en otra sección
     (pedidos, Dirección americana, preventa), te avisa y te lleva. ---------- */
  const pvBuscarTexto = (a) => a.buscar || [a.folio, a.name, a.phone, a.email, ...Object.values(a.direccion || {}), ...(a.items || []).map((it) => `${it.marca || ""} ${it.nombre || ""} ${it.variante || ""}`)].filter(Boolean).join(" ");
  function globalHits(q, desde) {
    q = String(q || "").trim();
    if (q.length < 3) return [];
    const out = [];
    // Pedidos: los de stock y los de Corea viven en secciones distintas.
    [["pedidos", "🧾 Pedidos de stock", "stock"], ["corea", "🇰🇷 Pedidos de Corea", "corea"]].forEach(([go, label, tipo]) => {
      if (desde === go || desde === "todos") return;
      const ps = allOrders.filter((o) => pedidoTipo(o) === tipo && matchesSearch(o, q));
      if (ps.length) out.push({ go, label, items: ps.slice(0, 5).map((o) => `#${orderNumber(o)} · ${(o.customer && o.customer.name) || ""}`), n: ps.length });
    });
    if (swmLoaded) {
      const D = swmDataFull || swmData;
      const envLbl = (r) => `${r.folio} · envío de ${r.name || r.email || ""}${r.direccion && r.direccion.nombre && r.direccion.nombre !== r.name ? ` para ${r.direccion.nombre}` : ""}`;
      if (desde !== "swm") {
        const hits = [
          ...D.envios.filter((r) => !envioEsPs(r, D) && swmMatches(r, q)).map(envLbl),
          ...D.paquetes.filter((r) => !esPsPaquete(r) && swmMatches(r, q)).map((r) => `${r.folio} · paquete de ${r.name || r.etiqueta || "?"}`),
        ];
        if (hits.length) out.push({ go: "swm", label: "🇺🇸 Dirección americana", items: hits.slice(0, 5), n: hits.length });
      }
      if (desde !== "ps") {
        const hits = [
          ...D.compras.filter((r) => swmMatches(r, q) || buscaEnTodo(((r.cotizacion && r.cotizacion.items) || []).map((x) => x.nombre), q)).map((r) => `${r.folio} · compra de ${r.name || ""}`),
          ...D.envios.filter((r) => envioEsPs(r, D) && swmMatches(r, q)).map(envLbl),
          ...D.paquetes.filter((r) => esPsPaquete(r) && swmMatches(r, q)).map((r) => `${r.folio} · ${r.tienda || "compra"} de ${r.name || "?"}`),
        ];
        if (hits.length) out.push({ go: "ps", label: "🛍️ Personal shopper", items: hits.slice(0, 5), n: hits.length });
      }
    }
    if (PREVENTA_ACTIVA && desde !== "preventa" && pvApartadosLigeros) {
      const aps = pvApartadosLigeros.filter((a) => buscaEnTodo([pvBuscarTexto(a)], q));
      if (aps.length) out.push({ go: "preventa", label: "🛍️ Preventa", items: aps.slice(0, 5).map((a) => `${a.folio} · ${a.name || (a.direccion && a.direccion.nombre) || ""}`), n: aps.length, first: aps[0].id });
    }
    return out;
  }

  function globalHitsHTML(q, desde) {
    const hits = globalHits(q, desde);
    if (!hits.length) return "";
    return `<div class="global-hits" style="background:#eef6fd;border:1px solid #cfe3f6;border-radius:12px;padding:10px 12px;margin:10px 0;">
      <div style="font-weight:700;font-size:14px;">🔎 "${escapeHtml(q)}" también está en otra sección:</div>
      ${hits.map((h) => `<div style="margin-top:8px;"><b>${h.label}</b> (${h.n}): <span style="font-size:14px;">${h.items.map(escapeHtml).join(" · ")}${h.n > h.items.length ? " …" : ""}</span>
        <br><button type="button" class="btn-secondary" data-global-go="${h.go}" data-global-q="${escapeHtml(q)}"${h.first ? ` data-global-first="${escapeHtml(h.first)}"` : ""} style="margin-top:6px;padding:6px 12px;font-size:13px;">Ir a ${h.label} →</button></div>`).join("")}
    </div>`;
  }

  let globalSwmPedido = false;
  function renderGlobalHitsPedidos(search) {
    let box = document.getElementById("global-hits-pedidos");
    if (!box) {
      box = document.createElement("div");
      box.id = "global-hits-pedidos";
      filtersEl.insertAdjacentElement("afterend", box);
    }
    box.innerHTML = search ? globalHitsHTML(search, pedidosTodos ? "todos" : currentView) : "";
    // La Dirección americana se carga hasta que la abres: si buscas aquí, se carga sola.
    if (search && search.length >= 3 && !swmLoaded && !globalSwmPedido) {
      globalSwmPedido = true;
      loadSwm({ quiet: true }).then(() => { const q = filterSearchEl.value.trim(); if (q) renderGlobalHitsPedidos(q); });
    }
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-global-go]");
    if (!b) return;
    const q = b.dataset.globalQ || "";
    const go = b.dataset.globalGo;
    if (go === "pedidos" || go === "corea") {
      showView(go);
      resetTabs();
      syncFilterTabs();
      filterSearchEl.value = q;
      applyFilters();
    } else if (go === "swm" || go === "ps" || go === "pm") {
      showView(go);
      swmSearch = q;
      renderSwmAdmin();
    } else if (go === "preventa") {
      showView("preventa");
      const id = b.dataset.globalFirst;
      const irA = () => {
        if (!pvData) return false;
        const a = pvData.apartados.find((x) => x.id === id);
        if (a) { const f = PV_FILTROS.find(([, , fn]) => fn(a)); if (f) pvFiltro = f[0]; renderPreventaAdmin(); }
        const el = document.getElementById(`pv-ap-${id}`);
        if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.style.outline = "3px solid #e07a8f"; setTimeout(() => { el.style.outline = ""; }, 2500); }
        return true;
      };
      if (!irA()) { let n = 0; const t = setInterval(() => { if (irA() || ++n > 20) clearInterval(t); }, 300); }
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* Orden de las listas de pedidos (se recuerda en este celular). */
  const ORDEN_KEY = "alpacca_admin_orden_pedidos";
  let ordenPedidos = "reciente";
  try { ordenPedidos = localStorage.getItem(ORDEN_KEY) || "reciente"; } catch (e) {}
  const ordenSelectEl = document.getElementById("order-sort");
  if (ordenSelectEl) {
    if (![...ordenSelectEl.options].some((op) => op.value === ordenPedidos)) ordenPedidos = "reciente";
    ordenSelectEl.value = ordenPedidos;
    ordenSelectEl.addEventListener("change", () => {
      ordenPedidos = ordenSelectEl.value;
      try { localStorage.setItem(ORDEN_KEY, ordenPedidos); } catch (e) {}
      applyFilters();
    });
  }
  function ordenarPedidos(list) {
    const fecha = (o) => String(o.createdAt || "");
    const total = (o) => Number(o.grandTotal) || 0;
    const piezas = (o) => (o.items || []).reduce((t, it) => t + (Number(it.qty) || 0), 0);
    const nombre = (o) => normalizeForSearch((o.customer && o.customer.name) || "");
    const cmp = {
      reciente: (a, b) => fecha(b).localeCompare(fecha(a)),
      antiguo: (a, b) => fecha(a).localeCompare(fecha(b)),
      grande: (a, b) => total(b) - total(a) || fecha(b).localeCompare(fecha(a)),
      chico: (a, b) => total(a) - total(b) || fecha(b).localeCompare(fecha(a)),
      piezas: (a, b) => piezas(b) - piezas(a) || fecha(b).localeCompare(fecha(a)),
      pocas: (a, b) => piezas(a) - piezas(b) || fecha(a).localeCompare(fecha(b)),
      nombre: (a, b) => nombre(a).localeCompare(nombre(b), "es") || fecha(b).localeCompare(fecha(a)),
    }[ordenPedidos] || ((a, b) => fecha(b).localeCompare(fecha(a)));
    return [...list].sort(cmp);
  }

  function applyFilters() {
    const search = filterSearchEl.value.trim().toLowerCase();
    currentSearchTerm = search;
    const bounds = getRangeBounds(currentRange);

    const tipo = vistaTipo();
    const delTipo = tipo ? allOrders.filter((o) => pedidoTipo(o) === tipo) : allOrders;
    syncOrdersKindUi(tipo);

    filteredOrders = delTipo.filter((o) => {
      if (currentStatus && o.status !== currentStatus) return false;
      if (currentBucket && orderBucket(o) !== currentBucket) return false;
      if (bounds) {
        const fecha = o.createdAt ? o.createdAt.slice(0, 10) : "";
        if (!fecha || fecha < bounds.from || fecha > bounds.to) return false;
      }
      if (search && !matchesSearch(o, search)) return false;
      return true;
    });

    // Los pedidos "por confirmar" (arriba, con botones de confirmar/cancelar)
    // se muestran siempre para que Mae no se le pase ninguno -- pero también
    // deben respetar la búsqueda, si no parece que el buscador está roto
    // (aparece un pedido que no tiene nada que ver con lo que se buscó).
    const pendingOrders = delTipo.filter((o) => o.status === "pending");
    renderPending(
      ordenarPedidos(currentBucket ? [] : (search ? pendingOrders.filter((o) => matchesSearch(o, search)) : pendingOrders)),
      Boolean(search) && pendingOrders.length > 0
    );

    // Los "por confirmar" ya salen arriba con sus botones; si también se
    // pintan en "Todos tus pedidos", cada uno aparece dos veces.
    renderHistory(
      ordenarPedidos(filteredOrders.filter((o) => o.status !== "pending")),
      filteredOrders.some((o) => o.status === "pending")
    );
    renderGlobalHitsPedidos(search);
    if (!search) actualizarGloboPm();
    const total = delTipo.length;
    filterCountEl.textContent = filteredOrders.length === total
      ? `${total} pedido${total === 1 ? "" : "s"}`
      : `${filteredOrders.length} de ${total} pedidos`;
    refrescarInicio();
    if (currentView === "compras") renderAbw();
  }

  /* Busca en todo: cada palabra que escribas tiene que aparecer en algún
     lado (nombre de quien recibe, teléfono, correo, calle y número,
     colonia, ciudad, estado, CP, referencias, guía, productos...), sin
     importar acentos ni mayúsculas. Ej. "villa camila 327 la paz". */
  function buscaEnTodo(campos, query) {
    const lista = campos.filter(Boolean).map((c) => normalizeForSearch(String(c)).replace(/[.,#]/g, " "));
    const hay = lista.join(" ");
    // Los números se comparan campo por campo (un teléfono con espacios o guiones),
    // nunca juntando los de varios campos: "E-0002" + "5" ya no da "0025".
    const digitos = lista.map((c) => c.replace(/\D/g, "")).filter(Boolean);
    return normalizeForSearch(query).replace(/[.,#]/g, " ").split(/\s+/).filter(Boolean).every((w) => {
      // Un folio (E-0025, P-0061, C-0025, PV-0004) se busca exacto, no "algo que lo contenga".
      const fol = w.match(/^([a-z]{1,2})-?(\d{4})$/);
      if (fol) return new RegExp(`(^|[^a-z0-9])${fol[1]}-?${fol[2]}(?![0-9])`).test(hay);
      if (hay.includes(w)) return true;
      const wd = w.replace(/\D/g, "");
      return /^\d{4,}$/.test(wd) && wd.length === w.replace(/[^0-9a-z]/g, "").length && digitos.some((d) => d.includes(wd));
    });
  }

  function matchesSearch(o, query) {
    const c = o.customer || {};
    return buscaEnTodo([
      c.name, o.cuentaNombre, c.phone, c.cp, c.colonia, c.municipio, c.estado, c.street, c.referencias, o.notes, c.notes,
      o.customerEmail, o.trackingNumber, o.carrier, o.id,
      orderNumber(o), "#" + orderNumber(o),
      o.supplierOrderNumber,
      o.cupon,
      ...((o.items || []).map((it) => it.nombre)),
      ...((o.items || []).map((it) => itemMarca(it))),
    ], query);
  }

  function renderPending(orders, hiddenBySearch) {
    if (!orders.length) {
      emptyEl.textContent = hiddenBySearch
        ? "No hay pedidos por confirmar que coincidan con tu búsqueda."
        : "🎉 No tienes pedidos por confirmar";
      emptyEl.style.display = "block";
      ordersEl.innerHTML = "";
      return;
    }
    emptyEl.style.display = "none";
    ordersEl.innerHTML = orders.map((o) => pendingCardHTML(o)).join("");

    ordersEl.querySelectorAll("[data-confirm]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (btn.disabled) return; // evita doble clic mientras se procesa
        const texto = btn.textContent;
        btn.disabled = true;
        btn.textContent = "⏳ Confirmando…";
        try {
          await confirmOrCancel(btn.dataset.confirm, "confirm");
        } finally {
          // Si la lista no se volvió a dibujar (error), el botón regresa.
          if (btn.isConnected) { btn.disabled = false; btn.textContent = texto; }
        }
      });
    });
    ordersEl.querySelectorAll("[data-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => confirmOrCancel(btn.dataset.cancel, "cancel"));
    });
    ordersEl.querySelectorAll("[data-cancel-reembolso]").forEach((btn) => {
      btn.addEventListener("click", () => confirmOrCancel(btn.dataset.cancelReembolso, "cancel_reembolso"));
    });
    ordersEl.querySelectorAll("[data-cancel-abrir]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ul = btn.closest("ul");
        if (ul.classList.toggle("quitando")) return;
        const cbs = [...ul.querySelectorAll("[data-cancel-check]")];
        cbs.forEach((cb) => { cb.checked = false; });
        if (cbs[0]) actualizarCancelMulti(cbs[0].dataset.cancelCheck);
      });
    });
    ordersEl.querySelectorAll("[data-cancel-check]").forEach((cb) => {
      cb.addEventListener("change", () => actualizarCancelMulti(cb.dataset.cancelCheck));
    });
    ordersEl.querySelectorAll("[data-cancel-qty]").forEach((inp) => {
      inp.addEventListener("input", () => actualizarCancelMulti(inp.dataset.cancelQty));
    });
    ordersEl.querySelectorAll("[data-cancel-multi]").forEach((btn) => {
      btn.addEventListener("click", () => cancelarMarcados(btn));
    });
    ordersEl.querySelectorAll("[data-mp-check]").forEach((btn) => {
      btn.addEventListener("click", () => revisarMercadoPago(btn.dataset.mpCheck, btn));
    });
    wireCopyAddressButtons(ordersEl);
    wireEditButtons(ordersEl);
    wireProofLinkButtons(ordersEl);
    wireSupplierPromptButtons(ordersEl);
    wireSupplierNoteButtons(ordersEl);
  }

  /* Pedido con tarjeta que sigue "por confirmar": le pregunta a Mercado
     Pago qué pasó (admin-mp-check). Si ya hay un pago aprobado, lo aplica. */
  const MP_ESTADOS = {
    approved: "✅ Aprobado", rejected: "❌ Rechazado", pending: "⏳ Pendiente (pago en efectivo o en proceso)",
    in_process: "⏳ En revisión de Mercado Pago", cancelled: "❌ Cancelado / vencido", refunded: "↩️ Reembolsado", charged_back: "↩️ Contracargo",
  };
  async function revisarMercadoPago(orderId, btn) {
    const out = document.querySelector(`[data-mp-result="${CSS.escape(orderId)}"]`);
    btn.disabled = true; const label = btn.textContent; btn.textContent = "Revisando...";
    try {
      const res = await fetch("/.netlify/functions/admin-mp-check", {
        method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo revisar.");
      if (data.aplicado) { showToast("✅ Mercado Pago ya lo había aprobado: pedido confirmado"); fetchOrders(); return; }
      out.innerHTML = data.pagos.length
        ? data.pagos.map((p) => `${MP_ESTADOS[p.status] || escapeHtml(p.status)} · ${formatPrice(p.monto)} · ${escapeHtml(p.metodo)}${p.detalle ? ` <span style="color:#8a828f;">(${escapeHtml(p.detalle)})</span>` : ""} · ${new Date(p.fecha).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}`).join("<br>")
        : "Mercado Pago no tiene ningún intento de pago de este pedido: la clienta no llegó a pagar (cerró la página de pago). Escríbele o cancélalo.";
    } catch (err) {
      out.textContent = err.message;
    } finally {
      btn.disabled = false; btn.textContent = label;
    }
  }

  function renderHistory(orders, pendingShownAbove = false) {
    historyTitleEl.style.display = "block";
    if (!orders.length) {
      historyEmptyEl.textContent = pendingShownAbove
        ? "Los pedidos por confirmar que coinciden aparecen arriba."
        : "Todavía no tienes pedidos.";
      historyEmptyEl.style.display = "block";
      historyEl.innerHTML = "";
      return;
    }
    historyEmptyEl.style.display = "none";
    // De 20 en 20 (antes se pintaban todos y la pantalla medía decenas de metros).
    // Si cambia la búsqueda o un filtro se empieza otra vez desde el principio.
    const clave = [currentSearchTerm, currentStatus, currentBucket, JSON.stringify(currentRange), ordenPedidos, vistaTipo()].join("|");
    if (clave !== historyClave) { historyClave = clave; historyN = PEDIDOS_PAG; }
    historyEl.innerHTML = "";
    const pagina = (desde) => {
      const div = document.createElement("div");
      div.className = "hist-page";
      div.innerHTML = orders.slice(desde, historyN).map((o) => historyCardHTML(o)).join("")
        + verMasHTML(orders.length - historyN, PEDIDOS_PAG, "pedidos");
      historyEl.appendChild(div);
      wireHistory(div);
      const mas = div.querySelector("[data-ver-mas]");
      if (mas) mas.addEventListener("click", () => { const d = historyN; historyN += PEDIDOS_PAG; mas.remove(); pagina(d); });
    };
    pagina(0);
  }
  const PEDIDOS_PAG = 20;
  let historyN = PEDIDOS_PAG;
  let historyClave = "";
  const verMasHTML = (quedan, pag, que) => (quedan > 0 ? `<button type="button" class="btn-secondary ver-mas" data-ver-mas>Ver ${Math.min(pag, quedan)} más <span>(quedan ${quedan} ${que})</span></button>` : "");

  function wireHistory(historyEl) {
    historyEl.querySelectorAll("[data-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteOrder(btn.dataset.delete));
    });
    historyEl.querySelectorAll("[data-send-tracking]").forEach((btn) => {
      btn.addEventListener("click", () => sendTracking(btn.dataset.sendTracking, btn));
    });
    historyEl.querySelectorAll("[data-guide-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => toggleGuideForm(btn.dataset.guideToggle));
    });
    historyEl.querySelectorAll("[data-guide-quote]").forEach((btn) => {
      btn.addEventListener("click", () => quoteGuide(btn.dataset.guideQuote));
    });
    historyEl.querySelectorAll("[data-guide-generate]").forEach((btn) => {
      btn.addEventListener("click", () => generateGuide(btn.dataset.guideGenerate, btn));
    });
    wireCopyAddressButtons(historyEl);
    wireEditButtons(historyEl);
    wireProofLinkButtons(historyEl);
    wireSupplierPromptButtons(historyEl);
    wireSupplierNoteButtons(historyEl);
  }

  function wireCopyAddressButtons(container) {
    container.querySelectorAll("[data-copy-address]").forEach((btn) => {
      btn.addEventListener("click", () => copyAddress(btn.dataset.copyAddress, btn));
    });
  }

  function copyAddress(orderId, btn) {
    const order = allOrders.find((o) => o.id === orderId);
    if (!order) return;
    const text = shippingAddressText(order);
    const showCopied = () => {
      const original = btn.textContent;
      btn.textContent = "✅ ¡Copiado!";
      setTimeout(() => { btn.textContent = original; }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showCopied).catch(() => {
        setStatus("No se pudo copiar. Cópiala manualmente.");
      });
    } else {
      setStatus("No se pudo copiar. Cópiala manualmente.");
    }
  }

  async function deleteOrder(orderId) {
    const order = allOrders.find((o) => o.id === orderId);
    const warning = order && order.status === "paid"
      ? "⚠️ Este pedido está PAGADO. ¿Seguro que lo quieres mandar a la papelera? Lo puedes recuperar durante 30 días en Más → Papelera."
      : "¿Mandar este pedido cancelado a la papelera? Lo puedes recuperar durante 30 días en Más → Papelera.";
    if (!window.confirm(warning)) return;
    setStatus("Borrando...");
    try {
      const res = await fetch("/.netlify/functions/admin-delete-order", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "Error al borrar el pedido.");
        return;
      }
      setStatus("");
      trashLoaded = false;
      fetchOrders();
      showToast("🗑️ Pedido enviado a la papelera.", "Deshacer", () => restoreFromTrash(orderId));
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  /* Guarda el número de guía y abre WhatsApp con el mensaje de "tu pedido
     ya va en camino" listo para mandarle al cliente -- un clic, no manda
     nada solo, tú le das "Enviar" desde WhatsApp. La pestaña se abre
     ANTES de guardar (en blanco) para que el navegador no la bloquee por
     no ser ya parte del clic; se le pone la URL real después.

     Importante: NO se le pasa "noopener" a window.open() porque en
     Chrome eso hace que regrese null (no se puede redirigir después, y
     el botón se queda sin hacer nada, sin ningún error -- así se
     reportó este bug). En su lugar, se corta la referencia opener a
     mano justo después de abrir la ventana, que da la misma protección
     de seguridad (evita que wa.me pueda controlar esta pestaña) sin
     perder la ventana en Chrome. */
  async function sendTracking(orderId, btn) {
    const numberInput = document.querySelector(`[data-tracking-number="${orderId}"]`);
    const carrierInput = document.querySelector(`[data-tracking-carrier="${orderId}"]`);
    const trackingNumber = numberInput.value.trim();
    const carrier = carrierInput.value.trim();
    if (!trackingNumber) {
      setStatus("Escribe el número de guía primero.");
      return;
    }

    const order = allOrders.find((o) => o.id === orderId);
    if (!order) return;

    const waWindow = window.open("", "_blank");
    if (waWindow) waWindow.opener = null;

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Guardando...";

    try {
      const res = await fetch("/.netlify/functions/admin-add-tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ orderId, trackingNumber, carrier }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (waWindow) waWindow.close();
        setStatus(data.error || "No se pudo guardar la guía.");
        btn.disabled = false;
        btn.textContent = originalText;
        return;
      }

      const phoneDigits = (order.customer?.phone || "").replace(/[^0-9]/g, "");
      const waNumber = phoneDigits.length === 10 ? "521" + phoneDigits : phoneDigits;

      // Si el servidor ya lo mandó desde el número de Alpacca en Meta
      // (plantilla "pedido_enviado"), no hace falta abrir tu WhatsApp.
      if (data.whatsappSent) {
        if (waWindow) waWindow.close();
        await fetchOrders();
        setStatus("✅ Guía guardada y aviso enviado por WhatsApp desde el número de Alpacca.");
        return;
      }

      if (waNumber) {
        const name = order.customer?.name || "";
        const lines = [
          `¡Hola${name ? " " + name : ""}! 📦 Tu pedido con Alpacca ya va en camino.`,
          "",
          `Número de guía: ${trackingNumber}`,
        ];
        if (carrier) lines.push(`Paquetería: ${carrier}`);
        const message = lines.join("\n");
        if (waWindow) waWindow.location.href = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
      } else if (waWindow) {
        waWindow.close();
      }

      await fetchOrders();
      setStatus(waNumber
        ? "⚠️ Guía guardada. Meta no aceptó el envío automático (revisa que la plantilla \"pedido_enviado\" esté aprobada), así que se abrió tu WhatsApp como respaldo."
        : "Guía guardada, pero el pedido no tiene teléfono para avisar por WhatsApp.");
    } catch (err) {
      if (waWindow) waWindow.close();
      setStatus("No se pudo conectar con el servidor.");
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  /* Estado temporal (mientras el admin cotiza y elige paquetería) de cada
     formulario de "generar guía" -- no se guarda en el pedido hasta que
     de verdad se genera la guía. */
  const guideState = {};

  function toggleGuideForm(orderId) {
    const form = document.getElementById(`guide-form-${orderId}`);
    if (form) form.classList.toggle("open");
  }

  /* ======================================================================
     Modificar productos de un pedido (agregar/quitar/cambiar cantidad) --
     ver editBlockHTML más arriba y admin-update-order-items.js.
     ====================================================================== */
  function toggleEditForm(orderId) {
    const form = document.getElementById(`edit-form-${orderId}`);
    if (form) form.classList.toggle("open");
  }

  function wireEditItemRowRemovers(scopeEl) {
    scopeEl.querySelectorAll(".edit-item-remove").forEach((btn) => {
      if (btn.dataset.wired) return;
      btn.dataset.wired = "1";
      btn.addEventListener("click", () => {
        const form = btn.closest('[id^="edit-form-"]');
        btn.closest(".edit-item-row").remove();
        if (form) updateEditComputedTotal(form.id.replace("edit-form-", ""));
      });
    });
  }

  function addEditItemRow(orderId) {
    const container = document.getElementById(`edit-items-${orderId}`);
    if (!container) return;
    const wrap = document.createElement("div");
    wrap.innerHTML = editItemRowHTML(null).trim();
    const row = wrap.firstElementChild;
    container.appendChild(row);
    wireEditItemRowRemovers(container);
    updateEditComputedTotal(orderId);
  }

  /* Suma en vivo (sin guardar nada) lo que dice el formulario ahorita --
     solo para el texto de ayuda "usar este total", no valida nada. */
  function updateEditComputedTotal(orderId) {
    const container = document.getElementById(`edit-items-${orderId}`);
    const computedEl = document.getElementById(`edit-computed-${orderId}`);
    const shippingInput = document.getElementById(`edit-shipping-${orderId}`);
    if (!container || !computedEl) return;
    let subtotal = 0;
    container.querySelectorAll(".edit-item-row").forEach((row) => {
      const qty = Number(row.querySelector(".edit-item-qty").value) || 0;
      const precio = Number(row.querySelector(".edit-item-precio").value) || 0;
      subtotal += qty * precio;
    });
    const shipping = Number(shippingInput?.value) || 0;
    // Embalaje extra / seguro que marcó en el checkout (ya estaban en el total).
    const ord = (allOrders || []).find((x) => x.id === orderId);
    const extras = ord && ord.extras ? (Number(ord.extras.embalajeMXN) || 0) + (Number(ord.extras.seguroMXN) || 0) : 0;
    computedEl.textContent = formatPrice(subtotal + shipping + extras);
  }

  /* Pedido ya pagado: cuánto hay que reembolsarle o cuánto le falta pagar
     con el "Total cobrado" que está escrito (lo mismo que se le avisa). */
  function updateEditSaldo(orderId) {
    const el = document.getElementById(`edit-saldo-${orderId}`);
    const totalInput = document.getElementById(`edit-total-${orderId}`);
    if (!el || !totalInput) return;
    const pagado = Number(el.dataset.pagado) || 0;
    const dif = Math.round((pagado - (Number(totalInput.value) || 0)) * 100) / 100;
    el.style.color = dif > 0.5 ? "#17803d" : dif < -0.5 ? "#b33660" : "#5f5866";
    el.textContent = dif > 0.5
      ? `Pagó ${formatPrice(pagado)} → le debes reembolsar ${formatPrice(dif)}`
      : dif < -0.5
        ? `Pagó ${formatPrice(pagado)} → te debe ${formatPrice(-dif)} más`
        : `Pagó ${formatPrice(pagado)} → sin diferencia`;
  }

  function useComputedTotal(orderId) {
    const computedEl = document.getElementById(`edit-computed-${orderId}`);
    const totalInput = document.getElementById(`edit-total-${orderId}`);
    if (!computedEl || !totalInput) return;
    const num = Number(String(computedEl.textContent).replace(/[^0-9.-]/g, "")) || 0;
    totalInput.value = num;
    updateEditSaldo(orderId);
  }

  function wireEditButtons(container) {
    container.querySelectorAll("[data-edit-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => toggleEditForm(btn.dataset.editToggle));
    });
    container.querySelectorAll("[data-edit-add]").forEach((btn) => {
      btn.addEventListener("click", () => addEditItemRow(btn.dataset.editAdd));
    });
    container.querySelectorAll("[data-edit-use-computed]").forEach((btn) => {
      btn.addEventListener("click", () => useComputedTotal(btn.dataset.editUseComputed));
    });
    container.querySelectorAll("[data-edit-save]").forEach((btn) => {
      btn.addEventListener("click", () => saveOrderEdit(btn.dataset.editSave, btn));
    });
    container.querySelectorAll("[data-cancel-paid]").forEach((btn) => {
      btn.addEventListener("click", () => confirmOrCancel(btn.dataset.cancelPaid, "cancel_paid"));
    });
    container.querySelectorAll('[id^="edit-form-"]').forEach((form) => {
      const orderId = form.id.replace("edit-form-", "");
      wireEditItemRowRemovers(form);
      form.addEventListener("input", (e) => {
        if (e.target.matches(".edit-item-qty, .edit-item-precio") || e.target.id === `edit-shipping-${orderId}`) {
          updateEditComputedTotal(orderId);
        }
        if (e.target.id === `edit-total-${orderId}`) updateEditSaldo(orderId);
      });
      updateEditComputedTotal(orderId);
      updateEditSaldo(orderId);
    });
  }

  async function saveOrderEdit(orderId, btn) {
    const errorEl = document.getElementById(`edit-error-${orderId}`);
    errorEl.textContent = "";

    const container = document.getElementById(`edit-items-${orderId}`);
    const items = Array.from(container.querySelectorAll(".edit-item-row")).map((row) => ({
      nombre: row.querySelector(".edit-item-nombre").value.trim(),
      marca: row.querySelector(".edit-item-marca").value.trim(),
      sku: row.querySelector(".edit-item-sku").value.trim(),
      qty: Number(row.querySelector(".edit-item-qty").value) || 0,
      precio: Number(row.querySelector(".edit-item-precio").value) || 0,
      enStock: row.querySelector(".edit-item-enstock").checked,
      preorden: row.dataset.preorden === "1",
    })).filter((it) => it.nombre && it.qty > 0);

    if (!items.length) {
      errorEl.textContent = "El pedido debe tener al menos un producto con nombre y cantidad.";
      return;
    }

    const shippingMXN = Number(document.getElementById(`edit-shipping-${orderId}`).value) || 0;
    const grandTotal = Number(document.getElementById(`edit-total-${orderId}`).value) || 0;

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Guardando...";
    try {
      const res = await fetch("/.netlify/functions/admin-update-order-items", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ orderId, items, shippingMXN, grandTotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        errorEl.textContent = data.error || "No se pudo guardar el pedido.";
        btn.disabled = false;
        btn.textContent = originalText;
        return;
      }
      setStatus("");
      fetchOrders();
    } catch (err) {
      errorEl.textContent = "No se pudo conectar con el servidor.";
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  /* ======================================================================
     Autocompletar "Nombre del producto" en "+ Agregar producto" (y al
     editar cualquier renglón ya existente) -- busca en productSearchList
     (el mismo catálogo + Stock que ya se carga para las marcas, ver
     loadSkuMarcaMap más arriba) y, al elegir una opción, llena marca/SKU/
     precio/en stock del renglón sola. Un solo dropdown compartido
     (#product-autocomplete) que se reposiciona bajo el input que esté
     activo -- funciona para cualquier renglón de cualquier pedido, sin
     tener que "wire-ar" cada uno por separado. */
  let autocompleteActiveInput = null;
  let autocompleteMatches = [];
  let autocompleteIndex = -1;

  function searchProductAutocomplete(query) {
    const q = normalizeForSearch(query).trim();
    if (q.length < 2) return [];
    const seen = new Set();
    const matches = [];
    for (const p of productSearchList) {
      if (normalizeForSearch(p.nombre).includes(q) || normalizeForSearch(p.marca).includes(q)) {
        const key = p.sku + "|" + p.enStock;
        if (seen.has(key)) continue;
        seen.add(key);
        matches.push(p);
        if (matches.length >= 20) break;
      }
    }
    return matches;
  }

  function positionAutocomplete(input) {
    const dropdown = document.getElementById("product-autocomplete");
    const rect = input.getBoundingClientRect();
    dropdown.style.left = `${rect.left}px`;
    dropdown.style.top = `${rect.bottom + 4}px`;
    dropdown.style.width = `${Math.max(rect.width, 240)}px`;
  }

  function renderAutocompleteList() {
    const dropdown = document.getElementById("product-autocomplete");
    if (!autocompleteMatches.length) {
      dropdown.style.display = "none";
      return;
    }
    dropdown.innerHTML = autocompleteMatches
      .map(
        (p, i) => `
        <div class="ac-item${i === autocompleteIndex ? " active" : ""}" data-ac-index="${i}">
          <div class="ac-nombre">${escapeHtml(p.nombre)}</div>
          <div class="ac-meta">${escapeHtml(p.marca || "sin marca")} · ${escapeHtml(p.sku)}${p.enStock ? " · en stock" : ""}</div>
        </div>`
      )
      .join("");
    dropdown.style.display = "block";
    // mousedown (no click) para que dispare ANTES de que el blur del
    // input esconda el dropdown.
    dropdown.querySelectorAll("[data-ac-index]").forEach((el) => {
      el.addEventListener("mousedown", (e) => {
        e.preventDefault();
        selectAutocompleteMatch(Number(el.dataset.acIndex));
      });
    });
  }

  function selectAutocompleteMatch(index) {
    const entry = autocompleteMatches[index];
    const input = autocompleteActiveInput;
    if (!entry || !input) return;
    const row = input.closest(".edit-item-row");
    if (row) {
      row.querySelector(".edit-item-nombre").value = entry.nombre;
      row.querySelector(".edit-item-marca").value = entry.marca;
      row.querySelector(".edit-item-sku").value = entry.sku;
      if (entry.precio) row.querySelector(".edit-item-precio").value = entry.precio;
      row.querySelector(".edit-item-enstock").checked = entry.enStock;
      const form = row.closest('[id^="edit-form-"]');
      if (form) updateEditComputedTotal(form.id.replace("edit-form-", ""));
    }
    hideProductAutocomplete();
  }

  function hideProductAutocomplete() {
    document.getElementById("product-autocomplete").style.display = "none";
    autocompleteActiveInput = null;
    autocompleteMatches = [];
    autocompleteIndex = -1;
  }

  function handleProductNameInput(input) {
    autocompleteActiveInput = input;
    autocompleteMatches = searchProductAutocomplete(input.value);
    autocompleteIndex = -1;
    if (!autocompleteMatches.length) {
      hideProductAutocomplete();
      return;
    }
    positionAutocomplete(input);
    renderAutocompleteList();
  }

  function handleProductNameKeydown(e) {
    const dropdown = document.getElementById("product-autocomplete");
    if (!autocompleteMatches.length || dropdown.style.display === "none") return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      autocompleteIndex = Math.min(autocompleteIndex + 1, autocompleteMatches.length - 1);
      renderAutocompleteList();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      autocompleteIndex = Math.max(autocompleteIndex - 1, 0);
      renderAutocompleteList();
    } else if (e.key === "Enter" && autocompleteIndex >= 0) {
      e.preventDefault();
      selectAutocompleteMatch(autocompleteIndex);
    } else if (e.key === "Escape") {
      hideProductAutocomplete();
    }
  }

  function initProductAutocomplete() {
    document.addEventListener("input", (e) => {
      if (e.target.matches(".edit-item-nombre")) handleProductNameInput(e.target);
    });
    document.addEventListener("keydown", (e) => {
      if (e.target.matches(".edit-item-nombre")) handleProductNameKeydown(e);
    });
    document.addEventListener(
      "focusout",
      (e) => {
        if (e.target.matches(".edit-item-nombre")) {
          // Delay chico para que el mousedown del dropdown alcance a
          // disparar antes de que este blur lo esconda.
          setTimeout(hideProductAutocomplete, 150);
        }
      },
      true
    );
    window.addEventListener(
      "scroll",
      () => {
        if (autocompleteActiveInput) positionAutocomplete(autocompleteActiveInput);
      },
      true
    );
  }

  async function quoteGuide(orderId) {
    const weight = Number(document.querySelector(`[data-guide-weight="${orderId}"]`).value);
    const errorEl = document.querySelector(`[data-guide-error="${orderId}"]`);
    const ratesEl = document.querySelector(`[data-guide-rates="${orderId}"]`);
    const generateBtn = document.querySelector(`[data-guide-generate="${orderId}"]`);
    errorEl.textContent = "";
    ratesEl.innerHTML = "";
    generateBtn.disabled = true;
    guideState[orderId] = null;

    if (!weight || weight <= 0) {
      errorEl.textContent = "Escribe un peso válido.";
      return;
    }
    const destinationZipCode = document.querySelector(`[data-guide-zip="${orderId}"]`).value.trim();
    const destinationState = document.querySelector(`[data-guide-state="${orderId}"]`).value.trim();
    const destinationCity = document.querySelector(`[data-guide-city="${orderId}"]`).value.trim();
    const destinationNeighborhood = document.querySelector(`[data-guide-neighborhood="${orderId}"]`).value.trim();
    if (!destinationZipCode) {
      errorEl.textContent = "Escribe el código postal del destinatario.";
      return;
    }

    ratesEl.innerHTML = "Cotizando en Envíos Perros y Skydropx...";
    try {
      const res = await fetch("/.netlify/functions/admin-shipping-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ orderId, weight, destinationZipCode, destinationState, destinationCity, destinationNeighborhood, dims: cajaDims((document.querySelector(`[data-guide-caja="${orderId}"]`) || {}).value) }),
      });
      const data = await res.json();
      const fallas = Object.entries(data.providerErrorDetail || {})
        .map(([p, msg]) => `${p === "skydropx" ? "Skydropx" : "Envíos Perros"} no respondió: ${msg}`)
        .join(" · ");
      if (!res.ok) {
        ratesEl.innerHTML = "";
        errorEl.textContent = [data.error || "No se pudo cotizar el envío.", fallas].filter(Boolean).join(" · ");
        return;
      }
      errorEl.textContent = fallas;
      const rates = data.rates || [];
      if (!rates.length) {
        ratesEl.innerHTML = "";
        errorEl.textContent = "No hay opciones de envío disponibles para esos datos.";
        return;
      }
      guideState[orderId] = { rates, selected: null };
      const providerBadge = { enviosperros: "📦 Envíos Perros", skydropx: "🛵 Skydropx" };
      ratesEl.innerHTML = zonaExtAviso(rates) + rates.map((r, i) => `
        <label class="rate-option" data-rate-option="${orderId}" data-rate-index="${i}">
          <input type="radio" name="rate-${orderId}" value="${i}" />
          ${i === 0 ? "🏆 " : ""}${escapeHtml(r.label || "")}${r.days ? " · " + escapeHtml(r.days) : ""}${zonaExtTag(r)}
          <span style="font-size: 13px;color:#6b6370;">(${providerBadge[r.provider] || r.provider})</span>
          <span class="price">${formatPrice(r.total)}</span>
        </label>`).join("");
      ratesEl.querySelectorAll(`[data-rate-option="${orderId}"]`).forEach((label) => {
        label.addEventListener("click", () => {
          const idx = Number(label.dataset.rateIndex);
          guideState[orderId].selected = idx;
          ratesEl.querySelectorAll(`[data-rate-option="${orderId}"]`).forEach((l) => l.classList.remove("selected"));
          label.classList.add("selected");
          label.querySelector('input[type="radio"]').checked = true;
          generateBtn.disabled = false;
        });
      });
    } catch (err) {
      ratesEl.innerHTML = "";
      errorEl.textContent = "No se pudo conectar con el servidor.";
    }
  }

  /* Genera la guía con la paquetería elegida, guarda el número de guía en
     el pedido y abre WhatsApp con el aviso listo para el cliente -- mismo
     truco de abrir la pestaña en blanco antes del await para que el
     navegador no la bloquee, y mismo cuidado con "noopener" que en
     sendTracking() de arriba (sin él, Chrome regresa null). */
  async function generateGuide(orderId, btn) {
    const errorEl = document.querySelector(`[data-guide-error="${orderId}"]`);
    errorEl.textContent = "";
    const state = guideState[orderId];
    if (!state || state.selected === null || state.selected === undefined) {
      errorEl.textContent = "Elige una opción de envío primero.";
      return;
    }
    const rate = state.rates[state.selected];
    const weight = Number(document.querySelector(`[data-guide-weight="${orderId}"]`).value);

    const nameVal = document.querySelector(`[data-guide-name="${orderId}"]`).value.trim().slice(0, 30);
    const phoneDigits = document.querySelector(`[data-guide-phone="${orderId}"]`).value.replace(/[^0-9]/g, "").slice(0, 10);
    const destination = {
      name: nameVal || "Cliente",
      phone: phoneDigits,
      ...calleParaGuia(document.querySelector(`[data-guide-street="${orderId}"]`).value, document.querySelector(`[data-guide-ext="${orderId}"]`).value),
      neighborhood: document.querySelector(`[data-guide-neighborhood="${orderId}"]`).value.trim().slice(0, 25),
      city: document.querySelector(`[data-guide-city="${orderId}"]`).value.trim(),
      state: document.querySelector(`[data-guide-state="${orderId}"]`).value.trim(),
      zipCode: document.querySelector(`[data-guide-zip="${orderId}"]`).value.trim(),
      references: document.querySelector(`[data-guide-references="${orderId}"]`).value.trim().slice(0, 25) || "Sin referencias",
    };
    const interiorVal = document.querySelector(`[data-guide-int="${orderId}"]`).value.trim();
    if (interiorVal) destination.interiorNumber = interiorVal;

    const order = allOrders.find((o) => o.id === orderId);
    const waWindow = window.open("", "_blank");
    if (waWindow) waWindow.opener = null;

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Generando guía...";

    try {
      const res = await fetch("/.netlify/functions/admin-generate-guide", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({
          orderId,
          weight,
          dims: cajaDims((document.querySelector(`[data-guide-caja="${orderId}"]`) || {}).value),
          provider: rate.provider,
          courier: rate.carrier,
          service: rate.service,
          quotationId: rate.quotationId,
          rateId: rate.rateId,
          carrierSlug: rate.carrierSlug,
          serviceCode: rate.serviceCode,
          destination,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (waWindow) waWindow.close();
        errorEl.textContent = data.error || "No se pudo generar la guía.";
        btn.disabled = false;
        btn.textContent = originalText;
        return;
      }

      if (data.guiaRetenida) {
        if (waWindow) waWindow.close();
        await fetchOrders();
        setStatus(`✅ Guía ${data.order.trackingNumber} generada. Falta pagar ${formatPrice(data.debe)} de envío: le llegó el aviso de pago y la guía le llega cuando apruebes su pago.`);
        return;
      }
      const trackingNumber = data.order.trackingNumber;
      const carrier = data.order.carrier;
      const waNumber = phoneDigits.length === 10 ? "521" + phoneDigits : phoneDigits;

      if (data.whatsappSent) {
        if (waWindow) waWindow.close();
        await fetchOrders();
        setStatus("✅ Guía generada y aviso enviado por WhatsApp desde el número de Alpacca.");
        return;
      }

      if (waNumber) {
        const name = order?.customer?.name || destination.name || "";
        const lines = [
          `¡Hola${name ? " " + name : ""}! 📦 Tu pedido con Alpacca ya va en camino.`,
          "",
          `Número de guía: ${trackingNumber}`,
          `Paquetería: ${carrier}`,
        ];
        const message = lines.join("\n");
        if (waWindow) waWindow.location.href = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
      } else if (waWindow) {
        waWindow.close();
      }

      await fetchOrders();
      setStatus(waNumber
        ? "⚠️ Guía generada. Meta no aceptó el envío automático (revisa que la plantilla \"pedido_enviado\" esté aprobada), así que se abrió tu WhatsApp como respaldo."
        : "Guía generada, pero el pedido no tiene teléfono para avisar por WhatsApp.");
    } catch (err) {
      if (waWindow) waWindow.close();
      errorEl.textContent = "No se pudo conectar con el servidor.";
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  // "review": el pago no coincide con el total del pedido, o llegó después de
  // cancelar. No se surte hasta revisarlo a mano (ver paymentReceivedAfterStatus).
  // "refunded": Mercado Pago reembolsó o hubo contracargo; el stock ya se repuso.
  const STATUS_LABELS = {
    pending: "⏳ Pendiente",
    paid: "✅ Pagado",
    cancelled: "✕ Cancelado",
    failed: "⚠️ Falló",
    review: "🔎 Revisar",
    refunded: "↩️ Reembolsado",
  };

  function sourceLabel(o) {
    return o.source === "mercadopago" ? "💳 Tarjeta" : "🏦 Transferencia";
  }

  /* Mismo número corto que ya ve el cliente (en WhatsApp, en "Mis
     pedidos", y en el panel de éxito al pagar): los primeros 8
     caracteres del id, en mayúsculas -- para que Mae pueda ubicar el
     pedido cuando la clienta le escriba con ese número. */
  function orderNumber(o) {
    return (o.id || "").slice(0, 8).toUpperCase();
  }

  function itemMarca(it) {
    return it.marca || (skuToInfo.get(it.sku) || {}).marca || "";
  }

  /* Precio de TRANSFERENCIA del artículo -- se muestra siempre así en la
     lista y en "Subtotal productos", sin importar con qué se haya pagado
     el pedido (ver totalsBreakdownHTML: la comisión de tarjeta se ve
     aparte, no mezclada en el precio de cada renglón). Prioridad:
     precioBase guardado en el pedido (exacto, pedidos nuevos) -> precio
     actual del mismo SKU en el catálogo/Stock (aproximado, pedidos
     viejos) -> como último recurso, lo que se haya cobrado. */
  function itemPrecioTransferencia(it) {
    if (it.precioBase != null) return it.precioBase;
    const info = skuToInfo.get(it.sku);
    if (info && info.precio) return info.precio;
    return it.precio || 0;
  }

  /* Peso de un artículo -- los pedidos no guardan el peso por renglón
     (solo el peso total ya sumado, en o.weightKg), así que esto es nomás
     para aproximar el peso de pedidos viejos que no tienen o.weightKg,
     buscando el peso actual del mismo SKU en el catálogo/Stock. */
  function itemPeso(it) {
    const info = skuToInfo.get(it.sku);
    return (info && info.peso) || 0;
  }

  /* Piezas totales y peso del paquete. El peso exacto se guarda desde
     esta sesión (o.weightKg); los pedidos de antes no lo tienen, así que
     se aproxima sumando el peso actual de cada SKU. */
  function orderPiecesAndWeight(o) {
    const pieces = (o.items || []).reduce((sum, it) => sum + (it.qty || 0), 0);
    const weightKg = o.weightKg > 0
      ? o.weightKg
      : (o.items || []).reduce((sum, it) => sum + itemPeso(it) * (it.qty || 0), 0);
    return { pieces, weightKg };
  }

  function formatWeight(kg) {
    return `${(kg || 0).toLocaleString("es-MX", { maximumFractionDigits: 2 })} kg`;
  }

  /* Miniatura de un producto. Las fotos de la página se piden chiquitas (unos
     2 KB) para que las listas con muchas fotos abran rápido en el celular. */
  function fotoMini(src) {
    if (!src) return "";
    const local = /^https?:\/\//.test(src) ? (/^https:\/\/(www\.)?alpacca\.mx\//.test(src) ? src.replace(/^https?:\/\/[^/]+/, "") : "") : "/" + src.replace(/^\/+/, "");
    return local ? `/.netlify/images?url=${encodeURIComponent(local)}&w=120&h=120&fit=cover` : src;
  }
  const itemImagen = (it) => (skuToInfo.get(it.sku) || {}).imagen || it.imagen || "";
  const miniHTML = (src) => (src ? `<span class="mini"><img src="${escapeHtml(fotoMini(src))}" alt="" loading="lazy" decoding="async"></span>` : `<span class="mini sin">🛍️</span>`);
  // Foto que no carga: sale la bolsita (con el CSP no sirve el onerror en línea).
  document.addEventListener("error", (e) => {
    const t = e.target;
    if (!t || t.tagName !== "IMG" || !t.closest) return;
    const m = t.closest(".mini");
    if (m) { m.classList.add("sin"); m.textContent = "🛍️"; return; }
    if (t.classList.contains("inv-thumb") && t.src !== INV_IMG_PLACEHOLDER) t.src = INV_IMG_PLACEHOLDER;
  }, true);
  // "Body Mist Bath & Body Works" → "Body Mist": la marca ya sale en el renglón de abajo.
  function sinMarca(nombre, marca) {
    const n = String(nombre || ""), m = String(marca || "").trim();
    if (m.length < 3) return n;
    const i = n.toLowerCase().indexOf(m.toLowerCase());
    if (i < 0) return n;
    const r = (n.slice(0, i) + n.slice(i + m.length)).replace(/\s{2,}/g, " ").replace(/^[\s·—-]+|[\s·—-]+$/g, "");
    return r.length >= 3 ? r[0].toUpperCase() + r.slice(1) : n;
  }
  // Nombre en el checklist: sin repetir la marca y con el tono en rosa.
  function nombreTonoHTML(it) {
    const v = INV_VARIANT_RE.exec(it.nombre || "");
    return `<span class="pk-n">${escapeHtml(sinMarca(v ? v[1] : it.nombre, itemMarca(it)))}</span>${v ? `<span class="pk-tono">${escapeHtml(v[2].replace(/^#/, ""))}</span>` : ""}`;
  }
  // Tira de fotos: las primeras y "+N" con las que faltan.
  function tiraFotosHTML(items, max = 5) {
    const l = items || [];
    if (!l.length) return "";
    const ver = l.length > max ? max - 1 : l.length;
    return `<span class="tira" aria-hidden="true">${l.slice(0, ver).map((it) => miniHTML(itemImagen(it))).join("")}${l.length > ver ? `<span class="mini mas">+${l.length - ver}</span>` : ""}</span>`;
  }
  // Circulito con las iniciales; cada clienta siempre del mismo color.
  function avatarHTML(nombre) {
    const pal = String(nombre || "").trim().split(/\s+/).filter((w) => /\p{L}/u.test(w));
    const ini = ((pal[0] || "?")[0] + (pal.length > 1 ? pal[1][0] : "")).toUpperCase();
    const n = [...normalizeForSearch(String(nombre || "")).trim()].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 997, 7);
    return `<span class="avatar av${n % 6}" aria-hidden="true">${escapeHtml(ini)}</span>`;
  }

  function itemsListHTML(o) {
    const term = currentSearchTerm;
    const quitable = o.status === "pending" && o.hasPaymentProof && (o.items || []).length > 1;
    return (o.items || [])
      .map((it, idx) => {
        const marca = itemMarca(it);
        const precio = itemPrecioTransferencia(it);
        const isMatch = Boolean(term) && (
          (marca && marca.toLowerCase().includes(term)) ||
          (it.nombre && it.nombre.toLowerCase().includes(term))
        );
        const v = INV_VARIANT_RE.exec(it.nombre || "");
        const detalle = [marca ? highlightMatch(marca, term) : "", `${precioLimpio(precio)} c/u`, it.enStock ? "" : "🇰🇷 Corea", it.preorden ? `⏳ preorden (${escapeHtml(String(it.preordenDias || "21").replace("-", " a "))} días)` : ""].filter(Boolean).join(" · ");
        return `<li class="pi${isMatch ? " item-hit" : ""}">${miniHTML(itemImagen(it))}
          <span class="pi-t"><span class="pi-n">${highlightMatch(sinMarca(v ? v[1] : it.nombre, marca), term)}</span>${v ? `<span class="pi-tono">${highlightMatch(v[2].replace(/^#/, ""), term)}</span>` : ""}<span class="pi-d">${detalle}</span></span>
          <span class="pi-r"><b class="pi-q${it.qty > 1 ? " varias" : ""}">×${it.qty}</b><span class="pi-p">${precioLimpio(precio * it.qty)}</span></span>${quitable ? `<span class="pi-x"><label class="cx" title="Márcalo si ya no lo tienes: se quita del pedido y se le reembolsa"><input type="checkbox" data-cancel-check="${o.id}" data-cancel-i="${idx}">✕ Quitar</label>${it.qty > 1 ? `<input type="number" min="1" max="${it.qty}" value="${it.qty}" data-cancel-qty="${o.id}" data-cancel-qi="${idx}" data-labeled="1" aria-label="Piezas a cancelar" class="cx-qty" style="display:none;">` : ""}</span>` : ""}</li>`;
      })
      .join("") + (quitable ? `<li class="cancel-bar"><button type="button" class="btn-secondary cx-abrir" data-cancel-abrir>¿Se agotó algo?</button><span class="cx-acc"><span class="meta" data-cancel-hint="${o.id}">Marca lo que ya no tienes. Se quita del pedido y a la clienta le llega un solo aviso de su reembolso.</span><button type="button" class="btn-primary" data-cancel-multi="${o.id}" disabled>☑️ Cancelar los marcados (reembolso)</button><button type="button" class="btn-secondary" data-cancel-abrir>Dejarlo como estaba</button></span></li>` : "");
  }

  /* Subtotal productos y Envío SIEMPRE a precio de transferencia (nunca
     el inflado con tarjeta), y la Comisión por pago con tarjeta como la
     diferencia contra lo que realmente se cobró (grandTotal) -- así
     siempre cuadra: Subtotal + Envío + Comisión = Total, tanto en
     pedidos nuevos (exacto, con precioBase/shippingMXNBase guardados)
     como en pedidos viejos (aproximado, con el precio actual del
     catálogo). Se usa tanto en la tarjeta del pedido como en el CSV. */
  function orderBreakdown(o) {
    const subtotal = (o.items || []).reduce((sum, it) => sum + itemPrecioTransferencia(it) * it.qty, 0);
    const shippingMXN = o.shippingMXNBase != null ? o.shippingMXNBase : (o.shippingMXN || 0);
    const shippingKoreaMXN = o.shippingKoreaMXN || 0;
    const shippingNacionalMXN = o.shippingNacionalMXN || 0;
    const ex = o.extras || {};
    const extrasBase = (Number(ex.embalajeMXNBase) || 0) + (Number(ex.seguroMXNBase) || 0);
    const cardFeeMXN = o.source === "mercadopago" ? Math.max(0, (o.grandTotal || 0) - subtotal - shippingMXN - extrasBase) : 0;
    return { subtotal, shippingMXN, shippingKoreaMXN, shippingNacionalMXN, cardFeeMXN };
  }

  function totalsBreakdownHTML(o) {
    const { subtotal, shippingMXN, shippingKoreaMXN, shippingNacionalMXN, cardFeeMXN } = orderBreakdown(o);
    const { pieces, weightKg } = orderPiecesAndWeight(o);
    const rows = [];
    if (pieces > 0) {
      rows.push(`<div class="row"><span>📦 Piezas / peso</span><span>${pieces} pieza${pieces === 1 ? "" : "s"}${weightKg > 0 ? ` · ${formatWeight(weightKg)}` : ""}</span></div>`);
    }
    rows.push(`<div class="row"><span>Subtotal productos</span><span>${formatPrice(subtotal)}</span></div>`);
    if (shippingKoreaMXN > 0 || shippingNacionalMXN > 0) {
      if (shippingKoreaMXN > 0) rows.push(`<div class="row"><span>🌏 Envío Corea</span><span>${formatPrice(shippingKoreaMXN)}</span></div>`);
      if (shippingNacionalMXN > 0) rows.push(`<div class="row"><span>🚚 Envío nacional</span><span>${formatPrice(shippingNacionalMXN)}</span></div>`);
    } else if (shippingMXN > 0) {
      rows.push(`<div class="row"><span>Envío</span><span>${formatPrice(shippingMXN)}</span></div>`);
    }
    if (o.extras && o.extras.embalajeMXNBase > 0) {
      rows.push(`<div class="row"><span>📦 Embalaje extra</span><span>${formatPrice(o.extras.embalajeMXNBase)}</span></div>`);
    }
    if (o.extras && o.extras.seguroMXNBase > 0) {
      rows.push(`<div class="row"><span>🛡️ Seguro adicional (de la paquetería): pídelo al hacer su guía</span><span>${formatPrice(o.extras.seguroMXNBase)}</span></div>`);
    }
    if (cardFeeMXN > 0.5) {
      rows.push(`<div class="row fee"><span>💳 Comisión por pago con tarjeta</span><span>${formatPrice(cardFeeMXN)}</span></div>`);
    }
    if (o.descuento > 0) {
      rows.push(`<div class="row" style="color:#9b2c4f;"><span>🎟️ Cupón ${escapeHtml(o.cupon || "")}</span><span>−${formatPrice(o.descuento)}</span></div>`);
    }
    return `<div class="breakdown">${rows.join("")}</div>`;
  }

  /* Texto listo para pegar en el formulario de la paquetería al generar
     la guía de envío. */
  function shippingAddressText(o) {
    const c = o.customer || {};
    const lines = [c.name, c.phone];
    if (c.street || c.colonia) lines.push([c.street, c.colonia].filter(Boolean).join(", "));
    if (c.municipio || c.estado || c.cp) {
      lines.push([c.municipio, c.estado, c.cp ? `CP ${c.cp}` : ""].filter(Boolean).join(", "));
    }
    if (c.referencias) lines.push(`Referencias: ${c.referencias}`);
    return lines.filter(Boolean).join("\n");
  }

  // ¿Son personas distintas? ("Andrea M" y "andrea  m." cuentan como la misma).
  function pmNombreDistinto(a, b) {
    const n = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z ]/g, "").trim().split(/\s+/)[0] || "";
    return n(a) !== n(b);
  }

  // Nombre para mostrar en el pedido: el más completo. Muchas cuentas traen solo
  // un apodo ("Yess", "Angela") y el nombre de verdad viene en el pedido; si son
  // personas distintas manda la dueña de la cuenta y la otra sale como "Para:".
  function nombreReal(o) {
    const limpio = (x) => String(x || "").replace(/\s+/g, " ").trim();
    const n = (x) => x.split(" ").length;
    const cta = limpio(o.cuentaNombre);
    let ped = limpio((o.customer || {}).name);
    // Si aquí solo puso su nombre, se busca el completo en sus otros pedidos.
    const correo = limpio(o.customerEmail).toLowerCase();
    if (correo && n(ped) === 1 && n(cta) === 1) {
      const otro = allOrders.map((x) => (limpio(x.customerEmail).toLowerCase() === correo ? limpio((x.customer || {}).name) : ""))
        .filter((x) => n(x) > 1 && !pmNombreDistinto(x, ped)).sort((x, y) => y.length - x.length)[0];
      if (otro) ped = otro;
    }
    if (!cta || !ped) return { nombre: ped || cta, otro: "" };
    const [c1, p1] = [cta, ped].map((x) => normalizeForSearch(x).split(" ")[0]);
    const misma = !pmNombreDistinto(cta, ped) || (Math.min(c1.length, p1.length) >= 3 && (c1.startsWith(p1) || p1.startsWith(c1)));
    if (misma) return { nombre: n(ped) > n(cta) || (n(ped) === n(cta) && ped.length >= cta.length) ? ped : cta, otro: "" };
    return n(cta) === 1 && n(ped) > 1 ? { nombre: ped, otro: `Cuenta: ${cta}` } : { nombre: cta, otro: `Para: ${ped}` };
  }
  // 5571087746 -> 55 7108 7746 (o 656 123 4567 fuera de CDMX, Guadalajara y Monterrey).
  function telBonito(phone, pais) {
    const d = String(phone || "").replace(/\D/g, "").slice(-10);
    if (d.length !== 10) return String(phone || "");
    return (pais === "US" ? "+1 " : "") + (pais !== "US" && /^(55|56|33|81)/.test(d) ? d.replace(/(..)(....)(....)/, "$1 $2 $3") : d.replace(/(...)(...)(....)/, "$1 $2 $3"));
  }

  function customerHTML(o) {
    const c = o.customer || {};
    const hasAddress = c.street || c.colonia || c.municipio || c.estado;
    const wa = waLinkFromPhone(c.phone, c.phoneCountry);
    const tel = c.phoneCountry === "US" ? "+1" + c.phone : c.phone;
    const otra = o.cuentaNombre && pmNombreDistinto(o.cuentaNombre, c.name);
    return `
      <div class="customer dato-clienta">
        <div class="dc-t"><b>${otra ? "📦 Para: " : ""}${otra ? escapeHtml(c.name || "(sin nombre)") : perfilLink(c.name || o.cuentaNombre || "(sin nombre)", { email: o.customerEmail || c.email, tel: c.phone, nombre: c.name })}</b>
          ${otra ? `<span>Cuenta: ${perfilLink(o.cuentaNombre, { email: o.customerEmail || c.email, tel: c.phone, nombre: o.cuentaNombre })}</span>` : ""}
          ${hasAddress ? `<span>${escapeHtml([c.street, c.colonia, c.municipio, c.estado].filter(Boolean).join(", "))}${c.cp ? ", CP " + escapeHtml(c.cp) : ""}</span>` : c.cp ? `<span>CP ${escapeHtml(c.cp)}</span>` : ""}
          ${c.referencias ? `<span class="dc-ref">Ref: ${escapeHtml(c.referencias)}</span>` : ""}</div>
        <div class="dc-b">
          ${wa ? `<a class="dc-wa" href="${escapeHtml(wa)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
          ${c.phone ? `<a href="tel:${escapeAttr(tel)}">📞 ${c.phoneCountry === "US" ? "🇺🇸 " : ""}${escapeHtml(c.phone)}</a>` : ""}
          ${hasAddress ? `<button type="button" data-copy-address="${o.id}">📋 Copiar dirección</button>` : ""}
        </div>
      </div>`;
  }

  function proofLinkHTML(o) {
    let html = o.hasPaymentProof ? `<div style="margin-top:8px;"><button type="button" data-view-proof="${escapeHtml(o.id)}" style="font-size: 14px;font-weight:700;color:#0b6bc2;text-decoration:none;background:none;border:none;padding:0;cursor:pointer;">📎 Ver comprobante de pago${(o.proofsMore || []).length ? " 1" : ""}</button>${(o.proofsMore || []).map((m) => ` <button type="button" data-view-proof="${escapeHtml(o.id)}" data-view-proof-n="${m.n}" style="font-size: 14px;font-weight:700;color:#0b6bc2;text-decoration:none;background:none;border:none;padding:0 0 0 10px;cursor:pointer;">📎 Comprobante ${m.n + 1}</button>`).join("")}</div>` : "";
    // Transferencia por confirmar y todavía sin comprobante: se nota y se le puede recordar.
    if (o.status === "pending" && o.source !== "mercadopago" && !o.hasPaymentProof) {
      const wa = waLinkFromPhone(o.customer && o.customer.phone, o.customer && o.customer.phoneCountry);
      const nombre = ((o.customer && o.customer.name) || "").trim().split(/\s+/)[0];
      const txt = `Hola${nombre ? ` ${nombre}` : ""} 💕 vi tu pedido #${orderNumber(o)} por ${formatPrice(o.grandTotal)}. Cuando hagas tu transferencia, sube tu comprobante en alpacca.mx > Mi cuenta > Mis pedidos (o mándamelo por aquí) para confirmarlo 🌸`;
      html += `<div style="margin-top:8px;background:#fff8ea;border:1px solid #f6dcbd;border-radius:12px;padding:8px 12px;font-size:14px;">⏳ <b>Todavía no sube su comprobante.</b> En cuanto lo suba, aquí te sale el botón "Ver comprobante de pago".${wa ? ` <a class="btn-secondary" style="text-decoration:none;margin-left:6px;padding:4px 10px;font-size:13px;" target="_blank" rel="noopener" href="${escapeHtml(`${wa}?text=${encodeURIComponent(txt)}`)}">💬 Recordárselo por WhatsApp</a>` : ""}</div>`;
    }
    // Diferencia de un pedido editado (le agregaste cosas ya pagado).
    const pagado = o.montoPagado != null ? Number(o.montoPagado) : null;
    const debe = o.status === "paid" && pagado != null ? Math.round(((Number(o.grandTotal) || 0) - pagado) * 100) / 100 : 0;
    const extras = o.proofsExtra || [];
    if (debe > 0.5 || extras.length) {
      const fila = (p) => `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px;font-size:14px;"><button type="button" data-view-proof="${escapeHtml(o.id)}" data-view-proof-extra="${p.n}" style="font-weight:700;color:#0b6bc2;background:none;border:none;padding:0;cursor:pointer;">📎 Comprobante de la diferencia${extras.length > 1 ? ` ${p.n + 1}` : ""}</button><span class="meta">${formatPrice(p.monto)} · ${new Date(p.at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })} · ${{ revision: "🔎 por revisar", aprobado: "✅ aprobado", rechazado: "❌ rechazado" }[p.status] || p.status}</span></div>`;
      html += `<div style="background:${debe > 0.5 ? "#fff8ea" : "#f1faf4"};border:1px solid ${debe > 0.5 ? "#f6dcbd" : "#cfe9d9"};border-radius:12px;padding:10px 12px;margin:10px 0;">
        <div style="font-weight:700;font-size:14px;">${debe > 0.5 ? `💳 Le falta pagar ${formatPrice(debe)} de ${o.cargoEnvio ? "envío de la caja" : "diferencia"}` : "✅ Diferencia pagada"}</div>
        ${debe > 0.5 ? `<div class="meta">Pagó ${formatPrice(pagado)} y el total nuevo es ${formatPrice(o.grandTotal)}. Ella puede subir su comprobante en Mis pedidos.</div>` : ""}
        ${extras.map(fila).join("")}
        ${debe > 0.5 ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="btn-primary" data-diff-pagado="${o.id}" style="padding:6px 12px;font-size:13px;">✅ Ya me pagó la diferencia</button>
          ${extras.some((p) => p.status === "revision") ? `<button type="button" class="btn-secondary" data-diff-rechazar="${o.id}" style="padding:6px 12px;font-size:13px;">❌ Rechazar comprobante</button>` : ""}
        </div>` : ""}
      </div>`;
    }
    return html;
  }

  document.addEventListener("click", async (e) => {
    const ok = e.target.closest("[data-diff-pagado]");
    const no = e.target.closest("[data-diff-rechazar]");
    const btn = ok || no;
    if (!btn) return;
    let body;
    if (ok) { if (!confirm("¿Ya te pagó la diferencia? Le llega el aviso de que quedó todo pagado (y su guía, si ya estaba hecha).")) return; body = { orderId: ok.dataset.diffPagado, pagado: true }; }
    else { const motivo = prompt("¿Por qué lo rechazas? (se lo mandamos a la clienta)", "No encontramos tu transferencia, revisa el comprobante."); if (motivo == null) return; body = { orderId: no.dataset.diffRechazar, rechazar: true, motivo }; }
    btn.disabled = true;
    try {
      const res = await fetch("/.netlify/functions/admin-order-diff", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
      (data.orders || []).forEach((u) => { const i = allOrders.findIndex((x) => x.id === u.id); if (i >= 0) allOrders[i] = u; });
      showToast(ok ? (data.guiaEnviada ? "✅ Diferencia pagada y ya le llegó su guía." : "✅ Diferencia marcada como pagada.") : "Comprobante rechazado; ya le avisé.");
      applyFilters();
      refrescarInicio();
    } catch (err) { alert(err.message); btn.disabled = false; }
  });

  const SUPPLIER_URL = "https://www.asianbeautywholesale.com/en/home.html";

  // Solo los productos que NO están "en stock" hay que comprarlos de
  // nuevo al proveedor (los que ya están en stock ya los tiene Mae) --
  // por eso el botón no aparece o el prompt sale vacío si el pedido es
  // 100% de productos en stock.
  function supplierSourceableItems(o) {
    return (o.items || []).filter((it) => !it.enStock);
  }

  function buildSupplierPrompt(o) {
    const items = supplierSourceableItems(o);
    if (!items.length) return "";
    const itemLines = items
      .map((it) => {
        const marca = itemMarca(it);
        const label = marca ? `${marca} - ${it.nombre}` : it.nombre;
        return `- ${label} (cantidad: ${it.qty})`;
      })
      .join("\n");
    return `Necesito que armes un carrito de compra en Asian Beauty Wholesale (${SUPPLIER_URL}) con estos productos exactos, para surtir un pedido real de una clienta.

PASOS:

1. Ve a ${SUPPLIER_URL}. Si ya hay una sesión iniciada en el sitio, úsala. Si pide iniciar sesión, DETENTE y avísame -- no inicies sesión tú.

2. Busca cada uno de estos productos con el buscador del sitio y agrégalo al carrito con la cantidad indicada. Si no encuentras una coincidencia exacta, busca el más parecido por nombre/marca/presentación y avísame cuál elegiste para que yo lo confirme antes de pagar:

${itemLines}

3. NO completes la compra ni el pago bajo ninguna circunstancia -- solo deja todo listo en el carrito. Yo voy a revisar cada producto y voy a darle clic a pagar yo misma.

4. Al final dime, para cada producto: si lo encontraste exacto o fue una aproximación (y cuál fue), y confírmame que el carrito ya tiene todo lo que pedí y está listo para que yo pague.`;
  }

  function supplierPromptBlockHTML(o) {
    // No tiene caso pedirle al proveedor los productos de un pedido
    // cancelado o que no se pudo cobrar.
    if (o.status === "cancelled" || o.status === "failed") return "";
    if (!buildSupplierPrompt(o)) return "";
    return `
      <div class="edit-block">
        <button type="button" class="btn-secondary edit-toggle" data-supplier-prompt-toggle="${o.id}">🛍️ Pedir a Asian Beauty Wholesale</button>
        <div class="guide-form" id="supplier-prompt-form-${o.id}">
          <p class="edit-hint">Copia este prompt y pégalo en Claude en Chrome (con Asian Beauty Wholesale abierto) -- él arma el carrito con estos productos, tú nada más revisas y le das pagar.</p>
          <textarea readonly id="supplier-prompt-text-${o.id}" rows="12" style="width:100%;font-family:monospace;font-size: 14px;padding:8px;box-sizing:border-box;"></textarea>
          <div class="row">
            <button type="button" class="btn-secondary" data-supplier-prompt-copy="${o.id}">📋 Copiar prompt</button>
            <a href="${SUPPLIER_URL}" target="_blank" rel="noopener" class="btn-secondary" style="text-decoration:none;display:inline-flex;align-items:center;">🔗 Abrir Asian Beauty Wholesale</a>
          </div>
        </div>
      </div>`;
  }

  function toggleSupplierPromptForm(orderId) {
    const form = document.getElementById(`supplier-prompt-form-${orderId}`);
    if (!form) return;
    const opening = !form.classList.contains("open");
    form.classList.toggle("open");
    if (opening) {
      const order = allOrders.find((o) => o.id === orderId);
      const textarea = document.getElementById(`supplier-prompt-text-${orderId}`);
      if (order && textarea) textarea.value = buildSupplierPrompt(order);
    }
  }

  function copySupplierPrompt(orderId, btn) {
    const textarea = document.getElementById(`supplier-prompt-text-${orderId}`);
    if (!textarea) return;
    const showCopied = () => {
      const original = btn.textContent;
      btn.textContent = "✅ ¡Copiado!";
      setTimeout(() => { btn.textContent = original; }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(textarea.value).then(showCopied).catch(() => {
        setStatus("No se pudo copiar. Selecciona el texto del cuadro manualmente.");
      });
    } else {
      setStatus("No se pudo copiar. Selecciona el texto del cuadro manualmente.");
    }
  }

  function wireSupplierPromptButtons(container) {
    container.querySelectorAll("[data-supplier-prompt-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => toggleSupplierPromptForm(btn.dataset.supplierPromptToggle));
    });
    container.querySelectorAll("[data-supplier-prompt-copy]").forEach((btn) => {
      btn.addEventListener("click", () => copySupplierPrompt(btn.dataset.supplierPromptCopy, btn));
    });
  }

  /* Nota interna (NUNCA se le muestra al cliente): el número de pedido
     que da Asian Beauty Wholesale al comprarle, para que Mae pueda
     relacionar un pedido de su tienda con su compra al proveedor. Se
     guarda con su propio botón, igual que el número de guía -- no se
     manda solo al escribir. */
  function supplierNoteBlockHTML(o) {
    return `
      <div class="supplier-note-block">
        <p class="hint">📝 Número de pedido en ABW (solo para tu organización -- nunca se le muestra al cliente)</p>
        <div class="row">
          <input type="text" placeholder="Ej. 10293-AB" data-supplier-order-number="${o.id}" value="${escapeHtml(o.supplierOrderNumber || "")}" />
          <button type="button" class="btn-secondary" data-save-supplier-order="${o.id}">💾 Guardar</button>
        </div>
      </div>`;
  }

  async function saveSupplierOrderNumber(orderId, btn) {
    const input = document.querySelector(`[data-supplier-order-number="${orderId}"]`);
    if (!input) return;
    const supplierOrderNumber = input.value.trim();
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Guardando...";
    try {
      const res = await fetch("/.netlify/functions/admin-update-supplier-order", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ orderId, supplierOrderNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "No se pudo guardar la nota.");
        return;
      }
      const order = allOrders.find((o) => o.id === orderId);
      if (order) order.supplierOrderNumber = supplierOrderNumber;
      btn.textContent = "✅ Guardado";
      setTimeout(() => { btn.textContent = originalText; }, 1500);
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    } finally {
      btn.disabled = false;
    }
  }

  function wireSupplierNoteButtons(container) {
    container.querySelectorAll("[data-save-supplier-order]").forEach((btn) => {
      btn.addEventListener("click", () => saveSupplierOrderNumber(btn.dataset.saveSupplierOrder, btn));
    });
    container.querySelectorAll("[data-supplier-order-number]").forEach((input) => {
      input.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const orderId = input.dataset.supplierOrderNumber;
        const btn = document.querySelector(`[data-save-supplier-order="${orderId}"]`);
        if (btn) saveSupplierOrderNumber(orderId, btn);
      });
    });
  }

  function wireProofLinkButtons(container) {
    container.querySelectorAll("[data-view-proof]").forEach((btn) => {
      btn.addEventListener("click", () => galeriaAbrir(btn));
    });
  }

  // La clave de admin ya NO va en la URL (quedaba guardada en el
  // historial del navegador y en los logs del servidor) -- se manda
  // como header, igual que el resto de las llamadas a /admin-*.
  //
  // El comprobante se muestra en un visor DENTRO de la misma página
  // (ver #proof-viewer-overlay en admin.html), no en una pestaña nueva
  // -- se probó abrir una pestaña con window.open() + blob:, pero eso
  // se rompe según el navegador: en Chrome, window.open("", "_blank",
  // "noopener") regresa null (no se puede redirigir después) y en
  // Safari/WebKit la pestaña nueva simplemente no logra cargar un
  // blob: creado en la ventana de origen -- en ambos casos se quedaba
  // en blanco para siempre. Un <iframe> en la MISMA página con el
  // mismo blob: sí funciona en todos los navegadores probados.
  let currentProofBlobUrl = null;

  // Las fotos van en un <img> ajustado a la ventana (en el <iframe>, el
  // iPhone las mostraba a tamaño real y había que deslizarse para verlas
  // completas). Los PDF, o si la foto no se puede mostrar, siguen en el
  // <iframe>.
  function showProofIn(kind) {
    const isImg = kind === "img";
    document.getElementById("proof-viewer-frame").style.display = isImg ? "none" : "block";
    document.getElementById("proof-viewer-img-wrap").style.display = isImg ? "block" : "none";
    document.getElementById("proof-viewer-hint").style.display = isImg ? "block" : "none";
  }

  function setProofZoom(zoomed) {
    const img = document.getElementById("proof-viewer-img");
    img.dataset.zoomed = zoomed ? "1" : "";
    img.style.width = zoomed ? "auto" : "100%";
    img.style.height = zoomed ? "auto" : "100%";
    img.style.maxWidth = zoomed ? "none" : "";
    img.style.cursor = zoomed ? "zoom-out" : "zoom-in";
  }

  function openProofViewer(blobUrl, contentType) {
    if (currentProofBlobUrl && currentProofBlobUrl !== blobUrl) URL.revokeObjectURL(currentProofBlobUrl);
    currentProofBlobUrl = blobUrl;
    const frame = document.getElementById("proof-viewer-frame");
    const img = document.getElementById("proof-viewer-img");
    if (contentType === "application/pdf") {
      showProofIn("frame");
      frame.src = blobUrl;
    } else {
      setProofZoom(false);
      showProofIn("img");
      img.onerror = () => {
        img.onerror = null;
        showProofIn("frame");
        frame.src = blobUrl;
      };
      img.src = blobUrl;
    }
    document.getElementById("proof-viewer-overlay").style.display = "flex";
  }

  function closeProofViewer() {
    galeria = null; galeriaUI();
    document.getElementById("proof-viewer-overlay").style.display = "none";
    document.getElementById("proof-viewer-frame").src = "about:blank";
    const img = document.getElementById("proof-viewer-img");
    img.onerror = null;
    img.removeAttribute("src");
    if (currentProofBlobUrl) {
      URL.revokeObjectURL(currentProofBlobUrl);
      currentProofBlobUrl = null;
    }
  }

  /* Galería del visor: al abrir un archivo, los demás del mismo apartado
     (comprobantes, facturas, capturas, fotos) se pasan con flechas o
     deslizando, sin salir del visor. */
  let galeria = null; // { items: [{ url, label }], i }
  const GALERIA_SEL = "[data-swm-file], [data-view-proof], [data-pv-file]";
  function galeriaUrl(el) {
    if (el.dataset.swmFile) return `/.netlify/functions/admin-swm?archivo=${encodeURIComponent(el.dataset.swmFile)}`;
    if (el.dataset.pvFile) return `/.netlify/functions/admin-preventa?archivo=${encodeURIComponent(el.dataset.pvFile)}`;
    const ex = el.dataset.viewProofExtra, n = el.dataset.viewProofN;
    return `/.netlify/functions/admin-payment-proof?orderId=${encodeURIComponent(el.dataset.viewProof)}${ex != null && ex !== "" ? `&extra=${encodeURIComponent(ex)}` : ""}${n != null && n !== "" ? `&n=${encodeURIComponent(n)}` : ""}`;
  }
  // Abre el archivo del botón y arma la lista con los de su mismo apartado.
  function galeriaAbrir(btn) {
    const caja = btn.closest(".pack-caps, .swm-card, .ps-wrap, .order-card, .card, .pv-card, [id^='pv-ap-']") || btn.parentElement;
    const vistos = new Set(); const items = [];
    caja.querySelectorAll(GALERIA_SEL).forEach((el) => {
      const url = galeriaUrl(el); if (vistos.has(url)) return; vistos.add(url);
      items.push({ url, label: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) });
    });
    // Si todos dicen lo mismo (ej. "Ver 3 capturas"), el contador no lo repite.
    if (new Set(items.map((x) => x.label)).size <= 1) items.forEach((x) => { x.label = ""; });
    const url = galeriaUrl(btn);
    let i = items.findIndex((x) => x.url === url);
    if (i < 0) { items.unshift({ url, label: "" }); i = 0; }
    galeria = { items, i };
    return galeriaCargar(i, btn);
  }
  // Baja un archivo (con un reintento) y lo guarda para no volver a bajarlo.
  async function galeriaBajar(it) {
    if (it.blob) return it.blob;
    if (it.cargando) return it.cargando;
    it.cargando = (async () => {
      for (let intento = 0; intento < 3; intento++) {
        try {
          const res = await fetch(it.url, { headers: { "x-admin-key": adminKey }, cache: "no-store" });
          if (!res.ok) throw new Error("HTTP " + res.status);
          it.blob = await res.blob();
          return it.blob;
        } catch (err) { if (intento === 2) throw err; await new Promise((r) => setTimeout(r, 600 * (intento + 1))); }
      }
    })().finally(() => { it.cargando = null; });
    return it.cargando;
  }
  async function galeriaCargar(i, btn) {
    if (!galeria) return;
    const g = galeria, n = g.items.length;
    g.i = ((i % n) + n) % n;
    const it = g.items[g.i];
    const original = btn && btn.textContent;
    if (btn) { btn.disabled = true; btn.textContent = "Cargando..."; }
    g.error = false;
    galeriaUI(!it.blob);
    const img = document.getElementById("proof-viewer-img");
    if (!it.blob && img) img.style.opacity = ".35";
    try {
      const blob = await galeriaBajar(it);
      if (galeria === g && g.items[g.i] === it) openProofViewer(URL.createObjectURL(blob), blob.type);
    } catch (err) {
      const abierto = document.getElementById("proof-viewer-overlay").style.display === "flex";
      if (!abierto) { alert("No se pudo abrir el archivo."); galeria = null; }
      else if (galeria === g && g.items[g.i] === it) g.error = true;
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = original; }
      if (galeria === g && g.items[g.i] === it) { if (img) img.style.opacity = ""; galeriaUI(false); }
    }
    // Deja listas la siguiente y la anterior para que el cambio sea inmediato.
    if (galeria === g && n > 1) [g.i + 1, g.i - 1].forEach((k) => galeriaBajar(g.items[((k % n) + n) % n]).catch(() => {}));
  }
  function galeriaUI(cargando) {
    const varios = galeria && galeria.items.length > 1;
    ["proof-prev", "proof-next"].forEach((id) => { const b = document.getElementById(id); if (b) b.style.display = varios ? "flex" : "none"; });
    const c = document.getElementById("proof-count");
    if (!c) return;
    c.style.color = galeria && galeria.error ? "#b3261e" : "";
    c.textContent = !galeria ? "" : galeria.error
      ? `⚠️ No se pudo cargar la ${galeria.i + 1} de ${galeria.items.length} · toca aquí para reintentar`
      : varios ? `${galeria.i + 1} de ${galeria.items.length}${galeria.items[galeria.i].label ? ` · ${galeria.items[galeria.i].label}` : ""}${cargando ? " · cargando…" : ""}` : "";
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest("#proof-count") && galeria && galeria.error) { galeriaCargar(galeria.i); return; }
    const b = e.target.closest && e.target.closest("#proof-prev, #proof-next");
    if (!b || !galeria) return;
    e.preventDefault(); galeriaCargar(galeria.i + (b.id === "proof-next" ? 1 : -1));
  });
  document.addEventListener("keydown", (e) => {
    if (!galeria || document.getElementById("proof-viewer-overlay").style.display !== "flex") return;
    if (e.key === "ArrowRight") galeriaCargar(galeria.i + 1);
    if (e.key === "ArrowLeft") galeriaCargar(galeria.i - 1);
  });
  // Deslizar a los lados (solo si la foto no está ampliada).
  (() => {
    const wrap = document.getElementById("proof-viewer-img-wrap");
    if (!wrap) return;
    let x0 = null, y0 = 0;
    wrap.addEventListener("touchstart", (e) => { if (e.touches.length !== 1) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    wrap.addEventListener("touchend", (e) => {
      if (x0 == null || !galeria || galeria.items.length < 2) return;
      if (document.getElementById("proof-viewer-img").dataset.zoomed) { x0 = null; return; }
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) galeriaCargar(galeria.i + (dx < 0 ? 1 : -1));
    }, { passive: true });
  })();

  async function viewPaymentProof(orderId, btn, extra, n) {
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Cargando...";
    try {
      const res = await fetch(`/.netlify/functions/admin-payment-proof?orderId=${encodeURIComponent(orderId)}${extra != null && extra !== "" ? `&extra=${encodeURIComponent(extra)}` : ""}${n != null && n !== "" ? `&n=${encodeURIComponent(n)}` : ""}`, {
        headers: { "x-admin-key": adminKey },
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const blob = await res.blob();
      openProofViewer(URL.createObjectURL(blob), blob.type);
    } catch (err) {
      setStatus("No se pudo cargar el comprobante de pago.");
    } finally {
      btn.disabled = false;
      btn.textContent = original;
    }
  }

  /* Solo en pedidos ya pagados: captura el número de guía y arma, con un
     clic, el mensaje de WhatsApp para avisarle al cliente que su pedido
     ya va en camino (abre WhatsApp con todo escrito, listo para mandar). */
  /* Skydropx tardó en dar el número de guía: botón para ir por él. */
  function skyGuiaBtn(guia, attrs) {
    if (!/Skydropx \(envío/i.test(String(guia || ""))) return "";
    return ` <button type="button" class="btn-primary" data-sky-guia ${attrs} style="padding:4px 10px;font-size:13px;margin-left:6px;">🔄 Buscar número de guía</button>`;
  }
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-sky-guia]");
    if (!btn) return;
    btn.disabled = true;
    const antes = btn.textContent;
    btn.textContent = "Buscando...";
    try {
      const res = await fetch("/.netlify/functions/admin-skydropx-guia", {
        method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify(btn.dataset.envio ? { envioId: btn.dataset.envio } : { orderId: btn.dataset.order }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.guia) { alert(data.error || "No se pudo consultar Skydropx."); btn.disabled = false; btn.textContent = antes; return; }
      showToast(`✅ Guía ${data.guia} lista. Ya sale en "Envíos del día".`);
      if (data.labelUrl) window.open(data.labelUrl, "_blank", "noopener");
      fetchOrders();
      if (typeof loadSwm === "function") loadSwm({ quiet: true });
    } catch (err) {
      alert("No se pudo consultar Skydropx.");
      btn.disabled = false; btn.textContent = antes;
    }
  });

  function trackingBlockHTML(o) {
    if (o.status !== "paid") return "";
    const shippedInfo = o.trackingNumber
      ? `<p class="shipped-info">🚚 Enviado${o.carrier ? " · " + escapeHtml(o.carrier) : ""} · Guía: ${escapeHtml(o.trackingNumber)}${skyGuiaBtn(o.trackingNumber, `data-order="${escapeHtml(o.id)}"`)}</p>${cajasHTMLAdmin(o.cajasEnvio && o.cajasEnvio.length ? o.cajasEnvio : cajasConGuiaAdmin(o, false))}`
      : o.envioParcial ? `<p class="shipped-info" style="background:#fff8ea;">📦 Enviado parcialmente (envío ${escapeHtml(o.envioParcial.folio || "")}): ${(o.envioParcial.cajas || []).map((c) => `caja ${c.n} · ${escapeHtml(c.guia)}`).join(", ")}. Falta la guía de otra caja.</p>${cajasHTMLAdmin(o.envioParcial.cajas || [])}`
      : "";
    return `
      <div class="tracking-block">
        ${shippedInfo}
        <div class="tracking-row">
          <input aria-label="Número de guía" type="text" placeholder="Número de guía" data-tracking-number="${o.id}" value="${escapeHtml(o.trackingNumber || "")}" />
          <input aria-label="Paquetería (opcional)" type="text" placeholder="Paquetería (opcional)" data-tracking-carrier="${o.id}" value="${escapeHtml(o.carrier || "")}" />
        </div>
        <button type="button" class="btn-secondary" data-send-tracking="${o.id}">💬 ${o.trackingNumber ? "Actualizar y avisar por WhatsApp" : "Guardar y avisar por WhatsApp"}</button>
      </div>`;
  }

  /* Solo en pedidos pagados: botón para generar la guía real con Envíos
     Perros (cotiza, tú eliges la paquetería y se genera + avisa por
     WhatsApp). Caja fija 2x2x2 cm, solo el peso lo escribes tú. */
  /* Pedidos con SEGURO adicional (casilla del checkout): la guía se hace A
     MANO en la paquetería para contratar el seguro. Aquí no se genera. */
  const conSeguro = (o) => !!(o && o.extras && o.extras.seguro);
  function avisoSeguroHTML(os) {
    const lista = os.map((o) => `#${orderNumber(o)} (seguro ${formatPrice(o.extras.seguroMXNBase || o.extras.seguroMXN || 0)})`).join(", ");
    return `<div style="background:#e8f2fc;border:2px solid #7fb2e5;border-radius:12px;padding:10px 12px;margin:8px 0;font-size:14px;">
      <b>🛡️ ${os.length > 1 ? "Estos pedidos llevan" : "Este pedido lleva"} SEGURO: ${escapeHtml(lista)}</b>
      <div style="margin-top:4px;">⚠️ <b>La guía la tienes que hacer A MANO</b> en la paquetería (contratando el seguro por el valor del pedido). <b>Aquí no se puede generar.</b> Cuando la tengas, pega el número de guía en el pedido.</div>
    </div>`;
  }

  /* Prompt para que Claude en Chrome llene la guía con seguro en Envíos
     Perros: dirección, medidas, valor a asegurar y cuánto puede costar para
     ganar mínimo $100. Se detiene antes de pagar: Mae da el visto bueno. */
  const GUIA_SEGURO_URL = "https://app.enviosperros.com";
  const GANANCIA_MIN = 100;
  const segCajas = new Map(); // ids de los pedidos -> { os, dir, v }
  // Los pedidos que van en la misma caja que este (ligados y sin enviar).
  const segMismaCaja = (o) => [o, ...allOrders.filter((x) => o.envioJunto && x.id !== o.id && x.envioJunto === o.envioJunto && x.status === "paid" && !x.trackingNumber && orderBucket(x) === "por_enviar")];
  function segPagado(os) {
    const envio = os.reduce((t, o) => t + (Number(o.shippingNacionalMXN != null ? o.shippingNacionalMXN : o.shippingMXN) || 0), 0);
    const seguro = os.reduce((t, o) => t + (Number(o.extras && (o.extras.seguroMXNBase || o.extras.seguroMXN)) || 0), 0);
    return { envio, seguro, total: envio + seguro, tope: Math.max(0, envio + seguro - GANANCIA_MIN) };
  }
  function segFaltas(d) {
    const out = [];
    if (!String(d.nombre || "").trim()) out.push("el nombre");
    if (!String(d.calle || "").trim()) out.push("la calle"); else if (!/\d/.test(d.calle)) out.push("el número de la calle");
    if (!String(d.colonia || "").trim()) out.push("la colonia");
    if (!/^\d{5}$/.test(String(d.cp || "").trim())) out.push("el código postal");
    if (String(d.telefono || "").replace(/\D/g, "").length < 10) out.push("el teléfono");
    return out;
  }
  function segPrompt({ os, dir: d, v }) {
    const p = segPagado(os);
    const linea = (k, x) => `- ${k}: ${String(x || "").trim() || "(no lo tengo: pregúntame)"}`;
    const n = (x) => String(x || "").trim() || "(pregúntame)";
    return `Ayúdame a hacer una guía de envío CON SEGURO en Envíos Perros (${GUIA_SEGURO_URL}). Ya tengo mi sesión abierta.

REGLAS
- Llena todo, pero NO generes, pagues ni confirmes la guía hasta que yo te escriba "genérala". Una guía hecha no se puede corregir.
- Usa los datos exactamente como están aquí. No inventes nada: si falta algo o la página no lo acepta, detente y pregúntame.
- La guía TIENE que llevar seguro. Si no encuentras la opción o esa paquetería no la da, detente y avísame.
- No recargues saldo ni metas datos de tarjeta.

DATOS
Remitente: mi dirección guardada (Maelyn Arias, Ciudad Juárez).

Destinatario:
${linea("Nombre", d.nombre)}
${linea("Teléfono", String(d.telefono || "").replace(/\D/g, "").slice(-10))}
${linea("Calle y número", d.calle)}
${linea("Colonia", d.colonia)}
${linea("Ciudad o municipio", d.ciudad)}
${linea("Estado", d.estado)}
${linea("Código postal", d.cp)}
- Referencias (máximo 25 letras, acórtalas si no caben): ${String(d.referencias || "").trim() || "Sin referencias"}
Separa la calle, el número exterior y el interior en sus casillas. La colonia va en su casilla, no junto con la calle.

Paquete:
- 1 caja de ${n(v.largo)} × ${n(v.ancho)} × ${n(v.alto)} cm (largo × ancho × alto)
- Peso: ${n(v.peso)} kg
- Contenido: productos de cuidado personal y cosméticos

Seguro:
- Actívalo y pon como valor declarado (valor de la mercancía) $${n(v.valor)} MXN. Es lo que valen los productos, sin contar el envío.

PASOS
1. Entra a crear un envío y llena remitente, destinatario y paquete.
2. Activa el seguro con ese valor declarado.
3. Compara las paqueterías que acepten el seguro y elige la más barata con entrega a domicilio.
4. Detente y dame este resumen: nombre, dirección completa, peso, paquetería, días de entrega, costo de la guía, costo del seguro y total.
5. La clienta ya pagó ${formatPrice(p.total)} (envío ${formatPrice(p.envio)} + seguro ${formatPrice(p.seguro)}). Dime cuánto gano: ${formatPrice(p.total)} menos el total. Tengo que ganar mínimo ${formatPrice(GANANCIA_MIN)}, así que guía + seguro no deben pasar de ${formatPrice(p.tope)}. Si se pasa, avísame.
6. Cuando te escriba "genérala", hazla, descarga la etiqueta en PDF tamaño térmico (4x6) y dame la paquetería y el número de guía completo.`;
  }
  function guiaSeguroHTML(os, dir) {
    const c0 = os[0].customer || {};
    const d = dir || { nombre: c0.name, telefono: c0.phone, calle: c0.street, colonia: c0.colonia, ciudad: c0.municipio, estado: c0.estado, cp: c0.cp, referencias: c0.referencias };
    const key = os.map((o) => o.id).sort().join(",");
    const kg = os.reduce((t, o) => { try { return t + (orderPiecesAndWeight(o).weightKg || 0); } catch (e) { return t; } }, 0);
    const caja = cajaDims(CAJA_DEF) || {};
    const v = (segCajas.get(key) || {}).v || { peso: String(Math.max(1, Math.ceil(kg - 1e-9))), largo: String(caja.largo || ""), ancho: String(caja.ancho || ""), alto: String(caja.alto || ""),
      valor: String(Math.ceil(os.reduce((t, o) => t + (Number(o.subtotalBase != null ? o.subtotalBase : o.subtotal) || 0), 0))) };
    segCajas.set(key, { os, dir: d, v });
    const p = segPagado(os);
    const faltas = segFaltas(d);
    const dueña = (os.find((o) => o.cuentaNombre) || {}).cuentaNombre || "";
    const inp = (k, l) => `<label>${l}<input data-seg-f="${k}" type="text" inputmode="decimal" value="${escapeHtml(v[k])}"></label>`;
    return `<div data-seg="${escapeHtml(key)}" style="background:#fff;border:1px solid #cfe0f3;border-radius:12px;padding:10px 12px;margin:8px 0;">
      <b>🤖 Que Claude en Chrome te haga la guía</b>
      <div class="meta" style="margin-top:2px;">Pesa la caja, corrige estos datos si hace falta, copia el prompt y pégalo en Claude en Chrome con Envíos Perros abierto. Llena todo y se detiene antes de pagar para que tú le digas “genérala”.</div>
      ${faltas.length ? `<div style="color:#b33660;font-size:14px;margin-top:6px;">⚠️ A su dirección le falta ${escapeHtml(faltas.join(", "))}. Pídeselo antes de hacer la guía.</div>` : ""}
      ${d.nombre && dueña && pmNombreDistinto(d.nombre, dueña) ? `<div style="color:#b33660;font-size:14px;margin-top:6px;">⚠️ La guía sale a nombre de ${escapeHtml(d.nombre)}, pero la cuenta es de ${escapeHtml(dueña)}. Confírmalo antes.</div>` : ""}
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr));margin-top:8px;">${inp("peso", "Peso (kg)")}${inp("largo", "Largo (cm)")}${inp("ancho", "Ancho (cm)")}${inp("alto", "Alto (cm)")}${inp("valor", "Valor a asegurar")}</div>
      <div style="font-size:14px;margin-top:8px;">💰 Ella ya pagó <b>${formatPrice(p.total)}</b> (envío ${formatPrice(p.envio)} + seguro ${formatPrice(p.seguro)}). Para ganar mínimo ${formatPrice(GANANCIA_MIN)}, guía y seguro no deben pasar de <b>${formatPrice(p.tope)}</b>.</div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-seg-copiar>📋 Copiar prompt para Claude</button><a class="btn-secondary" href="${GUIA_SEGURO_URL}" target="_blank" rel="noopener" style="text-decoration:none;display:inline-flex;align-items:center;padding:8px 14px;">🔗 Abrir Envíos Perros</a></div>
      <details style="margin-top:8px;"><summary style="cursor:pointer;font-size:14px;">Ver el prompt</summary><textarea readonly data-seg-texto rows="12" aria-label="Prompt para Claude en Chrome" style="width:100%;font-size:14px;padding:8px;box-sizing:border-box;margin-top:6px;">${escapeHtml(segPrompt({ os, dir: d, v }))}</textarea></details>
    </div>`;
  }
  document.addEventListener("input", (e) => {
    const f = e.target.dataset && e.target.dataset.segF;
    const box = f && e.target.closest("[data-seg]");
    const c = box && segCajas.get(box.dataset.seg);
    if (!c) return;
    c.v = { ...c.v, [f]: normalizeMoneyText(e.target.value) };
    box.querySelector("[data-seg-texto]").value = segPrompt(c);
  });
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("[data-seg-copiar]");
    if (!btn) return;
    const area = btn.closest("[data-seg]").querySelector("[data-seg-texto]");
    const aMano = () => { area.closest("details").open = true; area.focus(); area.select(); showToast("Selecciona el texto y cópialo"); };
    if (!navigator.clipboard) return aMano();
    navigator.clipboard.writeText(area.value).then(() => showToast("📋 Prompt copiado: pégalo en Claude en Chrome"), aMano);
  });

  function guideBlockHTML(o) {
    if (o.status !== "paid" || isEntregaPersonal(o)) return "";
    if (conSeguro(o) && !o.trackingNumber) return avisoSeguroHTML([o]) + (orderBucket(o) === "por_enviar" ? guiaSeguroHTML(segMismaCaja(o)) : "");
    if (orderBucket(o) === "guia_lista") return guiaListaHTML(o);
    const c = o.customer || {};
    return `
      <div class="guide-block">
        <button type="button" class="${orderBucket(o) === "por_enviar" && !o.trackingNumber && !o.cajaEnvioId ? "btn-primary" : "btn-secondary"} guide-toggle" data-guide-toggle="${o.id}">🧾 Hacer la guía</button>
        <div class="guide-form" id="guide-form-${o.id}">
          <label class="field-label">Caja y peso del paquete (kg)</label>
          <div class="row">${cajaSelectHTML(`data-guide-caja="${o.id}"`)}</div>
          <div class="row">
            <input aria-label="Peso en kg (cámbialo si pesa más)" type="number" step="0.1" min="0.1" placeholder="Ej. 1.5" list="weight-presets" data-guide-weight="${o.id}" value="${cajaKg(CAJA_DEF) || ""}" />
            <button type="button" class="btn-secondary" data-guide-quote="${o.id}">💲 Cotizar y comparar</button>
          </div>
          <label class="field-label">Datos del destinatario (revísalos antes de generar)</label>
          <div class="row">
            <input aria-label="Nombre" type="text" placeholder="Nombre" value="${escapeHtml(c.name || "")}" data-guide-name="${o.id}" />
            <input aria-label="Teléfono" type="text" placeholder="Teléfono" value="${escapeHtml(c.phone || "")}" data-guide-phone="${o.id}" />
          </div>
          <div class="row">
            <input aria-label="Calle" type="text" placeholder="Calle" value="${escapeHtml(c.street || "")}" data-guide-street="${o.id}" />
            <input aria-label="No. ext." type="text" placeholder="No. ext." data-guide-ext="${o.id}" />
            <input aria-label="No. int. (opcional)" type="text" placeholder="No. int. (opcional)" data-guide-int="${o.id}" />
          </div>
          <div class="row">
            <input aria-label="Colonia" type="text" placeholder="Colonia" value="${escapeHtml(c.colonia || "")}" data-guide-neighborhood="${o.id}" />
            <input aria-label="Código postal" type="text" placeholder="Código postal" value="${escapeHtml(c.cp || "")}" data-guide-zip="${o.id}" />
          </div>
          <div class="row">
            <input aria-label="Municipio/Alcaldía" type="text" placeholder="Municipio/Alcaldía" value="${escapeHtml(c.municipio || "")}" data-guide-city="${o.id}" />
            <input aria-label="Estado" type="text" placeholder="Estado" value="${escapeHtml(c.estado || "")}" data-guide-state="${o.id}" />
          </div>
          <input aria-label="Referencias" type="text" placeholder="Referencias" value="${escapeHtml(c.referencias || "")}" data-guide-references="${o.id}" />
          <div class="rate-options" data-guide-rates="${o.id}"></div>
          <div class="guide-error" data-guide-error="${o.id}"></div>
          <button type="button" class="btn-primary" data-guide-generate="${o.id}" disabled>📦 Generar guía y avisar por WhatsApp</button>
        </div>
      </div>`;
  }

  function editItemRowHTML(it) {
    const precio = it ? itemPrecioTransferencia(it) : 0;
    return `
      <div class="edit-item-row"${it && it.preorden ? ' data-preorden="1"' : ""}>
        <input aria-label="Nombre del producto" type="text" class="edit-item-nombre" placeholder="Nombre del producto" value="${escapeHtml((it && it.nombre) || "")}" />
        <input aria-label="Marca" type="text" class="edit-item-marca" placeholder="Marca" value="${escapeHtml(it ? itemMarca(it) : "")}" />
        <input aria-label="SKU" type="text" class="edit-item-sku" placeholder="SKU" value="${escapeHtml((it && it.sku) || "")}" />
        <input aria-label="Cant." type="number" class="edit-item-qty" min="1" step="1" value="${it ? it.qty : 1}" placeholder="Cant." />
        <input aria-label="Precio (transf.) c/u" type="number" class="edit-item-precio" min="0" step="1" value="${precio}" placeholder="Precio (transf.) c/u" />
        <label class="edit-stock-label"><input type="checkbox" class="edit-item-enstock" ${it && it.enStock ? "checked" : ""} /> en stock</label>
        <button type="button" class="btn-danger edit-item-remove">Quitar</button>
      </div>`;
  }

  /* Panel para agregar/quitar productos de un pedido (pendiente o ya
     pagado) cuando el cliente cambia de opinión. En pedidos pagados,
     además de actualizar el registro, ajusta las piezas vendidas del
     stock (lib/blob-store.js adjustStockSold) para que no quede
     descuadrado -- pero NO cobra ni reembolsa nada por sí solo: si el
     pedido se pagó con Mercado Pago, ese cobro ya quedó fijo ahí, así que
     cualquier diferencia hay que cobrarla o reembolsarla aparte, tú
     misma, desde tu cuenta de Mercado Pago (ver admin-update-order-items.js). */
  function editBlockHTML(o) {
    if (o.status !== "pending" && o.status !== "paid") return "";
    const shippingValue = o.shippingMXNBase != null ? o.shippingMXNBase : (o.shippingMXN || 0);
    const rows = (o.items || []).map((it) => editItemRowHTML(it)).join("");
    const mpWarning = o.status === "paid" && o.source === "mercadopago"
      ? `<p class="edit-hint">⚠️ Este pedido ya se cobró por Mercado Pago -- si agregas o quitas productos, ese cobro NO cambia solo. Cualquier diferencia tienes que cobrarla o reembolsarla tú misma desde tu cuenta de Mercado Pago.</p>`
      : "";
    const stockHint = o.status === "paid"
      ? `<p class="edit-hint">Esto también ajusta las piezas vendidas de tu hoja de Stock para los productos marcados "en stock".</p>`
      : "";
    return `
      <div class="edit-block">
        <button type="button" class="btn-secondary edit-toggle" data-edit-toggle="${o.id}">✏️ Modificar productos del pedido</button>
        <div class="guide-form" id="edit-form-${o.id}">
          <label class="field-label">Productos</label>
          <div class="edit-items" id="edit-items-${o.id}">${rows}</div>
          <button type="button" class="btn-secondary" data-edit-add="${o.id}">+ Agregar producto</button>
          <label class="field-label">Envío (precio de transferencia)</label>
          <input type="number" min="0" step="1" id="edit-shipping-${o.id}" value="${shippingValue}" />
          <label class="field-label">Total cobrado</label>
          <input type="number" min="0" step="1" id="edit-total-${o.id}" value="${o.grandTotal || 0}" />
          <p class="edit-hint">Subtotal + envío = <span id="edit-computed-${o.id}">$0.00</span> ·
            <button type="button" data-edit-use-computed="${o.id}">usar este total</button></p>
          ${o.status === "paid" ? `<p class="edit-hint" id="edit-saldo-${o.id}" data-pagado="${o.montoPagado != null ? o.montoPagado : o.grandTotal || 0}" style="font-weight:700;"></p>` : ""}
          ${mpWarning}
          ${stockHint}
          <div class="guide-error" id="edit-error-${o.id}"></div>
          <button type="button" class="btn-primary" data-edit-save="${o.id}">💾 Guardar cambios</button>
          <p class="edit-hint">A la clienta le llega un aviso con lo que cambió y, si ya pagó, si le debes un reembolso o le falta pagar.</p>
          ${o.status === "paid" ? `<button type="button" class="btn-danger" data-cancel-paid="${o.id}" style="margin-top:8px;">✕ Cancelar todo el pedido (reembolso)</button>` : ""}
        </div>
      </div>`;
  }

  /* Resumen de una línea de cada pedido (clienta, total, etapa, fecha).
     El detalle completo (productos, dirección, guía, etc.) se abre al
     tocarlo, para que la lista no mida decenas de pantallas. */
  function cardSummaryHTML(o, chipsHTML, expanded) {
    const c = o.customer || {};
    const { pieces } = orderPiecesAndWeight(o);
    const quien = nombreReal(o);
    const extra = [bucketChipHTML(o)];
    if (isEntregaPersonal(o)) extra.push(`<span class="badge" style="background:#fde7ee;color:#9b2c4f;">📍 Entrega personal</span>`);
    if (o.pedidoCompartido) extra.push(`<span class="badge" style="background:#ede7fb;color:#5b3fa0;">👯 Compartido ${escapeHtml(o.cupon || "")}</span>`);
    if (o.extras && o.extras.embalaje) extra.push(`<span class="badge" style="background:#fff1d8;color:#8a5a00;">📦 Embalaje extra</span>`);
    if (o.extras && o.extras.seguro) extra.push(`<span class="badge" style="background:#e2f0fb;color:#0b5a99;">🛡️ Con seguro (${formatPrice(o.extras.seguroMXNBase)})</span>`);
    const junto = pedidosJuntos(o);
    if (junto.length) extra.push(`<span class="badge" style="background:#e2f0fb;color:#0b5a99;">🔗 Envío junto con ${junto.map((x) => "#" + orderNumber(x)).join(", ")}</span>`);
    else if (otrosAbiertos(o).length) extra.push(`<span class="badge" style="background:#fff1d8;color:#8a5a00;">⚠️ Tiene otro pedido abierto</span>`);
    return `
      <button type="button" class="card-summary" data-card-toggle="${o.id}" aria-expanded="${expanded ? "true" : "false"}" aria-controls="card-body-${o.id}">
        <span class="cs-quien">${avatarHTML(quien.nombre)}<span class="cs-txt">
          <span class="cs-name perfil-link" ${perfilAttrs({ email: o.customerEmail || c.email, tel: c.phone, nombre: o.cuentaNombre || c.name })}>${highlightMatch(quien.nombre || "(sin nombre)", currentSearchTerm)}</span>
          ${quien.nombre && !/\s/.test(quien.nombre) && !o.trackingNumber && o.status !== "cancelled" ? '<span class="cs-otro">Falta su apellido</span>' : ""}
          ${quien.otro ? `<span class="cs-otro">${highlightMatch(quien.otro, currentSearchTerm)}</span>` : ""}
          ${c.phone ? `<span class="cs-tel" role="link" tabindex="0" data-wa-tel="${escapeHtml(waLinkFromPhone(c.phone, c.phoneCountry))}" title="Abrir WhatsApp">📱 ${escapeHtml(telBonito(c.phone, c.phoneCountry))}</span>` : ""}
          <span class="cs-meta">#${orderNumber(o)} · ${formatFecha(o.createdAt).replace(/,.*$/, "")} · ${pieces} pieza${pieces === 1 ? "" : "s"} · ${o.source === "mercadopago" ? "Tarjeta" : "Transferencia"}</span>
        </span></span>
        <span class="cs-right">
          <span class="cs-total">${precioLimpio(o.grandTotal)}</span>
          <span class="cs-chev" aria-hidden="true">▾</span>
        </span>
        <span class="cs-pie">${tiraFotosHTML(o.items, 4)}<span class="cs-chips">${chipsHTML}${extra.join("")}</span></span>
      </button>`;
  }

  /* En qué va el pedido, de un vistazo: los pasos que ya pasó, en el que está
     y los que faltan. Los de puro stock no pasan por Corea. */
  function pasosHTML(o) {
    if (o.status !== "paid") return "";
    const corea = supplierSourceableItems(o).length > 0;
    const personal = isEntregaPersonal(o);
    const pasos = [["pagado", "Pagado"], ...(corea ? [["pedido_abw", "Pedido a Corea"], ["llego", "En México"]] : []), ...(personal ? [] : [["enviado", "Enviado"]]), ["entregado", "Entregado"]];
    const aqui = STAGE_ORDER.indexOf(orderStage(o));
    let ultimo = 0;
    pasos.forEach(([k], i) => { if (STAGE_ORDER.indexOf(k) <= aqui) ultimo = i; });
    return `<ol class="pasos" aria-label="En qué va el pedido">${pasos.map(([, t], i) => `<li class="${i < ultimo ? "ya" : i === ultimo ? "ya aqui" : ""}"${i === ultimo ? ' aria-current="step"' : ""}><i>${i <= ultimo ? "✓" : i + 1}</i><span>${t}</span></li>`).join("")}</ol>`;
  }
  // "Más acciones" se queda abierto aunque la lista se vuelva a pintar.
  const masAbiertos = new Set();
  document.addEventListener("toggle", (e) => {
    const d = e.target;
    if (!d.matches || !d.matches("details[data-mas]")) return;
    if (d.open) masAbiertos.add(d.dataset.mas); else masAbiertos.delete(d.dataset.mas);
  }, true);
  function masAccionesHTML(o, partes) {
    const html = partes.filter(Boolean).join("");
    return html ? `<details class="mas-acc" data-mas="${o.id}"${masAbiertos.has(o.id) ? " open" : ""}><summary>Más acciones</summary>${html}</details>` : "";
  }

  function historyCardHTML(o) {
    const statusLabel = STATUS_LABELS[o.status] || o.status;
    const borderColor = STATUS_BORDER_COLORS[o.status] || "#ddd";
    // Borrar no se puede deshacer: va escondido en "Más opciones" (y pide
    // confirmación), no como botón rojo grande al alcance del dedo.
    const deleteBtn = (o.status === "cancelled" || o.status === "paid")
      ? `<details class="more-opts"><summary>⋯ Más opciones</summary>${stageSelectHTML(o)}<div class="actions"><button type="button" class="btn-danger" data-delete="${o.id}">🗑️ Mandar a la papelera</button></div></details>`
      : "";
    // Los pendientes ya traen su propio panel de edición en pendingCardHTML
    // -- si también se pintara aquí, habría dos elementos con el mismo id
    // en la página (uno en "Pedidos pendientes", otro en "Todos tus
    // pedidos") y solo el primero respondería a los botones.
    const editBlock = o.status === "pending" ? "" : editBlockHTML(o);
    // Igual que editBlock -- si el pedido es "pending" ya trae su propio
    // botón/prompt en pendingCardHTML, así que aquí se omite para no
    // repetir el mismo id en la página.
    const supplierBlock = o.status === "pending" ? "" : supplierPromptBlockHTML(o);
    const supplierNote = o.status === "pending" ? "" : supplierNoteBlockHTML(o);
    // Si ya tiene etapa (Por enviar, Enviado…) se sobreentiende que está pagado: una etiqueta basta.
    const chips = o.status === "paid" && orderBucket(o) ? "" : `<span class="badge status-${o.status}">${statusLabel}</span>`;
    // Con búsqueda activa se abren solos, para ver qué producto coincidió.
    const expanded = Boolean(currentSearchTerm) || openCards.has(o.id);
    // Lo de todos los días a la vista; lo demás en "Más acciones". Los avisos
    // (va en otra caja, tiene otro pedido, lleva seguro) nunca se esconden.
    const ligado = Boolean(o.cajaEnvioId) || pedidosJuntos(o).length > 0 || otrosAbiertos(o).length > 0;
    const guiaAMano = isEntregaPersonal(o) && !o.trackingNumber && !o.envioParcial;
    const porPedir = orderBucket(o) === "por_abw";
    // La guía solo se ofrece a la vista cuando toca hacerla (o lleva el aviso de seguro).
    const guiaYa = !o.cajaEnvioId && !o.trackingNumber && (orderBucket(o) === "por_enviar" || conSeguro(o));
    return `
      <div class="order-card compact" style="border-left-color:${borderColor};">
        ${cardSummaryHTML(o, chips, expanded)}
        <div class="card-body" id="card-body-${o.id}" ${expanded ? "" : "hidden"}>
          ${pasosHTML(o)}
          ${notaCajaHTML(o)}
          <div class="card-cols"><div class="col-a">
          <ul class="pis">${itemsListHTML(o)}</ul>
          <div class="cuenta">${totalsBreakdownHTML(o)}
          <div class="total"><span>Total</span><b>${precioLimpio(o.grandTotal)}</b></div>
          ${profitHTML(o)}</div>
          </div><div class="col-b">
          ${nextStepHTML(o)}
          ${customerHTML(o)}
          ${proofLinkHTML(o)}
          ${ligado ? linkBlockHTML(o) : ""}
          ${guiaYa ? guideBlockHTML(o) : ""}
          ${guiaAMano ? "" : trackingBlockHTML(o)}
          ${porPedir ? supplierBlock : ""}
          ${masAccionesHTML(o, [notaCajaBotonHTML(o), ligado ? "" : linkBlockHTML(o), guiaAMano ? trackingBlockHTML(o) : "", guiaYa ? "" : guideBlockHTML(o), editBlock, porPedir ? "" : supplierBlock, supplierNote, deleteBtn])}
          </div></div>
        </div>
      </div>`;
  }

  function pendingCardHTML(o) {
    const borderColor = STATUS_BORDER_COLORS[o.status] || "#f0ad4e";
    const chips = `<span class="badge status-pending">⏳ Por confirmar</span>${o.hasPaymentProof ? `<span class="badge chip-ship">📎 Ya mandó comprobante</span>` : ""}`;
    // Los "por confirmar" se muestran abiertos: son los que hay que atender.
    // Los botones de pago van arriba, justo después de los datos de la
    // clienta y el comprobante, no hasta el final de la tarjeta.
    return `
      <div class="order-card compact" style="border-left-color:${borderColor};">
        ${cardSummaryHTML(o, chips, !closedPendingCards.has(o.id))}
        <div class="card-body" id="card-body-${o.id}" ${closedPendingCards.has(o.id) ? "hidden" : ""}>
          <div class="card-cols"><div class="col-a">
          <ul class="pis">${itemsListHTML(o)}</ul>
          <div class="cuenta">${totalsBreakdownHTML(o)}
          <div class="total"><span>Total</span><b>${precioLimpio(o.grandTotal)}</b></div></div>
          </div><div class="col-b">
          ${customerHTML(o)}
          ${proofLinkHTML(o)}
          ${profitHTML(o)}
          ${linkBlockHTML(o)}
          <div class="actions primary-actions">
            <button class="btn-primary" data-confirm="${o.id}" title="Esto resta las piezas vendidas del stock automáticamente">✅ Ya me pagó</button>
            <button class="btn-danger" data-cancel="${o.id}">✕ No pagó / Cancelar</button>
            ${o.hasPaymentProof && o.source !== "mercadopago" ? `<button class="btn-danger" data-cancel-reembolso="${o.id}" title="Sí pagó, pero ya no tienes nada: se cancela todo y le avisamos de su reembolso">✕ Cancelar todo (sí pagó · reembolso)</button>` : ""}
          </div>
          ${reembolsoHTML(o)}
          ${o.source === "mercadopago" ? `<div class="meta" style="margin-top:6px;">💳 Eligió pagar con tarjeta: este pedido se confirma solo cuando Mercado Pago aprueba el pago. Si sigue aquí, puede que no haya terminado de pagar o que le rechazaran la tarjeta.</div>
          <div class="actions"><button class="btn-secondary" data-mp-check="${o.id}">🔎 Revisar en Mercado Pago</button></div><div class="meta" data-mp-result="${o.id}"></div>` : ""}
          </div></div>
          ${editBlockHTML(o)}
          ${supplierPromptBlockHTML(o)}
          ${supplierNoteBlockHTML(o)}
        </div>
      </div>`;
  }

  function csvEscape(val) {
    const s = String(val ?? "");
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function ordersToCSV(orders) {
    const header = ["Fecha", "Origen", "Estado", "Cliente", "Teléfono", "Calle y número", "Colonia", "Municipio/Alcaldía", "Estado (Mx)", "CP", "Referencias", "Productos", "Subtotal productos", "Envío", "Comisión por tarjeta", "Total"];
    const rows = orders.map((o) => {
      const { subtotal, shippingMXN, cardFeeMXN } = orderBreakdown(o);
      return [
        o.createdAt ? new Date(o.createdAt).toLocaleString("es-MX") : "",
        o.source === "mercadopago" ? "Tarjeta (Mercado Pago)" : "Transferencia",
        STATUS_LABELS[o.status] || o.status,
        o.customer?.name || "",
        o.customer?.phone || "",
        o.customer?.street || "",
        o.customer?.colonia || "",
        o.customer?.municipio || "",
        o.customer?.estado || "",
        o.customer?.cp || "",
        o.customer?.referencias || "",
        (o.items || []).map((it) => { const marca = itemMarca(it); const precio = itemPrecioTransferencia(it); return `${marca ? marca + " - " : ""}${it.nombre} x${it.qty} (${formatPrice(precio)} c/u)`; }).join("; "),
        subtotal,
        shippingMXN,
        cardFeeMXN,
        o.grandTotal || 0,
      ];
    });
    return [header, ...rows].map((cols) => cols.map(csvEscape).join(",")).join("\r\n");
  }

  function exportCSV() {
    if (!filteredOrders.length) return;
    const csv = ordersToCSV(filteredOrders);
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pedidos-alpacca-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /* ======================================================================
     Agregar producto nuevo a la pestaña de Stock (ver
     admin-add-stock-product.js) -- vive DENTRO del panel de Inventario
     (arriba de la tabla), para productos que todavía no existen. Al
     agregarse, se inserta también en inventoryProducts para que aparezca
     de inmediato en la tabla de abajo sin tener que recargar.
     ====================================================================== */
  function toggleAddStockForm() {
    const form = document.getElementById("add-stock-form");
    const opening = form.style.display === "none";
    form.style.display = opening ? "flex" : "none";
    if (opening) {
      document.getElementById("stock-add-error").textContent = "";
      document.getElementById("stock-add-success").style.display = "none";
      resetTarjetaAutoFill();
    }
  }

  /* Varios tonos/colores del mismo producto: cada uno se guarda como su
     propia fila en Stock (mismo nombre base + "(#tono)" al final), que el
     catálogo agrupa solo en una tarjeta con selector -- ver groupVariants()
     en app.js. Precio/marca/categoria/peso/foto/descripción son los
     mismos para todos los tonos; solo cambian el tono, sus piezas y su
     SKU. */
  function tonoRowHTML() {
    return `
      <div class="stock-tono-row" data-tono-row>
        <input type="text" class="tono-label" placeholder="Tono/color (ej. #21 Light Beige) *" />
        <input type="number" class="tono-piezas" placeholder="Piezas *" min="1" step="1" />
        <input type="text" class="tono-sku" placeholder="SKU (opcional)" />
        <button type="button" class="btn-danger tono-remove">Quitar</button>
      </div>`;
  }

  function addTonoRow() {
    const list = document.getElementById("stock-tonos-list");
    list.insertAdjacentHTML("beforeend", tonoRowHTML());
    const row = list.lastElementChild;
    row.querySelector(".tono-remove").addEventListener("click", () => removeTonoRow(row));
  }

  function removeTonoRow(row) {
    const list = document.getElementById("stock-tonos-list");
    if (list.children.length <= 1) return; // siempre deja al menos un renglón
    row.remove();
  }

  function toggleMultiTono() {
    const checked = document.getElementById("stock-multi-tono-toggle").checked;
    document.getElementById("stock-tonos-section").style.display = checked ? "flex" : "none";
    document.getElementById("stock-single-piezas-row").style.display = checked ? "none" : "flex";
    const list = document.getElementById("stock-tonos-list");
    if (checked && !list.children.length) {
      addTonoRow();
      addTonoRow();
    }
  }

  function resetTonoRows() {
    const list = document.getElementById("stock-tonos-list");
    list.innerHTML = "";
    document.getElementById("stock-multi-tono-toggle").checked = false;
    toggleMultiTono();
  }

  async function addStockProductRequest(body) {
    const res = await fetch("/.netlify/functions/admin-add-stock-product", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return { ok: res.ok, data };
  }

  /* Inserta un producto recién agregado hasta arriba de la tabla de
     inventario, sin esperar a que se recargue desde el Sheet -- solo si
     el panel ya cargó su lista (si no, loadInventory() la traerá
     completa de todos modos la próxima vez que se abra). */
  function addToInventoryList(product) {
    if (!inventoryLoaded) return;
    inventoryProducts.unshift(product);
    invArriba = product.sku;
    renderInventoryList();
  }

  async function submitAddStockProduct() {
    const errorEl = document.getElementById("stock-add-error");
    const successEl = document.getElementById("stock-add-success");
    errorEl.textContent = "";
    successEl.style.display = "none";

    const nombre = document.getElementById("stock-nombre").value.trim();
    const precio = Number(document.getElementById("stock-precio").value);
    const sharedFields = {
      precio,
      precioTarjeta: document.getElementById("stock-precio-tarjeta").value || undefined,
      marca: document.getElementById("stock-marca").value.trim(),
      categoria: document.getElementById("stock-categoria").value.trim(),
      descripcion: document.getElementById("stock-descripcion").value.trim(),
      peso: document.getElementById("stock-peso").value || undefined,
      imagen: document.getElementById("stock-imagen").value.trim(),
    };

    if (!nombre) { errorEl.textContent = "Falta el nombre del producto."; return; }
    if (!precio || precio <= 0) { errorEl.textContent = "El precio debe ser un número mayor a 0."; return; }

    const isMultiTono = document.getElementById("stock-multi-tono-toggle").checked;
    const btn = document.getElementById("stock-add-submit");
    const originalText = btn.textContent;

    if (!isMultiTono) {
      const piezas = Number(document.getElementById("stock-piezas").value);
      if (!piezas || piezas <= 0) { errorEl.textContent = "Las piezas deben ser un número mayor a 0."; return; }

      btn.disabled = true;
      btn.textContent = "Agregando...";
      try {
        const { ok, data } = await addStockProductRequest({
          ...sharedFields,
          nombre,
          piezas,
          sku: document.getElementById("stock-sku").value.trim(),
        });
        if (!ok) { errorEl.textContent = data.error || "No se pudo agregar el producto."; return; }
        successEl.textContent = `✅ "${nombre}" se agregó a tu Stock con el SKU ${data.sku}.`;
        successEl.style.display = "block";
        addToInventoryList({
          sku: data.sku, nombre, marca: sharedFields.marca, piezas,
          precio: sharedFields.precio, precioTarjeta: Number(sharedFields.precioTarjeta) || 0,
          categoria: sharedFields.categoria, peso: Number(sharedFields.peso) || 0,
          imagen: sharedFields.imagen, descripcion: sharedFields.descripcion,
        });
        ["stock-nombre", "stock-marca", "stock-piezas", "stock-precio", "stock-precio-tarjeta",
         "stock-categoria", "stock-peso", "stock-sku", "stock-imagen", "stock-descripcion"]
          .forEach((id) => { document.getElementById(id).value = ""; });
        resetTarjetaAutoFill();
      } catch (err) {
        errorEl.textContent = "No se pudo conectar con el servidor.";
      } finally {
        btn.disabled = false;
        btn.textContent = originalText;
      }
      return;
    }

    // Modo varios tonos: una fila por cada tono, mismo nombre base.
    const rows = Array.from(document.querySelectorAll("#stock-tonos-list [data-tono-row]"));
    const tonos = [];
    for (const row of rows) {
      let label = row.querySelector(".tono-label").value.trim();
      const piezas = Number(row.querySelector(".tono-piezas").value);
      const sku = row.querySelector(".tono-sku").value.trim();
      if (!label && !piezas && !sku) continue; // renglón vacío, se ignora
      if (!label) { errorEl.textContent = "Falta el tono/color en alguno de los renglones."; return; }
      if (!label.startsWith("#")) label = `#${label}`;
      if (!piezas || piezas <= 0) { errorEl.textContent = `Faltan las piezas del tono "${label}".`; return; }
      tonos.push({ label, piezas, sku });
    }
    if (tonos.length < 2) { errorEl.textContent = "Agrega al menos 2 tonos, o desmarca la casilla de varios tonos."; return; }

    btn.disabled = true;
    btn.textContent = "Agregando...";
    const added = [];
    const failed = [];
    for (const tono of tonos) {
      try {
        const { ok, data } = await addStockProductRequest({
          ...sharedFields,
          nombre: `${nombre} (${tono.label})`,
          piezas: tono.piezas,
          sku: tono.sku,
        });
        if (ok) {
          added.push({ tono: tono.label, sku: data.sku });
          addToInventoryList({
            sku: data.sku, nombre: `${nombre} (${tono.label})`, marca: sharedFields.marca, piezas: tono.piezas,
            precio: sharedFields.precio, precioTarjeta: Number(sharedFields.precioTarjeta) || 0,
            categoria: sharedFields.categoria, peso: Number(sharedFields.peso) || 0,
            imagen: sharedFields.imagen, descripcion: sharedFields.descripcion,
          });
        } else {
          failed.push({ tono: tono.label, error: data.error || "No se pudo agregar." });
        }
      } catch (err) {
        failed.push({ tono: tono.label, error: "No se pudo conectar con el servidor." });
      }
    }
    btn.disabled = false;
    btn.textContent = originalText;

    if (added.length) {
      successEl.textContent = `✅ Se agregaron ${added.length} tono(s) de "${nombre}": ${added.map((a) => `${a.tono} (SKU ${a.sku})`).join(", ")}.`;
      successEl.style.display = "block";
    }
    if (failed.length) {
      errorEl.textContent = `No se pudieron agregar ${failed.length} tono(s): ${failed.map((f) => `${f.tono} (${f.error})`).join("; ")}`;
    }
    if (!failed.length) {
      ["stock-nombre", "stock-marca", "stock-precio", "stock-precio-tarjeta",
       "stock-categoria", "stock-peso", "stock-imagen", "stock-descripcion"]
        .forEach((id) => { document.getElementById(id).value = ""; });
      resetTonoRows();
      resetTarjetaAutoFill();
    }
  }

  /* ======================================================================
     Inventario (ver admin-list-stock.js / admin-update-stock-product.js /
     admin-delete-stock-product.js) -- tabla para ver, editar, sumar/restar
     piezas y quitar productos que YA están publicados en tu pestaña de
     Stock, sin tener que abrir el Excel. El formulario de arriba
     ("Agregar producto en Stock") es para los que todavía no existen.
     ====================================================================== */
  let inventoryLoaded = false;
  let inventoryProducts = [];
  let inventorySearchTerm = "";

  /* ----- 📥 Cambios de stock listos para aplicar -----
     Claude deja los productos nuevos en /stock-lotes/*.json (con sus fotos ya
     subidas al sitio); aquí se cargan con un solo botón al Sheet de Stock.
     Es seguro tocarlo dos veces: lo que ya existe se salta. */
  let stockLotesMsg = ""; // resultado de lo último que se aplicó (queda visible)
  async function renderStockLotes() {
    const box = document.getElementById("stock-lotes-box");
    if (!box) return;
    try {
      const idx = await (await fetch("/stock-lotes/index.json", { cache: "no-store" })).json();
      const lotes = await Promise.all(idx.map(async (f) => ({ f, ...(await (await fetch(`/stock-lotes/${f}`, { cache: "no-store" })).json()) })));
      const porSku = new Map(inventoryProducts.map((p) => [String(p.sku || "").trim(), p]));
      // Reabastecer (sumar piezas a lo que ya existe) se aplica UNA sola vez: el servidor recuerda cuáles ya.
      let aplicados = new Set();
      if (lotes.some((l) => (l.reabastecer || []).length)) {
        try {
          const ra = await fetch("/.netlify/functions/admin-stock-lotes", { headers: { "x-admin-key": adminKey }, cache: "no-store" });
          if (ra.ok) aplicados = new Set((await ra.json()).aplicados || []);
          else throw new Error("sin lista");
        } catch (err) { box.style.display = "none"; return; } // sin saber qué ya se sumó, mejor no ofrecerlo
      }
      // Mezclas: juntar piezas de un producto en otro (ej. lotes de 3 → lotes de 10).
      const calcMezcla = (m, inv) => {
        const o = inv.get(m.origen); const d = inv.get(m.destino);
        if (!o || !d) return null;
        const total = (Number(d.piezas) || 0) * m.porDestino + (Number(o.piezas) || 0) * m.porOrigen;
        const nuevos = Math.floor(total / m.porDestino);
        const sobran = total - nuevos * m.porDestino;
        const camposListos = Object.entries(m.campos || {}).every(([k, v]) => String(d[k] || "") === String(v));
        const hecho = !(Number(o.piezas) > 0) && camposListos;
        return { o, d, nuevos, sobran, hecho };
      };
      const sinPiezas = (c) => { const { piezas, ...resto } = c || {}; return resto; };
      const pendientes = lotes.map((l) => ({
        ...l,
        // Productos con datos "pendientes" (peso, foto, categoría, precio...) se muestran pero NO se cargan
        // hasta que el archivo los tenga completos.
        falta: l.productos.filter((p) => !porSku.has(p.sku) && !(p.pendientes || []).length),
        incompletos: l.productos.filter((p) => !porSku.has(p.sku) && (p.pendientes || []).length),
        mezclas: (l.mezclas || []).map((m) => ({ m, c: calcMezcla(m, porSku) })).filter((x) => x.c && !x.c.hecho),
        // Ajustes: cambiar campos (ej. la foto) de productos que ya están en el Stock.
        // Las piezas NO se comparan: después de aplicar se venden y volvería a salir el aviso (y regresaría piezas ya vendidas).
        // Para sumar piezas se usa "reabastecer", que se aplica una sola vez.
        ajustes: (l.ajustes || []).map((a) => ({ ...a, campos: sinPiezas(a.campos) })).filter((a) => porSku.has(a.sku) && Object.entries(a.campos).some(([k, v]) => String(porSku.get(a.sku)[k] || "") !== String(v))),
        reabastecer: (l.reabastecer || []).filter((r) => porSku.has(r.sku) && !aplicados.has(r.id)),
      })).filter((l) => l.falta.length || l.incompletos.length || l.mezclas.length || l.ajustes.length || l.reabastecer.length);
      if (!pendientes.length) {
        if (stockLotesMsg) { box.style.display = "block"; box.innerHTML = `<div class="swm-card" style="border:2px solid #17803d;"><div style="font-size:14px;">${stockLotesMsg}</div><button type="button" class="btn-secondary" data-stock-lote-cerrar style="margin-top:8px;">Cerrar</button></div>`; box.querySelector("[data-stock-lote-cerrar]").addEventListener("click", () => { stockLotesMsg = ""; box.style.display = "none"; box.innerHTML = ""; }); }
        else { box.style.display = "none"; box.innerHTML = ""; }
        return;
      }
      box.style.display = "block";
      // Cerrado para que no tape la lista; se queda abierto si ya lo abriste.
      const lotesAbierto = Boolean((box.querySelector("details.lotes") || {}).open);
      box.innerHTML = `<details class="lotes"${lotesAbierto ? " open" : ""}><summary>📥 ${pendientes.length} cambio${pendientes.length === 1 ? "" : "s"} de Stock sin aplicar</summary>` + pendientes.map((l) => `<div class="swm-card" style="border:2px solid #c4466e;">
        <h4><span>📥 Cambios de Stock listos para aplicar</span></h4>
        <div class="meta">${escapeHtml(l.nombre || l.f)}</div>
        ${l.falta.length ? `<div style="font-weight:700;margin-top:6px;">Productos nuevos</div><ul style="margin:4px 0 8px;padding-left:20px;font-size:14px;">${l.falta.map((p) => `<li><b>${p.piezas}</b> × ${escapeHtml(p.nombre)} · ${formatPrice(p.precio)}</li>`).join("")}</ul>` : ""}
        ${l.incompletos.length ? `<div style="font-weight:700;margin-top:6px;color:#8a5a00;">⏳ Faltan datos (todavía no se pueden cargar)</div><ul style="margin:4px 0 8px;padding-left:20px;font-size:14px;color:#8a5a00;">${l.incompletos.map((p) => `<li><b>${p.piezas}</b> × ${escapeHtml(p.nombre)}${p.precio ? ` · ${formatPrice(p.precio)}` : ""} <span class="meta">(falta: ${escapeHtml(p.pendientes.join(", "))})</span></li>`).join("")}</ul>` : ""}
        ${l.reabastecer.length ? `<div style="font-weight:700;margin-top:6px;">${l.reabastecer.every((r) => Number(r.sumar) < 0) ? "➖ Descontar piezas (se restan a lo que ya hay)" : "🔄 Volver a surtir (se suman a lo que ya hay)"}</div><ul style="margin:4px 0 8px;padding-left:20px;font-size:14px;">${l.reabastecer.map((r) => { const p = porSku.get(r.sku); const n = Number(r.sumar); return `<li><b>${n < 0 ? "−" + Math.abs(n) : "+" + n}</b> × ${escapeHtml(p.nombre || r.sku)} <span class="meta">(ahora ${Number(p.piezas) || 0} → ${Math.max(0, (Number(p.piezas) || 0) + n)})</span></li>`; }).join("")}</ul>` : ""}
        ${l.ajustes.length ? `<div style="margin-top:6px;font-size:14px;">🖼️ ${escapeHtml(l.ajustesTexto || "Ajustes")}: <b>${l.ajustes.length}</b> producto${l.ajustes.length === 1 ? "" : "s"}</div>` : ""}
        ${l.mezclas.map(({ m, c }) => `<div style="margin-top:6px;font-size:14px;">🔀 ${escapeHtml(m.texto || "Juntar piezas")}: <b>${c.o.piezas}</b> lote${c.o.piezas === 1 ? "" : "s"} de ${m.porOrigen} + <b>${c.d.piezas}</b> de ${m.porDestino} → <b>${c.nuevos} lotes de ${m.porDestino}</b>${c.sobran ? ` <span style="color:#8a5a00;">(sobran ${c.sobran} pieza${c.sobran === 1 ? "" : "s"} sueltas)</span>` : ""}</div>`).join("")}
        ${l.falta.length || l.mezclas.length || l.ajustes.length || l.reabastecer.length ? `<button type="button" class="btn-primary" data-stock-lote="${escapeHtml(l.f)}" style="margin-top:10px;">📥 Aplicar al Stock</button>` : ""}
        <div data-stock-lote-msg style="margin-top:8px;font-size:14px;"></div></div>`).join("") + "</details>";
      box.querySelectorAll("[data-stock-lote]").forEach((btn) => btn.addEventListener("click", async () => {
        const lote = pendientes.find((l) => l.f === btn.dataset.stockLote);
        const msg = btn.parentElement.querySelector("[data-stock-lote-msg]");
        btn.disabled = true;
        let ok = 0; const fallas = []; let sobraron = "";
        for (const p of lote.falta) {
          msg.textContent = `Cargando ${ok + fallas.length + 1} de ${lote.falta.length}…`;
          try {
            const r = await addStockProductRequest(p);
            if (r.ok || /ya existe/i.test((r.data && r.data.error) || "")) ok++; else fallas.push(`${p.nombre}: ${(r.data && r.data.error) || "error"}`);
          } catch (err) { fallas.push(`${p.nombre}: sin conexión`); }
        }
        if (lote.reabastecer.length) {
          msg.textContent = "Actualizando piezas…";
          let fresco = null;
          try {
            const res = await fetch("/.netlify/functions/admin-list-stock?rapido=1", { headers: { "x-admin-key": adminKey } });
            fresco = new Map(((await res.json()).products || []).map((p) => [String(p.sku || "").trim(), p]));
          } catch (err) { fallas.push("No se pudo leer tu Stock para sumar piezas"); }
          for (const r of (fresco ? lote.reabastecer : [])) {
            try {
              // Primero se anota como aplicado (si ya estaba, otro celular ya lo sumó y no se repite).
              const m = await fetch("/.netlify/functions/admin-stock-lotes", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ id: r.id }) });
              const md = await m.json().catch(() => ({}));
              if (!m.ok) throw new Error(md.error || "error");
              if (md.ya) { ok++; continue; }
              const actual = Number((fresco.get(r.sku) || {}).piezas) || 0;
              const u = await fetch("/.netlify/functions/admin-update-stock-product", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ sku: r.sku, piezas: Math.max(0, actual + Number(r.sumar)), ...(r.campos || {}) }) });
              if (u.ok) ok++; else fallas.push(`${r.sku}: ${((await u.json().catch(() => ({}))).error) || "error"} (avísale a Claude: quedó marcado como sumado)`);
            } catch (err) { fallas.push(`${r.sku}: ${err.message || "sin conexión"}`); }
          }
        }
        for (const a of lote.ajustes) {
          msg.textContent = "Cambiando fotos…";
          try {
            const r = await fetch("/.netlify/functions/admin-update-stock-product", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ sku: a.sku, ...a.campos }) });
            if (r.ok) ok++; else fallas.push(`${a.sku}: ${((await r.json().catch(() => ({}))).error) || "error"}`);
          } catch (err) { fallas.push(`${a.sku}: sin conexión`); }
        }
        for (const { m } of lote.mezclas) {
          msg.textContent = "Juntando los lotes…";
          try {
            // Se vuelve a leer el Stock justo ahora, por si cambió algo.
            const res = await fetch("/.netlify/functions/admin-list-stock", { headers: { "x-admin-key": adminKey } });
            const fresco = new Map(((await res.json()).products || []).map((p) => [String(p.sku || "").trim(), p]));
            const c = calcMezcla(m, fresco);
            if (!c) throw new Error("no encontré los productos");
            const upd = async (sku, campos) => {
              const r = await fetch("/.netlify/functions/admin-update-stock-product", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ sku, ...campos }) });
              if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "no se pudo guardar");
            };
            await upd(m.destino, { piezas: c.nuevos, ...(m.campos || {}) });   // primero suma al destino
            await upd(m.origen, { piezas: 0 });                                  // luego vacía el origen
            ok++;
            if (c.sobran) sobraron = ` Sobraron ${c.sobran} gel${c.sobran === 1 ? "" : "es"} suelto${c.sobran === 1 ? "" : "s"} (no completan un lote de ${m.porDestino}).`;
          } catch (err) { fallas.push(`Juntar lotes: ${err.message}`); }
        }
        msg.innerHTML = `✅ ${ok} cambio${ok === 1 ? "" : "s"} aplicado${ok === 1 ? "" : "s"}.${sobraron}${fallas.length ? `<br><span style="color:#b33660;">No se pudieron: ${fallas.map(escapeHtml).join("; ")}. Toca de nuevo el botón para reintentar.</span>` : ""}`;
        btn.disabled = false;
        stockLotesMsg = msg.innerHTML;
        loadInventory();
      }));
    } catch (err) { box.style.display = "none"; }
  }

  // Los pocos productos sin nombre o marca en tu hoja de Stock los toman del catálogo.
  function completarNombresStock() {
    const faltan = inventoryProducts.filter((p) => !p.nombre || !p.marca);
    if (!faltan.length || !catalogRows.length) return false;
    const porSku = new Map(faltan.map((p) => [String(p.sku), p]));
    catalogRows.forEach((r) => { const p = porSku.get(String(r.sku)); if (p) { p.nombre = p.nombre || r.nombre; p.marca = p.marca || r.marca; } });
    return true;
  }

  async function loadInventory() {
    const listEl = document.getElementById("inventory-list");
    const emptyEl = document.getElementById("inventory-empty");
    const loadingEl = document.getElementById("inventory-loading");
    const errorEl = document.getElementById("inventory-error");
    listEl.innerHTML = "";
    emptyEl.style.display = "none";
    errorEl.textContent = "";
    loadingEl.style.display = "block";
    try {
      const res = await fetch("/.netlify/functions/admin-list-stock", {
        headers: { "x-admin-key": adminKey },
      });
      const data = await res.json();
      loadingEl.style.display = "none";
      if (!res.ok) {
        errorEl.textContent = data.error || "No se pudo cargar tu inventario.";
        return;
      }
      inventoryLoaded = true;
      inventoryProducts = data.products || [];
      completarNombresStock();
      renderInventoryList();
      renderStockLotes();
    } catch (err) {
      loadingEl.style.display = "none";
      errorEl.textContent = "No se pudo conectar con el servidor.";
    }
  }

  // Placeholder gris con un ícono de cámara -- se usa de entrada si el
  // producto no tiene foto, y también si la URL que se escribe no carga
  // (onerror), para nunca mostrar el ícono roto del navegador.
  const INV_IMG_PLACEHOLDER =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44"><rect width="44" height="44" rx="8" fill="#eee"/><text x="22" y="27" font-size="18" text-anchor="middle">📷</text></svg>'
    );

  /* Renglón corto: foto, nombre, precio y piezas. Todo lo demás se edita al
     tocarlo (inventoryRowHTML). Así caben muchos productos en la pantalla y
     lo de diario (sumar o restar piezas) se hace sin abrir nada. */
  const INV_PAG = 30;
  let invN = INV_PAG;
  let invClave = "";
  let invFiltro = "hay"; // al abrir, lo que sí tienes (al buscar se busca en todo)
  let invArriba = ""; // SKU recién agregado: sale primero para que lo veas
  const invPiezasSinGuardar = new Map(); // sku -> piezas cambiadas con − / + que faltan de guardar
  const INV_FILTROS = [
    ["todos", "Todos", () => true],
    ["hay", "Con piezas", (p) => invNum(p.piezas) > 0],
    ["pocas", "⚠️ Quedan 1 a 3", (p) => invNum(p.piezas) > 0 && invNum(p.piezas) <= 3],
    ["cero", "Agotados", (p) => invNum(p.piezas) <= 0],
    ["falta", "📷 Sin foto, precio o peso", (p) => !p.imagen || !invNum(p.precio) || !invNum(p.peso)],
  ];
  function inventoryCompactHTML(p) {
    const n = invPiezasSinGuardar.has(p.sku) ? invPiezasSinGuardar.get(p.sku) : invNum(p.piezas);
    const cambio = n !== invNum(p.piezas);
    const m = INV_VARIANT_RE.exec(p.nombre || "");
    return `
      <div class="inv-mini${invNum(p.piezas) <= 0 ? " cero" : invNum(p.piezas) <= 3 ? " pocas" : ""}" data-inv-row="${escapeHtml(p.sku)}">
        <button type="button" class="inv-abrir" title="Editar este producto">
          <img class="inv-thumb" loading="lazy" src="${p.imagen ? escapeHtml(fotoMini(p.imagen)) : INV_IMG_PLACEHOLDER}" alt="" />
          <span class="inv-txt"><span class="inv-n">${escapeHtml(sinMarca(m ? m[1] : p.nombre, p.marca) || "(sin nombre)")}</span>${m ? `<span class="inv-tono">${escapeHtml(m[2].replace(/^#/, ""))}</span>` : ""}
            <span class="inv-sub">${p.marca ? `${escapeHtml(p.marca)} · ` : ""}<b>${invNum(p.precio) ? precioCorto(p.precio) : "sin precio"}</b>${invNum(p.piezas) <= 0 ? ` · <em>Agotado</em>` : ""}</span></span>
          <span class="inv-lapiz" aria-hidden="true">✏️</span>
        </button>
        <div class="inv-pzs">
          <div class="inventory-qty" role="group" aria-label="Piezas disponibles">
            <button type="button" class="inv-qty-dec" aria-label="Restar 1 pieza">−</button>
            <input type="number" class="inv-piezas" value="${n}" min="0" step="1" title="Piezas disponibles" />
            <button type="button" class="inv-qty-inc" aria-label="Sumar 1 pieza">+</button>
          </div>
          <button type="button" class="btn-primary inv-guardar-pzs"${cambio ? "" : " hidden"}>Guardar</button>
          <span class="inv-status" role="status"></span>
        </div>
      </div>`;
  }

  function wireInventoryCompact(listEl) {
    listEl.querySelectorAll(".inv-mini").forEach((row) => {
      const sku = row.dataset.invRow;
      const p = inventoryProducts.find((x) => x.sku === sku);
      const input = row.querySelector(".inv-piezas");
      const btn = row.querySelector(".inv-guardar-pzs");
      const poner = (v) => {
        const n = Math.max(0, Math.floor(Number(v) || 0));
        const cambio = n !== invNum(p.piezas);
        btn.hidden = !cambio;
        if (cambio) { invPiezasSinGuardar.set(sku, n); row.querySelector(".inv-status").textContent = ""; } else invPiezasSinGuardar.delete(sku);
        return n;
      };
      row.querySelector(".inv-qty-dec").addEventListener("click", () => { input.value = poner(Number(input.value || 0) - 1); });
      row.querySelector(".inv-qty-inc").addEventListener("click", () => { input.value = poner(Number(input.value || 0) + 1); });
      input.addEventListener("input", () => { if (input.value !== "") poner(input.value); });
      input.addEventListener("focus", () => input.select());
      input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !btn.hidden) btn.click(); });
      input.addEventListener("blur", () => { if (input.value === "") { input.value = invNum(p.piezas); poner(input.value); } });
      btn.addEventListener("click", () => guardarPiezas(p, row, btn));
      row.querySelector(".inv-abrir").addEventListener("click", () => abrirInventario(sku));
    });
  }

  // Solo manda las piezas: lo demás del producto no se toca.
  async function guardarPiezas(p, row, btn) {
    const st = row.querySelector(".inv-status");
    const piezas = invPiezasSinGuardar.get(p.sku);
    if (piezas == null) return;
    btn.disabled = true; btn.textContent = "Guardando…"; st.textContent = "";
    try {
      const res = await fetch("/.netlify/functions/admin-update-stock-product", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ sku: p.sku, piezas }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { st.style.color = "#b03a2e"; st.textContent = data.error || "No se pudo guardar."; return; }
      p.piezas = piezas;
      const sigue = invPiezasSinGuardar.get(p.sku) !== piezas; // le siguió moviendo mientras guardaba
      if (!sigue) invPiezasSinGuardar.delete(p.sku);
      btn.hidden = !sigue;
      row.classList.toggle("cero", piezas <= 0);
      row.classList.toggle("pocas", piezas > 0 && piezas <= 3);
      const em = row.querySelector(".inv-sub em");
      if (em && piezas > 0) { em.previousSibling.remove(); em.remove(); }
      pintarFiltrosInventario();
      st.style.color = "#17803d"; st.textContent = "✅ Guardado";
      setTimeout(() => { st.textContent = ""; }, 2000);
    } catch (err) {
      st.style.color = "#b03a2e"; st.textContent = "Sin conexión, intenta de nuevo.";
    } finally { btn.disabled = false; btn.textContent = "Guardar"; }
  }

  const invEditor = () => document.querySelector("#inventory-list .inventory-row");
  // Cierra el producto que se está editando. Si tiene cambios sin guardar, pregunta.
  function cerrarInventario({ forzar = false } = {}) {
    const ed = invEditor();
    if (!ed) return true;
    if (!forzar && ed.dataset.sucio && !confirm("Tienes cambios sin guardar en este producto. ¿Los descarto?")) return false;
    const p = inventoryProducts.find((x) => x.sku === ed.dataset.invRow);
    if (!p) { ed.remove(); return true; }
    const t = document.createElement("div");
    t.innerHTML = inventoryCompactHTML(p);
    wireInventoryCompact(t);
    const mini = t.firstElementChild;
    ed.replaceWith(mini);
    return mini;
  }
  function abrirInventario(sku) {
    const p = inventoryProducts.find((x) => x.sku === sku);
    if (!p || !cerrarInventario()) return;
    const mini = document.querySelector(`#inventory-list [data-inv-row="${CSS.escape(sku)}"]`);
    if (!mini) return;
    const t = document.createElement("div");
    t.innerHTML = inventoryRowHTML(p);
    wireInventoryRow(t);
    addVisibleLabels(t);
    const ed = t.firstElementChild;
    if (invPiezasSinGuardar.has(sku)) { ed.querySelector(".inv-piezas").value = invPiezasSinGuardar.get(sku); ed.dataset.sucio = "1"; invPiezasSinGuardar.delete(sku); }
    ed.addEventListener("input", () => { ed.dataset.sucio = "1"; });
    ed.querySelectorAll(".inv-qty-dec, .inv-qty-inc").forEach((b) => b.addEventListener("click", () => { ed.dataset.sucio = "1"; }));
    ed.querySelector(".inv-cerrar").addEventListener("click", () => cerrarInventario());
    mini.replaceWith(ed);
    ed.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function pintarFiltrosInventario() {
    const box = document.getElementById("inventory-filtros");
    if (!box) return;
    box.innerHTML = INV_FILTROS.map(([k, l, fn]) => [k, l, inventoryProducts.filter(fn).length])
      .filter(([k, , n]) => n || k === "todos" || k === invFiltro)
      .map(([k, l, n]) => `<button type="button" class="tab${invFiltro === k ? " active" : ""}" data-inv-filtro="${k}">${l}<span class="cnt">${n}</span></button>`).join("");
    box.onclick = (e) => {
      const b = e.target.closest("[data-inv-filtro]");
      if (!b) return;
      invFiltro = b.dataset.invFiltro;
      renderInventoryList();
    };
  }

  function inventoryRowHTML(p) {
    const imgSrc = p.imagen ? escapeHtml(p.imagen) : INV_IMG_PLACEHOLDER;
    return `
      <div class="inventory-row" data-inv-row="${escapeHtml(p.sku)}">
        <div class="inv-top">
          <img class="inv-thumb" src="${imgSrc}" alt="" onerror="this.src='${INV_IMG_PLACEHOLDER}'" />
          <input type="text" class="inv-nombre" aria-label="Nombre" value="${escapeHtml(p.nombre)}" placeholder="Nombre" style="flex:2 1 160px;" />
          <input type="text" class="inv-marca" aria-label="Marca" value="${escapeHtml(p.marca)}" placeholder="Marca" style="flex:1 1 110px;" />
          <span class="inv-sku">SKU: ${escapeHtml(p.sku)}</span>
          <button type="button" class="btn-secondary inv-cerrar">✕ Cerrar</button>
        </div>
        <input type="text" class="inv-imagen" aria-label="Link de la foto" value="${escapeHtml(p.imagen)}" placeholder="https://…" style="flex:1 1 100%;" />
        ${INV_VARIANT_RE.test(p.nombre || "") ? `<input type="text" class="inv-imagen-general" aria-label="Foto general (la de todos los tonos juntos, sale en la tarjeta antes de elegir)" value="${escapeHtml(p.imagenGeneral || "")}" placeholder="https://… (opcional)" style="flex:1 1 100%;" />` : ""}
        <div class="inv-fields">
          <div class="inventory-qty" role="group" aria-label="Piezas disponibles">
            <span class="inv-qty-label">Piezas</span>
            <button type="button" class="inv-qty-dec" title="Restar 1" aria-label="Restar 1 pieza">−</button>
            <input type="number" class="inv-piezas" value="${p.piezas}" min="0" step="1" title="Piezas disponibles" />
            <button type="button" class="inv-qty-inc" title="Sumar 1" aria-label="Sumar 1 pieza">+</button>
          </div>
          <input type="number" class="inv-precio" aria-label="Precio transferencia (MXN)" value="${p.precio || ""}" min="0" step="1" placeholder="Ej. 399" />
          <input type="number" class="inv-precio-tarjeta" aria-label="Precio tarjeta (MXN)" value="${p.precioTarjeta || ""}" min="0" step="1" placeholder="Ej. 423" />
          <input type="text" class="inv-categoria" aria-label="Categoría" value="${escapeHtml(p.categoria)}" placeholder="Ej. Skincare" />
          <input type="number" class="inv-peso" aria-label="Peso (kg)" value="${p.peso || ""}" min="0" step="0.01" placeholder="Ej. 0.2" />
        </div>
        <div class="inv-actions">
          <button type="button" class="btn-primary inv-save">💾 Guardar</button>
          <button type="button" class="btn-secondary inv-variant-toggle">🎨 Agregar tono/variación</button>
          <button type="button" class="btn-danger inv-delete">🗑️ Quitar</button>
          <span class="inv-status"></span>
        </div>
        ${inventoryVariantHTML(p)}
      </div>`;
  }

  /* "Agregar tono/variación" en un producto que ya está en Stock: crea
     otra fila con la misma marca/precio/categoría/peso/descripción y el
     nombre "Base (#Variación)", para que la tienda los junte en una sola
     tarjeta con selector (groupVariants() en app.js). Si el producto
     original todavía no tiene su tono entre paréntesis, también se le
     pone, porque si no la tienda no los junta. */
  const INV_VARIANT_RE = /^(.*)\s\((#[^)]*)\)$/;

  // Los demás tonos del mismo producto (misma marca y nombre sin el tono).
  function inventoryFamily(nombre, marca) {
    const m = INV_VARIANT_RE.exec(nombre || "");
    if (!m) return [];
    return inventoryProducts.filter((p) => {
      const pm = INV_VARIANT_RE.exec(p.nombre || "");
      return pm && pm[1] === m[1] && (p.marca || "") === (marca || "");
    });
  }

  /* La foto general vive en cada fila de la familia (la tienda toma la
     primera que encuentre); al cambiarla en un tono se copia a los demás
     para que no queden distintas. */
  async function syncFamilyImagenGeneral(nombre, marca, imagenGeneral, skipSku) {
    const failed = [];
    for (const p of inventoryFamily(nombre, marca)) {
      if (p.sku === skipSku || (p.imagenGeneral || "") === imagenGeneral) continue;
      try {
        const res = await fetch("/.netlify/functions/admin-update-stock-product", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
          body: JSON.stringify({ sku: p.sku, imagenGeneral }),
        });
        if (res.ok) p.imagenGeneral = imagenGeneral;
        else failed.push(p.sku);
      } catch (err) {
        failed.push(p.sku);
      }
      const input = document.querySelector(`[data-inv-row="${CSS.escape(p.sku)}"] .inv-imagen-general`);
      if (input && p.imagenGeneral === imagenGeneral) input.value = imagenGeneral;
    }
    return failed;
  }

  function inventoryVariantHTML(p) {
    const m = INV_VARIANT_RE.exec(p.nombre || "");
    const base = m ? m[1] : p.nombre || "";
    const actual = m ? m[2].replace(/^#/, "") : "";
    return `
        <div class="inv-variant">
          <p class="inv-var-help">Se crea otro producto con la misma marca, precio, categoría y peso. En la tienda salen juntos en una sola tarjeta para elegir el tono.</p>
          <div class="inv-var-fields">
            <input type="text" class="inv-var-base" aria-label="Nombre (sin el tono)" value="${escapeHtml(base)}" placeholder="Nombre sin el tono" style="flex:2 1 220px;" />
            <input type="text" class="inv-var-actual" aria-label="Tono/variación de este producto" value="${escapeHtml(actual)}" placeholder="Tono de este (ej. Gingerbread)"${m ? " readonly" : ""} />
          </div>
          <div class="inv-var-fields">
            <input type="text" class="inv-var-label" aria-label="Nuevo tono/variación" placeholder="Nuevo tono (ej. Peppermint) *" />
            <input type="number" class="inv-var-piezas" aria-label="Piezas" placeholder="Piezas *" min="1" step="1" style="flex:0 1 100px;" />
          </div>
          <div class="inv-var-fields">
            <input type="text" class="inv-var-general" aria-label="Foto general (opcional, la de todos los tonos juntos)" value="${escapeHtml(p.imagenGeneral || "")}" placeholder="https://… sale en la tarjeta antes de elegir tono" style="flex:1 1 100%;" />
          </div>
          <div class="inv-var-fields">
            <input type="text" class="inv-var-imagen" aria-label="Link de la foto del nuevo tono" placeholder="Link de la foto del nuevo tono (si lo dejas vacío usa la misma)" style="flex:1 1 100%;" />
          </div>
          <div class="inv-actions">
            <button type="button" class="btn-primary inv-var-save">➕ Agregar este tono</button>
            <span class="inv-var-status"></span>
          </div>
        </div>`;
  }

  async function addInventoryVariant(sku, row, btn) {
    const statusEl = row.querySelector(".inv-var-status");
    statusEl.style.color = "#b03a2e";
    statusEl.textContent = "";
    const product = inventoryProducts.find((p) => p.sku === sku);
    if (!product) return;
    const base = row.querySelector(".inv-var-base").value.trim();
    let actual = row.querySelector(".inv-var-actual").value.trim().replace(/^#/, "");
    let label = row.querySelector(".inv-var-label").value.trim().replace(/^#/, "");
    const piezas = Number(row.querySelector(".inv-var-piezas").value);
    const imagen = row.querySelector(".inv-var-imagen").value.trim();
    const imagenGeneral = row.querySelector(".inv-var-general").value.trim();
    if (!base) { statusEl.textContent = "Falta el nombre sin el tono."; return; }
    if (!actual) { statusEl.textContent = "Escribe el tono de este producto para que la tienda los junte."; return; }
    if (!label) { statusEl.textContent = "Falta el nuevo tono/variación."; return; }
    if (!piezas || piezas <= 0) { statusEl.textContent = "Las piezas deben ser un número mayor a 0."; return; }
    if (label.toLowerCase() === actual.toLowerCase()) { statusEl.textContent = "El nuevo tono es igual al de este producto."; return; }

    // Se usan los valores que estén escritos en la fila (aunque no se
    // hayan guardado todavía), igual que haría "Guardar".
    const shared = {
      marca: row.querySelector(".inv-marca").value.trim(),
      precio: Number(row.querySelector(".inv-precio").value) || 0,
      precioTarjeta: Number(row.querySelector(".inv-precio-tarjeta").value) || 0,
      categoria: row.querySelector(".inv-categoria").value.trim(),
      peso: Number(row.querySelector(".inv-peso").value) || 0,
      descripcion: product.descripcion || "",
    };
    if (!shared.precio) { statusEl.textContent = "Este producto no tiene precio; ponle precio y guarda primero."; return; }

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Agregando...";
    try {
      const nombreActual = `${base} (#${actual})`;
      const cambios = {};
      if (nombreActual !== product.nombre) cambios.nombre = nombreActual;
      if (imagenGeneral && imagenGeneral !== (product.imagenGeneral || "")) cambios.imagenGeneral = imagenGeneral;
      if (Object.keys(cambios).length) {
        const res = await fetch("/.netlify/functions/admin-update-stock-product", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
          body: JSON.stringify({ sku, ...cambios }),
        });
        const data = await res.json();
        if (!res.ok) { statusEl.textContent = data.error || "No se pudo actualizar este producto."; return; }
        Object.assign(product, cambios);
      }
      if (imagenGeneral) await syncFamilyImagenGeneral(nombreActual, shared.marca, imagenGeneral, sku);
      const nuevo = {
        ...shared,
        nombre: `${base} (#${label})`,
        piezas,
        imagen: imagen || row.querySelector(".inv-imagen").value.trim(),
        imagenGeneral: imagenGeneral || product.imagenGeneral || "",
      };
      const { ok, data } = await addStockProductRequest({ ...nuevo, precioTarjeta: nuevo.precioTarjeta || undefined, peso: nuevo.peso || undefined });
      if (!ok) { statusEl.textContent = data.error || "No se pudo agregar el tono."; return; }
      inventoryProducts.unshift({ sku: data.sku, ...nuevo });
      cerrarInventario({ forzar: true });
      invArriba = data.sku;
      renderInventoryList();
      const newRow = document.querySelector(`[data-inv-row="${CSS.escape(data.sku)}"]`);
      if (newRow) {
        newRow.scrollIntoView({ block: "center" });
        const st = newRow.querySelector(".inv-status");
        st.style.color = "#17803d";
        st.textContent = `✅ Tono agregado (SKU ${data.sku})`;
      }
    } catch (err) {
      statusEl.textContent = "No se pudo conectar con el servidor.";
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  function matchesInventorySearch(p, query) {
    if (!query) return true;
    const haystack = normalizeForSearch(`${p.nombre} ${p.marca} ${p.sku}`);
    return haystack.includes(normalizeForSearch(query));
  }

  /* Siempre por marca (alfabético, sin distinguir mayúsculas/acentos) y,
     dentro de la misma marca, por nombre -- las marcas sin capturar
     (vacías) se van hasta el final en vez de mezclarse al principio. */
  function compareByMarcaThenNombre(a, b) {
    const marcaA = a.marca || "";
    const marcaB = b.marca || "";
    if (!marcaA && marcaB) return 1;
    if (marcaA && !marcaB) return -1;
    const marcaCompare = marcaA.localeCompare(marcaB, "es", { sensitivity: "base" });
    if (marcaCompare !== 0) return marcaCompare;
    return (a.nombre || "").localeCompare(b.nombre || "", "es", { sensitivity: "base" });
  }

  const invNum = (v) => Number(v) || 0;
  const INV_ORDEN = {
    marca: ["🏷️ Marca y nombre (A → Z)", compareByMarcaThenNombre],
    muchas: ["📦 Más piezas primero", (a, b) => invNum(b.piezas) - invNum(a.piezas) || compareByMarcaThenNombre(a, b)],
    pocas: ["⚠️ Menos piezas primero", (a, b) => invNum(a.piezas) - invNum(b.piezas) || compareByMarcaThenNombre(a, b)],
    caro: ["💰 Precio más alto primero", (a, b) => invNum(b.precio) - invNum(a.precio) || compareByMarcaThenNombre(a, b)],
    barato: ["🪙 Precio más bajo primero", (a, b) => invNum(a.precio) - invNum(b.precio) || compareByMarcaThenNombre(a, b)],
    nombre: ["🔤 Nombre (A → Z)", (a, b) => normalizeForSearch(a.nombre).localeCompare(normalizeForSearch(b.nombre), "es")],
  };
  ordenRender.inv = () => renderInventoryList();

  function renderInventoryList() {
    const ordenBox = document.getElementById("inventory-sort-box");
    if (ordenBox && !ordenBox.dataset.listo) { ordenBox.innerHTML = ordenSelectHTML("inv", INV_ORDEN, "marca"); ordenBox.dataset.listo = "1"; }
    const listEl = document.getElementById("inventory-list");
    const emptyEl = document.getElementById("inventory-empty");
    pintarFiltrosInventario();
    const filtro = (INV_FILTROS.find(([k]) => k === invFiltro) || INV_FILTROS[0])[2];
    const orden = document.querySelector('[data-orden="inv"]');
    const clave = `${inventorySearchTerm}|${invFiltro}|${orden ? orden.value : ""}`;
    if (clave !== invClave) { if (invClave && invArriba) invArriba = ""; invClave = clave; invN = INV_PAG; }
    // Al buscar se busca en todo el inventario, sin importar la pastilla.
    let filtered = ordenarCon("inv", inventoryProducts.filter((p) => (inventorySearchTerm.trim() ? matchesInventorySearch(p, inventorySearchTerm) : filtro(p) || p.sku === invArriba)), INV_ORDEN, "marca");
    if (invArriba) filtered = [...filtered.filter((p) => p.sku === invArriba), ...filtered.filter((p) => p.sku !== invArriba)];
    // Lo que se está editando con cambios sin guardar no se pierde al buscar o filtrar.
    const ed = invEditor();
    const editando = ed && ed.dataset.sucio && inventoryProducts.some((p) => p.sku === ed.dataset.invRow) ? ed : null;

    if (!inventoryProducts.length) {
      listEl.innerHTML = "";
      emptyEl.style.display = "block";
      emptyEl.textContent = "No hay ningún producto en tu Stock todavía.";
      return;
    }
    if (!filtered.length) {
      listEl.innerHTML = "";
      if (editando) listEl.prepend(editando);
      emptyEl.style.display = "block";
      emptyEl.textContent = inventorySearchTerm.trim() ? "Ningún producto coincide con tu búsqueda." : "No hay productos en este filtro 🎉";
      return;
    }
    emptyEl.style.display = "none";
    listEl.innerHTML = filtered.slice(0, invN).map(inventoryCompactHTML).join("") + verMasHTML(filtered.length - invN, INV_PAG, "productos");
    if (editando) {
      const mini = listEl.querySelector(`[data-inv-row="${CSS.escape(editando.dataset.invRow)}"]`);
      if (mini) mini.replaceWith(editando); else listEl.prepend(editando);
    }
    wireInventoryCompact(listEl);
    const mas = listEl.querySelector("[data-ver-mas]");
    if (mas) mas.addEventListener("click", () => { invN += INV_PAG; renderInventoryList(); });
  }

  function wireInventoryRow(container) {
    container.querySelectorAll("[data-inv-row]").forEach((row) => {
      const sku = row.dataset.invRow;
      const piezasInput = row.querySelector(".inv-piezas");

      row.querySelector(".inv-qty-dec").addEventListener("click", () => {
        piezasInput.value = Math.max(0, Number(piezasInput.value || 0) - 1);
      });
      row.querySelector(".inv-qty-inc").addEventListener("click", () => {
        piezasInput.value = Number(piezasInput.value || 0) + 1;
      });
      row.querySelector(".inv-imagen").addEventListener("input", (e) => {
        const thumb = row.querySelector(".inv-thumb");
        thumb.src = e.target.value.trim() || INV_IMG_PLACEHOLDER;
      });
      // Al corregir el precio de transferencia, recalcula también el de
      // tarjeta con la misma fórmula del catálogo -- igual que en
      // "Agregar producto en Stock". Si la usuaria edita el precio de
      // tarjeta a mano, se deja de tocar (row.dataset.tarjetaManual) hasta
      // que la lista se vuelva a pintar (ej. al guardar o buscar).
      row.querySelector(".inv-precio").addEventListener("input", (e) => {
        if (row.dataset.tarjetaManual || cardSurchargePct == null) return;
        const precio = Number(e.target.value);
        const tarjetaEl = row.querySelector(".inv-precio-tarjeta");
        tarjetaEl.value = precio > 0 ? Math.ceil(precio * (1 + cardSurchargePct / 100)) : "";
      });
      row.querySelector(".inv-precio-tarjeta").addEventListener("input", () => {
        row.dataset.tarjetaManual = "1";
      });
      row.querySelector(".inv-save").addEventListener("click", (e) => saveInventoryRow(sku, row, e.currentTarget));
      row.querySelector(".inv-delete").addEventListener("click", (e) => deleteInventoryRow(sku, row, e.currentTarget));
      row.querySelector(".inv-variant-toggle").addEventListener("click", () => {
        const panel = row.querySelector(".inv-variant");
        panel.classList.toggle("open");
        if (panel.classList.contains("open")) {
          const first = panel.querySelector(".inv-var-actual:not([readonly])") || panel.querySelector(".inv-var-label");
          first.focus();
        }
      });
      row.querySelector(".inv-var-save").addEventListener("click", (e) => addInventoryVariant(sku, row, e.currentTarget));
    });
  }

  async function saveInventoryRow(sku, row, btn) {
    const statusEl = row.querySelector(".inv-status");
    statusEl.textContent = "";
    statusEl.style.color = "";

    const body = {
      sku,
      nombre: row.querySelector(".inv-nombre").value.trim(),
      marca: row.querySelector(".inv-marca").value.trim(),
      piezas: Number(row.querySelector(".inv-piezas").value) || 0,
      precio: Number(row.querySelector(".inv-precio").value) || 0,
      precioTarjeta: Number(row.querySelector(".inv-precio-tarjeta").value) || 0,
      categoria: row.querySelector(".inv-categoria").value.trim(),
      peso: Number(row.querySelector(".inv-peso").value) || 0,
      imagen: row.querySelector(".inv-imagen").value.trim(),
    };
    const generalInput = row.querySelector(".inv-imagen-general");
    if (generalInput) body.imagenGeneral = generalInput.value.trim();

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Guardando...";
    try {
      const res = await fetch("/.netlify/functions/admin-update-stock-product", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.style.color = "#b03a2e";
        statusEl.textContent = data.error || "No se pudo guardar.";
        return;
      }
      const product = inventoryProducts.find((p) => p.sku === sku);
      const anteriorGeneral = product ? product.imagenGeneral || "" : "";
      if (product) Object.assign(product, body);
      let fallaronTonos = [];
      if (generalInput && body.imagenGeneral !== anteriorGeneral) {
        fallaronTonos = await syncFamilyImagenGeneral(body.nombre, body.marca, body.imagenGeneral, sku);
      }
      if (fallaronTonos.length) {
        statusEl.style.color = "#b03a2e";
        statusEl.textContent = `Guardado, pero no se pudo copiar la foto general a: ${fallaronTonos.join(", ")}`;
        return;
      }
      // Guardado: se cierra solo y vuelve al renglón corto.
      delete row.dataset.sucio;
      const mini = invEditor() === row ? cerrarInventario({ forzar: true }) : null;
      const st = mini && mini.querySelector ? mini.querySelector(".inv-status") : statusEl;
      st.style.color = "#17803d";
      st.textContent = "✅ Guardado";
      setTimeout(() => { st.textContent = ""; }, 2500);
      pintarFiltrosInventario();
    } catch (err) {
      statusEl.style.color = "#b03a2e";
      statusEl.textContent = "No se pudo conectar con el servidor.";
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  async function deleteInventoryRow(sku, row, btn) {
    const nombre = row.querySelector(".inv-nombre").value.trim() || sku;
    if (!confirm(`¿Quitar "${nombre}" de tu Stock? Ya no se mostrará en el sitio.`)) return;

    const statusEl = row.querySelector(".inv-status");
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Quitando...";
    try {
      const res = await fetch("/.netlify/functions/admin-delete-stock-product", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ sku }),
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.style.color = "#b03a2e";
        statusEl.textContent = data.error || "No se pudo quitar.";
        btn.disabled = false;
        btn.textContent = originalText;
        return;
      }
      inventoryProducts = inventoryProducts.filter((p) => p.sku !== sku);
      invPiezasSinGuardar.delete(sku);
      renderInventoryList();
    } catch (err) {
      statusEl.style.color = "#b03a2e";
      statusEl.textContent = "No se pudo conectar con el servidor.";
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  /* ======================================================================
     Avisos de restock (ver restock-notify-request.js /
     admin-restock-requests.js) -- solicitudes de "Avísame cuando vuelva"
     que dejan las clientas en productos agotados. No hay aviso
     automático: aquí solo se ven para que Mae le escriba a mano por
     WhatsApp y luego las quite de la lista.
     ====================================================================== */
  let restockRequestsLoaded = false;

  async function loadRestockRequests() {
    const listEl = document.getElementById("restock-requests-list");
    const emptyEl = document.getElementById("restock-requests-empty");
    const loadingEl = document.getElementById("restock-requests-loading");
    listEl.innerHTML = "";
    emptyEl.style.display = "none";
    loadingEl.style.display = "block";
    try {
      const res = await fetch("/.netlify/functions/admin-restock-requests", {
        headers: { "x-admin-key": adminKey },
      });
      const data = await res.json();
      loadingEl.style.display = "none";
      if (!res.ok) {
        setStatus(data.error || "No se pudieron cargar los avisos de restock.");
        return;
      }
      restockRequestsLoaded = true;
      renderRestockRequests(data.requests || []);
    } catch (err) {
      loadingEl.style.display = "none";
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  function renderRestockRequests(requests) {
    const listEl = document.getElementById("restock-requests-list");
    const emptyEl = document.getElementById("restock-requests-empty");
    const badgeEl = document.getElementById("restock-requests-badge");

    restockCount = requests.length;
    refrescarInicio();
    badgeEl.textContent = requests.length ? String(requests.length) : "";
    badgeEl.style.display = requests.length ? "inline-flex" : "none";
    updateMoreBadge();

    if (!requests.length) {
      listEl.innerHTML = "";
      emptyEl.style.display = "block";
      return;
    }
    emptyEl.style.display = "none";

    listEl.innerHTML = requests.map((r) => {
      const phoneDigits = (r.phone || "").replace(/[^0-9]/g, "");
      const waNumber = phoneDigits.length === 10 ? "521" + phoneDigits : phoneDigits;
      const message = `¡Hola${r.name ? " " + r.name : ""}! 🔔 Ya volvió a haber stock de ${r.productName} -- ¿te interesa?`;
      const waLink = waNumber ? `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}` : "";
      const fecha = r.createdAt ? new Date(r.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "";
      return `
        <div class="order-card" style="border-left-color:#f0ad4e;">
          <div class="top">
            <span><strong>${escapeHtml(r.productName || "")}</strong></span>
            <span class="fecha">${fecha}</span>
          </div>
          <p style="font-size:14px;color:#444;margin:8px 0 0;">
            ${escapeHtml(r.name || "(sin nombre)")} · ${escapeHtml(r.phone || "")}
          </p>
          <div class="actions">
            ${waLink ? `<a class="btn-primary" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:11px 18px;font-weight:700;" href="${escapeHtml(waLink)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
            <button class="btn-secondary" data-restock-done="${escapeHtml(r.id)}">✓ Ya avisé</button>
          </div>
        </div>`;
    }).join("");

    listEl.querySelectorAll("[data-restock-done]").forEach((btn) => {
      btn.addEventListener("click", () => markRestockDone(btn.dataset.restockDone));
    });
  }

  async function markRestockDone(id) {
    try {
      const res = await fetch("/.netlify/functions/admin-restock-requests", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "No se pudo quitar el aviso.");
        return;
      }
      loadRestockRequests();
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  /* ======================================================================
     Reseñas de producto (ver product-reviews.js / admin-reviews.js /
     customer-submit-review.js) -- solo para moderar (borrar) las que sean
     inapropiadas o falsas; no hay cola de aprobación previa.
     ====================================================================== */
  let reviewsLoaded = false;

  async function loadReviews() {
    const listEl = document.getElementById("reviews-list");
    const emptyEl = document.getElementById("reviews-empty");
    const loadingEl = document.getElementById("reviews-loading");
    listEl.innerHTML = "";
    emptyEl.style.display = "none";
    loadingEl.style.display = "block";
    try {
      const res = await fetch("/.netlify/functions/admin-reviews", {
        headers: { "x-admin-key": adminKey },
      });
      const data = await res.json();
      loadingEl.style.display = "none";
      if (!res.ok) {
        setStatus(data.error || "No se pudieron cargar las reseñas.");
        return;
      }
      reviewsLoaded = true;
      renderReviews(data.reviews || []);
    } catch (err) {
      loadingEl.style.display = "none";
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  function renderReviews(reviews) {
    const listEl = document.getElementById("reviews-list");
    const emptyEl = document.getElementById("reviews-empty");

    if (!reviews.length) {
      listEl.innerHTML = "";
      emptyEl.style.display = "block";
      return;
    }
    emptyEl.style.display = "none";

    listEl.innerHTML = reviews.map((r) => {
      const stars = "★".repeat(r.rating) + "☆".repeat(5 - r.rating);
      const fecha = r.createdAt ? new Date(r.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "";
      return `
        <div class="order-card" style="border-left-color:#f0ad4e;">
          <div class="top">
            <span><strong>${escapeHtml(r.sku || "")}</strong> · <span style="color:#e0a300;">${stars}</span></span>
            <span class="fecha">${fecha}</span>
          </div>
          <p style="font-size:14px;color:#444;margin:8px 0 0;">${escapeHtml(r.customerName || "")} · ${escapeHtml(r.customerEmail || "")}</p>
          ${r.comment ? `<p style="font-size:14px;color:#444;margin:6px 0 0;">${escapeHtml(r.comment)}</p>` : ""}
          <div class="actions">
            <button class="btn-danger" data-review-delete="${escapeHtml(r.id)}">🗑️ Borrar reseña</button>
          </div>
        </div>`;
    }).join("");

    listEl.querySelectorAll("[data-review-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteReview(btn.dataset.reviewDelete));
    });
  }

  async function deleteReview(id) {
    try {
      const res = await fetch("/.netlify/functions/admin-reviews", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "No se pudo borrar la reseña.");
        return;
      }
      loadReviews();
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  /* ======================================================================
     Encargos USA (ver admin-usa-clients.js / admin-usa-pedidos.js /
     lib/usa-clients-store.js) -- control privado de lo que las clientas le
     piden a Mae comprarles en tiendas de Estados Unidos (personal
     shopper). Un perfil por clienta (nombre, teléfono, notas) con la
     lista de pedidos que le ha ido haciendo -- Mae entra al perfil y ahí
     agrega, edita, cambia el estatus o borra cada pedido, sin tener que
     volver a escribir los datos de la clienta cada vez.
     ====================================================================== */
  let usaClientsLoaded = false;
  let usaClients = [];
  let usaOpenClientId = null;
  let usaClientSearchTerm = "";
  let usaPedidoStatusFilter = "";
  let editingUsaPedidoId = null;

  const USA_STATUS_LABELS = {
    por_comprar: "🛒 Por comprar",
    comprado: "✅ Comprado",
    en_camino: "📦 En camino a México",
    entregado: "🎁 Entregado",
  };
  const USA_STATUS_COLORS = {
    por_comprar: "#f0ad4e",
    comprado: "#4a90d9",
    en_camino: "#9b59b6",
    entregado: "#2fa968",
  };

  function waLinkFromPhone(phone, pais) {
    const phoneDigits = (phone || "").replace(/[^0-9]/g, "");
    const waNumber = phoneDigits.length === 10 ? (pais === "US" ? "1" : "521") + phoneDigits : phoneDigits;
    return waNumber ? `https://wa.me/${waNumber}` : "";
  }

  async function loadUsaClients() {
    const listEl = document.getElementById("usa-clients-list");
    const emptyEl = document.getElementById("usa-clients-empty");
    const loadingEl = document.getElementById("usa-clients-loading");
    listEl.innerHTML = "";
    emptyEl.style.display = "none";
    loadingEl.style.display = "block";
    try {
      const res = await fetch("/.netlify/functions/admin-usa-clients", {
        headers: { "x-admin-key": adminKey },
      });
      const data = await res.json();
      loadingEl.style.display = "none";
      if (!res.ok) {
        setStatus(data.error || "No se pudieron cargar las clientas.");
        return;
      }
      usaClientsLoaded = true;
      usaClients = data.clients || [];
      renderUsaClientsList();
      if (usaOpenClientId) renderUsaClientDetail();
    } catch (err) {
      loadingEl.style.display = "none";
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  function usaClientPedidoSummary(client) {
    const counts = { por_comprar: 0, comprado: 0, en_camino: 0, entregado: 0 };
    (client.pedidos || []).forEach((p) => { counts[p.estatus] = (counts[p.estatus] || 0) + 1; });
    const parts = [];
    if (counts.por_comprar) parts.push(`🛒 ${counts.por_comprar}`);
    if (counts.comprado) parts.push(`✅ ${counts.comprado}`);
    if (counts.en_camino) parts.push(`📦 ${counts.en_camino}`);
    if (counts.entregado) parts.push(`🎁 ${counts.entregado}`);
    return parts.join(" · ") || "Sin pedidos todavía";
  }

  function renderUsaClientsList() {
    const listEl = document.getElementById("usa-clients-list");
    const emptyEl = document.getElementById("usa-clients-empty");
    const badgeEl = document.getElementById("usa-orders-badge");

    const pendientesTotal = usaClients.reduce(
      (sum, c) => sum + (c.pedidos || []).filter((p) => p.estatus !== "entregado").length, 0
    );
    badgeEl.textContent = pendientesTotal ? String(pendientesTotal) : "";
    badgeEl.style.display = pendientesTotal ? "inline-flex" : "none";
    usaPendingCount = pendientesTotal;
    updateMoreBadge();

    const term = usaClientSearchTerm.trim().toLowerCase();
    let visible = term
      ? usaClients.filter((c) => (c.nombre || "").toLowerCase().includes(term) || (c.telefono || "").includes(term))
      : usaClients;
    visible = visible.slice().sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

    if (!visible.length) {
      listEl.innerHTML = "";
      emptyEl.style.display = "block";
      return;
    }
    emptyEl.style.display = "none";

    listEl.innerHTML = visible.map((c) => {
      const pendientes = (c.pedidos || []).filter((p) => p.estatus !== "entregado").length;
      return `
        <div class="order-card usa-client-card" data-usa-client-open="${escapeHtml(c.id)}">
          <div class="top">
            <span><strong>${escapeHtml(c.nombre || "")}</strong>${c.telefono ? ` · ${escapeHtml(c.telefono)}` : ""}</span>
            ${pendientes ? `<span class="badge status-pending">${pendientes} pendiente${pendientes === 1 ? "" : "s"}</span>` : ""}
          </div>
          <p style="font-size:13px;color:#6b6370;margin:8px 0 0;">${escapeHtml(usaClientPedidoSummary(c))}</p>
        </div>`;
    }).join("");

    listEl.querySelectorAll("[data-usa-client-open]").forEach((card) => {
      card.addEventListener("click", () => openUsaClientDetail(card.dataset.usaClientOpen));
    });
  }

  function openUsaClientForm() {
    document.getElementById("usa-client-error").textContent = "";
    ["usa-client-nombre", "usa-client-telefono", "usa-client-notas"].forEach((id) => {
      document.getElementById(id).value = "";
    });
    document.getElementById("usa-client-form").style.display = "flex";
    document.getElementById("usa-client-nombre").focus();
  }

  function closeUsaClientForm() {
    document.getElementById("usa-client-form").style.display = "none";
    document.getElementById("usa-client-error").textContent = "";
  }

  async function submitUsaClientForm() {
    const errorEl = document.getElementById("usa-client-error");
    errorEl.textContent = "";
    const nombre = document.getElementById("usa-client-nombre").value.trim();
    if (!nombre) { errorEl.textContent = "Falta el nombre de la clienta."; return; }

    const payload = {
      nombre,
      telefono: document.getElementById("usa-client-telefono").value.trim(),
      notas: document.getElementById("usa-client-notas").value.trim(),
    };
    const submitBtn = document.getElementById("usa-client-submit");
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Guardando...";
    try {
      const res = await fetch("/.netlify/functions/admin-usa-clients", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        errorEl.textContent = data.error || "No se pudo guardar la clienta.";
        return;
      }
      usaClients.unshift(data.client);
      closeUsaClientForm();
      renderUsaClientsList();
    } catch (err) {
      errorEl.textContent = "No se pudo conectar con el servidor.";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  }

  function currentUsaClient() {
    return usaClients.find((c) => c.id === usaOpenClientId);
  }

  function openUsaClientDetail(id) {
    usaOpenClientId = id;
    usaPedidoStatusFilter = "";
    closeUsaClientForm();
    closeUsaClientMetaForm();
    closeUsaPedidoForm();
    document.getElementById("usa-clients-view").style.display = "none";
    document.getElementById("usa-client-detail").style.display = "flex";
    document.getElementById("usa-pedidos-status-tabs").querySelectorAll(".tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.usaStatus === "");
    });
    syncTabPressed(document.getElementById("usa-pedidos-status-tabs"));
    renderUsaClientDetail();
  }

  function closeUsaClientDetailView() {
    usaOpenClientId = null;
    closeUsaClientMetaForm();
    closeUsaPedidoForm();
    document.getElementById("usa-client-detail").style.display = "none";
    document.getElementById("usa-clients-view").style.display = "block";
    renderUsaClientsList();
  }

  function renderUsaClientDetail() {
    const c = currentUsaClient();
    if (!c) { closeUsaClientDetailView(); return; }
    const headerEl = document.getElementById("usa-client-detail-header");
    const waLink = waLinkFromPhone(c.telefono);
    headerEl.innerHTML = `
      <div class="top">
        <span><strong style="font-size:18px;">${escapeHtml(c.nombre || "")}</strong></span>
      </div>
      <p style="font-size:14px;color:#444;margin:6px 0 0;">${c.telefono ? escapeHtml(c.telefono) : "Sin teléfono"}</p>
      ${c.notas ? `<p style="font-size:13px;color:#5f5866;margin:6px 0 0;">📝 ${escapeHtml(c.notas)}</p>` : ""}
      <div class="actions">
        ${waLink ? `<a class="btn-secondary" style="text-decoration:none;display:inline-flex;align-items:center;" href="${escapeHtml(waLink)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
        <button class="btn-secondary" id="usa-client-meta-edit-btn">✏️ Editar clienta</button>
        <button class="btn-danger" id="usa-client-delete-btn">🗑️ Borrar clienta</button>
      </div>`;
    document.getElementById("usa-client-meta-edit-btn").addEventListener("click", () => openUsaClientMetaForm(c));
    document.getElementById("usa-client-delete-btn").addEventListener("click", () => deleteUsaClientProfile(c.id));

    renderUsaPedidosList();
  }

  function openUsaClientMetaForm(c) {
    document.getElementById("usa-client-edit-error").textContent = "";
    document.getElementById("usa-client-edit-nombre").value = c.nombre || "";
    document.getElementById("usa-client-edit-telefono").value = c.telefono || "";
    document.getElementById("usa-client-edit-notas").value = c.notas || "";
    document.getElementById("usa-client-meta-form").style.display = "flex";
  }

  function closeUsaClientMetaForm() {
    document.getElementById("usa-client-meta-form").style.display = "none";
    document.getElementById("usa-client-edit-error").textContent = "";
  }

  async function submitUsaClientMetaForm() {
    const errorEl = document.getElementById("usa-client-edit-error");
    errorEl.textContent = "";
    const nombre = document.getElementById("usa-client-edit-nombre").value.trim();
    if (!nombre) { errorEl.textContent = "Falta el nombre de la clienta."; return; }

    const payload = {
      id: usaOpenClientId,
      nombre,
      telefono: document.getElementById("usa-client-edit-telefono").value.trim(),
      notas: document.getElementById("usa-client-edit-notas").value.trim(),
    };
    const submitBtn = document.getElementById("usa-client-edit-submit");
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Guardando...";
    try {
      const res = await fetch("/.netlify/functions/admin-usa-clients", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        errorEl.textContent = data.error || "No se pudo guardar la clienta.";
        return;
      }
      const idx = usaClients.findIndex((x) => x.id === usaOpenClientId);
      if (idx >= 0) usaClients[idx] = data.client;
      closeUsaClientMetaForm();
      renderUsaClientDetail();
    } catch (err) {
      errorEl.textContent = "No se pudo conectar con el servidor.";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  }

  async function deleteUsaClientProfile(id) {
    if (!window.confirm("¿Borrar a esta clienta y todo su historial de encargos? No se puede deshacer.")) return;
    try {
      const res = await fetch("/.netlify/functions/admin-usa-clients", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "No se pudo borrar a la clienta.");
        return;
      }
      usaClients = usaClients.filter((c) => c.id !== id);
      closeUsaClientDetailView();
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  function renderUsaPedidosList() {
    const c = currentUsaClient();
    const listEl = document.getElementById("usa-pedidos-list");
    const emptyEl = document.getElementById("usa-pedidos-empty");
    if (!c) return;

    const visible = usaPedidoStatusFilter
      ? (c.pedidos || []).filter((p) => p.estatus === usaPedidoStatusFilter)
      : (c.pedidos || []);
    const sorted = visible.slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    if (!sorted.length) {
      listEl.innerHTML = "";
      emptyEl.style.display = "block";
      return;
    }
    emptyEl.style.display = "none";

    listEl.innerHTML = sorted.map((p) => {
      const fecha = p.createdAt ? new Date(p.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "";
      const detalles = [];
      if (p.tienda) detalles.push(escapeHtml(p.tienda));
      if (p.cantidad && p.cantidad !== 1) detalles.push(`x${p.cantidad}`);
      if (p.precioEstimadoUSD != null) detalles.push(`~$${p.precioEstimadoUSD.toLocaleString("en-US")} USD`);
      const statusOptions = Object.keys(USA_STATUS_LABELS).map((key) =>
        `<option value="${key}" ${key === p.estatus ? "selected" : ""}>${USA_STATUS_LABELS[key]}</option>`
      ).join("");
      return `
        <div class="order-card usa-pedido-card" style="border-left-color:${USA_STATUS_COLORS[p.estatus] || "#ddd"};">
          <div class="top">
            <span style="white-space:pre-wrap;">${escapeHtml(p.producto || "")}</span>
            <span class="fecha">${fecha}</span>
          </div>
          ${detalles.length ? `<p style="font-size:13px;color:#6b6370;margin:4px 0 0;">${detalles.join(" · ")}</p>` : ""}
          ${p.link ? `<p style="font-size:13px;margin:4px 0 0;"><a href="${escapeHtml(p.link)}" target="_blank" rel="noopener" style="color:#0b6bc2;">🔗 Ver producto</a></p>` : ""}
          ${p.notas ? `<p style="font-size:13px;color:#5f5866;margin:6px 0 0;">📝 ${escapeHtml(p.notas)}</p>` : ""}
          <div class="actions">
            <select class="usa-status-select" data-usa-pedido-status="${escapeHtml(p.id)}">${statusOptions}</select>
            <button class="btn-secondary" data-usa-pedido-edit="${escapeHtml(p.id)}">✏️ Editar</button>
            <button class="btn-danger" data-usa-pedido-delete="${escapeHtml(p.id)}">🗑️ Borrar</button>
          </div>
        </div>`;
    }).join("");

    listEl.querySelectorAll("[data-usa-pedido-status]").forEach((sel) => {
      sel.style.borderColor = USA_STATUS_COLORS[sel.value] || "#ddd";
      sel.addEventListener("change", () => updateUsaPedidoStatus(sel.dataset.usaPedidoStatus, sel.value));
    });
    listEl.querySelectorAll("[data-usa-pedido-edit]").forEach((btn) => {
      btn.addEventListener("click", () => openUsaPedidoForm(btn.dataset.usaPedidoEdit));
    });
    listEl.querySelectorAll("[data-usa-pedido-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteUsaPedidoEntry(btn.dataset.usaPedidoDelete));
    });
  }

  async function updateUsaPedidoStatus(pedidoId, estatus) {
    try {
      const res = await fetch("/.netlify/functions/admin-usa-pedidos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ clientId: usaOpenClientId, pedidoId, estatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "No se pudo actualizar el estatus.");
        return;
      }
      const idx = usaClients.findIndex((c) => c.id === usaOpenClientId);
      if (idx >= 0) usaClients[idx] = data.client;
      renderUsaPedidosList();
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  async function deleteUsaPedidoEntry(pedidoId) {
    if (!window.confirm("¿Borrar este pedido? No se puede deshacer.")) return;
    try {
      const res = await fetch("/.netlify/functions/admin-usa-pedidos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ clientId: usaOpenClientId, pedidoId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "No se pudo borrar el pedido.");
        return;
      }
      const idx = usaClients.findIndex((c) => c.id === usaOpenClientId);
      if (idx >= 0) usaClients[idx] = data.client;
      renderUsaPedidosList();
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  function openUsaPedidoForm(editId) {
    editingUsaPedidoId = editId || null;
    const form = document.getElementById("usa-pedido-form");
    const submitBtn = document.getElementById("usa-pedido-submit");
    document.getElementById("usa-pedido-error").textContent = "";

    if (editingUsaPedidoId) {
      const c = currentUsaClient();
      const p = c && (c.pedidos || []).find((x) => x.id === editingUsaPedidoId);
      if (!p) return;
      document.getElementById("usa-pedido-producto").value = p.producto || "";
      document.getElementById("usa-pedido-tienda").value = p.tienda || "";
      document.getElementById("usa-pedido-cantidad").value = p.cantidad || "";
      document.getElementById("usa-pedido-precio").value = p.precioEstimadoUSD != null ? p.precioEstimadoUSD : "";
      document.getElementById("usa-pedido-link").value = p.link || "";
      document.getElementById("usa-pedido-notas").value = p.notas || "";
      submitBtn.textContent = "Guardar cambios";
    } else {
      ["usa-pedido-producto", "usa-pedido-tienda", "usa-pedido-cantidad", "usa-pedido-precio",
        "usa-pedido-link", "usa-pedido-notas"].forEach((id) => { document.getElementById(id).value = ""; });
      submitBtn.textContent = "Agregar pedido";
    }
    form.style.display = "flex";
    document.getElementById("usa-pedido-producto").focus();
  }

  function closeUsaPedidoForm() {
    editingUsaPedidoId = null;
    document.getElementById("usa-pedido-form").style.display = "none";
    document.getElementById("usa-pedido-error").textContent = "";
  }

  async function submitUsaPedidoForm() {
    const errorEl = document.getElementById("usa-pedido-error");
    errorEl.textContent = "";
    const producto = document.getElementById("usa-pedido-producto").value.trim();
    if (!producto) { errorEl.textContent = "Falta qué le vas a comprar."; return; }

    const payload = {
      clientId: usaOpenClientId,
      producto,
      tienda: document.getElementById("usa-pedido-tienda").value.trim(),
      link: document.getElementById("usa-pedido-link").value.trim(),
      cantidad: document.getElementById("usa-pedido-cantidad").value ? Number(document.getElementById("usa-pedido-cantidad").value) : 1,
      precioEstimadoUSD: document.getElementById("usa-pedido-precio").value ? Number(document.getElementById("usa-pedido-precio").value) : null,
      notas: document.getElementById("usa-pedido-notas").value.trim(),
    };
    if (editingUsaPedidoId) payload.pedidoId = editingUsaPedidoId;

    const submitBtn = document.getElementById("usa-pedido-submit");
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Guardando...";
    try {
      const isEditing = !!editingUsaPedidoId;
      const res = await fetch("/.netlify/functions/admin-usa-pedidos", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        errorEl.textContent = data.error || "No se pudo guardar el pedido.";
        return;
      }
      const idx = usaClients.findIndex((c) => c.id === usaOpenClientId);
      if (idx >= 0) usaClients[idx] = data.client;
      closeUsaPedidoForm();
      renderUsaPedidosList();
    } catch (err) {
      errorEl.textContent = "No se pudo conectar con el servidor.";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  }


  // Los filtros son botones con clase "active"; esto refleja ese estado en
  // aria-pressed para que lectores de pantalla digan cuál está activo.
  function syncTabPressed(container) {
    container.querySelectorAll(".tab").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.classList.contains("active")));
    });
  }

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  /* Igual que escapeHtml, pero envuelve en <mark> la primera coincidencia
     de "query" (si hay) para resaltarla en amarillo -- se busca sobre el
     texto original (sin escapar) y luego se escapa cada pedazo por
     separado, para no romper el escape de HTML. */
  function highlightMatch(str, query) {
    const text = String(str ?? "");
    if (!query) return escapeHtml(text);
    const idx = text.toLowerCase().indexOf(query);
    if (idx === -1) return escapeHtml(text);
    const before = text.slice(0, idx);
    const match = text.slice(idx, idx + query.length);
    const after = text.slice(idx + query.length);
    return `${escapeHtml(before)}<mark class="search-hit">${escapeHtml(match)}</mark>${escapeHtml(after)}`;
  }

  /* Solo para tel: -- deja dígitos y "+". Para cualquier otro atributo
     usa escapeHtml. */
  function escapeAttr(str) {
    return String(str ?? "").replace(/[^0-9+]/g, "");
  }

  /* Zona extendida: la paquetería cobra de más por ese código postal. */
  const zonaExtTag = (r) => r.zonaExtendida ? ` <span style="display:inline-block;background:#fff3cd;color:#8a5a00;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;">⚠️ Zona extendida${r.zonaExtendidaCargo ? ` +${formatPrice(r.zonaExtendidaCargo)}` : ""}</span>` : "";
  function zonaExtAviso(rates) {
    const ext = (rates || []).filter((r) => r.zonaExtendida);
    if (!ext.length) return "";
    const normales = (rates || []).filter((r) => !r.zonaExtendida);
    const quien = [...new Set(ext.map((r) => r.carrier || r.label))].join(", ");
    return `<div style="background:#fff3cd;border:1px solid #f0c36d;color:#6b4a00;border-radius:10px;padding:8px 10px;margin:6px 0;font-size:14px;">⚠️ <b>Zona extendida:</b> este código postal le cuesta más a ${escapeHtml(quien)}${ext.some((r) => r.zonaExtendidaCargo) ? " (el cargo extra sale junto a cada opción)" : ""}. ${normales.length ? `Sin cargo extra: ${escapeHtml([...new Set(normales.map((r) => r.carrier || r.label))].join(", "))}.` : "Todas las paqueterías lo marcan como zona extendida."} El envío también puede tardar más.</div>`;
  }

  /* Pedido por confirmar con comprobante: se agotó un producto. Se quita del
     pedido, se apunta el reembolso y le avisamos (admin-pack-order.js). */
  /* Los marcados de un pedido (casillas "✕ Cancelar" + piezas si pidió más
     de una). */
  function cancelMarcados(orderId) {
    const sel = [];
    document.querySelectorAll(`[data-cancel-check="${orderId}"]`).forEach((cb) => {
      if (!cb.checked) return;
      const i = Number(cb.dataset.cancelI);
      const inp = document.querySelector(`[data-cancel-qty="${orderId}"][data-cancel-qi="${i}"]`);
      sel.push({ i, inp, qtyIn: inp ? Number(inp.value) : null });
    });
    return sel;
  }

  function actualizarCancelMulti(orderId) {
    document.querySelectorAll(`[data-cancel-qty="${orderId}"]`).forEach((inp) => {
      const cb = document.querySelector(`[data-cancel-check="${orderId}"][data-cancel-i="${inp.dataset.cancelQi}"]`);
      inp.style.display = cb && cb.checked ? "" : "none";
    });
    const o = allOrders.find((x) => x.id === orderId);
    const sel = cancelMarcados(orderId);
    const btn = document.querySelector(`[data-cancel-multi="${orderId}"]`);
    const hint = document.querySelector(`[data-cancel-hint="${orderId}"]`);
    if (!btn || !o) return;
    btn.disabled = !sel.length;
    let monto = 0;
    sel.forEach((x) => {
      const it = (o.items || [])[x.i];
      if (!it) return;
      const q = x.qtyIn == null ? it.qty : Math.min(it.qty, Math.max(1, Math.floor(x.qtyIn) || 1));
      monto += itemPrecioTransferencia(it) * q;
    });
    btn.textContent = sel.length ? `☑️ Cancelar ${sel.length} marcado${sel.length === 1 ? "" : "s"} (reembolso ${formatPrice(monto)})` : "☑️ Cancelar los marcados (reembolso)";
    if (hint) hint.style.display = sel.length ? "none" : "";
  }

  /* Pedido por confirmar con comprobante: se agotaron uno o varios productos.
     Se quitan del pedido, se apunta el reembolso y se le avisa UNA sola vez
     (admin-pack-order.js, faltantes: [{ i, qty }]). */
  async function cancelarMarcados(btn) {
    const o = allOrders.find((x) => x.id === btn.dataset.cancelMulti);
    if (!o) return;
    const sel = cancelMarcados(o.id);
    if (!sel.length) return;
    const faltantes = [];
    const lineas = [];
    let monto = 0;
    for (const x of sel) {
      const it = (o.items || [])[x.i];
      if (!it) continue;
      const qty = x.qtyIn == null ? it.qty : Math.min(it.qty, Math.max(1, Math.floor(x.qtyIn) || 1));
      faltantes.push({ i: x.i, qty });
      lineas.push(`• ${qty} × ${it.nombre}`);
      monto += itemPrecioTransferencia(it) * qty;
    }
    if (!faltantes.length) return;
    if (!confirm(`¿Cancelar estos productos?\n\n${lineas.join("\n")}\n\nSe quitan del pedido y le llega UN solo aviso por correo y WhatsApp diciendo que se agotaron y que le reembolsas ${formatPrice(monto)}. El reembolso lo haces tú.`)) return;
    const conStock = sel.some((x) => { const it = (o.items || [])[x.i]; return it && it.enStock && it.sku; });
    const restarStock = conStock ? confirm(`¿También los quito del stock de la página? (Acéptalo si ya no los tienes físicamente.)`) : false;
    btn.disabled = true;
    try {
      const res = await fetch("/.netlify/functions/admin-pack-order", {
        method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ orderId: o.id, faltantes, restarStock }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo cancelar.");
      showToast(`✅ Cancelado${faltantes.length === 1 ? "" : "s"} y avisado una sola vez. Reembolso pendiente: ${formatPrice(data.reembolso)}. Ya puedes confirmar el resto con “Ya me pagó”.`);
      await fetchOrders();
    } catch (err) { alert(err.message); btn.disabled = false; }
  }

  async function confirmOrCancel(orderId, action, forzar = false) {
    if (action === "cancel") {
      const o = allOrders.find((x) => x.id === orderId);
      const who = o && o.customer && o.customer.name ? ` de ${o.customer.name}` : "";
      if (!window.confirm(`¿Cancelar el pedido${who}? Se marcará como NO pagado.`)) return;
    }
    if (action === "cancel_reembolso") {
      const o = allOrders.find((x) => x.id === orderId);
      const who = o && o.customer && o.customer.name ? ` de ${o.customer.name}` : "";
      const pagado = o ? (o.montoPagado != null ? o.montoPagado : o.grandTotal) : 0;
      if (!window.confirm(`¿Cancelar TODO el pedido${who}? Ya subió su comprobante de ${formatPrice(pagado)}: le avisamos por correo y WhatsApp que se cancela y que te escriba para su reembolso. Las piezas apartadas se liberan. El reembolso lo haces tú.`)) return;
    }
    if (action === "cancel_paid") {
      const o = allOrders.find((x) => x.id === orderId);
      const who = o && o.customer && o.customer.name ? ` de ${o.customer.name}` : "";
      const pagado = o ? (o.montoPagado != null ? o.montoPagado : o.grandTotal) : 0;
      if (!window.confirm(`¿Cancelar TODO el pedido${who}? Ya pagó ${formatPrice(pagado)}: le avisamos por correo y WhatsApp que te escriba para su reembolso, y las piezas en stock regresan a tu inventario. El reembolso lo haces tú.`)) return;
    }
    setStatus(action === "confirm" ? "Confirmando..." : "Cancelando...");
    try {
      const res = await fetch("/.netlify/functions/admin-confirm-order", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ orderId, action, ...(forzar ? { forzar: true } : {}) }),
      });
      const data = await res.json();
      // Ya no alcanzan las piezas (otra clienta se las llevó): Mae decide.
      if (res.status === 409 && Array.isArray(data.sinStock) && data.sinStock.length) {
        setStatus("");
        const lista = data.sinStock.map((f) => `• ${f.nombre}: pide ${f.qty}, ${f.quedan ? `solo queda${f.quedan === 1 ? "" : "n"} ${f.quedan}` : "ya no queda ninguna"}`).join("\n");
        if (window.confirm(`⚠️ Ya no alcanza el stock para este pedido:\n\n${lista}\n\nSi lo confirmas vas a vender de más. Mejor cancélalo o cámbiale el producto.\n\n¿Confirmarlo de todos modos?`)) {
          return confirmOrCancel(orderId, action, true);
        }
        return;
      }
      if (!res.ok) {
        setStatus(data.error || "Error al actualizar el pedido.");
        return;
      }
      await fetchOrders();
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  // Antes esto mostraba el panel (toolbar) de inmediato y solo lo
  // ocultaba de nuevo si la clave resultaba incorrecta (fetchOrders()
  // hace logout() en un 401) -- eso dejaba un momento confuso donde el
  // panel se veía "abierto" con una clave todavía sin confirmar.  Ahora
  // primero se verifica la clave con una llamada real, y el panel solo
  // se muestra si esa llamada regresa 200.


  /* ======================================================================
     Fase 2: etapas de surtido, Inicio y Compras ABW
     ====================================================================== */
  // pagado -> pedido_abw -> llego -> enviado -> entregado. Si un pedido no
  // tiene etapa guardada se deduce: con número de ABW ya se pidió, con
  // guía ya se envió.
  const STAGE_ORDER = ["pagado", "pedido_abw", "llego", "enviado", "entregado"];
  const STAGE_SELECT_LABELS = {
    pagado: "Pagado (falta surtir)",
    pedido_abw: "Pedido a ABW",
    llego: "Llegó a México",
    enviado: "Enviado",
    entregado: "Entregado",
  };
  const BUCKETS = {
    por_abw: "🛍️ Por pedir a ABW",
    esperando_abw: "⏳ Esperando ABW",
    por_enviar: "📦 Por enviar",
    guia_lista: "🧾 Guía lista · falta empacar",
    guardado: "🧺 No mandar todavía",
    enviado: "🚚 Enviado",
    entregado: "🎁 Entregado",
  };
  let currentBucket = "";
  // Pedidos de Stock = solo piezas que ya tienes en México. Pedidos de Corea = traen
  // algo que se pide a ABW (aunque también lleve piezas de stock).
  const pedidoTipo = (o) => (supplierSourceableItems(o).length ? "corea" : "stock");
  let pedidosTodos = false; // llegó desde Inicio a una etapa que mezcla Stock y Corea
  let pedidosTodosNext = false;
  const vistaTipo = () => (pedidosTodos ? null : currentView === "corea" ? "corea" : currentView === "pedidos" ? "stock" : null);
  let restockCount = null;
  const abwExcluded = new Set();
  // "compartido": solo los pedidos del pedido compartido de Corea (los que
  // usaron un cupón sin mínimo), para pedirlos juntos en un solo carrito.
  let abwFiltro = "todos";

  /* ---------- Pedidos ligados: varios pedidos de la misma clienta en un
     solo envío (campo envioJunto; ver admin-link-orders.js). ---------- */
  const telDigits = (o) => String((o.customer && o.customer.phone) || "").replace(/\D/g, "").slice(-10);
  const mismaClienta = (a, b) => (telDigits(a) && telDigits(a) === telDigits(b)) || (a.customerEmail && b.customerEmail && a.customerEmail.toLowerCase() === b.customerEmail.toLowerCase());
  // Abierto = todavía no sale: pendiente de pago, o pagado sin guía y sin entregar.
  const pedidoAbierto = (x) => x.status === "pending" || (x.status === "paid" && !x.trackingNumber && !["enviado", "entregado"].includes(orderStage(x)));
  function pedidosJuntos(o) {
    return o.envioJunto ? allOrders.filter((x) => x.id !== o.id && x.envioJunto === o.envioJunto && x.status !== "cancelled") : [];
  }
  function otrosAbiertos(o) {
    if (!pedidoAbierto(o)) return [];
    return allOrders.filter((x) => x.id !== o.id && pedidoAbierto(x) && mismaClienta(o, x) && !(o.envioJunto && x.envioJunto === o.envioJunto));
  }
  const estadoCorto = (x) => (x.status === "pending" ? "💳 Por confirmar pago" : BUCKETS[orderBucket(x)] || (x.trackingNumber ? "🚚 Enviado" : ""));

  function linkBlockHTML(o) {
    if (o.status === "cancelled") return "";
    if (o.cajaEnvioId && o.status === "paid" && !o.trackingNumber) {
      const env = typeof swmData !== "undefined" && swmData.envios ? swmData.envios.find((x) => x.id === o.cajaEnvioId) : null;
      return `<div style="background:#eef6fd;border:1px solid #cfe3f6;border-radius:12px;padding:10px 12px;margin:10px 0;">
        <div style="font-weight:700;font-size:14px;">📦 Va en la caja del envío ${env ? escapeHtml(env.folio) : "de su casillero"}</div>
        <div class="meta">Se marca enviado solo cuando ese envío salga con su guía. No le hagas otra guía a este pedido.</div>
        <button type="button" class="btn-link" data-caja-quitar="${o.id}" style="margin-top:6px;font-size:13px;background:none;border:none;color:#8a828f;text-decoration:underline;cursor:pointer;">Sacar este pedido de esa caja</button>
      </div>`;
    }
    const junto = pedidosJuntos(o);
    const otros = otrosAbiertos(o);
    const fila = (x) => `<li><b>#${orderNumber(x)}</b> · ${escapeHtml(estadoCorto(x))} · ${formatPrice(x.grandTotal)}</li>`;
    let html = "";
    if (junto.length) {
      const noListos = junto.filter((x) => x.status === "pending" || ["por_abw", "esperando_abw"].includes(orderBucket(x)));
      const sinGuia = junto.filter((x) => x.status === "paid" && !x.trackingNumber);
      html += `<div class="link-box" style="background:#eef6fd;border:1px solid #cfe3f6;border-radius:12px;padding:10px 12px;margin:10px 0;">
        <div style="font-weight:700;font-size:14px;">🔗 Va en el mismo envío que:</div>
        <ul style="margin:6px 0 0;padding-left:18px;font-size:14px;">${junto.map(fila).join("")}</ul>
        ${noListos.length && orderBucket(o) === "por_enviar" ? `<div class="meta" style="color:#8a5a00;margin-top:6px;">⏳ Espera antes de mandarlo: ${noListos.map((x) => `#${orderNumber(x)} (${escapeHtml(estadoCorto(x))})`).join(", ")} todavía no está listo.</div>` : ""}
        ${enviadoJuntoBtn(o, junto)}
        ${o.trackingNumber && sinGuia.length ? `<button type="button" class="btn-secondary" data-link-guia="${o.id}" style="margin-top:8px;">📋 Poner esta misma guía a ${sinGuia.map((x) => "#" + orderNumber(x)).join(", ")}</button>` : ""}
        <button type="button" class="btn-link" data-link-quitar="${o.id}" style="margin-top:6px;font-size:13px;background:none;border:none;color:#8a828f;text-decoration:underline;cursor:pointer;">Sacar este pedido del envío junto</button>
      </div>`;
    }
    if (otros.length) {
      html += `<div style="background:#fff8ea;border:1px solid #f6dcbd;border-radius:12px;padding:10px 12px;margin:10px 0;">
        <div style="font-weight:700;font-size:14px;">⚠️ Esta clienta tiene otro${otros.length > 1 ? "s" : ""} pedido${otros.length > 1 ? "s" : ""} abierto${otros.length > 1 ? "s" : ""}:</div>
        ${otros.map((x) => `<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin-top:6px;font-size:14px;"><span><b>#${orderNumber(x)}</b> · ${escapeHtml(estadoCorto(x))} · ${formatPrice(x.grandTotal)}</span><button type="button" class="btn-secondary" data-link-con="${o.id}:${x.id}" style="padding:6px 12px;font-size:13px;">🔗 Mandar junto</button></div>`).join("")}
      </div>`;
    }
    html += guardadoBlockHTML(o);
    html += `<details style="margin:6px 0;"><summary style="cursor:pointer;font-size:13px;color:#6b6370;">🔗 Ligar con otro pedido (por número)</summary>
      <div style="display:flex;gap:8px;margin-top:6px;"><input type="text" data-link-input="${o.id}" placeholder="Ej. #94FB5B85" style="flex:1;padding:8px 10px;border:1px solid #ddd;border-radius:8px;"><button type="button" class="btn-secondary" data-link-add="${o.id}">Ligar</button></div>
      <div class="meta">Así no se te olvida nada: los pedidos ligados se marcan en todas sus tarjetas y te avisa si alguno todavía no está listo para mandar.</div></details>`;
    return html;
  }

  // Otro pedido del grupo ya salió y este no: se fue en la misma caja.
  function enviadoJuntoBtn(o, junto) {
    if (o.status !== "paid" || o.trackingNumber || ["enviado", "entregado"].includes(orderStage(o))) return "";
    const madre = junto.find((x) => x.status === "paid" && (x.trackingNumber || ["enviado", "entregado"].includes(orderStage(x))));
    if (!madre) return "";
    return `<div class="meta" style="margin-top:6px;">🚚 #${orderNumber(madre)} ya se mandó${madre.trackingNumber ? ` (guía ${escapeHtml(madre.trackingNumber)})` : ""}.</div>
      <button type="button" class="btn-primary" data-link-enviado="${o.id}" style="margin-top:6px;">🚚 Se fue en la misma caja: marcar enviado</button>`;
  }

  // 🧺 Guardado: la clienta pidió que no se lo mande todavía.
  function guardadoBlockHTML(o) {
    if (o.status !== "paid" || o.trackingNumber || ["enviado", "entregado"].includes(orderStage(o))) return "";
    if (o.enEspera) {
      const desde = o.enEspera.desde ? new Date(o.enEspera.desde) : null;
      const dias = desde ? Math.floor((Date.now() - desde) / 86400000) : null;
      return `<div style="background:#f3eefc;border:1px solid #ddd0f5;border-radius:12px;padding:10px 12px;margin:10px 0;">
        <div style="font-weight:700;font-size:14px;">🧺 No mandar todavía: la clienta va a pedir más y quiere un solo envío</div>
        <div class="meta">${desde ? `Desde el ${desde.toLocaleDateString("es-MX", { day: "numeric", month: "short" })} (${dias === 0 ? "hoy" : dias === 1 ? "hace 1 día" : `hace ${dias} días`}).` : ""}</div>
        ${o.enEspera.nota ? `<div style="font-size:14px;margin-top:4px;">📝 ${escapeHtml(o.enEspera.nota)}</div>` : ""}
        <button type="button" class="btn-secondary" data-espera="${o.id}" data-espera-to="0" style="margin-top:8px;">▶️ Ya me dijo que se lo mande</button>
      </div>`;
    }
    return `<button type="button" class="btn-secondary" data-espera="${o.id}" data-espera-to="1" style="margin:6px 0;font-size:13px;">🧺 No mandar todavía (la clienta va a pedir más)</button>`;
  }

  /* Nota privada de Mae en un pedido: qué más va en la caja (algo que le debe
     a la clienta, un regalo). Sale en el pedido, en Por enviar y en el
     checklist. Cada renglón se separa con punto y coma. */
  const debePartes = (o) => String((o && o.notaCaja && o.notaCaja.texto) || "").split(";").map((x) => x.trim()).filter(Boolean);
  const debeListo = (o) => (o && o.notaCaja && o.notaCaja.listo) || [];
  // Se aparta solo de Stock; si no se pudo saber cuál es, dice por qué.
  const debeStockTxt = (o, x) => {
    const s = ((o.notaCaja || {}).stock || {})[x]; const no = ((o.notaCaja || {}).sinRestar || {})[x];
    return s ? `<small>Ya restado de tu stock${s.n > 1 ? ` (${s.n})` : ""}: ${escapeHtml(s.nombre)}</small>` : no ? `<small class="no">Sin restar: ${escapeHtml(no)}</small>` : "";
  };
  const debeFalta = (o) => debePartes(o).filter((x) => !debeListo(o).includes(x)).length;
  function notaCajaHTML(o, { boton = true } = {}) {
    const partes = debePartes(o);
    if (!partes.length) return "";
    const faltan = debeFalta(o);
    return `<div class="debe-caja${faltan ? "" : " listo"}" data-debe-caja="${escapeHtml(o.id)}">
      <div class="debe-t"><b>${faltan ? "📌 Le sigues debiendo" : "✅ Lo que le debías ya va en la caja"}</b>${faltan ? `<span>${partes.length - faltan} de ${partes.length}</span>` : ""}</div>
      ${partes.map((x, i) => { const ok = debeListo(o).includes(x); return `<button type="button" class="debe-i${ok ? " ok" : ""}" data-debe="${escapeHtml(o.id)}:${i}" aria-pressed="${ok}"><span><b>${escapeHtml(x)}</b>${debeStockTxt(o, x)}</span><i aria-hidden="true">${ok ? "✓" : ""}</i></button>`; }).join("")}
      ${boton ? `<button type="button" class="debe-ed" data-nota-caja="${escapeHtml(o.id)}">✏️ Cambiar o quitar</button>` : ""}
    </div>`;
  }
  const notaCajaBotonHTML = (o) => (o.status !== "paid" || o.trackingNumber || (o.notaCaja && o.notaCaja.texto) ? "" : `<button type="button" class="btn-secondary" data-nota-caja="${escapeHtml(o.id)}" style="padding:4px 10px;font-size:12px;">📌 Anotar algo que le debo</button>`);
  // Palomear algo que le debía: se ve al instante en todos lados y se guarda solo.
  const debePinta = (o) => document.querySelectorAll(`[data-debe-caja="${CSS.escape(o.id)}"]`).forEach((el) => {
    el.outerHTML = notaCajaHTML(o, { boton: Boolean(el.querySelector("[data-nota-caja]")) });
  });
  const debeCola = new Map(); // id -> último guardado, para que no se crucen si palomea rápido
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("[data-debe]");
    if (!btn) return;
    const [id, i] = btn.dataset.debe.split(":");
    const o = allOrders.find((x) => x.id === id);
    const txt = debePartes(o)[Number(i)];
    if (!txt) return;
    const antes = debeListo(o);
    const listo = antes.includes(txt) ? antes.filter((x) => x !== txt) : [...antes, txt];
    o.notaCaja = { ...o.notaCaja, listo };
    debePinta(o);
    if (pack && document.querySelector(".pack-sheet")) packRender();
    debeCola.set(id, (debeCola.get(id) || Promise.resolve()).then(() => pmApi("admin-link-orders", { orderId: id, notaCajaListo: listo })).catch((err) => {
      const ya = allOrders.find((x) => x.id === id);
      if (ya && ya.notaCaja) { ya.notaCaja = { ...ya.notaCaja, listo: antes }; debePinta(ya); }
      showToast(err.message || "No se guardó. Intenta otra vez.");
    }));
  });
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest && e.target.closest("[data-nota-caja]");
    if (!btn) return;
    const o = allOrders.find((x) => x.id === btn.dataset.notaCaja);
    if (!o) return;
    const antes = (o.notaCaja && o.notaCaja.texto) || "";
    const texto = prompt("¿Qué más va en su caja? Separa cada cosa con punto y coma (;). Se resta solo de tu stock. Déjalo vacío para quitar la nota. La clienta no la ve.", antes);
    if (texto === null || texto.trim() === antes) return;
    await linkAct({ orderId: o.id, notaCaja: texto }, btn);
    inventoryLoaded = false; // el Inventario se vuelve a pedir: cambió el stock
    if (document.querySelector("[data-pm-card]")) renderSwmAdmin();
  });

  async function linkAct(body, btn) {
    if (btn) btn.disabled = true;
    try {
      const res = await fetch("/.netlify/functions/admin-link-orders", {
        method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
      (data.orders || []).forEach((u) => { const i = allOrders.findIndex((x) => x.id === u.id); if (i >= 0) allOrders[i] = u; });
      showToast("Guardado ✅");
      applyFilters();
    } catch (err) {
      alert(err.message);
      if (btn) btn.disabled = false;
    }
  }

  document.addEventListener("click", (e) => {
    const t = e.target;
    const con = t.closest("[data-link-con]");
    if (con) { const [a, b] = con.dataset.linkCon.split(":"); linkAct({ orderIds: [a, b] }, con); return; }
    const add = t.closest("[data-link-add]");
    if (add) {
      const inp = document.querySelector(`[data-link-input="${CSS.escape(add.dataset.linkAdd)}"]`);
      const ref = (inp && inp.value || "").trim();
      if (!ref) { alert("Escribe el número del otro pedido (ej. #94FB5B85)."); return; }
      linkAct({ orderIds: [add.dataset.linkAdd, ref] }, add);
      return;
    }
    const quitar = t.closest("[data-link-quitar]");
    if (quitar) { if (confirm("¿Sacar este pedido del envío junto?")) linkAct({ orderId: quitar.dataset.linkQuitar, quitar: true }, quitar); return; }
    const cq = t.closest("[data-caja-quitar]");
    if (cq) { if (confirm("¿Sacar este pedido de esa caja?")) linkAct({ orderIds: [cq.dataset.cajaQuitar], cajaEnvioId: null }, cq); return; }
    const guia = t.closest("[data-link-guia]");
    if (guia) { linkAct({ orderId: guia.dataset.linkGuia, copiarGuia: true }, guia); return; }
    const envJ = t.closest("[data-link-enviado]");
    if (envJ) { linkAct({ orderId: envJ.dataset.linkEnviado, enviadoJunto: true }, envJ); return; }
    const esp = t.closest("[data-espera]");
    if (esp) {
      if (esp.dataset.esperaTo === "1") {
        const nota = prompt("🧺 No mandar todavía: la clienta va a pedir más.\n\nNota opcional (ej. \"espera la preventa\" o \"hasta el 15 de nov\"):", "");
        if (nota === null) return;
        linkAct({ orderId: esp.dataset.espera, espera: true, nota }, esp);
      } else {
        linkAct({ orderId: esp.dataset.espera, espera: false }, esp);
      }
    }
  });

  function orderStage(o) {
    let rank = STAGE_ORDER.indexOf(o.stage);
    if (rank < 0) rank = 0;
    if (o.supplierOrderNumber) rank = Math.max(rank, 1);
    if (o.trackingNumber) rank = Math.max(rank, 3);
    return STAGE_ORDER[rank];
  }

  // En qué "pendiente" está un pedido pagado (null si no está pagado).
  function orderBucket(o) {
    const b = orderBucketBase(o);
    // Ya tiene su guía hecha, pero su caja no ha salido: va en su propio apartado.
    if (o.guiaLista && o.guiaLista.guia && ["por_enviar", "por_abw", "esperando_abw"].includes(b)) return "guia_lista";
    return b === "por_enviar" && enEsperaActiva(o) ? "guardado" : b;
  }

  /* Guía hecha por adelantado (admin-guia-lista.js): su número, con qué caja
     se hizo y los botones para imprimirla, marcarla enviada o quitarla. */
  function guiaListaHTML(o) {
    const g = o.guiaLista || {};
    const dias = Math.floor((Date.now() - new Date(g.at || Date.now())) / 864e5);
    const id = escapeHtml(o.id);
    const juntos = o.envioJunto ? allOrders.filter((x) => x.id !== o.id && x.envioJunto === o.envioJunto && x.status === "paid" && !x.trackingNumber) : [];
    const nuevos = juntos.filter((x) => !x.guiaLista && orderBucket(x) === "por_enviar");
    return `<div class="guia-lista">
      <div><b>🧾 ${escapeHtml(g.paqueteria || "")}</b> · <b>${escapeHtml(g.guia || "")}</b></div>
      <div class="meta">Hecha para una caja de hasta <b>${escapeHtml(String(g.kg || "?"))} kg</b>${g.dims ? ` y ${g.dims.largo}×${g.dims.ancho}×${g.dims.alto} cm` : ""}. Si sale más grande o más pesada, la paquetería te cobra la diferencia.${g.avisadoAt ? " Ya le avisaste de su guía." : ""}</div>
      ${nuevos.length ? `<div style="color:#9a3412;font-weight:700;margin-top:4px;">⚠️ Juntó otro pedido después de hacer la guía (${nuevos.map((x) => `#${orderNumber(x)}`).join(", ")}): revisa que el peso alcance.</div>` : ""}
      ${dias >= 8 ? `<div style="color:#b3123a;font-weight:700;margin-top:4px;">⚠️ Lleva ${dias} días hecha. Envíos Perros solo acepta reportes hasta el día 15: mándala ya.</div>` : dias > 0 ? `<div class="meta">Hecha hace ${dias} día${dias === 1 ? "" : "s"}.</div>` : ""}
      <div class="guia-lista-btns">
        <button type="button" class="btn-primary" data-gl="salio" data-gl-id="${id}">🚚 Ya la mandé</button>
        <button type="button" class="btn-secondary" data-gl="pdf" data-gl-id="${id}">🖨️ Etiqueta</button>
        ${g.avisadoAt ? "" : `<button type="button" class="btn-secondary" data-gl="avisar" data-gl-id="${id}">💬 Avisarle de su guía</button>`}
        <button type="button" class="btn-secondary" data-gl="quitar" data-gl-id="${id}">Quitar guía</button>
      </div></div>`;
  }
  async function bajarEtiquetas(guias, nombre) {
    const d = await pmApi("admin-guias-dia", { fecha: "2020-01-01", tamano: "thermal", guias });
    if (!d.pdf) throw new Error("La paquetería no dio la etiqueta. Bájala de tu panel de Envíos Perros.");
    const bytes = Uint8Array.from(atob(d.pdf), (c) => c.charCodeAt(0));
    const file = new File([bytes], nombre, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: nombre }).catch(() => {}); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("[data-gl]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const o = allOrders.find((x) => x.id === b.dataset.glId);
    if (!o || !o.guiaLista) return;
    const accion = b.dataset.gl; const quien = (o.customer || {}).name || "la clienta";
    if (accion === "salio" && !confirm(`¿Ya mandaste la caja de ${quien}?\n\nSu pedido se marca enviado y le llega el aviso de que va en camino.`)) return;
    if (accion === "avisar" && !confirm(`¿Avisarle a ${quien} que su guía ya está lista?\n\nLe llega su número de guía y que estás empacando su pedido. No dice que ya salió.`)) return;
    let motivo = "";
    if (accion === "quitar") {
      motivo = prompt(`¿Quitar la guía ${o.guiaLista.guia} de ${quien}?\n\nEl pedido regresa a “Por enviar”. Cancélala también en Envíos Perros para que te regresen el dinero.\n\n¿Por qué la quitas? (solo tú lo ves)`, "");
      if (motivo === null) return;
    }
    const label = b.textContent; b.disabled = true; b.textContent = "⏳ Un momento…";
    try {
      if (accion === "pdf") { await bajarEtiquetas([o.guiaLista.guia], `Guia-${o.guiaLista.guia}.pdf`); b.disabled = false; b.textContent = label; return; }
      const d = await pmApi("admin-guia-lista", { orderId: o.id, accion, motivo });
      pmActualizaOrdenes(d);
      showToast(accion === "salio" ? (d.guiaRetenida ? `✅ Marcado enviado. Le falta pagar ${formatPrice(d.debe)} de envío: le llegó el aviso de pago y su guía le llega cuando lo apruebes.` : "🚚 Listo: marcado enviado y se le avisó.") : accion === "avisar" ? "💬 Listo: ya se le avisó de su guía." : "Guía quitada. El pedido regresó a “Por enviar”.");
      applyFilters(); if (swmLoaded && currentView === "pm") renderSwmAdmin();
    } catch (err) { alert(err.message); b.disabled = false; b.textContent = label; }
  }, true);
  // "Guardado": la clienta pidió que se lo guarde para juntar su envío con
  // algo que pida después. Ya está listo, pero NO cuenta como "Por enviar"
  // (esos son los que hay que mandar ya).
  const enEsperaActiva = (o) => !!o.enEspera && o.status === "paid" && !o.trackingNumber && !["enviado", "entregado"].includes(orderStage(o));
  function orderBucketBase(o) {
    if (o.status !== "paid") return null;
    const st = orderStage(o);
    if (st === "pagado") return supplierSourceableItems(o).length ? "por_abw" : "por_enviar";
    if (st === "pedido_abw") return "esperando_abw";
    if (st === "llego") return "por_enviar";
    return st;
  }

  /* Ciudad Juárez: Mae entrega en persona (sin guía ni envío nacional).
     Misma regla que isJuarezAddress en app.js y lib/pricing.js. */
  function isJuarezOrder(o) {
    const c = o.customer || {};
    const cpText = String(c.cp || "").trim();
    if (/^\d{5}$/.test(cpText)) return Number(cpText) >= 32000 && Number(cpText) <= 32799;
    return normalizeForSearch(c.municipio || "").includes("juarez") && normalizeForSearch(c.estado || "").includes("chihuahua");
  }
  const isEntregaPersonal = (o) => !!(o.customer && o.customer.entregaPersonal);

  function bucketChipHTML(o) {
    const b = orderBucket(o);
    return b ? `<span class="badge st-${b}">${BUCKETS[b]}</span>` : "";
  }

  function firstName(o) {
    return ((o.customer && o.customer.name) || "").trim().split(/\s+/)[0] || "";
  }

  // Mensajes de WhatsApp listos según la etapa (se abren con un toque).
  function waTemplatesHTML(o) {
    const phone = o.customer && o.customer.phone;
    const base = waLinkFromPhone(phone);
    if (!base) return "";
    const hola = firstName(o) ? `Hola ${firstName(o)} 💕` : "Hola 💕";
    const num = `#${orderNumber(o)}`;
    const b = orderBucket(o);
    const msgs = [];
    if (o.status === "paid") msgs.push(["Recibí tu pago", `${hola} ¡Recibí tu pago del pedido ${num}! Muchas gracias por tu compra en Alpacca. Te voy avisando cómo va 🌸`]);
    if (b === "esperando_abw") msgs.push(["Ya lo pedimos", `${hola} Tu pedido ${num} ya está pedido a Corea 🇰🇷. En cuanto llegue a México te aviso para enviártelo.`]);
    if (b === "por_enviar" && orderStage(o) === "llego" && !isEntregaPersonal(o)) msgs.push(["Llegó a México", `${hola} ¡Tu pedido ${num} ya llegó a México! 🇲🇽 Lo preparo y te mando la guía en cuanto salga.`]);
    if (o.enEspera && ["por_abw", "esperando_abw", "por_enviar", "guardado"].includes(b)) msgs.push(["Te lo guardo", `${hola} ¡Listo! Te guardo tu pedido ${num} para juntarlo con lo que pidas después y que pagues un solo envío 📦. Cuando quieras que te lo mande, solo avísame 🌸`]);
    if (b === "enviado") msgs.push(["¿Ya te llegó?", `${hola} ¿Ya te llegó tu pedido ${num}? Cualquier cosa aquí estoy 🌸`]);
    if (b === "entregado") msgs.push(["Gracias", `${hola} ¡Gracias por tu compra! Si te gustaron tus productos, me ayudaría mucho que dejaras tu reseña en alpacca.mx 💕`]);
    if (!msgs.length) return "";
    return `<div class="wa-row"><span class="wa-label">💬 Mensajes rápidos por WhatsApp</span>${msgs
      .map(([label, text]) => `<a href="${escapeHtml(`${base}?text=${encodeURIComponent(text)}`)}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`)
      .join("")}</div>`;
  }

  /* ---------- 📦 Armar pedido: lista para ir palomeando lo que ya está
     en la caja (ver admin-pack-order.js). Incluye los pedidos ligados que
     van en la misma caja. Lo que falte se quita del pedido y se le avisa
     a la clienta de su reembolso. ---------- */
  const packArmable = (o) => o.status === "paid" && !o.trackingNumber && !["enviado", "entregado"].includes(orderStage(o));
  const packPiezas = (o) => (o.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0);
  const packEnCaja = (o) => Object.values((o.armado && o.armado.progreso) || {}).reduce((s, n) => s + (Number(n) || 0), 0);

  function armarBtnHTML(o) {
    if (!packArmable(o) || !["por_enviar", "guardado", "guia_lista"].includes(orderBucket(o))) return "";
    const total = packPiezas(o);
    const listos = Math.min(total, packEnCaja(o));
    const label = listos >= total && total ? "✅ Caja completa · ver lista" : listos ? `📦 Seguir armando (${listos} de ${total})` : "📦 Armar pedido";
    return `<button type="button" class="${listos >= total && total ? "btn-secondary" : "btn-primary"} pack-open" data-armar="${o.id}">${label}</button>`;
  }

  function packWaText(o, lista, monto) {
    const hola = firstName(o) ? `Hola ${firstName(o)} 💕` : "Hola 💕";
    const como = o.source === "mercadopago"
      ? "Te lo regreso a tu tarjeta por Mercado Pago 🙏"
      : "¿Me pasas tu CLABE o número de tarjeta para hacerte la transferencia? 🙏";
    return `${hola} Al armar tu pedido #${orderNumber(o)} me di cuenta de que ya no tenía: ${lista.join(", ")}. Perdón por el inconveniente. Te reembolso ${formatPrice(monto)}. ${como}`;
  }

  function reembolsoHTML(o) {
    const r = o.reembolso;
    if (!r || r.status !== "pendiente") return "";
    const falt = (o.faltantes || []).map((f) => `${f.marca ? `${f.marca} ` : ""}${f.nombre}${f.qty > 1 ? ` ×${f.qty}` : ""}`);
    const base = waLinkFromPhone(o.customer && o.customer.phone, o.customer && o.customer.phoneCountry);
    return `<div style="background:#fff3f3;border:1px solid #f3c9c9;border-radius:12px;padding:10px 12px;margin:10px 0;">
      <div style="font-weight:700;font-size:14px;">💸 Reembolso pendiente: ${formatPrice(r.monto)}</div>
      <div class="meta">${o.status === "cancelled" ? "Se canceló todo el pedido." : `${o.status === "pending" ? "Se agotó" : "Faltó al armar"}: ${escapeHtml(falt.join(", "))}.`} ${o.source === "mercadopago" ? `Pagó con tarjeta: en Mercado Pago entra a Actividad, abre el pago${o.paymentId ? ` #${escapeHtml(String(o.paymentId))}` : ""}, toca "Devolver dinero" y haz una devolución parcial de ${formatPrice(r.monto)}.` : "Pagó por transferencia: pídele su CLABE y transfiérele."}</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
        ${base ? `<a class="btn-secondary" style="text-decoration:none;" target="_blank" rel="noopener" href="${escapeHtml(`${base}?text=${encodeURIComponent(packWaText(o, falt, r.monto))}`)}">💬 Escribirle por WhatsApp</a>` : ""}
        <button type="button" class="btn-secondary" data-reembolsado="${o.id}">✅ Ya le reembolsé</button>
        ${(o.faltantes || []).length && o.status !== "cancelled" ? `<button type="button" class="btn-secondary" data-deshacer-faltantes="${o.id}" title="Lo último que marcaste como faltante regresa al pedido (sin avisarle)">↩️ Me equivoqué, deshacer</button>` : ""}
      </div>
    </div>`;
  }

  let pack = null; // { ids: [...], prog: {id: {i: n}}, timers: {} }

  function packOpen(id) {
    const o = allOrders.find((x) => x.id === id);
    if (!o) return;
    const grupo = [o, ...pedidosJuntos(o).filter((x) => packArmable(x) && !x.enEspera)];
    pack = { ids: grupo.map((x) => x.id), prog: {}, timers: {}, paso: "lista" };
    grupo.forEach((x) => { pack.prog[x.id] = { ...((x.armado && x.armado.progreso) || {}) }; });
    packMostrar();
  }

  /* Por enviar: una sola lista con TODOS los productos de los pedidos (y
     apartados del Sephora Sale) que van en la caja, juntando los iguales. */
  const PACK_AP_KEY = "alpacca_pack_apartados";
  const packApGuardado = () => { try { return JSON.parse(localStorage.getItem(PACK_AP_KEY) || "{}"); } catch (e) { return {}; } };
  /* Varias cajas: en el checklist se "cierra" una caja con lo que ya se
     palomeó y se sigue con la siguiente. Cada caja guarda qué lleva (en este
     dispositivo, por envío) y al hacer las guías se liga cada guía a su caja. */
  // Se guardan en el envío ("e:<id>") o en el pedido principal ("o:<id>")
  // para verlas desde cualquier dispositivo. Solo una caja que todavía no
  // tiene ni pedido ni envío se queda en este dispositivo.
  const PACK_CAJAS_KEY = "alpacca_pack_cajas";
  const packCajasTodas = () => { try { return JSON.parse(localStorage.getItem(PACK_CAJAS_KEY) || "{}"); } catch (e) { return {}; } };
  function packCajasRec(key) {
    const m = /^([eo]):(.+)$/.exec(String(key || ""));
    if (!m) return null;
    if (m[1] === "e") return (typeof swmData !== "undefined" && swmData.envios || []).find((x) => x.id === m[2]) || null;
    return (allOrders || []).find((x) => x.id === m[2]) || null;
  }
  function packCajasDe(key) {
    if (!key) return [];
    const rec = packCajasRec(key);
    if (rec && (rec.cajasArmado || []).length) return rec.cajasArmado;
    const g = packCajasTodas();
    return g[key] || g[String(key).replace(/^e:/, "")] || [];
  }
  function packCajasPoner(key, list) {
    if (!key) return;
    const lista = list || [];
    const m = /^([eo]):(.+)$/.exec(String(key));
    const rec = packCajasRec(key);
    const g = packCajasTodas();
    delete g[key]; delete g[String(key).replace(/^e:/, "")];
    if (!m || !rec) { if (lista.length) g[key] = lista; }
    try { localStorage.setItem(PACK_CAJAS_KEY, JSON.stringify(g)); } catch (e) { /* sin almacenamiento */ }
    if (!m || !rec) return;
    rec.cajasArmado = lista;
    fetch("/.netlify/functions/admin-cajas", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ [m[1] === "e" ? "envioId" : "orderId"]: m[2], cajas: lista }) })
      .then((res) => { if (!res.ok) throw new Error(); })
      .catch(() => alert("No se pudieron guardar las cajas en el servidor. Revisa tu internet y vuelve a cerrar la caja."));
  }
  // Cajas de un envío o pedido con su guía (la 1a guía = caja 1) y lo que lleva cada una.
  function cajasConGuiaAdmin(rec, esEnvio) {
    if (!rec) return [];
    const g0 = esEnvio ? rec.guia : rec.trackingNumber;
    const guias = g0 ? [{ guia: g0, paqueteria: esEnvio ? rec.paqueteria : rec.carrier }, ...(rec.guiasExtra || []).map((x) => ({ guia: x.guia, paqueteria: x.paqueteria, porPagar: !!x.envioCobro && !x.pagadoAparte }))] : [];
    const arm = rec.cajasArmado || rec.cajasContenido || [];
    if (!arm.length) return [];
    return Array.from({ length: Math.max(arm.length, guias.length) }, (_, i) => ({ n: (arm[i] || {}).n || i + 1, piezas: (arm[i] || {}).piezas || 0, items: (arm[i] || {}).items || [], ...(guias[i] || {}) }));
  }
  function cajasHTMLAdmin(cajas) {
    if (!cajas.length) return "";
    return `<details class="meta" style="margin-top:4px;"><summary style="cursor:pointer;font-weight:700;">📦 Qué lleva cada caja (${cajas.length})</summary>${cajas.map((c) => `<div style="margin-top:6px;"><b>Caja ${c.n}</b>${c.guia ? ` · ${escapeHtml(c.paqueteria || "")} ${escapeHtml(c.guia)}${c.porPagar ? " (falta que pague su envío)" : ""}` : " · sin guía todavía"}${c.piezas ? ` · ${c.piezas} piezas` : ""}<br>${(c.items || []).map((x) => `${x.q} × ${escapeHtml(x.t)}`).join("<br>")}</div>`).join("")}</details>`;
  }
  /* Piezas que quedan sin caja si se hacen guías para las primeras n cajas
     cerradas. Solo cuenta si todas esas guías son de cajas cerradas (si se
     hacen más guías que cajas cerradas, la de más lleva lo que falta). */
  function packFaltanTras(envioId, n) {
    const cs = packCajasDe(`e:${envioId}`);
    if (!cs.length || n > cs.length) return 0;
    const total = Number(cs[cs.length - 1].total) || 0;
    return Math.max(0, total - cs.slice(0, n).reduce((t, c) => t + (Number(c.piezas) || 0), 0));
  }
  const packEnCajas = (key) => packCajasDe(pack && pack.cajaKey).reduce((t, c) => t + (Number((c.filas || {})[key]) || 0), 0);
  function packOpenCaja({ orderIds = [], apartadoIds = [], paqueteIds = [], nombre = "", cajaKey = "" }) {
    pack = { ids: orderIds.filter((id) => allOrders.some((x) => x.id === id)), aps: apartadoIds, paqs: paqueteIds, prog: {}, apProg: {}, timers: {}, paso: "lista", junto: true, nombre, cajaKey };
    pack.ids.forEach((id) => { const o = allOrders.find((x) => x.id === id); pack.prog[id] = { ...((o.armado && o.armado.progreso) || {}) }; });
    const g = packApGuardado();
    pack.aps.forEach((id) => { pack.apProg[id] = { ...(g[id] || {}) }; });
    packPaqGrupos().forEach((x) => { pack.apProg[x.id] = { ...(g[x.id] || {}) }; });
    packMostrar();
  }

  /* Lo que trae cada paquete del casillero que va en la caja: si es de una
     compra de Personal shopper, los artículos de esa compra (una sola vez
     aunque venga en varios paquetes); si lo registró ella, lo que declaró.
     Su avance se guarda en este celular, igual que el de los apartados. */
  // Capturas, factura y fotos que subió la clienta de ese paquete (para verlas desde el checklist).
  function packArchivosDe(p) {
    const fs = [];
    (p.facturas || []).forEach((f, i) => fs.push(`factura/paquete/${p.id}/${Number(f.n ?? i)}`));
    if (!fs.length && p.factura) fs.push(`factura/paquete/${p.id}`);
    (p.fotos || []).forEach((f) => fs.push(`foto/${f}`));
    return fs;
  }
  // Guías con las que llegó el paquete a la dirección americana (para reconocerlo en la bodega).
  function packGuiasDe(p) {
    const gs = [p.rastreo, ...(p.guiasUSA || [])].map((g) => String(g || "").trim()).filter(Boolean);
    const out = [...new Set(gs)].map((g) => `${p.paqueteria && g === String(p.rastreo).trim() ? `${p.paqueteria} ` : ""}${g}`);
    if (!out.length && p.ordenTienda) out.push(`pedido de tienda ${p.ordenTienda}`);
    return out;
  }
  /* "2 Winter Candy Apple, 1 Leo, 1 Libra…" en el aroma de un artículo: en el
     checklist sale un renglón por aroma (con su cantidad) para palomearlos
     uno por uno. Solo si los números suman la cantidad del artículo (si no,
     la lista está incompleta y se deja como un solo renglón). */
  function packPartirAromas(it) {
    const tono = String(it.variante || "").replace(/^\s*total[^:]*:\s*/i, "").trim();
    const partes = tono.split(/\s*,\s*/).filter(Boolean);
    if (partes.length < 2) return [it];
    const filas = partes.map((t) => { const m = t.match(/^(\d+)\s*[×x]?\s+(.+)$/i); return m ? { qty: Number(m[1]), aroma: m[2].trim() } : { qty: 1, aroma: t }; });
    if (filas.reduce((s2, f) => s2 + f.qty, 0) !== (Number(it.qty) || 0)) return [it];
    return filas.map((f, k) => ({ ...it, variante: f.aroma, qty: f.qty, guias: k ? [] : it.guias || [], archivos: k ? [] : it.archivos }));
  }

  /* El mismo producto en varios renglones de una compra (ej. "Geles PocketBac
     (pagados)" y "Geles PocketBac de regalo por la promo (solo 15%)") va en
     un solo renglón del checklist con la suma, porque todo va en la caja.
     Si uno trae la lista de aromas y el otro dice "Surtidos", se queda la lista. */
  const packNombreBase = (n) => String(n || "").replace(/\s*\([^)]*\)/g, "").replace(/\s+de regalo( por la promo)?/i, "").replace(/\s+/g, " ").trim().toLowerCase();
  function packJuntarIguales(items) {
    const m = new Map();
    const generico = (v) => !v || /^surtid/i.test(String(v).trim());
    items.forEach((it) => {
      const k = packNombreBase(it.nombre);
      const r = m.get(k);
      if (!r) { m.set(k, { ...it, guias: [...(it.guias || [])] }); return; }
      if (!generico(r.variante) && !generico(it.variante) && r.variante !== it.variante) { m.set(`${k}|${m.size}`, { ...it, guias: [...(it.guias || [])] }); return; }
      r.qty = (Number(r.qty) || 0) + (Number(it.qty) || 0);
      r.guias = [...(r.guias || []), ...(it.guias || [])];
      if (generico(r.variante) && !generico(it.variante)) r.variante = it.variante;
      r.nombre = String(r.nombre).replace(/\s*\((pagados?|de regalo[^)]*)\)/i, "").trim();
    });
    return [...m.values()];
  }

  function packPaqGrupos() {
    if (!pack || !(pack.paqs || []).length || typeof swmData === "undefined") return [];
    const out = new Map();
    pack.paqs.forEach((pid) => {
      const p = swmData.paquetes.find((x) => x.id === pid);
      if (!p) return;
      const c = swmData.compras.find((x) => x.id === p.compraId || (x.paqueteIds || []).includes(pid));
      if (Array.isArray(p.items) && p.items.length) {
        out.set(`p:${p.id}`, { id: `p:${p.id}`, folio: p.folio, items: packJuntarIguales(p.items.map((x, i) => ({ nombre: x.nombre || "", variante: x.tono || "", qty: Number(x.cantidad) || 1, marca: (c && c.tienda) || p.tienda || "", guias: i ? [] : packGuiasDe(p).map((g) => `${p.folio}: ${g}`) }))).flatMap(packPartirAromas) });
        return;
      }
      const its = c && c.cotizacion && (c.cotizacion.items || []).filter((x) => !x.envio);
      if (c && its && its.length) {
        if (!out.has(`c:${c.id}`)) out.set(`c:${c.id}`, { id: `c:${c.id}`, folio: c.folio, items: packJuntarIguales(its.map((x) => ({ nombre: x.nombre || "", variante: x.tono || "", qty: Number(x.cantidad) || 1, marca: c.tienda || "", imagen: x.imagen || "", guias: [] }))).flatMap(packPartirAromas) });
        // Las guías de todos los paquetes de esa compra van en su primer producto.
        out.get(`c:${c.id}`).items[0].guias.push(...packGuiasDe(p).map((g) => `${p.folio}: ${g}`));
        return;
      }
      const arts = (p.articulos || []).filter((a) => a && (a.desc || a.nombre));
      out.set(`p:${p.id}`, { id: `p:${p.id}`, folio: p.folio, items: arts.length
        ? arts.map((a, i) => ({ nombre: a.desc || a.nombre, qty: Number(a.cant) || 1, marca: p.tienda || "", guias: i ? [] : packGuiasDe(p) }))
        : [{ nombre: `Paquete ${p.folio}${p.contenido && !/^Ver \d* ?captura/i.test(p.contenido) ? ` · ${p.contenido}` : ""}`, qty: 1, marca: p.tienda || "", archivos: packArchivosDe(p), guias: packGuiasDe(p) }] });
    });
    return [...out.values()];
  }

  function packMostrar() {
    let el = document.getElementById("pack-modal");
    if (!el) {
      el = document.createElement("div");
      el.id = "pack-modal";
      el.className = "pack-modal";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", "true");
      document.body.appendChild(el);
    }
    el.hidden = false;
    document.body.style.overflow = "hidden";
    packRender();
  }

  function packClose() {
    const el = document.getElementById("pack-modal");
    if (el) el.hidden = true;
    document.body.style.overflow = "";
    const habiaCajas = !!(pack && pack.cajaKey);
    pack = null;
    applyFilters();
    // Las cajas cerradas cambian el formulario de la guía (cuántas cajas y qué lleva cada una).
    if (habiaCajas && typeof renderSwmAdmin === "function") renderSwmAdmin();
  }

  const packOrders = () => pack.ids.map((id) => allOrders.find((x) => x.id === id)).filter(Boolean);
  const packAps = () => (pack.aps || []).map((id) => ((pvData && pvData.apartados) || pvApartadosLigeros || []).find((a) => a.id === id)).filter(Boolean);
  const packEsEnvio = (it) => !!it && (it.envio === true || /^(env[ií]o\b|diferencia de env[ií]o)/i.test(String(it.nombre || "").trim()));
  // Texto con el que se busca cada renglón en el buscador del checklist.
  const packQ = (it) => escapeHtml(normalizeForSearch([itemMarca(it), it.nombre, it.variante, it.tamano, it.sku].filter(Boolean).join(" ")));
  const packBuscadorHTML = () => `<div class="pack-search"><input type="search" data-pack-buscar placeholder="🔎 Busca un producto (marca, nombre, aroma…)" value="${escapeHtml(pack.q || "")}" autocomplete="off" enterkeyhint="search"><p class="pack-nada meta" hidden>No hay productos con esa búsqueda.</p></div>`;
  // Esconde los renglones que no coinciden con lo que se escribió (sin redibujar, para no perder el teclado).
  function packFiltrar() {
    const el = document.getElementById("pack-modal");
    if (!el || !pack) return;
    const palabras = normalizeForSearch(pack.q || "").split(/\s+/).filter(Boolean);
    let vis = 0;
    el.querySelectorAll(".pack-list .pack-row").forEach((r) => {
      const ok = !palabras.length || palabras.every((w) => (r.dataset.q || "").includes(w));
      r.hidden = !ok; if (ok) vis++;
    });
    el.querySelectorAll(".pack-list .pack-sec").forEach((sec) => { sec.hidden = palabras.length > 0; });
    const nada = el.querySelector(".pack-nada");
    if (nada) nada.hidden = !(palabras.length && !vis);
  }

  // Nombre del producto sin el aroma/tono: "Fragrance Mist · Cocoa Couture" y
  // "Body Mist Bath & Body Works (#Pure Wonder)" -> el producto base.
  function packBase(it) {
    const nom = String(it.nombre || "").split(" · ")[0].replace(/\s*\(#[^)]*\)\s*$/, "").trim();
    const marca = itemMarca(it) || "";
    const sin = (x) => x.toLowerCase().replace(/[’']/g, "");
    return (sin(nom).includes(sin(marca)) ? nom : `${marca} ${nom}`).trim();
  }

  // Renglones juntos: el mismo producto de varios pedidos va en uno solo.
  function packFilas() {
    const m = new Map();
    const add = (t, id, i, it) => {
      if (packEsEnvio(it)) return; // "Envío nacional…" de una compra no es algo que se eche a la caja
      const k = [it.sku || "", (itemMarca(it) || "").toLowerCase(), it.nombre || "", it.variante || "", it.tamano || ""].join("|");
      const r = m.get(k) || { it, partes: [] };
      r.partes.push({ t, id, i: String(i), qty: Number(it.qty) || 0 });
      m.set(k, r);
    };
    packOrders().forEach((o) => (o.items || []).forEach((it, i) => add("o", o.id, i, it)));
    packAps().forEach((a) => (a.items || []).forEach((it, i) => add("a", a.id, i, it)));
    packPaqGrupos().forEach((g) => g.items.forEach((it, i) => add("a", g.id, i, it)));
    return [...m.entries()].map(([key, r]) => {
      const n = (p) => Math.min(p.qty, ((p.t === "o" ? pack.prog : pack.apProg)[p.id] || {})[p.i] || 0);
      const qty = r.partes.reduce((t, p) => t + p.qty, 0);
      // Lo que ya va en una caja cerrada cuenta como palomeado (aunque se haya palomeado en otro dispositivo).
      return { ...r, key, qty, n: Math.min(qty, Math.max(r.partes.reduce((t, p) => t + n(p), 0), pack.cajaKey ? packEnCajas(key) : 0)), nParte: n };
    }).sort((a, b) => packBase(a.it).localeCompare(packBase(b.it)) || `${itemMarca(a.it)} ${a.it.nombre}`.localeCompare(`${itemMarca(b.it)} ${b.it.nombre}`));
  }
  function packApSave() {
    const g = packApGuardado();
    Object.entries(pack.apProg || {}).forEach(([id, prog]) => { g[id] = prog; });
    try { localStorage.setItem(PACK_AP_KEY, JSON.stringify(g)); } catch (e) { /* sin almacenamiento */ }
  }
  const packImg = (it) => {
    const src = (skuToInfo.get(it.sku) || {}).imagen || it.imagen;
    // Sin loading="lazy": dentro de la ventana del checklist Safari (iPad /
    // iPhone) a veces no cargaba las fotos. Si una falla, sale la bolsita.
    return src ? `<img src="${escapeHtml(catalogImgSrc(src))}" alt="" decoding="async">` : `<span class="pack-noimg">🛍️</span>`;
  };

  // Foto que no carga en el checklist: en su lugar sale la bolsita (con el
  // CSP no se pueden usar onerror en línea).
  document.addEventListener("error", (e) => {
    const t = e.target;
    if (!t || t.tagName !== "IMG" || !t.closest || !t.closest(".pack-pic")) return;
    const s = document.createElement("span");
    s.className = "pack-noimg";
    s.textContent = "🛍️";
    t.replaceWith(s);
  }, true);

  function packTotals() {
    if (pack.junto) {
      const f = packFilas();
      return { total: f.reduce((t, r) => t + r.qty, 0), listos: f.reduce((t, r) => t + r.n, 0) };
    }
    let total = 0, listos = 0;
    packOrders().forEach((o) => (o.items || []).forEach((it, i) => { if (packEsEnvio(it)) return; total += it.qty; listos += Math.min(it.qty, pack.prog[o.id][i] || 0); }));
    return { total, listos };
  }

  // Redibuja sin perder dónde iba en la lista (si no, en listas largas
  // cada palomita la regresaba hasta arriba).
  function packRender() {
    const el = document.getElementById("pack-modal");
    if (!el || !pack) return;
    const prev = el.querySelector(".pack-list");
    const scroll = prev && pack.vistaPaso === pack.paso ? prev.scrollTop : 0;
    pack.vistaPaso = pack.paso;
    packDibujar(el);
    packFiltrar();
    const list = el.querySelector(".pack-list");
    if (list) list.scrollTop = scroll;
  }

  function packDibujar(el) {
    const orders = packOrders();
    const { total, listos } = packTotals();
    const pct = total ? Math.round((listos / total) * 100) : 0;
    const completo = total > 0 && listos >= total;
    const debe = orders.reduce((t, o) => t + debeFalta(o), 0);
    const todoTxt = debe ? `📌 Los productos ya están; falta ${debe === 1 ? "1 cosa" : `${debe} cosas`} que le debes` : "🎉 ¡Todo está en la caja!";
    const quien = orders[0] && orders[0].customer && orders[0].customer.name ? orders[0].customer.name : "";

    if (pack.paso === "faltan") return packRenderFaltan(el, orders);
    if (pack.junto) {
      const filas = packFilas();
      const cajasHechas = packCajasDe(pack.cajaKey);
      const libres = filas.reduce((t, r) => t + Math.max(0, r.n - packEnCajas(r.key)), 0);
      const cerrarCajaHTML = pack.cajaKey && libres > 0 && (cajasHechas.length || !completo)
        ? `<button type="button" class="btn-primary" data-pack-cerrar-caja>📦 Cerrar caja ${cajasHechas.length + 1} con lo palomeado (${libres} pieza${libres === 1 ? "" : "s"})</button>` : "";
      const deshacerCajaHTML = cajasHechas.length ? `<button type="button" class="btn-secondary" data-pack-deshacer-caja style="padding:6px 10px;font-size:13px;">↩️ Abrir otra vez la caja ${cajasHechas[cajasHechas.length - 1].n}</button>` : "";
      const folios = [...orders.map((o) => "#" + orderNumber(o)), ...packAps().map((a) => a.folio), ...packPaqGrupos().map((g) => g.folio)];
      el.innerHTML = `<div class="pack-sheet">
      <div class="pack-head">
        <div><b>📦 Caja de ${escapeHtml(pack.nombre || quien || "la clienta")}</b><small>${(pack.paqs || []).length ? "Lleva" : `${folios.length} pedido${folios.length === 1 ? "" : "s"}`}: ${escapeHtml(folios.join(" + "))}</small></div>
        <button type="button" class="pack-x" data-pack-close aria-label="Cerrar"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
      </div>
      <div class="pack-progress"><i style="width:${pct}%"></i></div>
      <div class="pack-count">${cajasHechas.length ? `📦 Caja ${cajasHechas.length + 1}: <b>${libres} pieza${libres === 1 ? "" : "s"}</b> palomeadas · ${cajasHechas.map((c) => `Caja ${c.n} cerrada (${c.piezas})`).join(" · ")} · faltan ${total - listos}` : completo ? todoTxt : `${listos} de ${total} piezas en la caja · toca cada producto cuando lo eches`}</div>
      ${orders.map((o) => notaCajaHTML(o, { boton: false })).join("")}
      ${packBuscadorHTML()}
      <div class="pack-list">
        ${filas.map((r, k) => {
          const ok = r.n >= r.qty;
          // Mismo producto en varios aromas/tonos: van juntos bajo un título con cuántas piezas son.
          const base = packBase(r.it);
          const grupo = filas.filter((x) => packBase(x.it) === base);
          const titulo = grupo.length > 1 && (k === 0 || packBase(filas[k - 1].it) !== base)
            ? `<div class="pack-sec">${escapeHtml(base)} · ${grupo.reduce((t, x) => t + x.qty, 0)} piezas (${grupo.filter((x) => x.n >= x.qty).length} de ${grupo.length} listas)</div>` : "";
          return `${titulo}<div class="pack-row${ok ? " ok" : r.n ? " half" : ""}" data-pack-jrow="${k}" data-q="${packQ(r.it)}" role="button" tabindex="0">
            <span class="pack-pic">${packImg(r.it)}<span class="pack-qty${r.qty > 1 ? " multi" : ""}">×${r.qty}</span></span>
            <span class="pack-name"><b>${escapeHtml(itemMarca(r.it))}</b>${nombreTonoHTML(r.it)}${(r.it.guias || []).length ? `<span class="pack-guias">${r.it.guias.map((g) => `🔎 ${escapeHtml(g)}`).join("<br>")}</span>` : ""}${(r.it.archivos || []).length ? `<span class="pack-caps">${r.it.archivos.map((k, i) => `<button type="button" class="pack-ver" data-swm-file="${escapeHtml(k)}"${i ? ' hidden' : ""}>📷 Ver ${r.it.archivos.length === 1 ? "captura" : `${r.it.archivos.length} capturas`}</button>`).join("")}</span>` : ""}${r.it.variante ? ` · ${escapeHtml(r.it.variante)}` : ""}${r.it.tamano ? ` (${escapeHtml(r.it.tamano)})` : ""}<em class="pack-cant">${r.qty > 1 ? `${r.qty} piezas · llevas ${r.n}` : "1 pieza"}${r.partes.length > 1 ? ` · de ${r.partes.length} pedidos` : ""}</em>${cajasHechas.some((c) => (c.filas || {})[r.key]) ? `<span class="pack-guias">${cajasHechas.filter((c) => (c.filas || {})[r.key]).map((c) => `📦 Caja ${c.n}${r.qty > 1 ? ` ×${c.filas[r.key]}` : ""}`).join(" · ")}</span>` : ""}</span>
            ${r.qty > 1 && r.n > 0 && !ok ? `<button type="button" class="pack-minus" data-pack-jminus="${k}" aria-label="Quitar una">−</button>` : ""}
            ${r.qty > 1 && !ok ? `<button type="button" class="pack-todas" data-pack-jtodas="${k}" aria-label="Marcar las ${r.qty} piezas">Todas</button>` : ""}
            <span class="pack-check">${ok ? "✓" : r.qty > 1 ? `${r.n}/${r.qty}` : ""}</span>
          </div>`;
        }).join("")}
      </div>
      <div class="pack-foot">
        ${cerrarCajaHTML}
        ${completo
          ? (cerrarCajaHTML ? "" : `<button type="button" class="btn-primary" data-pack-close>${debe ? "Cerrar (falta lo que le debes)" : "✅ Listo, ya está todo"}</button>`)
          : orders.length || packAps().length ? `<button type="button" class="btn-secondary pack-falta" data-pack-faltan>⚠️ No encontré algo / me falta</button>` : ""}
        ${deshacerCajaHTML}
        <span class="meta">${pack.cajaKey && !cajasHechas.length && !completo ? "¿No cabe todo en una caja? Palomea lo que sí cupo y toca “Cerrar caja 1”. " : ""}Se guarda solo: puedes cerrar y seguir después.</span>
      </div>
    </div>`;
      return;
    }

    el.innerHTML = `<div class="pack-sheet">
      <div class="pack-head">
        <div><b>📦 Armando ${orders.map((o) => "#" + orderNumber(o)).join(" + ")}</b><small>${escapeHtml(quien)}</small></div>
        <button type="button" class="pack-x" data-pack-close aria-label="Cerrar"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
      </div>
      <div class="pack-progress"><i style="width:${pct}%"></i></div>
      <div class="pack-count">${completo ? todoTxt : `${listos} de ${total} piezas en la caja · toca cada producto cuando lo eches`}</div>
      ${orders.map((o) => notaCajaHTML(o, { boton: false })).join("")}
      ${packBuscadorHTML()}
      <div class="pack-list">
        ${orders.map((o) => `${orders.length > 1 ? `<div class="pack-sec">Pedido #${orderNumber(o)}</div>` : ""}
          ${(o.items || []).map((it, i) => {
            if (packEsEnvio(it)) return "";
            const n = Math.min(it.qty, pack.prog[o.id][i] || 0);
            const ok = n >= it.qty;
            return `<div class="pack-row${ok ? " ok" : n ? " half" : ""}" data-pack-row="${o.id}:${i}" data-q="${packQ(it)}" role="button" tabindex="0">
              <span class="pack-pic">${packImg(it)}<span class="pack-qty${it.qty > 1 ? " multi" : ""}">×${it.qty}</span></span>
              <span class="pack-name"><b>${escapeHtml(itemMarca(it))}</b>${nombreTonoHTML(it)}<em class="pack-cant">${it.qty > 1 ? `${it.qty} piezas · llevas ${n}` : "1 pieza"}</em></span>
              ${it.qty > 1 && n > 0 && !ok ? `<button type="button" class="pack-minus" data-pack-minus="${o.id}:${i}" aria-label="Quitar una">−</button>` : ""}
              ${it.qty > 1 && !ok ? `<button type="button" class="pack-todas" data-pack-todas="${o.id}:${i}" aria-label="Marcar las ${it.qty} piezas">Todas</button>` : ""}
              <span class="pack-check">${ok ? "✓" : it.qty > 1 ? `${n}/${it.qty}` : ""}</span>
            </div>`;
          }).join("")}`).join("")}
      </div>
      <div class="pack-foot">
        ${completo
          ? `<button type="button" class="btn-primary" data-pack-close>${debe ? "Cerrar (falta lo que le debes)" : "✅ Listo, ya está todo"}</button>`
          : `<button type="button" class="btn-secondary pack-falta" data-pack-faltan>⚠️ No encontré algo / me falta</button>`}
        <span class="meta">Se guarda solo: puedes cerrar y seguir después.</span>
      </div>
    </div>`;
  }

  function packRenderFaltan(el, orders) {
    const aps = packAps();
    const apPend = (a, i, it) => it.qty - Math.min(it.qty, ((pack.apProg || {})[a.id] || {})[String(i)] || 0);
    if (!pack.faltan) {
      pack.faltan = {};
      orders.forEach((o) => (o.items || []).forEach((it, i) => {
        const falta = it.qty - Math.min(it.qty, pack.prog[o.id][i] || 0);
        if (falta > 0) pack.faltan[`${o.id}:${i}`] = falta;
      }));
      aps.forEach((a) => (a.items || []).forEach((it, i) => {
        const falta = apPend(a, i, it);
        if (falta > 0) pack.faltan[`ap|${a.id}:${i}`] = falta;
      }));
    }
    const filas = [];
    let totalReembolso = 0;
    orders.forEach((o) => (o.items || []).forEach((it, i) => {
      const key = `${o.id}:${i}`;
      const pendientes = it.qty - Math.min(it.qty, pack.prog[o.id][i] || 0);
      if (pendientes <= 0) return;
      const q = pack.faltan[key] || 0;
      totalReembolso += q * (Number(it.precio) || 0);
      filas.push(`<div class="pack-row falt${q ? " sel" : ""}">
        ${packImg(it)}
        <span class="pack-name"><b>${escapeHtml(itemMarca(it))}</b>${nombreTonoHTML(it)}<em>${orders.length > 1 ? `#${orderNumber(o)} · ` : ""}${formatPrice(it.precio)} c/u</em></span>
        <span class="pack-step">
          <button type="button" data-falt="${key}" data-falt-d="-1" aria-label="Menos">−</button>
          <b>${q}</b>
          <button type="button" data-falt="${key}" data-falt-d="1" data-falt-max="${pendientes}" aria-label="Más">+</button>
        </span>
      </div>`);
    }));
    // Productos de los apartados de la preventa que van en la misma caja.
    aps.forEach((a) => (a.items || []).forEach((it, i) => {
      const key = `ap|${a.id}:${i}`;
      const pendientes = apPend(a, i, it);
      if (pendientes <= 0) return;
      const q = pack.faltan[key] || 0;
      totalReembolso += q * (Number(it.precio) || 0);
      filas.push(`<div class="pack-row falt${q ? " sel" : ""}">
        ${packImg(it)}
        <span class="pack-name"><b>${escapeHtml(itemMarca(it))}</b>${nombreTonoHTML(it)}${it.variante ? ` · ${escapeHtml(it.variante)}` : ""}<em>${escapeHtml(a.folio || "Preventa")} · ${formatPrice(it.precio)} c/u</em></span>
        <span class="pack-step">
          <button type="button" data-falt="${key}" data-falt-d="-1" aria-label="Menos">−</button>
          <b>${q}</b>
          <button type="button" data-falt="${key}" data-falt-d="1" data-falt-max="${pendientes}" aria-label="Más">+</button>
        </span>
      </div>`);
    }));
    el.innerHTML = `<div class="pack-sheet">
      <div class="pack-head">
        <div><b>⚠️ ¿Qué no encontraste?</b><small>Pon cuántas piezas te faltan de cada uno</small></div>
        <button type="button" class="pack-x" data-pack-close aria-label="Cerrar"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
      </div>
      <div class="pack-list">${filas.join("") || `<p class="meta">Todo está palomeado: no falta nada.</p>`}</div>
      <label class="pack-cero"><input type="checkbox" id="pack-cero" checked> Restar también esas piezas del stock de la tienda (para que nadie más compre lo que ya no tienes)</label>
      <div class="pack-foot">
        <div style="font-size:15px;">Se le reembolsa: <b>${formatPrice(totalReembolso)}</b></div>
        <button type="button" class="btn-primary" data-pack-avisar ${totalReembolso > 0 ? "" : "disabled"}>Quitar del pedido y avisarle a la clienta</button>
        <button type="button" class="btn-link pack-back" data-pack-back>← Regresar a la lista</button>
        <span class="meta">Le llega un aviso por correo y WhatsApp de que se agotó y que se le reembolsa. El reembolso lo haces tú.</span>
      </div>
    </div>`;
  }

  function packSave(id) {
    clearTimeout(pack.timers[id]);
    const prog = { ...pack.prog[id] };
    pack.timers[id] = setTimeout(async () => {
      try {
        const res = await fetch("/.netlify/functions/admin-pack-order", {
          method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ orderId: id, progreso: prog }),
        });
        const data = await res.json().catch(() => ({}));
        (data.orders || []).forEach((u) => { const k = allOrders.findIndex((x) => x.id === u.id); if (k >= 0) allOrders[k] = u; });
      } catch (err) { /* se reintenta con el siguiente toque */ }
    }, 700);
  }

  async function packAvisar(btn) {
    const orders = packOrders();
    const cero = (document.getElementById("pack-cero") || {}).checked;
    const porPedido = {};
    const porAp = {};
    Object.entries(pack.faltan || {}).forEach(([key, q]) => {
      if (!q) return;
      if (key.startsWith("ap|")) {
        const [id, i] = key.slice(3).split(":");
        (porAp[id] = porAp[id] || []).push({ i: Number(i), qty: q });
        return;
      }
      const [id, i] = key.split(":");
      (porPedido[id] = porPedido[id] || []).push({ i: Number(i), qty: q });
    });
    if (!Object.keys(porPedido).length && !Object.keys(porAp).length) return;
    if (!confirm("¿Quitar esos productos del pedido y avisarle a la clienta que se le reembolsa?")) return;
    btn.disabled = true;
    btn.textContent = "Avisando…";
    const hechos = [];
    try {
      for (const o of orders) {
        if (!porPedido[o.id]) continue;
        const res = await fetch("/.netlify/functions/admin-pack-order", {
          method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
          body: JSON.stringify({ orderId: o.id, faltantes: porPedido[o.id], restarStock: !!cero }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
        (data.orders || []).forEach((u) => { const k = allOrders.findIndex((x) => x.id === u.id); if (k >= 0) allOrders[k] = u; });
        hechos.push({ o: data.orders[0], lista: data.lista || [], monto: data.reembolso });
        pack.prog[o.id] = { ...((data.orders[0].armado && data.orders[0].armado.progreso) || {}) };
      }
      for (const a of packAps()) {
        if (!porAp[a.id]) continue;
        const res = await fetch("/.netlify/functions/admin-preventa", {
          method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
          body: JSON.stringify({ accion: "faltantes", id: a.id, faltantes: porAp[a.id] }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
        const nuevo = data.apartado;
        [pvData && pvData.apartados, pvApartadosLigeros].forEach((lst) => { if (Array.isArray(lst)) { const k = lst.findIndex((x) => x.id === nuevo.id); if (k >= 0) lst[k] = nuevo; } });
        // Las palomitas de ese apartado se reacomodan a los productos que quedaron.
        const viejo = (pack.apProg || {})[a.id] || {};
        const quita = {};
        porAp[a.id].forEach((f) => { quita[f.i] = f.qty; });
        const prog = {};
        let k = 0;
        (a.items || []).forEach((it, i) => {
          const qty = it.qty - (quita[i] || 0);
          if (qty <= 0) return;
          const p = Math.min(qty, viejo[String(i)] || 0);
          if (p) prog[String(k)] = p;
          k++;
        });
        pack.apProg = pack.apProg || {};
        pack.apProg[a.id] = prog;
        packApSave();
        hechos.push({ ap: nuevo, lista: data.lista || [], monto: data.reembolso || 0 });
      }
    } catch (err) {
      alert(err.message);
      btn.disabled = false;
      btn.textContent = "Quitar del pedido y avisarle a la clienta";
      if (!hechos.length) return;
    }
    // Si en la misma caja faltó algo de varios pedidos de la misma clienta,
    // se le escribe todo en un solo mensaje.
    const telDe = (h) => String((h.ap ? h.ap.phone : h.o && h.o.customer && h.o.customer.phone) || "").replace(/\D/g, "").slice(-10);
    const porTel = new Map();
    hechos.forEach((h) => { const k = telDe(h); if (k) porTel.set(k, [...(porTel.get(k) || []), h]); });
    const juntos = [...porTel.values()].filter((g) => g.length > 1);
    const enJunto = new Set(juntos.flat());
    const juntoHTML = juntos.map((g) => {
      const h0 = g[0];
      const base = waLinkFromPhone(h0.ap ? h0.ap.phone : h0.o.customer.phone);
      if (!base) return "";
      const nombre = h0.ap ? String(h0.ap.name || "").split(" ")[0] : firstName(h0.o);
      const total = g.reduce((t, h) => t + (Number(h.monto) || 0), 0);
      const lineas = g.map((h) => `• ${h.ap ? `Apartado ${h.ap.folio}` : `Pedido #${orderNumber(h.o)}`}: ${h.lista.join(", ")} (${formatPrice(h.monto || 0)})`).join("\n");
      const mp = g.every((h) => h.o && h.o.source === "mercadopago");
      const txt = `${nombre ? `Hola ${nombre} 💕` : "Hola 💕"} Al armar tu caja me di cuenta de que ya no tenía:\n${lineas}\nPerdón por el inconveniente. Te reembolso ${formatPrice(total)} en total. ${mp ? "Te lo regreso a tu tarjeta por Mercado Pago 🙏" : "¿Me pasas tu CLABE o número de tarjeta para hacerte la transferencia? 🙏"}`;
      return `<div class="pack-done">
          <div><b>${escapeHtml(nombre || "Clienta")}</b> · ${g.length} pedidos · Reembolso total: <b>${formatPrice(total)}</b></div>
          ${g.map((h) => `<div class="meta">${escapeHtml(h.ap ? h.ap.folio : `#${orderNumber(h.o)}`)}: ${escapeHtml(h.lista.join(", "))} (${formatPrice(h.monto || 0)})</div>`).join("")}
          <a class="btn-primary" style="text-decoration:none;display:inline-block;margin-top:8px;" target="_blank" rel="noopener" href="${escapeHtml(`${base}?text=${encodeURIComponent(txt)}`)}">💬 Escribirle todo en un solo mensaje</a>
        </div>`;
    }).join("");
    const el = document.getElementById("pack-modal");
    el.innerHTML = `<div class="pack-sheet">
      <div class="pack-head"><div><b>✅ Listo, ya se le avisó</b><small>Se quitó del pedido y quedó apuntado el reembolso pendiente</small></div>
        <button type="button" class="pack-x" data-pack-close aria-label="Cerrar"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></div>
      ${juntoHTML}${hechos.filter((h) => !enJunto.has(h)).map(({ o, ap, lista, monto }) => {
        if (ap) {
          const baseAp = waLinkFromPhone(ap.phone);
          const txt = `Hola ${String(ap.name || "").split(" ")[0]} 💗 Perdón, al armar tu caja no tuve: ${lista.join(", ")} de tu apartado ${ap.folio}.${monto > 0 ? ` Te reembolso ${formatPrice(monto)}. ¿A qué cuenta te lo deposito?` : ""}`;
          return `<div class="pack-done">
          <div><b>${escapeHtml(ap.folio)}</b> · Reembolso: <b>${formatPrice(monto)}</b></div>
          <div class="meta">${escapeHtml(lista.join(", "))}</div>
          ${baseAp ? `<a class="btn-primary" style="text-decoration:none;display:inline-block;margin-top:8px;" target="_blank" rel="noopener" href="${escapeHtml(`${baseAp}?text=${encodeURIComponent(txt)}`)}">💬 Escribirle también por WhatsApp</a>` : ""}
        </div>`;
        }
        const base = waLinkFromPhone(o.customer && o.customer.phone, o.customer && o.customer.phoneCountry);
        return `<div class="pack-done">
          <div><b>#${orderNumber(o)}</b> · Reembolso: <b>${formatPrice(monto)}</b></div>
          <div class="meta">${escapeHtml(lista.join(", "))}</div>
          ${base ? `<a class="btn-primary" style="text-decoration:none;display:inline-block;margin-top:8px;" target="_blank" rel="noopener" href="${escapeHtml(`${base}?text=${encodeURIComponent(packWaText(o, lista, monto))}`)}">💬 Escribirle también por WhatsApp</a>` : ""}
        </div>`;
      }).join("")}
      <div class="pack-foot">
        <button type="button" class="btn-secondary" data-pack-back>📦 Seguir armando</button>
        <span class="meta">En el pedido te queda un aviso rojo "💸 Reembolso pendiente" hasta que toques "Ya le reembolsé".</span>
      </div>
    </div>`;
    pack.paso = "lista";
    pack.faltan = null;
  }

  document.addEventListener("click", async (e) => {
    const t = e.target;
    const open = t.closest("[data-armar]");
    if (open) { packOpen(open.dataset.armar); return; }
    const desh = t.closest("[data-deshacer-faltantes]");
    if (desh) {
      const o = allOrders.find((x) => x.id === desh.dataset.deshacerFaltantes);
      const falt = (o && o.faltantes) || [];
      const ultimo = falt.reduce((m, f) => (String(f.at || "") > m ? String(f.at || "") : m), "");
      const lista = falt.filter((f) => String(f.at || "") === ultimo).map((f) => `• ${f.nombre}${f.qty > 1 ? ` ×${f.qty}` : ""}`).join("\n");
      if (!confirm(`¿Regresar al pedido lo último que marcaste como faltante?\n\n${lista}\n\nSe quita ese reembolso. A la clienta no le llega aviso (escríbele tú).`)) return;
      const regresarStock = confirm("¿Al marcarlos también los restaste del stock de la tienda? Si sí, toca Aceptar y los regreso al stock.");
      desh.disabled = true;
      try {
        const res = await fetch("/.netlify/functions/admin-pack-order", {
          method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ orderId: o.id, deshacerFaltantes: true, regresarStock }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudo deshacer.");
        (data.orders || []).forEach((u) => { const k = allOrders.findIndex((x) => x.id === u.id); if (k >= 0) allOrders[k] = u; });
        showToast(`↩️ Listo: regresaron ${data.regresaron.length} producto(s) al pedido${data.stockRegresado ? " y al stock" : ""}.`);
        applyFilters();
        renderHome();
      } catch (err) { alert(err.message); desh.disabled = false; }
      return;
    }
    const reemb = t.closest("[data-reembolsado]");
    if (reemb) {
      if (!confirm("¿Ya le hiciste su reembolso?")) return;
      reemb.disabled = true;
      try {
        const res = await fetch("/.netlify/functions/admin-pack-order", {
          method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ orderId: reemb.dataset.reembolsado, reembolsado: true }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
        (data.orders || []).forEach((u) => { const k = allOrders.findIndex((x) => x.id === u.id); if (k >= 0) allOrders[k] = u; });
        showToast("Reembolso marcado como hecho ✅");
        applyFilters();
        renderHome();
      } catch (err) { alert(err.message); reemb.disabled = false; }
      return;
    }
    if (!pack || !t.closest("#pack-modal")) return;
    const ver = t.closest("#pack-modal [data-swm-file]");
    if (ver) { e.preventDefault(); e.stopPropagation(); galeriaAbrir(ver); return; }
    if (t.closest("[data-pack-close]")) { packClose(); return; }
    if (t.closest("[data-pack-cerrar-caja]")) {
      const cs = packCajasDe(pack.cajaKey);
      const filasCaja = {}; const items = []; let piezas = 0;
      packFilas().forEach((r) => {
        const q = Math.max(0, r.n - packEnCajas(r.key));
        if (!q) return;
        filasCaja[r.key] = q; piezas += q;
        items.push({ t: [itemMarca(r.it), r.it.nombre, r.it.variante].filter(Boolean).join(" · ").slice(0, 140), q });
      });
      if (!piezas) return;
      const totalCaja = packFilas().reduce((t, r) => t + r.qty, 0);
      packCajasPoner(pack.cajaKey, [...cs, { n: cs.length + 1, at: new Date().toISOString(), piezas, total: totalCaja, filas: filasCaja, items }]);
      showToast(`📦 Caja ${cs.length + 1} cerrada con ${piezas} pieza${piezas === 1 ? "" : "s"}. Sigue palomeando lo de la caja ${cs.length + 2}.`);
      packRender();
      return;
    }
    if (t.closest("[data-pack-deshacer-caja]")) {
      const cs = packCajasDe(pack.cajaKey);
      if (cs.length && confirm(`¿Abrir otra vez la caja ${cs[cs.length - 1].n}? Lo que llevaba vuelve a contar como palomeado sin caja.`)) { packCajasPoner(pack.cajaKey, cs.slice(0, -1)); packRender(); }
      return;
    }
    if (t.closest("[data-pack-faltan]")) { pack.paso = "faltan"; pack.faltan = null; packRender(); return; }
    if (t.closest("[data-pack-back]")) { pack.paso = "lista"; packRender(); return; }
    const av = t.closest("[data-pack-avisar]");
    if (av) { packAvisar(av); return; }
    const f = t.closest("[data-falt]");
    if (f) {
      const key = f.dataset.falt;
      const max = Number(f.dataset.faltMax) || Infinity;
      pack.faltan[key] = Math.max(0, Math.min(max, (pack.faltan[key] || 0) + Number(f.dataset.faltD)));
      packRender();
      return;
    }
    const jminus = t.closest("[data-pack-jminus]");
    const jtodas = t.closest("[data-pack-jtodas]");
    const jrow = t.closest("[data-pack-jrow]");
    if (pack.junto && (jminus || jtodas || jrow)) {
      const r = packFilas()[Number(jminus ? jminus.dataset.packJminus : jtodas ? jtodas.dataset.packJtodas : jrow.dataset.packJrow)];
      if (!r) return;
      const poner = (p, v) => {
        const tabla = p.t === "o" ? pack.prog : pack.apProg;
        tabla[p.id] = tabla[p.id] || {};
        if (v > 0) tabla[p.id][p.i] = v; else delete tabla[p.id][p.i];
      };
      const tocados = [];
      if (jminus) {
        const p = [...r.partes].reverse().find((x) => r.nParte(x) > 0);
        if (p) { poner(p, r.nParte(p) - 1); tocados.push(p); }
      } else if (jtodas) {
        r.partes.forEach((p) => { poner(p, p.qty); tocados.push(p); }); // todas las piezas de una vez
      } else if (r.n >= r.qty) {
        r.partes.forEach((p) => { poner(p, 0); tocados.push(p); }); // ya estaba completo: se reinicia
      } else {
        const p = r.partes.find((x) => r.nParte(x) < x.qty);
        if (p) { poner(p, r.nParte(p) + 1); tocados.push(p); }
      }
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (err) { /* nada */ }
      packRender();
      [...new Set(tocados.filter((p) => p.t === "o").map((p) => p.id))].forEach(packSave);
      if (tocados.some((p) => p.t === "a")) packApSave();
      return;
    }
    const minus = t.closest("[data-pack-minus]");
    const todas = t.closest("[data-pack-todas]");
    const row = t.closest("[data-pack-row]");
    if (!minus && !todas && !row) return;
    const [id, i] = (minus ? minus.dataset.packMinus : todas ? todas.dataset.packTodas : row.dataset.packRow).split(":");
    const o = allOrders.find((x) => x.id === id);
    const it = o && o.items[Number(i)];
    if (!it) return;
    const cur = Math.min(it.qty, pack.prog[id][i] || 0);
    const next = minus ? cur - 1 : todas ? it.qty : cur >= it.qty ? 0 : cur + 1;
    if (next > 0) pack.prog[id][i] = next; else delete pack.prog[id][i];
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (err) { /* nada */ }
    packRender();
    packSave(id);
  });
  document.addEventListener("input", (e) => {
    if (!pack || !e.target.matches || !e.target.matches("[data-pack-buscar]")) return;
    pack.q = e.target.value;
    packFiltrar();
  });
  document.addEventListener("keydown", (e) => {
    if (!pack) return;
    if (e.key === "Escape" && e.target.matches && e.target.matches("[data-pack-buscar]") && e.target.value) { e.target.value = ""; pack.q = ""; packFiltrar(); return; }
    if (e.key === "Escape") packClose();
    if ((e.key === "Enter" || e.key === " ") && e.target.closest && e.target.closest("[data-pack-row], [data-pack-jrow]")) { e.preventDefault(); e.target.click(); }
  });

  // El botón grande del siguiente paso, según la etapa.
  function nextStepHTML(o) {
    const b = orderBucket(o);
    if (!b) return "";
    const btn = (to, label) => `<button type="button" class="btn-primary" data-stage="${o.id}" data-stage-to="${to}">${label}</button>`;
    let action = "";
    if (b === "por_abw") action = btn("pedido_abw", "🛍️ Ya lo pedí a ABW");
    else if (b === "esperando_abw") action = btn("llego", "📦 Ya llegó a México");
    else if (b === "por_enviar" && isEntregaPersonal(o)) action = `${btn("entregado", "🎁 Ya se lo entregué")}<span class="edit-hint">Entrega personal en Ciudad Juárez: no lleva guía.</span>`;
    // Primero se arma y se le hace la guía (con eso se marca enviado solo); este botón es para cuando ya lo mandaste por fuera.
    else if (b === "por_enviar") action = `<span class="edit-hint">Ármalo y luego toca “🧾 Hacer la guía”: al hacerla se marca enviado solo.</span>${btn("enviado", "🚚 Ya lo mandé por fuera").replace("btn-primary", "btn-secondary")}`;
    else if (b === "guia_lista") action = `<span class="edit-hint">Ya tiene guía. Empácalo y, cuando salga la caja, toca “🚚 Ya la mandé”.</span>`;
    else if (b === "guardado") action = `<button type="button" class="btn-primary" data-espera="${o.id}" data-espera-to="0">▶️ Ya me dijo que se lo mande</button><span class="edit-hint">Al tocarlo pasa a "📦 Por enviar".</span>`;
    else if (b === "enviado") action = btn("entregado", "🎁 Ya lo recibió");
    const personal = isJuarezOrder(o) && ["por_abw", "esperando_abw", "por_enviar", "guardado"].includes(b)
      ? `<button type="button" class="btn-secondary" data-personal-toggle="${o.id}" data-personal-to="${isEntregaPersonal(o) ? "0" : "1"}">${isEntregaPersonal(o) ? "Quitar entrega personal" : "📍 Marcar como entrega personal (Juárez)"}</button>`
      : "";
    return `<div class="next-step"><span class="ns-label">${b === "entregado" ? "Pedido terminado" : "Siguiente paso"}</span>${armarBtnHTML(o)}${action}${personal}${waTemplatesHTML(o)}</div>${reembolsoHTML(o)}`;
  }

  function stageSelectHTML(o) {
    if (o.status !== "paid") return "";
    const cur = orderStage(o);
    return `<label class="fld" style="max-width:320px;"><span>Cambiar etapa a mano</span>
      <select class="stage-select" data-stage-select="${o.id}">${STAGE_ORDER.map(
        (st) => `<option value="${st}"${st === cur ? " selected" : ""}>${STAGE_SELECT_LABELS[st]}</option>`
      ).join("")}</select></label>`;
  }

  async function updateStage(orderIds, stage, supplierOrderNumber) {
    setStatus("Guardando...");
    try {
      const res = await fetch("/.netlify/functions/admin-update-order-stage", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ orderIds, stage, supplierOrderNumber }),
      });
      const data = await res.json().catch(() => ({}));
      (data.orders || []).forEach((u) => {
        const i = allOrders.findIndex((x) => x.id === u.id);
        if (i >= 0) allOrders[i] = u;
      });
      if (!res.ok) {
        setStatus(data.error || "No se pudo guardar la etapa.");
        return false;
      }
      setStatus("");
      applyFilters();
      return true;
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
      return false;
    }
  }

  async function setEntregaPersonal(id, on) {
    setStatus("Guardando...");
    try {
      const res = await fetch("/.netlify/functions/admin-update-order-stage", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ orderId: id, entregaPersonal: on }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setStatus(data.error || "No se pudo guardar."); return; }
      (data.orders || []).forEach((u) => {
        const i = allOrders.findIndex((x) => x.id === u.id);
        if (i >= 0) allOrders[i] = u;
      });
      setStatus("");
      applyFilters();
      showToast(on ? "📍 Marcado como entrega personal." : "Se quitó la entrega personal.");
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
    }
  }

  function wireStageControls(container) {
    container.addEventListener("click", async (e) => {
      const pt = e.target.closest("[data-personal-toggle]");
      if (pt && container.contains(pt)) {
        openCards.add(pt.dataset.personalToggle);
        pt.disabled = true;
        await setEntregaPersonal(pt.dataset.personalToggle, pt.dataset.personalTo === "1");
        return;
      }
      const btn = e.target.closest("[data-stage]");
      if (!btn || !container.contains(btn)) return;
      const id = btn.dataset.stage;
      const to = btn.dataset.stageTo;
      let num;
      if (to === "pedido_abw") {
        const o = allOrders.find((x) => x.id === id);
        num = window.prompt("Número de pedido en ABW (opcional):", (o && o.supplierOrderNumber) || "");
        if (num === null) return;
      }
      btn.disabled = true;
      openCards.add(id);
      await updateStage([id], to, num || undefined);
      btn.disabled = false;
    });
    container.addEventListener("change", (e) => {
      const sel = e.target.closest("[data-stage-select]");
      if (!sel) return;
      openCards.add(sel.dataset.stageSelect);
      updateStage([sel.dataset.stageSelect], sel.value);
    });
  }

  /* ---------- Inicio ---------- */
  function paidOrders() {
    return allOrders.filter((o) => o.status === "paid");
  }

  function dayKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  /* Todos los comprobantes que las clientas subieron y Mae no ha revisado:
     tienda (pedido nuevo o lo que faltaba de uno ya pagado), Personal
     shopper / Dirección americana y Sephora Sale. */
  function comprobantesPorRevisar() {
    const tienda = allOrders.filter((o) => (o.status === "pending" && o.hasPaymentProof) || (o.proofsExtra || []).some((x) => x.status === "revision"));
    const enRev = (r) => r.pago && r.pago.status === "revision";
    const compras = swmLoaded ? swmData.compras.filter(enRev) : [];
    const envios = swmLoaded ? swmData.envios.filter(enRev) : [];
    const paquetes = swmLoaded ? swmData.paquetes.filter(enRev) : [];
    const swPs = [...compras, ...envios.filter((e) => envioEsPs(e, swmData))];
    const swDa = [...paquetes, ...envios.filter((e) => !envioEsPs(e, swmData))];
    const sw = [...swPs, ...swDa];
    const pv = PREVENTA_ACTIVA && pvApartadosLigeros ? pvResumen().revisar : 0;
    const partes = [];
    if (tienda.length) partes.push(`${tienda.length} de la tienda`);
    if (swPs.length) partes.push(`${swPs.length} de Personal shopper`);
    if (swDa.length) partes.push(`${swDa.length} de Dirección americana`);
    if (pv) partes.push(`${pv} del Sephora Sale`);
    const go = tienda.length ? "pending" : swPs.length ? "ps" : swDa.length ? "swm" : pv ? "preventa" : "pending";
    return { total: tienda.length + sw.length + pv, partes, go, ids: [...tienda.map((o) => `o:${o.id}:${(o.proofsExtra || []).length}`), ...sw.map((r) => `s:${r.id}:${r.pago.comprobanteAt || ""}`)] };
  }

  function refrescarInicio() {
    if (currentView === "inicio") renderHome();
    else if (currentView === "comprobantes") renderComprob();
  }

  /* 🔎 Comprobantes por revisar: todos en una sola lista, con filtro por
     sección. Se aprueban o rechazan aquí mismo; "Abrir" lleva a su sección. */
  let comprobFiltro = "todos";
  const COMPROB_SEC = [["todos", "Todos"], ["tienda", "🛍️ Tienda"], ["ps", "🛒 Personal shopper"], ["da", "🇺🇸 Dirección americana"], ["pv", "💄 Sephora Sale"]];
  function comprobItems() {
    const items = [];
    const fecha = (iso) => iso ? new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
    (allOrders || []).forEach((o) => {
      const c = o.customer || {};
      const vista = typeof pedidoTipo === "function" && pedidoTipo(o) === "corea" ? "corea" : "pedidos";
      const abrir = `<button type="button" class="btn-ghost" data-global-go="${vista}" data-global-q="${escapeHtml(orderNumber(o))}" style="padding:6px 10px;font-size:13px;">Abrir ›</button>`;
      if (o.status === "pending" && o.hasPaymentProof) {
        items.push({ sec: "tienda", at: o.proofUploadedAt || o.createdAt, quien: c.name || "", titulo: `Pedido #${orderNumber(o)} · pago del pedido`, monto: o.grandTotal, fecha: fecha(o.proofUploadedAt || o.createdAt),
          ver: `<button type="button" class="btn-secondary" data-view-proof="${escapeHtml(o.id)}" style="padding:6px 10px;font-size:13px;">📎 Ver comprobante</button>${(o.proofsMore || []).map((m) => ` <button type="button" class="btn-secondary" data-view-proof="${escapeHtml(o.id)}" data-view-proof-n="${m.n}" style="padding:6px 10px;font-size:13px;">📎 ${m.n + 1}</button>`).join("")}`,
          acc: `<button type="button" class="btn-primary" data-comprob-confirmar="${escapeHtml(o.id)}" style="padding:6px 12px;font-size:13px;">✅ Confirmar pago</button>${abrir}` });
      }
      (o.proofsExtra || []).filter((x) => x.status === "revision").forEach((x) => {
        items.push({ sec: "tienda", at: x.at, quien: c.name || "", titulo: `Pedido #${orderNumber(o)} · ${o.cargoEnvio ? "envío de la caja" : "diferencia"}`, monto: x.monto, fecha: fecha(x.at),
          ver: `<button type="button" class="btn-secondary" data-view-proof="${escapeHtml(o.id)}" data-view-proof-extra="${x.n}" style="padding:6px 10px;font-size:13px;">📎 Ver comprobante</button>`,
          acc: `<button type="button" class="btn-primary" data-diff-pagado="${escapeHtml(o.id)}" style="padding:6px 12px;font-size:13px;">✅ Ya me pagó</button><button type="button" class="btn-secondary" data-diff-rechazar="${escapeHtml(o.id)}" style="padding:6px 12px;font-size:13px;">❌ Rechazar</button>${abrir}` });
      });
    });
    if (swmLoaded) {
      const enRev = (r) => r.pago && r.pago.status === "revision";
      const add = (kind, r) => {
        const ps = kind === "compra" || (kind === "envio" && envioEsPs(r, swmData));
        const go = ps ? "ps" : "swm";
        items.push({ sec: ps ? "ps" : "da", at: r.pago.comprobanteAt || r.updatedAt, quien: r.name || r.email || "", titulo: `${r.folio} · ${{ compra: "compra", envio: "envío", paquete: "paquete" }[kind]}`, monto: r.pago.monto, fecha: fecha(r.pago.comprobanteAt),
          ver: r.pago.comprobanteAt ? `<button type="button" class="btn-secondary" data-swm-file="comprobante/${kind}/${escapeHtml(r.id)}" style="padding:6px 10px;font-size:13px;">📎 Ver comprobante</button>` : "",
          acc: `<button type="button" class="btn-primary" data-comprob-swm-ok="${kind}:${escapeHtml(r.id)}" style="padding:6px 12px;font-size:13px;">✅ Aprobar pago</button><button type="button" class="btn-secondary" data-comprob-swm-no="${kind}:${escapeHtml(r.id)}" style="padding:6px 12px;font-size:13px;">❌ Rechazar</button><button type="button" class="btn-ghost" data-global-go="${go}" data-global-q="${escapeHtml(r.folio)}" style="padding:6px 10px;font-size:13px;">Abrir ›</button>` });
      };
      swmData.compras.filter(enRev).forEach((r) => add("compra", r));
      swmData.envios.filter(enRev).forEach((r) => add("envio", r));
      swmData.paquetes.filter(enRev).forEach((r) => add("paquete", r));
    }
    if (PREVENTA_ACTIVA && pvApartadosLigeros) {
      pvApartadosLigeros.filter(pvPorRevisar).forEach((a) => {
        items.push({ sec: "pv", at: a.updatedAt || a.createdAt, quien: a.nombre || a.name || a.email || "", titulo: `${a.folio || "Apartado"} · Sephora Sale`, monto: null, fecha: fecha(a.updatedAt),
          ver: "", acc: `<button type="button" class="btn-ghost" data-global-go="preventa" data-global-first="${escapeHtml(a.id)}" data-global-q="${escapeHtml(a.folio || "")}" style="padding:6px 10px;font-size:13px;">Abrir para revisar ›</button>` });
      });
    }
    return items.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  }
  function renderComprob() {
    const list = document.getElementById("comprob-list"), fil = document.getElementById("comprob-filtros");
    if (!list) return;
    const items = comprobItems();
    const cuenta = (k) => k === "todos" ? items.length : items.filter((x) => x.sec === k).length;
    fil.innerHTML = COMPROB_SEC.filter(([k]) => k === "todos" || cuenta(k) || comprobFiltro === k).map(([k, l]) => `<button type="button" class="tab${comprobFiltro === k ? " active" : ""}" data-comprob-filtro="${k}">${l} (${cuenta(k)})</button>`).join("");
    const ver = comprobFiltro === "todos" ? items : items.filter((x) => x.sec === comprobFiltro);
    const etiqueta = Object.fromEntries(COMPROB_SEC);
    list.innerHTML = ver.length ? ver.map((x) => `<div class="home-card" style="padding:16px;">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap;"><b>${escapeHtml(x.quien || "(sin nombre)")}</b>${x.monto != null ? `<b>${formatPrice(x.monto)}</b>` : ""}</div>
        <div class="meta">${escapeHtml(x.titulo)} · ${etiqueta[x.sec]}${x.fecha ? ` · subido ${escapeHtml(x.fecha)}` : ""}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center;">${x.ver}${x.acc}</div></div>`).join("")
      : `<p class="meta" style="text-align:center;padding:24px 0;">🎉 No hay comprobantes por revisar${comprobFiltro === "todos" ? "" : " en esta sección"}.</p>`;
  }
  function abrirComprobantes() {
    showView("comprobantes");
    renderComprob();
    if (!swmLoaded) loadSwm({ quiet: true }).then(renderComprob).catch(() => {});
  }
  document.addEventListener("click", async (e) => {
    const view = document.getElementById("comprob-view");
    if (!view || !view.contains(e.target)) return;
    const f = e.target.closest("[data-comprob-filtro]");
    if (f) { comprobFiltro = f.dataset.comprobFiltro; renderComprob(); return; }
    const pr = e.target.closest("[data-view-proof], [data-swm-file]");
    if (pr) { e.preventDefault(); e.stopPropagation(); galeriaAbrir(pr); return; }
    const cf = e.target.closest("[data-comprob-confirmar]");
    if (cf) { if (!confirm("¿Ya verificaste que el dinero llegó a tu cuenta? Se confirma el pedido y le llega el aviso a la clienta.")) return; cf.disabled = true; await confirmOrCancel(cf.dataset.comprobConfirmar, "confirm"); renderComprob(); return; }
    const ok = e.target.closest("[data-comprob-swm-ok]");
    if (ok) { const [kind, id] = ok.dataset.comprobSwmOk.split(":"); if (confirm("¿Ya verificaste que el dinero llegó a tu cuenta?")) { await swmAct({ accion: "aprobar_pago", kind, id }, ok); renderComprob(); } return; }
    const no = e.target.closest("[data-comprob-swm-no]");
    if (no) { const [kind, id] = no.dataset.comprobSwmNo.split(":"); const motivo = prompt("¿Por qué lo rechazas? (se lo mandamos a la clienta)", "No encontramos tu transferencia, revisa el comprobante."); if (motivo != null) { await swmAct({ accion: "rechazar_pago", kind, id, motivo }, no); renderComprob(); } return; }
  });

  /* "Lo que sigue": la lista de cosas concretas por hacer, en el orden en que
     conviene (primero cobrar lo que ya pagaron, luego mandar lo que más lleva
     esperando). Tocar una la abre directo. */
  let sigueTodo = false;
  function tareasDeHoy() {
    const dias = (iso) => { const t = new Date(iso || "").getTime(); return isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / 864e5)); };
    const out = [];
    comprobItems().forEach((x) => out.push({ tipo: "pago", quien: x.quien, que: "Revisar su comprobante", det: x.monto != null ? precioLimpio(x.monto) : "", d: dias(x.at), attrs: 'data-sigue-comprob="1"' }));
    if (swmLoaded) {
      pmGrupos().filter((g) => g.listo.length).map((g) => {
        const desde = g.listo.map((x) => String(x.fecha || "")).filter(Boolean).sort()[0];
        const pz = g.listo.reduce((t, x) => t + (pmProductos(x) ? pmProductos(x).reduce((n, it) => n + (Number(it.qty) || 0), 0) : 0), 0);
        const cobro = g.listo.length === 1 && g.listo[0].tipo === "envio" && g.listo[0].e.status === "cotizado";
        return { tipo: "caja", quien: g.nombre || g.email || g.tel, que: cobro ? "Esperando que pague su envío" : "Armar su caja", det: pz ? `${pz} pieza${pz === 1 ? "" : "s"}` : `${g.listo.length} paquete${g.listo.length === 1 ? "" : "s"}`, d: dias(desde), espera: cobro, attrs: `data-global-go="pm" data-global-q="${escapeHtml(g.nombre || g.email || g.tel || "")}"` };
      }).sort((a, b) => (a.espera ? 1 : 0) - (b.espera ? 1 : 0) || (b.d || 0) - (a.d || 0)).forEach((x) => out.push(x));
      swmPendientes().enviar.forEach((e) => out.push({ tipo: "caja", quien: e.name || e.email, que: e.entrega === "personal" ? "Entregarle en persona" : e.guia ? "Ya tiene guía: mandar su caja" : "Ya pagó: hacer su guía", det: e.folio, d: dias((e.pago && e.pago.paidAt) || e.updatedAt), attrs: `data-global-go="${envioEsPs(e, swmData) ? "ps" : "swm"}" data-global-q="${escapeHtml(e.folio || "")}"` }));
      swmData.compras.filter((c) => c.status === "pagado" && !c.yaComprado && !psDifHecha(c)).forEach((c) => out.push({ tipo: "compra", quien: c.name || c.email, que: "Comprar lo que ya pagó", det: c.folio, d: dias((c.pago && c.pago.paidAt) || c.updatedAt), attrs: `data-global-go="ps" data-global-q="${escapeHtml(c.folio || "")}"` }));
      swmData.compras.filter((c) => c.status === "solicitud").forEach((c) => out.push({ tipo: "compra", quien: c.name || c.email, que: "Cotizarle su compra", det: c.folio, d: dias(c.createdAt), attrs: `data-global-go="ps" data-global-q="${escapeHtml(c.folio || "")}"` }));
    }
    allOrders.filter((o) => orderBucket(o) === "por_abw").forEach((o) => out.push({ tipo: "compra", quien: nombreReal(o).nombre, que: "Pedir a ABW", det: precioLimpio(o.grandTotal), d: dias(o.createdAt), attrs: `data-global-go="${pedidoTipo(o) === "corea" ? "corea" : "pedidos"}" data-global-q="#${orderNumber(o)}"` }));
    return out;
  }
  function renderSigue() {
    const el = document.getElementById("home-sigue");
    if (!el) return;
    const l = tareasDeHoy();
    if (!l.length) { el.innerHTML = swmLoaded ? `<h2>Lo que sigue</h2><p class="sigue-vacio">🎉 No tienes nada pendiente.</p>` : `<h2>Lo que sigue</h2>${'<div class="hueso"></div>'.repeat(4)}`; return; }
    const ico = { pago: "💰", caja: "📦", compra: "🛍️" };
    el.innerHTML = `<h2>Lo que sigue <span class="cnt">${l.length}</span>${swmLoaded ? "" : '<span class="cargando" role="status">buscando más…</span>'}</h2>${l.slice(0, sigueTodo ? l.length : 5).map((x) => `<button type="button" class="sigue" ${x.attrs}>
      ${avatarHTML(x.quien)}<span class="sg-t"><b>${escapeHtml(x.quien || "(sin nombre)")}</b><span><i aria-hidden="true">${x.espera ? "⏳" : ico[x.tipo]}</i> ${x.que}${x.det ? ` · ${escapeHtml(x.det)}` : ""}</span></span>
      ${x.d != null ? `<span class="sg-d${x.d >= 5 && !x.espera ? " tarde" : ""}">${x.d === 0 ? "Hoy" : `${x.d} día${x.d === 1 ? "" : "s"}`}</span>` : ""}<span class="sg-f" aria-hidden="true">›</span></button>`).join("")}${l.length > 5 ? `<button type="button" class="sigue-mas" data-sigue-todo>${sigueTodo ? "Ver menos" : `Ver los ${l.length}`}</button>` : ""}`;
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-sigue-comprob]")) abrirComprobantes();
    else if (e.target.closest("[data-sigue-todo]")) { sigueTodo = !sigueTodo; renderSigue(); }
  });

  function renderHome() {
    const todoEl = document.getElementById("home-todo");
    if (!todoEl) return;
    const now = new Date();
    const helloEl = document.getElementById("home-hello");
    const count = (b) => allOrders.filter((o) => orderBucket(o) === b).length;
    // Los que ya subieron comprobante salen en "Comprobantes por revisar"; aquí solo los que faltan.
    const pending = allOrders.filter((o) => o.status === "pending" && !o.hasPaymentProof).length;
    const rev = comprobantesPorRevisar();
    const cards = [
      ...(rev.total ? [{ n: rev.total, label: "🔎 Comprobantes por revisar", hint: rev.partes.join(" · "), go: "comprobantes", cls: "hot" }] : []),
      { n: pending, label: "Falta que paguen", hint: "Todavía sin comprobante", go: "pending", cls: "hot" },
      { n: count("por_abw"), label: "Por pedir a ABW", hint: "Ver lista de compra", go: "abw", cls: "pink" },
      { n: count("esperando_abw"), label: "Esperando ABW", hint: "Ya pedidos, en camino", go: "esperando_abw" },
      { n: count("guia_lista"), label: "🧾 Falta empacar", hint: "Ya tienen guía hecha", go: "guia_lista", cls: "blue" },
      { n: count("guardado"), label: "No mandar todavía", hint: "La clienta va a pedir más", go: "guardado" },
      { n: swmLoaded ? pmCount : "…", label: "Por enviar", hint: "Listos para armar su caja", go: "pm", cls: "hot" },
            { n: swmLoaded ? swmNewCount : "…", label: "Dirección americana", hint: "Paquetes y envíos", go: "swm", cls: "blue" },
      { n: swmLoaded ? psCount : "…", label: "Personal shopper", hint: "Cobrar, comprar o mandar", go: "ps", cls: "pink" },
      { n: restockCount == null ? "…" : restockCount, label: "Avisos de restock", hint: "Clientas esperando", go: "restock" },
      ...(PREVENTA_ACTIVA ? [{ n: pvApartadosLigeros ? pvResumen().activos : "…", label: "Apartados de preventa", hint: pvApartadosLigeros && pvResumen().revisar ? `${pvResumen().revisar} comprobante(s) por revisar` : "Sephora Sale", go: "preventa", cls: "hot" }] : []),
    ];
    // Lo que tiene pendientes va primero; lo que está en 0 queda chiquito al final.
    cards.sort((a, b) => (Number(b.n) > 0) - (Number(a.n) > 0));
    // En celular van de dos en dos: si las que tienen pendientes son impares,
    // la última ocupa todo el ancho para no estirar una tarjeta en 0 a su lado.
    const hot = cards.filter((c) => Number(c.n) > 0 && !["comprobantes", "abw", "pm"].includes(c.go));
    if (hot.length % 2) hot[hot.length - 1].wide = true;
    // Reembolsos que quedaron pendientes al armar pedidos: se ven aquí hasta
    // que se marquen como hechos (antes solo salían dentro del pedido y,
    // al enviarlo, se perdían de vista).
    const refEl = document.getElementById("home-refunds");
    if (refEl) {
      const refs = allOrders.filter((o) => o.reembolso && o.reembolso.status === "pendiente");
      refEl.style.display = refs.length ? "" : "none";
      refEl.innerHTML = refs.length ? `<h2>💸 Reembolsos pendientes (${refs.length})</h2>${refs.map((o) => `<div style="margin-top:8px;"><b>${escapeHtml((o.customer && o.customer.name) || "Clienta")}</b> · pedido #${orderNumber(o)}${reembolsoHTML(o)}</div>`).join("")}` : "";
    }
    const nombreCard = (c) => String(c.label).replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "");
    // Lo que ya sale en "Lo que sigue" no se repite aquí, y lo que está en 0 no se muestra.
    const enLista = ["comprobantes", "abw", "pm"];
    const conAlgo = cards.filter((c) => Number(c.n) > 0 && !enLista.includes(c.go));
    todoEl.innerHTML = conAlgo
      .map((c) => `<button type="button" class="todo-card ${c.cls || ""}${c.wide ? " wide" : ""}" data-home-go="${c.go}">
        <span class="ico" aria-hidden="true"></span><span class="n">${c.n}</span><span>${nombreCard(c)}</span><span class="hint">${c.hint}</span></button>`)
      .join("");
    renderSigue();
    // Saludo grande con el resumen del día.
    const conPendientes = tareasDeHoy().filter((x) => !x.espera).length;
    helloEl.innerHTML = `<span class="hh-hi">Hola Mae 💕</span><span class="hh-sub">${escapeHtml(now.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }))} · ${conPendientes ? `<b>${conPendientes}</b> ${conPendientes === 1 ? "cosa" : "cosas"} por atender` : "todo al día 🎉"}</span>`;

    // Ventas (pedidos pagados, por fecha del pedido)
    const paid = paidOrders();
    const todayKey = dayKey(now);
    const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 6); weekAgo.setHours(0, 0, 0, 0);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    let today = 0, week = 0, month = 0, nToday = 0, nWeek = 0, nMonth = 0;
    // Para comparar: los 7 días anteriores y el mes pasado hasta este mismo día y hora.
    let semAntes = 0, mesAntes = 0;
    const dosSem = new Date(weekAgo); dosSem.setDate(weekAgo.getDate() - 7);
    const mesPas = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const finMesPas = new Date(Math.min(monthStart.getTime() - 1, new Date(now.getFullYear(), now.getMonth() - 1, now.getDate(), now.getHours(), now.getMinutes()).getTime()));
    const contra = (hoy, antes, que) => { if (!(antes > 0)) return ""; const p = Math.round(((hoy - antes) / antes) * 100); return `<em class="${p >= 0 ? "sube" : "baja"}">${p >= 0 ? "▲" : "▼"} ${Math.abs(p)}% <i>${que}</i></em>`; };
    const byDay = new Map();
    paid.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      const t = o.grandTotal || 0;
      const k = dayKey(d);
      byDay.set(k, (byDay.get(k) || 0) + t);
      if (k === todayKey) { today += t; nToday++; }
      if (d >= weekAgo) { week += t; nWeek++; }
      if (d >= monthStart) { month += t; nMonth++; }
      if (d >= dosSem && d < weekAgo) semAntes += t;
      if (d >= mesPas && d <= finMesPas) mesAntes += t;
    });
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now); d.setDate(now.getDate() - i);
      days.push({ d, v: byDay.get(dayKey(d)) || 0 });
    }
    const max = Math.max(1, ...days.map((x) => x.v));
    const plural = (n) => `${n} pedido${n === 1 ? "" : "s"}`;
    document.getElementById("home-sales").innerHTML = `
      <h2>💰 Ventas (pedidos pagados)</h2>
      <div class="sales-row">
        <div><span>Hoy</span><b>${precioCorto(today)}</b><span>${plural(nToday)}</span></div>
        <div><span>Últimos 7 días</span><b>${precioCorto(week)}</b><span>${plural(nWeek)}</span>${contra(week, semAntes, "vs. los 7 de antes")}</div>
        <div><span>Este mes</span><b>${precioCorto(month)}</b><span>${plural(nMonth)}</span>${contra(month, mesAntes, "vs. mes pasado")}</div>
      </div>
      <div class="bars" role="img" aria-label="Ventas por día de los últimos 14 días">
        ${days.map((x, i) => `<div class="bar${i === days.length - 1 ? " today" : ""}" title="${x.d.toLocaleDateString("es-MX", { day: "numeric", month: "short" })}: ${precioCorto(x.v)}">
          <i style="height:${Math.round((x.v / max) * 100)}%"></i><small>${x.d.getDate()}</small></div>`).join("")}
      </div>`;

    renderHomeProfit(paid, now);
    renderHomeReport(paid, now);

    // Lo más vendido del mes (piezas)
    const tops = new Map();
    paid.filter((o) => o.createdAt && new Date(o.createdAt) >= monthStart).forEach((o) => {
      (o.items || []).forEach((it) => {
        const key = `${itemMarca(it)}||${it.nombre}`;
        tops.set(key, (tops.get(key) || 0) + (it.qty || 0));
      });
    });
    const top = [...tops.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    document.getElementById("home-top").innerHTML = `<h2>⭐ Lo más vendido este mes</h2>${
      top.length
        ? `<ul class="top-list">${top.map(([k, q]) => {
            const [marca, nombre] = k.split("||");
            return `<li><span>${marca ? `<strong>${escapeHtml(marca)}</strong> — ` : ""}${escapeHtml(nombre)}</span><b>${q} pzs</b></li>`;
          }).join("")}</ul>`
        : `<p style="margin:0;color:#5f5866;">Todavía no hay ventas este mes.</p>`
    }`;
  }

  function syncOrdersKindUi(tipo) {
    const abwTabs = bucketTabsEl.querySelectorAll('[data-bucket="por_abw"], [data-bucket="esperando_abw"]');
    abwTabs.forEach((b) => { b.style.display = tipo === "stock" ? "none" : ""; });
    if (tipo === "stock" && (currentBucket === "por_abw" || currentBucket === "esperando_abw")) { currentBucket = ""; syncFilterTabs(); }
    let note = document.getElementById("orders-note");
    if (!note) return;
    const partes = [];
    if (pedidosTodos) partes.push(`<div style="margin-bottom:8px;">👀 Estás viendo los pedidos de <b>Stock y Corea juntos</b>. <button type="button" class="btn-secondary" data-ordkind="pedidos" style="padding:4px 10px;font-size:12px;">Solo Stock</button> <button type="button" class="btn-secondary" data-ordkind="corea" style="padding:4px 10px;font-size:12px;">Solo Corea</button></div>`);
    note.style.display = partes.length ? "block" : "none";
    note.innerHTML = partes.join("");
  }
  document.addEventListener("click", (e) => {
    const k = e.target.closest("[data-ordkind]");
    if (k) { pedidosTodosNext = false; showView(k.dataset.ordkind); return; }
    const g = e.target.closest("[data-ordgo]");
    if (g) showView(g.dataset.ordgo);
  });

  function goToOrders(filter) {
    // La lista de pedidos "Por enviar" se juntó con la sección Por enviar (pm).
    if (filter === "por_enviar") { showView("pm"); return; }
    if (filter === "guia_lista") { pmFiltro = "guia"; showView("pm"); return; }
    // Corea para lo de ABW; lo que mezcla las dos (por enviar, enviados…) se ve junto.
    let vista = "pedidos";
    pedidosTodosNext = false;
    if (filter === "pending") {
      const p = allOrders.find((o) => o.status === "pending");
      vista = p && pedidoTipo(p) === "corea" ? "corea" : "pedidos";
    } else if (filter === "por_abw" || filter === "esperando_abw") vista = "corea";
    else pedidosTodosNext = true;
    showView(vista);
    resetTabs();
    currentBucket = "";
    if (filter === "pending") {
      currentStatus = "pending";
    } else if (BUCKETS[filter]) {
      currentBucket = filter;
    }
    syncFilterTabs();
    applyFilters();
  }

  function syncFilterTabs() {
    statusTabsEl.querySelectorAll(".tab").forEach((b) => {
      const on = b.dataset.status === currentStatus;
      b.classList.toggle("active", on);
      b.style.background = on ? (STATUS_TAB_COLORS[b.dataset.status] || "#e07a8f") : "";
      b.style.color = on ? "#fff" : "";
    });
    bucketTabsEl.querySelectorAll(".tab").forEach((b) => {
      const on = b.dataset.bucket === currentBucket;
      b.classList.toggle("active", on);
      b.style.background = on ? "#e07a8f" : "";
      b.style.color = on ? "#fff" : "";
    });
    syncTabPressed(statusTabsEl);
    syncTabPressed(bucketTabsEl);
  }

  /* ---------- Compras ABW (lista consolidada) ---------- */
  function abwOrders() {
    const all = allOrders.filter((o) => orderBucket(o) === "por_abw");
    return abwFiltro === "compartido" ? all.filter((o) => o.pedidoCompartido) : all;
  }

  function abwSelectedItems() {
    const map = new Map();
    abwOrders().filter((o) => !abwExcluded.has(o.id)).forEach((o) => {
      supplierSourceableItems(o).forEach((it) => {
        const marca = itemMarca(it);
        const key = it.sku || `${marca}||${it.nombre}`;
        const cur = map.get(key) || { marca, nombre: it.nombre, sku: it.sku || "", qty: 0, who: [] };
        cur.qty += it.qty || 0;
        cur.who.push(`${firstName(o) || "?"} ×${it.qty}`);
        map.set(key, cur);
      });
    });
    return [...map.values()].sort((a, b) => (a.marca || "").localeCompare(b.marca || "", "es") || a.nombre.localeCompare(b.nombre, "es"));
  }

  function renderAbw() {
    const nCompartido = allOrders.filter((o) => orderBucket(o) === "por_abw" && o.pedidoCompartido).length;
    if (!nCompartido) abwFiltro = "todos";
    const filtro = document.getElementById("abw-filtro");
    filtro.style.display = nCompartido ? "flex" : "none";
    const chip = (k, t) => `<button type="button" data-abw-filtro="${k}" class="${abwFiltro === k ? "btn-primary" : "btn-secondary"}" style="padding:8px 14px;font-size:14px;">${t}</button>`;
    filtro.innerHTML = nCompartido ? chip("todos", "Todos") + chip("compartido", `👯 Solo pedido compartido (${nCompartido})`) : "";
    const orders = abwOrders();
    const has = orders.length > 0;
    document.getElementById("abw-empty").style.display = has ? "none" : "block";
    document.getElementById("abw-actions").style.display = has ? "flex" : "none";
    document.getElementById("abw-orders").innerHTML = orders
      .map((o) => {
        const n = supplierSourceableItems(o).reduce((s, it) => s + (it.qty || 0), 0);
        return `<label class="abw-order"><input type="checkbox" data-abw-order="${o.id}" ${abwExcluded.has(o.id) ? "" : "checked"} />
          <span class="who"><b>${escapeHtml((o.customer && o.customer.name) || "(sin nombre)")}</b>
          <small>#${orderNumber(o)} · ${formatFecha(o.createdAt)} · ${n} pieza${n === 1 ? "" : "s"} por pedir${o.pedidoCompartido ? ` · 👯 compartido${o.cupon ? ` (${escapeHtml(o.cupon)})` : ""}` : ""}</small></span></label>`;
      })
      .join("");
    const items = abwSelectedItems();
    const total = items.reduce((s, x) => s + x.qty, 0);
    document.getElementById("abw-items").innerHTML = items.length
      ? `<h2 class="section-title" style="margin:6px 0 8px;">🧺 ${total} pieza${total === 1 ? "" : "s"} · ${items.length} producto${items.length === 1 ? "" : "s"}</h2>
         <table class="abw-items"><tbody>${items
           .map((x) => `<tr><td>${x.marca ? `<strong>${escapeHtml(x.marca)}</strong> — ` : ""}${escapeHtml(x.nombre)}
             <small>${escapeHtml(x.who.join(", "))}${x.sku ? ` · SKU ${escapeHtml(x.sku)}` : ""}</small></td><td class="q">×${x.qty}</td></tr>`)
           .join("")}</tbody></table>`
      : (has ? `<p class="abw-intro">Selecciona al menos un pedido.</p>` : "");
    const btn = document.getElementById("abw-mark-done");
    const sel = orders.filter((o) => !abwExcluded.has(o.id)).length;
    btn.textContent = `✅ Ya los pedí a ABW (${sel} pedido${sel === 1 ? "" : "s"})`;
    btn.disabled = !sel;
  }

  function abwListText() {
    return abwSelectedItems().map((x) => `${x.marca ? x.marca + " - " : ""}${x.nombre} x${x.qty}`).join("\n");
  }

  function abwPromptText() {
    const fake = { items: abwSelectedItems().map((x) => ({ nombre: x.nombre, marca: x.marca, qty: x.qty, sku: x.sku })) };
    return buildSupplierPrompt(fake);
  }

  function copyText(text, btn) {
    const done = () => {
      const original = btn.textContent;
      btn.textContent = "✅ ¡Copiado!";
      setTimeout(() => { btn.textContent = original; }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => setStatus("No se pudo copiar."));
    } else {
      setStatus("No se pudo copiar.");
    }
  }


  /* ---------- Ganancia estimada ---------- */
  // Costo de una pieza, de más a menos exacto:
  //  1. Pedidos nuevos: el "Precio USD" guardado en el pedido ese día ×
  //     el tipo de cambio de ese día, más el arancel.
  //  2. Productos del catálogo en pedidos viejos: su precio de ese día
  //     sin la comisión (la fórmula de "Precio" del Sheet es costo ×
  //     (1 + comisión) × (1 + arancel), y la comisión es tu ganancia).
  //  3. Stock MX: el "Precio USD" ACTUAL del mismo SKU en el catálogo.
  // Los de Stock MX con SKU propio (STOCK-...) no tienen costo en el Sheet.
  function itemUnitCost(it, o) {
    const c = pricingConfig;
    const aran = 1 + (c.arancelPct || 0) / 100;
    // Dólar del precio a la clienta (el del día del pedido) y dólar del
    // costo (el que de verdad pagas, si lo pusiste en Config).
    const saleRate = (o && o.exchangeRate) || c.exchangeRate;
    const rate = c.costRate || saleRate;
    if (it.costoUSD > 0 && rate > 0) return it.costoUSD * rate * aran;
    if (!it.enStock && it.precioBase > 0 && c.comisionPct > 0) {
      return (it.precioBase / (1 + c.comisionPct / 100)) * (c.costRate && saleRate ? c.costRate / saleRate : 1);
    }
    const info = skuToInfo.get(it.sku) || {};
    if (info.costoUSD > 0 && (c.costRate || c.exchangeRate) > 0) return info.costoUSD * (c.costRate || c.exchangeRate) * aran;
    if (info.costoMXN > 0) return info.costoMXN * aran;
    return null;
  }

  /* Ventas de productos (a precio de transferencia: la comisión de
     tarjeta se va en Mercado Pago, y los envíos los paga la clienta)
     menos el costo de lo que sí tiene costo. */
  function orderProfit(o) {
    let sales = 0, cost = 0, missing = 0, salesNoCost = 0;
    (o.items || []).forEach((it) => {
      const qty = it.qty || 0;
      const venta = itemPrecioTransferencia(it) * qty;
      sales += venta;
      const c = itemUnitCost(it, o);
      if (c == null) { missing += qty; salesNoCost += venta; } else cost += c * qty;
    });
    const known = sales - salesNoCost;
    return { sales, known, cost, profit: known - cost, missing, salesNoCost };
  }

  function profitHTML(o) {
    if (o.status === "cancelled" || o.status === "failed" || !pricingConfig.exchangeRate || !skuToInfo.size) return "";
    const p = orderProfit(o);
    if (!p.known) return "";
    // % sobre el costo (como se pone la comisión), no sobre lo cobrado.
    const pct = p.cost ? Math.round((p.profit / p.cost) * 100) : 0;
    return `<div class="profit-box">💵 Ganancia estimada: <b>${formatPrice(p.profit)}</b> (${pct}% sobre costo)<br/>
      <small>Productos ${formatPrice(p.known)} − costo ABW ${formatPrice(p.cost)}${p.missing ? ` · ${p.missing} pieza${p.missing === 1 ? "" : "s"} de Stock MX sin costo en el Sheet (no incluida${p.missing === 1 ? "" : "s"})` : ""}</small></div>`;
  }

  /* ---------- Reporte de ventas ----------
     Lo que más se vende, ticket promedio y clientas que regresan, para
     decidir qué tener en Stock MX. Solo pedidos pagados; "Productos" es
     lo que pagaron por productos (sin envío). */
  let reportPeriod = "mes";
  const REPORT_PERIODS = [["mes", "Este mes"], ["3m", "Últimos 3 meses"], ["anio", "Este año"], ["todo", "Todo"]];

  function renderHomeReport(paid, now) {
    const el = document.getElementById("home-report");
    if (!el) return;
    const from = reportPeriod === "mes" ? new Date(now.getFullYear(), now.getMonth(), 1)
      : reportPeriod === "3m" ? new Date(now.getFullYear(), now.getMonth() - 2, 1)
      : reportPeriod === "anio" ? new Date(now.getFullYear(), 0, 1) : null;
    const inRange = paid.filter((o) => o.createdAt && (!from || new Date(o.createdAt) >= from));
    const lineTotal = (it) => (Number(it.precio) || 0) * (Number(it.qty) || 0);
    let total = 0, prods = 0, piezas = 0, stockMX = 0;
    const byProd = new Map(), byBrand = new Map(), byClient = new Map();
    inRange.forEach((o) => {
      total += o.grandTotal || 0;
      const k = clientKey(o);
      byClient.set(k, (byClient.get(k) || 0) + (o.grandTotal || 0));
      (o.items || []).forEach((it) => {
        const v = lineTotal(it), q = Number(it.qty) || 0, marca = itemMarca(it) || "Sin marca";
        prods += v; piezas += q;
        if (it.enStock) stockMX += v;
        // Sin distinguir mayúsculas ("Bath & body works" = "Bath & Body Works").
        const pk = `${marca}||${it.nombre}`.toLowerCase();
        const pr = byProd.get(pk) || { q: 0, v: 0, label: `${marca}||${it.nombre}` }; pr.q += q; pr.v += v; byProd.set(pk, pr);
        const bk = marca.toLowerCase();
        const br = byBrand.get(bk) || { q: 0, v: 0, label: marca }; br.q += q; br.v += v; byBrand.set(bk, br);
      });
    });
    // Recurrentes: clientas con 2 o más pedidos pagados en todo el historial.
    const allCount = new Map();
    paid.forEach((o) => { const k = clientKey(o); allCount.set(k, (allCount.get(k) || 0) + 1); });
    const clients = [...byClient.keys()];
    const repeat = clients.filter((k) => (allCount.get(k) || 0) >= 2);
    const repeatSales = repeat.reduce((t, k) => t + byClient.get(k), 0);
    const n = inRange.length;
    const top = (m) => [...m.entries()].sort((a, b) => b[1].v - a[1].v).slice(0, 10);
    const list = (rows, label) => rows.length
      ? `<ul class="top-list">${rows.map(([, x]) => `<li><span>${label(x.label)}</span><b>${precioCorto(x.v)} · ${x.q} pzs</b></li>`).join("")}</ul>`
      : `<p style="margin:0;color:#5f5866;">Sin ventas en este periodo.</p>`;
    // Por mes (12 meses)
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("es-MX", { month: "short", year: "2-digit" }), n: 0, v: 0, c: new Set() });
    }
    const mk = new Map(months.map((m) => [m.key, m]));
    paid.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      const m = mk.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (m) { m.n++; m.v += o.grandTotal || 0; m.c.add(clientKey(o)); }
    });
    const mrows = months.slice().reverse().filter((m, i) => i === 0 || m.n);
    el.innerHTML = `<h2>📊 Reporte de ventas</h2>
      <div class="report-periods">${REPORT_PERIODS.map(([k, l]) => `<button type="button" data-report-period="${k}" class="${k === reportPeriod ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="report-kpis">
        <div><span>Vendido</span><b>${precioCorto(total)}</b><span>${n} pedido${n === 1 ? "" : "s"}</span></div>
        <div><span>Ticket promedio</span><b>${precioCorto(n ? total / n : 0)}</b><span>${piezas} piezas</span></div>
        <div><span>Clientas</span><b>${clients.length}</b><span>${repeat.length} regresan a comprar${clients.length ? ` (${Math.round((repeat.length / clients.length) * 100)}%)` : ""}</span></div>
        <div><span>Stock MX</span><b>${precioCorto(stockMX)}</b><span>${prods ? Math.round((stockMX / prods) * 100) : 0}% de los productos</span></div>
      </div>
      ${repeat.length ? `<p class="profit-note" style="margin-top:0;">Las clientas que regresan hicieron el ${total ? Math.round((repeatSales / total) * 100) : 0}% de lo vendido en este periodo.</p>` : ""}
      <div class="report-cols">
        <div><h3>⭐ Productos más vendidos</h3>${list(top(byProd), (k) => { const [marca, nombre] = k.split("||"); return `<strong>${escapeHtml(marca)}</strong> — ${escapeHtml(nombre)}`; })}</div>
        <div><h3>🏷️ Marcas más vendidas</h3>${list(top(byBrand), (k) => `<strong>${escapeHtml(k)}</strong>`)}</div>
      </div>
      <h3 style="font-size:15px;margin:16px 0 8px;">📅 Ventas por mes</h3>
      <table class="profit-table"><thead><tr><th>Mes</th><th>Pedidos</th><th>Clientas</th><th>Vendido</th><th>Ticket</th></tr></thead><tbody>
      ${mrows.map((m, i) => `<tr class="${i === 0 ? "now" : ""}"><td>${escapeHtml(m.label)}</td><td>${m.n}</td><td>${m.c.size}</td><td>${precioCorto(m.v)}</td><td>${precioCorto(m.n ? m.v / m.n : 0)}</td></tr>`).join("")}
      </tbody></table>
      <p class="profit-note">Solo pedidos pagados. "Vendido" incluye envíos; los productos y marcas cuentan solo el precio de los productos.</p>`;
    el.onclick = (e) => {
      const b = e.target.closest("[data-report-period]");
      if (!b) return;
      reportPeriod = b.dataset.reportPeriod;
      renderHomeReport(paidOrders(), new Date());
    };
  }

  function renderHomeProfit(paid, now) {
    const el = document.getElementById("home-profit");
    if (!el) return;
    if (!pricingConfig.exchangeRate || !skuToInfo.size) {
      el.innerHTML = `<h2>📈 Ganancia por mes</h2><p class="profit-note">Cargando costos del catálogo…</p>`;
      return;
    }
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("es-MX", { month: "short", year: "2-digit" }), n: 0, sales: 0, known: 0, cost: 0, profit: 0, missingSales: 0 });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));
    paid.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      const m = byKey.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (!m) return;
      const p = orderProfit(o);
      m.n++; m.sales += p.sales; m.known += p.known; m.cost += p.cost; m.profit += p.profit; m.missingSales += p.salesNoCost;
    });
    const rows = months.slice().reverse().filter((m, i) => i === 0 || m.n);
    const anyMissing = months.some((m) => m.missingSales > 0);
    el.innerHTML = `<h2>📈 Ganancia por mes (estimada)</h2>
      <table class="profit-table"><thead><tr><th>Mes</th><th>Pedidos</th><th>Productos</th><th>Costo</th><th>Ganancia</th></tr></thead><tbody>
      ${rows.map((m, i) => `<tr class="${i === 0 ? "now" : ""}"><td>${escapeHtml(m.label)}</td><td>${m.n}</td><td>${precioCorto(m.sales)}</td><td>${precioCorto(m.cost)}</td>
        <td class="g">${precioCorto(m.profit)}${m.cost ? ` <small>(${Math.round((m.profit / m.cost) * 100)}% s/costo)</small>` : ""}</td></tr>`).join("")}
      </tbody></table>
      <p class="profit-note">Costo = Precio USD de ABW × ${pricingConfig.costRate ? `el dólar que pagas a ABW ($${pricingConfig.costRate})` : "tipo de cambio"} + arancel (${pricingConfig.arancelPct}%). ${pricingConfig.costRate ? `A tus clientas les cobras el dólar a $${pricingConfig.exchangeRate}, así que tu ganancia es tu comisión (${pricingConfig.comisionPct}%) más esa diferencia.` : `Tu ganancia es la comisión de Config (${pricingConfig.comisionPct}%). Pon "Dólar que pagas a ABW" en Ajustes para contar también la diferencia del dólar.`} No cuenta envíos (los paga la clienta) ni la comisión de tarjeta.${anyMissing ? " Los productos de Stock MX con SKU propio (STOCK-…) no tienen costo en el Sheet, así que su venta no entra en la ganancia." : ""}</p>`;
  }

  /* ---------- Clientas ---------- */
  let clientsSort = "recent";
  const CLIENTAS_PAG = 30;
  let clientsN = CLIENTAS_PAG;
  let clientsClave = "";

  function clientKey(o) {
    const c = o.customer || {};
    const ph = (c.phone || "").replace(/\D/g, "").slice(-10);
    if (ph.length >= 8) return "t" + ph;
    if (c.email) return "e" + String(c.email).trim().toLowerCase();
    return "n" + normalizeForSearch(c.name || "?").trim();
  }

  function buildClients() {
    const map = new Map();
    allOrders
      .filter((o) => o.status === "paid" || o.status === "pending")
      .slice()
      .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""))
      .forEach((o) => {
        const c = o.customer || {};
        const k = clientKey(o);
        const cur = map.get(k) || { key: k, name: "", phone: "", email: "", city: "", paid: 0, pending: 0, spent: 0, profit: 0, firstAt: o.createdAt, lastAt: o.createdAt };
        cur.name = c.name || cur.name;
        cur.phone = c.phone || cur.phone;
        cur.email = c.email || cur.email;
        cur.city = [c.municipio, c.estado].filter(Boolean).join(", ") || cur.city;
        cur.lastAt = o.createdAt || cur.lastAt;
        if (o.status === "paid") {
          cur.paid++;
          cur.spent += o.grandTotal || 0;
          cur.profit += orderProfit(o).profit;
        } else cur.pending++;
        map.set(k, cur);
      });
    return [...map.values()];
  }

  function renderClients() {
    const listEl = document.getElementById("clients-list");
    if (!listEl) return;
    const all = buildClients();
    const buyers = all.filter((c) => c.paid > 0);
    const repeat = buyers.filter((c) => c.paid > 1).length;
    const spent = buyers.reduce((s, c) => s + c.spent, 0);
    const paidOrdersN = buyers.reduce((s, c) => s + c.paid, 0);
    document.getElementById("clients-summary").textContent = all.length
      ? `${buyers.length} clienta${buyers.length === 1 ? "" : "s"} con compra · ${repeat} volvi${repeat === 1 ? "ó" : "eron"} a comprar · ticket promedio ${precioCorto(paidOrdersN ? spent / paidOrdersN : 0)}`
      : "Todavía no hay clientas.";
    const q = normalizeForSearch(document.getElementById("clients-search").value).trim();
    let list = all;
    if (q) {
      const qd = q.replace(/\D/g, "");
      list = list.filter((c) =>
        normalizeForSearch(`${c.name} ${c.email} ${c.city}`).includes(q) || (qd.length >= 3 && (c.phone || "").replace(/\D/g, "").includes(qd)));
    }
    if (clientsSort === "spent") list.sort((a, b) => b.spent - a.spent || b.paid - a.paid);
    else if (clientsSort === "name") list.sort((a, b) => (a.name || "").localeCompare(b.name || "", "es"));
    else list.sort((a, b) => (b.lastAt || "").localeCompare(a.lastAt || ""));
    const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const clave = `${q}|${clientsSort}`;
    if (clave !== clientsClave) { clientsClave = clave; clientsN = CLIENTAS_PAG; }
    listEl.innerHTML = list.slice(0, clientsN).map((c) => {
      const chips = [];
      if (c.paid >= 3) chips.push(`<span class="badge chip-vip">⭐ Frecuente</span>`);
      else if (c.paid === 1 && c.firstAt && new Date(c.firstAt).getTime() > monthAgo) chips.push(`<span class="badge chip-ship">🌱 Nueva</span>`);
      if (c.pending) chips.push(`<span class="badge status-pending">⏳ ${c.pending} por confirmar</span>`);
      const wa = waLinkFromPhone(c.phone);
      return `<div class="client-row">
        <div class="top">${avatarHTML(c.name)}<span class="nm"><span class="perfil-link" ${perfilAttrs({ email: c.email, tel: c.phone, nombre: c.name })}>${escapeHtml(c.name || "(sin nombre)")}</span> ${chips.join(" ")}</span><span class="sp">${precioCorto(c.spent)}</span></div>
        <div class="meta">${c.phone ? `<a href="tel:${escapeAttr(c.phone)}">${escapeHtml(c.phone)}</a> · ` : ""}${c.paid} pedido${c.paid === 1 ? "" : "s"} pagado${c.paid === 1 ? "" : "s"} · último ${escapeHtml(formatFecha(c.lastAt))}${c.city ? ` · ${escapeHtml(c.city)}` : ""}${c.paid && c.profit > 0 ? ` · ganancia ≈ ${formatPrice(c.profit)}` : ""}</div>
        <div class="acts">
          ${wa ? `<a class="wa" href="${escapeHtml(wa)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
          <button type="button" class="btn-secondary" ${perfilAttrs({ email: c.email, tel: c.phone, nombre: c.name })}>👤 Perfil</button>
          <button type="button" class="btn-secondary" data-client-orders="${escapeHtml(c.phone || c.name || "")}">🧾 Pedidos</button>
        </div></div>`;
    }).join("") + verMasHTML(list.length - clientsN, CLIENTAS_PAG, "clientas") || `<p class="abw-intro">No encontré a nadie con esa búsqueda.</p>`;
    const mas = listEl.querySelector("[data-ver-mas]");
    if (mas) mas.addEventListener("click", () => { clientsN += CLIENTAS_PAG; renderClients(); });
  }

  /* ---------- 👤 Perfil de la clienta: se abre al tocar su nombre en
     cualquier sección. Junta TODO lo suyo (pedidos de la tienda y Corea,
     Dirección americana, Personal shopper) por correo o teléfono. ---------- */
  const perfilAttrs = ({ email = "", tel = "", nombre = "" } = {}) =>
    `data-perfil="1" data-perfil-email="${escapeHtml(String(email || "").trim().toLowerCase())}" data-perfil-tel="${escapeHtml(String(tel || "").replace(/\D/g, "").slice(-10))}" data-perfil-nombre="${escapeHtml(nombre || "")}" role="link" tabindex="0" title="Ver su perfil"`;
  const perfilLink = (txt, d) => `<span class="perfil-link" ${perfilAttrs(d)}>${escapeHtml(txt)}</span>`;

  function perfilDatos({ email, tel, nombre }) {
    const emails = new Set(email ? [email] : []);
    const tels = new Set(tel ? [tel] : []);
    const nom = !email && !tel ? normalizeForSearch(nombre || "").trim() : "";
    const D = swmLoaded ? swmData : { paquetes: [], compras: [], envios: [], casilleros: {} };
    const em = (x) => String(x || "").trim().toLowerCase();
    const tl = (x) => String(x || "").replace(/\D/g, "").slice(-10);
    const fuentes = [
      ...allOrders.map((o) => ({ tipo: "pedido", r: o, email: em(o.customerEmail || (o.customer && o.customer.email)), tel: tl(o.customer && o.customer.phone), nombre: (o.customer && o.customer.name) || "" })),
      ...D.paquetes.map((r) => ({ tipo: "paquete", r, email: em(r.email), tel: tl(r.phone), nombre: r.name || "" })),
      ...D.envios.map((r) => ({ tipo: "envio", r, email: em(r.email), tel: tl(r.phone || (r.direccion && r.direccion.telefono)), nombre: r.name || "" })),
      ...D.compras.map((r) => ({ tipo: "compra", r, email: em(r.email), tel: tl(r.phone), nombre: r.name || "" })),
    ];
    const coincide = (x) => (x.email && emails.has(x.email)) || (x.tel && x.tel.length >= 8 && tels.has(x.tel)) || (nom && normalizeForSearch(x.nombre).trim() === nom);
    // Dos vueltas: si en un pedido dejó correo y teléfono, se juntan las cosas que tienen solo uno.
    for (let v = 0; v < 2; v++) fuentes.forEach((x) => { if (coincide(x)) { if (x.email) emails.add(x.email); if (x.tel && x.tel.length >= 8) tels.add(x.tel); } });
    const suyas = fuentes.filter(coincide);
    const de = (t) => suyas.filter((x) => x.tipo === t).map((x) => x.r).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return { emails: [...emails], tels: [...tels], pedidos: de("pedido"), paquetes: de("paquete"), envios: de("envio"), compras: de("compra"),
      nombre: (suyas.find((x) => x.nombre) || {}).nombre || nombre || "",
      casillero: [...emails].map((e) => D.casilleros && D.casilleros[e]).find(Boolean) || "" };
  }

  const PERFIL_ENVIO_ST = { solicitado: "🆕 Por cotizar", cotizado: "💳 Cotizado, sin pagar", pagado: "✅ Pagado", en_mexico: "🇲🇽 En México", enviado: "🚚 Enviado", entregado: "🎁 Entregado", cancelado: "❌ Cancelado" };
  const PERFIL_COMPRA_ST = { solicitud: "🆕 Por cotizar", cotizado: "💳 Sin pagar", pagado: "✅ Pagada, por comprar", comprado: "🛒 Comprada", cancelado: "❌ Cancelada" };
  const PERFIL_PAQ_ST = { registrado: "⏳ En camino a EE.UU.", recibido: "📥 En almacén", en_envio: "📦 En su caja", enviado: "🚚 Enviado", entregado: "🎁 Entregado", cancelado: "❌ Cancelado", "sin_dueña": "❓ Sin dueña" };
  const perfilPedidoSt = (o) => o.status === "pending" ? "⏳ Por confirmar pago" : o.status === "cancelled" ? "❌ Cancelado" : o.status === "failed" ? "❌ Falló el pago" : BUCKETS[orderBucket(o)] || "✅ Pagado";

  function perfilHTML(P) {
    const pagados = P.pedidos.filter((o) => o.status === "paid");
    const comprasPag = P.compras.filter((c) => ["pagado", "comprado"].includes(c.status) || (c.pago && c.pago.status === "pagado"));
    const enviosPag = P.envios.filter((e) => ["pagado", "en_mexico", "enviado", "entregado"].includes(e.status));
    const montoC = (r) => Number((r.cotizacion && r.cotizacion.total) || (r.pago && r.pago.monto)) || 0;
    const gTienda = pagados.reduce((t, o) => t + (Number(o.grandTotal) || 0), 0);
    const gPs = comprasPag.reduce((t, c) => t + montoC(c), 0);
    const gEnv = enviosPag.reduce((t, e) => t + montoC(e), 0);
    const total = gTienda + gPs + gEnv;
    const nCompras = pagados.length + comprasPag.length + enviosPag.length;
    let ganancia = 0; try { ganancia = pagados.reduce((t, o) => t + (orderProfit(o).profit || 0), 0); } catch (e) {}
    const fechas = [...pagados.map((o) => o.paidAt || o.createdAt), ...comprasPag.map((c) => c.createdAt), ...enviosPag.map((e) => e.createdAt)].filter(Boolean).sort();
    const ult = P.pedidos.find((o) => o.customer && (o.customer.street || o.customer.cp));
    const envDir = P.envios.find((e) => e.direccion && e.direccion.cp);
    const c = (ult && ult.customer) || {};
    const dir = envDir && (!ult || String(envDir.createdAt) > String(ult.createdAt))
      ? [envDir.direccion.calle, envDir.direccion.colonia, envDir.direccion.ciudad, envDir.direccion.estado, envDir.direccion.cp && `CP ${envDir.direccion.cp}`].filter(Boolean).join(", ")
      : [c.street, c.colonia, c.municipio, c.estado, c.cp && `CP ${c.cp}`].filter(Boolean).join(", ");
    const ref = c.referencias || (envDir && envDir.direccion.referencias) || "";
    // Lo que más compra (pedidos pagados).
    const prods = new Map();
    pagados.forEach((o) => (o.items || []).forEach((it) => { const k = `${it.marca || ""} ${it.nombre || it.sku || ""}`.trim(); const x = prods.get(k) || { q: 0, it }; x.q += Number(it.qty) || 0; prods.set(k, x); }));
    const top = [...prods.values()].sort((a, b) => b.q - a.q).slice(0, 5);
    // Lo que tiene pendiente ahorita.
    const g = swmLoaded ? pmGrupos({ porDireccion: false }).find((x) => (x.email && P.emails.includes(x.email)) || (x.tel && P.tels.includes(x.tel))) : null;
    const tel = P.tels[0] || "";
    const wa = waLinkFromPhone(tel);
    const stat = (n, l, cls = "") => `<div class="pf-stat ${cls}"><b>${n}</b><span>${l}</span></div>`;
    // Estado como etiqueta de color (verde = listo/entregado, ámbar = en proceso, gris = lo demás).
    const pill = (txt) => {
      const t = String(txt || "");
      const cls = /lista|entregad|pagad|enviad|recib/i.test(t) && !/falta|esperando/i.test(t) ? "ok" : /falta|esperando|por |pendiente|cotiz|camino|corea/i.test(t) ? "wait" : "";
      return t ? `<span class="pf-pill ${cls}">${escapeHtml(t)}</span>` : "";
    };
    const abrir = (go) => go ? `<button type="button" class="pf-abrir" data-global-go="${go.go}" data-global-q="${escapeHtml(go.q)}">Abrir ›</button>` : "";
    const fila = (titulo, sub, der, estado, go) => `<div class="pf-row">
        <div class="pf-row-main"><div class="pf-row-t">${titulo}</div>${sub ? `<div class="pf-row-s">${sub}</div>` : ""}</div>
        <div class="pf-der">${der ? `<b>${der}</b>` : ""}${pill(estado)}${abrir(go)}</div>
      </div>`;
    const sec = (titulo, arr, fn) => arr.length ? `<section class="pf-card"><h3>${titulo} <span>${arr.length}</span></h3>${arr.map(fn).join("")}</section>` : "";
    const chips = [];
    if (pagados.length + comprasPag.length >= 3) chips.push(`<span class="badge chip-vip">⭐ Frecuente</span>`);
    if (fechas[0] && Date.now() - new Date(fechas[0]).getTime() < 30 * 864e5) chips.push(`<span class="badge chip-ship">🌱 Nueva</span>`);
    const nombre = P.nombre || P.emails[0] || "Clienta";
    const iniciales = nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "👤";
    // Nombre más corto y limpio: sin "(Pieza individual)" ni la marca repetida.
    const limpio = (t) => {
      let x = String(t || "").replace(/\s*\((?:Pieza individual|pieza individual)\)/g, "").replace(/\s+/g, " ").trim();
      // "Bath & Body Works Set de regalo Bath & Body Works …": la marca del inicio sobra.
      const w = x.split(" ");
      for (let k = Math.min(5, w.length - 1); k >= 1; k--) { const pre = w.slice(0, k).join(" "); const rest = w.slice(k).join(" "); if (pre.length > 2 && rest.includes(pre)) { x = rest; break; } }
      return x;
    };
    const corto = (t, n = 46) => { const x = limpio(t); return x.length > n ? x.slice(0, n - 1) + "…" : x; };
    const resumenItems = (items) => escapeHtml((items || []).slice(0, 2).map((it) => corto(it.nombre, 40)).join(" · ")) + ((items || []).length > 2 ? ` <span class="pf-mas">+${items.length - 2} más</span>` : "");
    const pend = g ? [...g.listo, ...g.guardado, ...g.proceso, ...g.falta] : [];
    const copiarDir = dir ? `${nombre}\n${tel}\n${dir}${ref ? `\nRef: ${ref}` : ""}` : "";
    return `<div class="pf-head">
        <div class="pf-avatar" aria-hidden="true">${escapeHtml(iniciales)}</div>
        <div class="pf-head-txt">
          <div class="pf-name">${escapeHtml(nombre)}</div>
          <div class="pf-sub">${P.casillero ? `<span class="pf-tag">${escapeHtml(P.casillero)}</span>` : ""}${chips.join(" ")}<span>${fechas[0] ? `clienta desde ${escapeHtml(formatFecha(fechas[0]).replace(/,.*$/, ""))}` : "todavía sin compras pagadas"}</span></div>
        </div>
        <button type="button" class="pack-x" data-perfil-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
      </div>
      <div class="pf-acciones">
        ${wa ? `<a class="pf-accion" href="${escapeHtml(wa)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
        ${tel ? `<a class="pf-accion" href="tel:${escapeAttr(tel)}">📞 Llamar</a>` : ""}
        ${dir ? `<button type="button" class="pf-accion" data-perfil-copiar="${escapeHtml(copiarDir)}">📋 Copiar dirección</button>` : ""}
        ${g && g.listo.length ? `<button type="button" class="pf-accion pf-accion-main" data-global-go="pm" data-global-q="${escapeHtml(g.email || g.tel || P.nombre)}">🚚 Por enviar</button>` : ""}
      </div>
      <div class="pf-stats">
        ${stat(formatPrice(total), "gastado")}
        ${stat(nCompras, nCompras === 1 ? "compra" : "compras")}
        ${stat(formatPrice(nCompras ? total / nCompras : 0), "promedio")}
        ${ganancia > 0 ? stat(`≈ ${formatPrice(ganancia)}`, "tu ganancia", "gan") : ""}
      </div>
      ${fechas.length ? `<div class="pf-nota">${[gTienda && `Tienda y Corea ${formatPrice(gTienda)}`, gPs && `Personal shopper ${formatPrice(gPs)}`, gEnv && `Dirección americana ${formatPrice(gEnv)}`].filter(Boolean).join(" · ")} · última compra ${escapeHtml(formatFecha(fechas[fechas.length - 1]).replace(/,.*$/, ""))}</div>` : ""}
      ${pend.length ? `<section class="pf-card pf-card-pend"><h3>⏳ Pendiente <span>${pend.length}</span></h3>
        ${pend.map((x) => fila(`<b>${escapeHtml(x.titulo.replace(/^\S+\s/, ""))}</b>`, escapeHtml(corto(x.detalle, 70)), "", x.estado === "listo" ? "✅ Lista para enviar" : x.nota || "", null)).join("")}
      </section>` : ""}
      <section class="pf-card"><h3>📇 Datos</h3>
        <div class="pf-datos">
          ${tel ? `<div><span class="pf-ic">📞</span><span>${escapeHtml(tel)}${P.tels.length > 1 ? ` <span class="pf-gris">· también ${P.tels.slice(1).map(escapeHtml).join(", ")}</span>` : ""}</span></div>` : ""}
          ${P.emails.length ? `<div><span class="pf-ic">✉️</span><span>${P.emails.map(escapeHtml).join(", ")}</span></div>` : ""}
          ${dir ? `<div><span class="pf-ic">📍</span><span>${escapeHtml(dir)}${ref ? `<br><span class="pf-gris">${escapeHtml(ref)}</span>` : ""}</span></div>` : ""}
        </div>
      </section>
      ${top.length ? `<section class="pf-card"><h3>💖 Lo que más compra</h3><ul class="pis">${top.map(({ q, it }) => { const v = INV_VARIANT_RE.exec(it.nombre || ""); return `<li class="pi">${miniHTML(itemImagen(it))}<span class="pi-t"><span class="pi-n">${escapeHtml(corto(sinMarca(v ? v[1] : it.nombre || it.sku, it.marca), 60))}</span>${v ? `<span class="pi-tono">${escapeHtml(v[2].replace(/^#/, ""))}</span>` : ""}</span><span class="pi-r"><b class="pi-q${q > 1 ? " varias" : ""}">×${q}</b></span></li>`; }).join("")}</ul></section>` : ""}
      ${sec("🧾 Pedidos de la tienda", P.pedidos, (o) => fila(`<b>#${orderNumber(o)}</b> <span class="pf-gris">· ${escapeHtml(formatFecha(o.createdAt).replace(/,.*$/, ""))} · ${(o.items || []).reduce((t, it) => t + (Number(it.qty) || 0), 0)} pzas</span>`, resumenItems(o.items) + (o.trackingNumber ? `<br>🚚 ${escapeHtml(o.carrier || "")} ${escapeHtml(o.trackingNumber)}` : ""), formatPrice(o.grandTotal), perfilPedidoSt(o), { go: pedidoTipo(o) === "corea" ? "corea" : "pedidos", q: `#${orderNumber(o)}` }))}
      ${sec("🛍️ Personal shopper", P.compras, (c2) => fila(`<b>${escapeHtml(c2.folio || "")}</b> <span class="pf-gris">· ${escapeHtml(formatFecha(c2.createdAt).replace(/,.*$/, ""))}</span>`, escapeHtml(c2.tienda || ""), formatPrice(montoC(c2)), PERFIL_COMPRA_ST[c2.status] || c2.status || "", { go: "ps", q: c2.folio || "" }))}
      ${sec("📦 Envíos de la dirección americana", P.envios, (e) => fila(`<b>${escapeHtml(e.folio || "")}</b> <span class="pf-gris">· ${escapeHtml(formatFecha(e.createdAt).replace(/,.*$/, ""))} · ${(e.paqueteIds || []).length} paquete${(e.paqueteIds || []).length === 1 ? "" : "s"}</span>`, e.guia ? `🚚 ${escapeHtml(e.paqueteria || "")} ${escapeHtml(e.guia)}` : "", montoC(e) ? formatPrice(montoC(e)) : "", PERFIL_ENVIO_ST[e.status] || e.status || "", { go: envioEsPs(e, swmData) ? "ps" : "swm", q: e.folio || "" }))}
      ${sec("🇺🇸 Paquetes en su casillero", P.paquetes, (p) => fila(`<b>${escapeHtml(p.folio || "")}</b> <span class="pf-gris">· ${escapeHtml(formatFecha(p.createdAt).replace(/,.*$/, ""))}</span>`, escapeHtml([p.tienda, p.kg || p.cobrable ? `${p.cobrable || p.kg} kg` : ""].filter(Boolean).join(" · ")), "", PERFIL_PAQ_ST[p.status] || p.status || "", { go: p.origen === "compra" ? "ps" : "swm", q: p.folio || "" }))}
      ${!P.pedidos.length && !P.compras.length && !P.envios.length && !P.paquetes.length ? `<p class="pf-nota" style="margin-top:12px;">No encontré nada más de ella.</p>` : ""}`;
  }

  let perfilActual = null;
  function abrirPerfil(d) {
    perfilActual = d;
    let ov = document.getElementById("perfil-overlay");
    if (!ov) {
      ov = document.createElement("div"); ov.id = "perfil-overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
      ov.innerHTML = `<div class="pf-box" id="perfil-box"></div>`;
      document.body.appendChild(ov);
      ov.addEventListener("click", (e) => {
        if (e.target === ov || e.target.closest("[data-perfil-cerrar]")) { cerrarPerfil(); return; }
        const cp = e.target.closest("[data-perfil-copiar]");
        if (cp) { navigator.clipboard.writeText(cp.dataset.perfilCopiar).then(() => showToast("📋 Dirección copiada"), () => prompt("Copia la dirección:", cp.dataset.perfilCopiar)); return; }
        if (e.target.closest("[data-global-go]")) cerrarPerfil(); // el botón "Abrir" lleva a la sección
      });
    }
    document.getElementById("perfil-box").innerHTML = perfilHTML(perfilDatos(d));
    ov.style.display = "flex";
    document.body.style.overflow = "hidden";
    // Si Dirección americana todavía no carga, se carga y se repinta.
    if (!swmLoaded) loadSwm({ quiet: true }).then(() => { if (perfilActual === d && ov.style.display !== "none") document.getElementById("perfil-box").innerHTML = perfilHTML(perfilDatos(d)); });
  }
  function cerrarPerfil() {
    perfilActual = null;
    const ov = document.getElementById("perfil-overlay");
    if (ov) ov.style.display = "none";
    document.body.style.overflow = "";
  }
  // Tocar el teléfono de un pedido abre su WhatsApp (sin abrir ni cerrar la tarjeta).
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-wa-tel]");
    if (!el || !el.dataset.waTel) return;
    e.preventDefault(); e.stopPropagation();
    window.open(el.dataset.waTel, "_blank", "noopener");
  }, true);
  // Tocar el nombre de una clienta en cualquier sección abre su perfil.
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-perfil]");
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    cerrarBusca(); // si venía del buscador general, el perfil quedaba detrás
    abrirPerfil({ email: el.dataset.perfilEmail || "", tel: el.dataset.perfilTel || "", nombre: el.dataset.perfilNombre || "" });
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && perfilActual) cerrarPerfil();
    if ((e.key === "Enter" || e.key === " ") && e.target.closest && e.target.closest("[data-perfil], [data-wa-tel]")) { e.preventDefault(); e.target.click(); }
  });

  /* ---------- Catálogo (editor) ---------- */
  let catalogFilter = "";
  let catalogEditing = null; // { sku, fields, row }

  function renderCatalogList() {
    const listEl = document.getElementById("catalog-list");
    const countEl = document.getElementById("catalog-count");
    if (!catalogRows.length) {
      countEl.textContent = "Cargando catálogo…";
      listEl.innerHTML = "";
      return;
    }
    const words = normalizeForSearch(document.getElementById("catalog-search").value).split(/\s+/).filter(Boolean);
    let list = catalogRows;
    if (catalogFilter) list = list.filter((r) => dispDe(r.disponible) === catalogFilter);
    if (words.length) {
      list = list.filter((r) => {
        const hay = normalizeForSearch(`${r.marca} ${r.nombre} ${r.sku} ${r.presentacion}`);
        return words.every((w) => hay.includes(w));
      });
    }
    const shown = list.slice(0, 60);
    countEl.textContent = words.length || catalogFilter
      ? `${list.length} producto${list.length === 1 ? "" : "s"}${list.length > shown.length ? ` · mostrando ${shown.length}, escribe más para afinar` : ""}`
      : `${catalogRows.length} productos en el catálogo. Escribe para buscar.`;
    listEl.innerHTML = (words.length || catalogFilter ? shown : []).map((r) => `
      <button type="button" class="cat-row" data-cat-sku="${escapeHtml(r.sku)}">
        ${r.imagen ? `<img src="${escapeHtml(catalogImgSrc(r.imagen))}" alt="" loading="lazy" />` : `<img alt="" />`}
        <span class="info"><b>${escapeHtml(r.nombre)}</b><small>${r.marca ? `${escapeHtml(r.marca)} · ` : ""}${r.presentacion ? `${escapeHtml(r.presentacion)} · ` : ""}SKU ${escapeHtml(r.sku)}</small></span>
        <span class="pr">${formatPrice(r.precio)}<small class="${r.disponible === "NO" || r.disponible === "OCULTO" ? "no" : "si"}">${r.disponible === "NO" ? "⛔ No disponible" : r.disponible === "OCULTO" ? "🙈 Oculto" : r.disponible === "PREORDEN" ? "⏳ Preorden" : "✅ Disponible"}</small></span>
      </button>`).join("");
  }

  function catalogImgSrc(src) {
    if (!src) return "";
    if (/^https?:\/\//.test(src)) return src;
    return "/" + src.replace(/^\/+/, "");
  }

  function estimatePrices(usd) {
    const c = pricingConfig;
    if (!(usd > 0) || !c.exchangeRate) return null;
    const precio = Math.ceil(usd * c.exchangeRate * (1 + c.comisionPct / 100) * (1 + c.arancelPct / 100));
    const tarjeta = cardSurchargePct != null ? Math.ceil(precio * (1 + cardSurchargePct / 100)) : null;
    return { precio, tarjeta };
  }

  const CAT_TEXT_FIELDS = [
    ["Nombre", "Nombre"], ["Marca", "Marca"], ["Categoria", "Categoría"], ["Presentacion", "Presentación"],
    ["Capacidad", "Capacidad"], ["Peso", "Peso (kg)"], ["Imagen", "Foto (ruta o link)"], ["Destacado", "Destacado"],
  ];

  async function openCatalogEditor(sku) {
    const wrap = document.getElementById("catalog-editor");
    wrap.style.display = "flex";
    wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Editar producto"><p>Cargando producto…</p></div>`;
    try {
      const res = await fetch(`/.netlify/functions/admin-catalog?sku=${encodeURIComponent(sku)}`, { headers: { "x-admin-key": adminKey } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo cargar el producto.");
      catalogEditing = { sku, fields: data.fields };
      renderCatalogEditor();
    } catch (err) {
      wrap.innerHTML = `<div class="sheet"><p class="guide-error" style="display:block;">${escapeHtml(err.message)}</p><button type="button" class="btn-secondary" data-cat-close>Cerrar <svg class="ico-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></div>`;
    }
  }

  // Disponible en el Sheet: SI, NO, PREORDEN (ABW lo surte en ~21 días) u
  // OCULTO (ya no existe en ABW; no sale en la tienda).
  const dispDe = (x) => { const u = String(x || "SI").toUpperCase(); return ["NO", "PREORDEN", "OCULTO"].includes(u) ? u : "SI"; };

  function renderCatalogEditor(msg) {
    const wrap = document.getElementById("catalog-editor");
    const f = catalogEditing.fields;
    const v = (k) => (f[k] ? String(f[k].value ?? "") : "");
    const has = (k) => Boolean(f[k]);
    const disp = dispDe(v("Disponible"));
    const usd = v("Precio USD");
    const priceInputs = ["Precio", "Precio Tarjeta"].filter((k) => has(k) && !f[k].formula);
    wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Editar producto">
      <div class="head">${v("Imagen") ? `<img src="${escapeHtml(catalogImgSrc(v("Imagen")))}" alt="" />` : ""}
        <div><h2>${escapeHtml(v("Nombre"))}</h2><small style="color:#5f5866;">${escapeHtml(v("Marca"))} · SKU ${escapeHtml(catalogEditing.sku)}</small></div></div>
      <div><span class="filters-label" style="font-size:13px;">¿Disponible en la tienda?</span>
        <div class="switch" id="cat-disp" data-value="${disp}">
          <button type="button" data-disp="SI" class="${disp === "SI" ? "on-si" : ""}">✅ Sí</button>
          <button type="button" data-disp="PREORDEN" class="${disp === "PREORDEN" ? "on-pre" : ""}">⏳ Preorden</button>
          <button type="button" data-disp="NO" class="${disp === "NO" ? "on-no" : ""}">⛔ No</button>
          <button type="button" data-disp="OCULTO" class="${disp === "OCULTO" ? "on-no" : ""}" title="Ya no existe: no sale en la tienda">🙈 Ocultar</button></div></div>
      ${has("Precio USD") ? `<input aria-label="Precio USD (costo en ABW)" type="number" step="0.01" min="0" data-cat-field="Precio USD" value="${escapeHtml(normalizeMoneyText(usd))}" />` : ""}
      <div class="calc" id="cat-calc">Precio en la tienda ahora: <b>${escapeHtml(v("Precio"))}</b> transferencia · <b>${escapeHtml(v("Precio Tarjeta"))}</b> tarjeta</div>
      ${priceInputs.map((k) => `<input aria-label="${escapeHtml(k)} (MXN)" type="number" step="1" min="0" data-cat-field="${escapeHtml(k)}" value="${escapeHtml(normalizeMoneyText(v(k)))}" />`).join("")}
      <div class="row" style="display:flex;flex-wrap:wrap;gap:8px;">
        ${CAT_TEXT_FIELDS.filter(([k]) => has(k)).map(([k, label]) => `<input aria-label="${escapeHtml(label)}" type="${k === "Peso" ? "number" : "text"}" ${k === "Peso" ? 'step="0.001" min="0"' : ""} data-cat-field="${escapeHtml(k)}" value="${escapeHtml(k === "Peso" ? normalizeMoneyText(v(k)) : v(k))}" style="flex:1 1 ${k === "Nombre" || k === "Imagen" ? "100%" : "140px"};" />`).join("")}
      </div>
      ${has("Descripcion") ? `<textarea aria-label="Descripción" rows="3" data-cat-field="Descripcion">${escapeHtml(v("Descripcion"))}</textarea>` : ""}
      <div class="guide-error" id="cat-error"></div>
      ${msg ? `<p style="color:#17803d;font-weight:700;margin:0;">${escapeHtml(msg)}</p>` : ""}
      <div class="filters-row">
        <button type="button" class="btn-primary" id="cat-save">Guardar cambios</button>
        <button type="button" class="btn-secondary" data-cat-close>Cerrar <svg class="ico-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
      </div></div>`;
    addVisibleLabels(wrap);
    updateCatalogEstimate();
  }

  function updateCatalogEstimate() {
    const el = document.getElementById("cat-calc");
    const inp = document.querySelector('#catalog-editor [data-cat-field="Precio USD"]');
    if (!el || !inp || !catalogEditing) return;
    const orig = parseFloat(normalizeMoneyText(catalogEditing.fields["Precio USD"].value)) || 0;
    const now = parseFloat(inp.value) || 0;
    if (Math.abs(now - orig) < 0.001 || !catalogEditing.fields.Precio || !catalogEditing.fields.Precio.formula) {
      el.innerHTML = `Precio en la tienda ahora: <b>${escapeHtml(catalogEditing.fields.Precio ? catalogEditing.fields.Precio.value : "")}</b> transferencia · <b>${escapeHtml(catalogEditing.fields["Precio Tarjeta"] ? catalogEditing.fields["Precio Tarjeta"].value : "")}</b> tarjeta`;
      return;
    }
    const est = estimatePrices(now);
    el.innerHTML = est
      ? `Con ese costo quedaría en ≈ <b>${formatPrice(est.precio)}</b> transferencia${est.tarjeta ? ` · <b>${formatPrice(est.tarjeta)}</b> tarjeta` : ""} <small>(se calcula en el Sheet al guardar)</small>`
      : "El precio en pesos se recalcula en el Sheet al guardar.";
  }

  async function saveCatalogEditor() {
    const wrap = document.getElementById("catalog-editor");
    const errEl = document.getElementById("cat-error");
    const f = catalogEditing.fields;
    const changes = {};
    wrap.querySelectorAll("[data-cat-field]").forEach((el) => {
      const k = el.dataset.catField;
      const before = f[k] ? String(f[k].value ?? "") : "";
      const after = el.value.trim();
      if (el.type === "number") {
        const a = after === "" ? null : Number(after);
        const b = before.trim() === "" ? null : Number(normalizeMoneyText(before));
        if (a !== b && !(a != null && b != null && Math.abs(a - b) < 0.0005)) changes[k] = after === "" ? "" : a;
      } else if (after !== before.trim()) changes[k] = after;
    });
    const disp = document.getElementById("cat-disp").dataset.value;
    if (disp !== dispDe(f.Disponible && f.Disponible.value)) changes.Disponible = disp;
    if (!Object.keys(changes).length) {
      errEl.textContent = "No cambiaste nada.";
      errEl.style.display = "block";
      return;
    }
    const btn = document.getElementById("cat-save");
    btn.disabled = true;
    btn.textContent = "Guardando…";
    try {
      const res = await fetch("/.netlify/functions/admin-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ sku: catalogEditing.sku, fields: changes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
      catalogEditing.fields = data.fields;
      const row = catalogRows.find((r) => r.sku === catalogEditing.sku);
      if (row) {
        const nv = (k) => (data.fields[k] ? String(data.fields[k].value ?? "") : "");
        row.nombre = nv("Nombre") || row.nombre;
        row.marca = nv("Marca");
        row.precio = parseFloat(normalizeMoneyText(nv("Precio"))) || row.precio;
        row.precioUSD = parseFloat(normalizeMoneyText(nv("Precio USD"))) || row.precioUSD;
        row.disponible = (nv("Disponible") || "SI").toUpperCase();
        row.imagen = nv("Imagen");
        row.presentacion = nv("Presentacion");
        const info = skuToInfo.get(row.sku);
        if (info) { info.costoUSD = row.precioUSD; info.precio = row.precio; }
      }
      renderCatalogList();
      renderCatalogEditor("✅ Guardado en tu Sheet. La tienda lo mostrará en unos 5 minutos.");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = "block";
      btn.disabled = false;
      btn.textContent = "Guardar cambios";
    }
  }

  function closeCatalogEditor() {
    const wrap = document.getElementById("catalog-editor");
    wrap.style.display = "none";
    wrap.innerHTML = "";
    catalogEditing = null;
  }

  /* ---------- Ajustes (pestaña Config) ---------- */
  let settingsData = [];

  async function loadSettings() {
    const listEl = document.getElementById("settings-list");
    const errEl = document.getElementById("settings-error");
    errEl.style.display = "none";
    listEl.innerHTML = `<p class="abw-intro">Cargando…</p>`;
    try {
      const res = await fetch("/.netlify/functions/admin-catalog?config=1", { headers: { "x-admin-key": adminKey } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron cargar los ajustes.");
      settingsData = data.config || [];
      renderSettings();
    } catch (err) {
      listEl.innerHTML = "";
      errEl.textContent = err.message;
      errEl.style.display = "block";
    }
  }

  function renderSettings(msg) {
    const listEl = document.getElementById("settings-list");
    listEl.innerHTML = settingsData.map((c, i) => `
      <label class="set-row"><span>${escapeHtml(c.key)}${c.formula ? ' <small style="color:#5f5866;font-weight:500;">(fórmula, cámbiala en el Sheet)</small>' : ""}${c.key === "Dólar que pagas a ABW" ? ' <small style="color:#5f5866;font-weight:500;">(solo para calcular tu ganancia; no cambia precios)</small>' : ""}</span>
        <input type="number" step="0.01" min="0" data-set-idx="${i}" value="${escapeHtml(normalizeMoneyText(c.value))}" ${c.formula ? "disabled" : ""} /></label>`).join("")
      + (msg ? `<p style="color:#17803d;font-weight:700;margin:0;">${escapeHtml(msg)}</p>` : "");
    document.getElementById("settings-save").style.display = settingsData.length ? "inline-flex" : "none";
  }

  async function saveSettings() {
    const errEl = document.getElementById("settings-error");
    errEl.style.display = "none";
    const changes = [];
    document.querySelectorAll("#settings-list [data-set-idx]").forEach((el) => {
      const c = settingsData[Number(el.dataset.setIdx)];
      if (!c || c.formula) return;
      const before = parseFloat(normalizeMoneyText(c.value));
      const after = parseFloat(el.value);
      if (el.value.trim() !== "" && !(Math.abs(after - before) < 0.00001)) changes.push({ key: c.key, value: after });
    });
    if (!changes.length) { errEl.textContent = "No cambiaste nada."; errEl.style.display = "block"; return; }
    const resumen = changes.map((c) => `• ${c.key}: ${c.value}`).join("\n");
    if (!window.confirm(`¿Guardar estos ajustes? Los precios de la tienda se recalculan solos.\n\n${resumen}`)) return;
    const btn = document.getElementById("settings-save");
    btn.disabled = true;
    try {
      const res = await fetch("/.netlify/functions/admin-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ config: changes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron guardar los ajustes.");
      settingsData = data.config || settingsData;
      renderSettings("✅ Guardado. La tienda mostrará los precios nuevos en unos 5 minutos.");
      loadCardSurchargePct();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = "block";
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- Papelera ---------- */
  let trashLoaded = false;
  let trashOrders = [];

  /* ---------- Revisión ABW ----------
     Claude sube por marca lo que cambió en ABW (admin-abw-revision); aquí
     Mae lo aplica al Sheet (admin-append-catalog-rows con "updates") o lo
     ignora. */
  let revisionData = { marcas: {} };
  let revisionTab = "";
  const REV_TIPOS = {
    sube: "💲 Subió de precio",
    baja: "💲 Bajó de precio",
    agotado: "⛔ Se agotó",
    disponible: "✅ Volvió a haber",
    no_existe: "❓ Ya no está en ABW (se oculta)",
    preorden: "⏳ Pasa a preorden (21 días)",
  };
  const revKind = (c) => (c.tipo === "precio" ? ((c.despues.usd || 0) > (c.antes.usd || 0) ? "sube" : "baja") : c.tipo);
  const revKey = (marca, c) => `${marca}|${c.sku}|${c.tipo}`;

  async function loadRevision() {
    const listEl = document.getElementById("revision-list");
    listEl.innerHTML = `<p class="abw-intro">Cargando…</p>`;
    try {
      const res = await fetch("/.netlify/functions/admin-abw-revision", { headers: { "x-admin-key": adminKey }, cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo cargar la revisión.");
      revisionData = data;
      renderRevision();
    } catch (err) {
      listEl.innerHTML = `<p class="guide-error" style="display:block;">${escapeHtml(err.message)}</p>`;
    }
  }

  function revisionChanges() {
    const out = [];
    Object.entries(revisionData.marcas || {}).forEach(([marca, m]) => (m.cambios || []).forEach((c) => out.push({ marca, c, kind: revKind(c) })));
    return out;
  }

  function updateRevisionBadge() {
    const n = revisionChanges().length;
    const b = document.getElementById("revision-badge");
    if (b) { b.textContent = n; b.style.display = n ? "" : "none"; }
  }

  function renderRevision() {
    const all = revisionChanges();
    const marcas = Object.entries(revisionData.marcas || {});
    const counts = {};
    all.forEach((x) => { counts[x.kind] = (counts[x.kind] || 0) + 1; });
    const last = revisionData.updatedAt ? formatFecha(revisionData.updatedAt) : "";
    document.getElementById("revision-summary").innerHTML = marcas.length
      ? `<p class="abw-intro" style="margin-top:0;">${marcas.length} marca${marcas.length === 1 ? "" : "s"} revisada${marcas.length === 1 ? "" : "s"}${last ? ` · última actualización ${escapeHtml(last)}` : ""} · <b>${all.length} cambio${all.length === 1 ? "" : "s"} por revisar</b></p>`
      : `<p class="abw-intro" style="margin-top:0;">Todavía no hay ninguna revisión. Pídele a Claude "revisa precios en ABW".</p>`;
    document.getElementById("revision-tabs").innerHTML = all.length
      ? [["", `Todos (${all.length})`], ...Object.entries(REV_TIPOS).filter(([k]) => counts[k]).map(([k, l]) => [k, `${l} (${counts[k]})`])]
          .map(([k, l]) => `<button type="button" class="tab${k === revisionTab ? " active" : ""}" aria-pressed="${k === revisionTab}" data-rev-tab="${k}">${l}</button>`).join("")
      : "";
    const shown = all.filter((x) => !revisionTab || x.kind === revisionTab);
    const usd = (v) => (v == null ? "—" : `US$${Number(v).toFixed(2)}`);
    const byBrand = new Map();
    shown.forEach((x) => byBrand.set(x.marca, [...(byBrand.get(x.marca) || []), x]));
    document.getElementById("revision-list").innerHTML = [...byBrand.entries()].map(([marca, rows]) => {
      const m = revisionData.marcas[marca] || {};
      return `<h3 class="rev-brand"><span>${escapeHtml(marca)}</span><small>revisada ${escapeHtml(formatFecha(m.fecha))} · ${m.revisados || 0} productos</small></h3>
        ${rows.map(({ c, kind }) => {
          const chg = c.tipo === "precio"
            ? `<span class="${kind === "sube" ? "rev-up" : "rev-down"}">${usd(c.antes.usd)} → <b>${usd(c.despues.usd)}</b></span>`
            : c.tipo === "disponible" ? `Disponible: ${escapeHtml(c.antes.disp || "NO")} → <b>SI</b>`
            : c.tipo === "preorden" ? `Disponible: ${escapeHtml(c.antes.disp || "SI")} → <b>PREORDEN</b>` : c.tipo === "no_existe" ? `Disponible: ${escapeHtml(c.antes.disp || "SI")} → <b>OCULTO</b>` : `Disponible: ${escapeHtml(c.antes.disp || "SI")} → <b>NO</b>`;
          return `<label class="rev-row"><input type="checkbox" checked data-rev-key="${escapeHtml(revKey(marca, c))}">
            <span class="what">${escapeHtml(c.nombre)}<small>${escapeHtml(c.presentacion || "")} · SKU ${escapeHtml(c.sku)} · ${REV_TIPOS[kind]}</small></span>
            <span class="chg">${chg}</span></label>`;
        }).join("")}`;
    }).join("") || (all.length ? "" : `<p class="abw-intro">🎉 No hay cambios pendientes.</p>`);
    document.getElementById("revision-actions").style.display = shown.length ? "" : "none";
    updateRevisionBadge();
  }

  function selectedRevision() {
    const keys = new Set([...document.querySelectorAll("#revision-list [data-rev-key]:checked")].map((i) => i.dataset.revKey));
    return revisionChanges().filter((x) => keys.has(revKey(x.marca, x.c)));
  }

  async function quitarRevision(sel) {
    const res = await fetch("/.netlify/functions/admin-abw-revision", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
      body: JSON.stringify({ quitar: sel.map((x) => ({ marca: x.marca, sku: x.c.sku, tipo: x.c.tipo })) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "No se pudo actualizar la revisión.");
  }

  async function applyRevision(ignore) {
    const sel = selectedRevision();
    if (!sel.length) { showToast("Selecciona al menos un cambio."); return; }
    if (!ignore && !window.confirm(`¿Aplicar ${sel.length} cambio${sel.length === 1 ? "" : "s"} a tu Sheet?`)) return;
    const btn = document.getElementById(ignore ? "revision-ignore" : "revision-apply");
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = ignore ? "Quitando…" : "Aplicando…";
    try {
      if (!ignore) {
        // Un renglón por SKU con todas sus celdas.
        const bySku = new Map();
        sel.forEach(({ c }) => {
          const f = bySku.get(c.sku) || {};
          if (c.tipo === "precio" && c.despues.usd != null) f["Precio USD"] = c.despues.usd;
          if (c.tipo === "agotado") f.Disponible = "NO";
          if (c.tipo === "no_existe") f.Disponible = "OCULTO";
          if (c.tipo === "disponible") f.Disponible = "SI";
          if (c.tipo === "preorden") f.Disponible = "PREORDEN";
          bySku.set(c.sku, f);
        });
        const updates = [...bySku.entries()].map(([sku, fields]) => ({ sku, fields }));
        let skipped = 0;
        for (let i = 0; i < updates.length; i += 1000) {
          const res = await fetch("/.netlify/functions/admin-append-catalog-rows", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
            body: JSON.stringify({ updates: updates.slice(i, i + 1000) }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || "No se pudo actualizar el Sheet.");
          skipped += (data.skipped || []).length;
        }
        showToast(`✅ ${updates.length - skipped} producto${updates.length - skipped === 1 ? "" : "s"} actualizado${updates.length - skipped === 1 ? "" : "s"} en el Sheet${skipped ? ` (${skipped} no se encontraron)` : ""}. La tienda se actualiza en unos minutos.`);
      }
      await quitarRevision(sel);
      if (ignore) showToast(`Se quitaron ${sel.length} cambio${sel.length === 1 ? "" : "s"} de la lista.`);
      await loadRevision();
    } catch (err) {
      showToast(`⚠️ ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  }

  document.getElementById("revision-tabs").addEventListener("click", (e) => {
    const t = e.target.closest("[data-rev-tab]");
    if (!t) return;
    revisionTab = t.dataset.revTab;
    renderRevision();
  });
  document.getElementById("revision-apply").addEventListener("click", () => applyRevision(false));
  document.getElementById("revision-ignore").addEventListener("click", () => applyRevision(true));

  /* ---------- Cupones (admin-coupons; ver lib/coupons.js) ---------- */
  let coupons = [];
  const couponDesc = (c) => `${c.sinMinimo ? `👯 Pedido compartido de Corea (sin mínimo${c.envioKg ? `, envío de Corea ${formatPrice(c.envioKg)}/kg` : ""})` + (c.valor ? " · " : "") : ""}${!c.valor && c.sinMinimo ? "" : c.tipo === "pct" ? `${c.valor}%${c.tope ? ` (máx. ${formatPrice(c.tope)})` : ""}` : formatPrice(c.valor)} · ${{ tienda: "Tienda", swm: "Dirección americana", ambos: "Tienda y dirección americana" }[c.aplica]}${c.minimo ? ` · mínimo ${formatPrice(c.minimo)}` : ""}${c.unaVez ? " · una vez por clienta" : ""}${c.usosMax ? ` · ${c.usosMax} usos en total` : ""}`;

  /* Temporizador: "desde"/"hasta" son "AAAA-MM-DD" o "AAAA-MM-DDTHH:MM" en
     hora de Ciudad Juárez (igual que lib/coupons.js). */
  function ahoraJuarez() {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Ciudad_Juarez", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  }
  const couponIni = (c) => (c.desde ? (c.desde.length === 10 ? `${c.desde}T00:00` : c.desde) : "");
  const couponFin = (c) => (c.hasta ? (c.hasta.length === 10 ? `${c.hasta}T23:59` : c.hasta) : "");
  function couponFecha(v) {
    const [d, t] = v.split("T");
    const [y, m, dd] = d.split("-").map(Number);
    const [hh, mi] = t.split(":").map(Number);
    const dia = new Date(Date.UTC(y, m - 1, dd, 12)).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
    const h12 = hh % 12 || 12;
    return `${dia}, ${h12}:${String(mi).padStart(2, "0")} ${hh < 12 ? "a.m." : "p.m."}`;
  }
  /* Minutos entre dos "AAAA-MM-DDTHH:MM" (misma zona). */
  const minsEntre = (a, b) => Math.round((Date.parse(`${b}:00Z`) - Date.parse(`${a}:00Z`)) / 60000);
  function enCuanto(min) {
    if (min < 60) return `${min} min`;
    if (min < 48 * 60) return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;
    return `${Math.round(min / 1440)} días`;
  }
  /* Etiqueta del temporizador y si ahorita está vigente por fechas. */
  function couponTimer(c) {
    const ahora = ahoraJuarez();
    const ini = couponIni(c), fin = couponFin(c);
    if (fin && ahora >= fin && !(c.hasta.length === 10 && ahora.slice(0, 10) <= c.hasta)) return { html: `<span class="badge" style="background:#eee;color:#666;">⌛ Venció el ${couponFecha(fin)}</span>`, vigente: false };
    if (ini && ahora < ini) return { html: `<span class="badge" style="background:#fff4d6;color:#8a5a00;">🕒 Se activa el ${couponFecha(ini)} (en ${enCuanto(minsEntre(ahora, ini))})</span>`, vigente: false };
    if (fin) return { html: `<span class="badge" style="background:#e7f6ec;color:#1e6b3a;">⏰ Se desactiva el ${couponFecha(fin)} (en ${enCuanto(minsEntre(ahora, fin))})</span>`, vigente: true };
    return { html: "", vigente: true };
  }

  // Los letreros del temporizador ("en 2 h 10 min") se actualizan solos.
  setInterval(() => {
    const v = document.getElementById("coupons-view");
    if (v && v.style.display !== "none" && coupons.length) renderCoupons();
  }, 60000);

  async function loadCoupons() {
    const list = document.getElementById("coupons-list");
    list.innerHTML = `<p class="abw-intro">Cargando…</p>`;
    try {
      const res = await fetch("/.netlify/functions/admin-coupons", { headers: { "x-admin-key": adminKey }, cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron cargar los cupones.");
      coupons = data.cupones || [];
      renderCoupons();
    } catch (err) {
      list.innerHTML = `<p class="guide-error" style="display:block;">${escapeHtml(err.message)}</p>`;
    }
  }

  function renderCoupons() {
    const fila = (c) => `<div class="cupon${c.activo ? "" : " pausado"}"><div class="cu-t"><b>${escapeHtml(c.code)}</b><span class="badge ${c.activo ? "status-paid" : ""}">${c.activo ? "Activo" : "Pausado"}</span></div>
          <div class="cu-d">${escapeHtml(couponDesc(c))}</div>
          <small>Usado ${c.usos || 0} ${c.usos === 1 ? "vez" : "veces"}${c.nota ? ` · ${escapeHtml(c.nota)}` : ""}</small>
          ${c.activo ? couponTimer(c).html : ""}
          <div class="cu-b"><button type="button" class="btn-secondary" data-coupon-edit="${escapeHtml(c.code)}">✏️ Editar</button>
          <button type="button" class="btn-secondary" data-coupon-toggle="${escapeHtml(c.code)}">${c.activo ? "Pausar" : "Activar"}</button>
          <button type="button" class="btn-danger" data-coupon-delete="${escapeHtml(c.code)}">Borrar</button></div></div>`;
    // Los de "Invita a una amiga" se crean solos (uno por clienta): van aparte para no tapar los tuyos.
    const esAmiga = (c) => /^AMIGA-/i.test(c.code || "");
    const mios = coupons.filter((c) => !esAmiga(c)), amigas = coupons.filter(esAmiga);
    const abierto = (document.querySelector("#coupons-list details") || {}).open;
    document.getElementById("coupons-list").innerHTML = coupons.length
      ? `${mios.map(fila).join("") || `<p class="abw-intro">No tienes cupones tuyos.</p>`}${amigas.length ? `<details class="mas-acc"${abierto ? " open" : ""}><summary>💕 Códigos de Invita a una amiga (${amigas.length})</summary><div style="display:grid;gap:10px;">${amigas.map(fila).join("")}</div></details>` : ""}`
      : `<p class="abw-intro">Todavía no hay cupones.</p>`;
  }

  function fillCouponForm(c) {
    const f = document.getElementById("coupon-form");
    f.closest("details").open = true;
    const set = (k, v) => { const el = f.querySelector(`[name="${k}"]`); if (el.type === "checkbox") el.checked = !!v; else el.value = v ?? ""; };
    ["code", "tipo", "valor", "tope", "aplica", "minimo", "usosMax", "nota", "envioKg"].forEach((k) => set(k, c[k] || (k === "tipo" ? "pct" : k === "aplica" ? "ambos" : "")));
    set("desde", couponIni(c));
    set("hasta", couponFin(c));
    set("unaVez", c.unaVez);
    set("sinMinimo", c.sinMinimo);
    f.querySelector('[name="code"]').readOnly = !!c.code;
    f.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function saveCouponFrom(form, extra = {}) {
    const fd = Object.fromEntries(new FormData(form).entries());
    const prev = coupons.find((c) => c.code === String(fd.code || "").trim().toUpperCase());
    const sinMinimo = form.querySelector('[name="sinMinimo"]').checked;
    // Un pedido compartido nuevo nace en pausa (Mae lo activa cuando abre la
    // dinámica), salvo que tenga hora para activarse solo.
    const cupon = { ...fd, unaVez: form.querySelector('[name="unaVez"]').checked, sinMinimo, activo: prev ? prev.activo : !sinMinimo || !!fd.desde, ...extra };
    const res = await fetch("/.netlify/functions/admin-coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
      body: JSON.stringify({ accion: "guardar", cupon }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
    return data.cupon;
  }

  document.getElementById("coupon-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const c = await saveCouponFrom(form);
      showToast(c.activo ? `🎟️ Cupón ${c.code} guardado.` : `🎟️ ${c.code} guardado en pausa. Tócale "Activar" cuando quieras abrirlo.`);
      form.reset();
      form.querySelector('[name="code"]').readOnly = false;
      await loadCoupons();
    } catch (err) {
      showToast(`⚠️ ${err.message}`);
    } finally {
      btn.disabled = false;
    }
  });
  document.getElementById("coupon-form-new").addEventListener("click", () => {
    const f = document.getElementById("coupon-form");
    f.reset();
    f.querySelector('[name="code"]').readOnly = false;
  });
  document.getElementById("coupons-list").addEventListener("click", async (e) => {
    const ed = e.target.closest("[data-coupon-edit]");
    const tg = e.target.closest("[data-coupon-toggle]");
    const del = e.target.closest("[data-coupon-delete]");
    const find = (code) => coupons.find((c) => c.code === code);
    try {
      if (ed) fillCouponForm(find(ed.dataset.couponEdit));
      if (tg) {
        const c = find(tg.dataset.couponToggle);
        const res = await fetch("/.netlify/functions/admin-coupons", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
          body: JSON.stringify({ accion: "guardar", cupon: { ...c, activo: !c.activo } }),
        });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "No se pudo guardar.");
        await loadCoupons();
      }
      if (del) {
        if (!window.confirm(`¿Borrar el cupón ${del.dataset.couponDelete}?`)) return;
        const res = await fetch("/.netlify/functions/admin-coupons", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
          body: JSON.stringify({ accion: "borrar", code: del.dataset.couponDelete }),
        });
        if (!res.ok) throw new Error("No se pudo borrar.");
        await loadCoupons();
      }
    } catch (err) {
      showToast(`⚠️ ${err.message}`);
    }
  });

  async function loadTrash() {
    const listEl = document.getElementById("trash-list");
    listEl.innerHTML = `<p class="abw-intro">Cargando…</p>`;
    try {
      const res = await fetch("/.netlify/functions/admin-trash", { headers: { "x-admin-key": adminKey } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo cargar la papelera.");
      trashOrders = data.orders || [];
      trashLoaded = true;
      renderTrash();
    } catch (err) {
      listEl.innerHTML = `<p class="guide-error" style="display:block;">${escapeHtml(err.message)}</p>`;
    }
  }

  function renderTrash() {
    const listEl = document.getElementById("trash-list");
    if (!trashOrders.length) {
      listEl.innerHTML = `<p class="abw-intro">🎉 La papelera está vacía.</p>`;
      return;
    }
    listEl.innerHTML = trashOrders.map((o) => {
      const until = o.deletedAt ? new Date(new Date(o.deletedAt).getTime() + 30 * 24 * 60 * 60 * 1000) : null;
      return `<div class="trash-row"><div class="who"><b>${escapeHtml((o.customer && o.customer.name) || "(sin nombre)")}</b> · ${formatPrice(o.grandTotal)}
        <small>#${orderNumber(o)} · ${escapeHtml(STATUS_LABELS[o.status] || o.status)} · pedido ${escapeHtml(formatFecha(o.createdAt))}</small>
        <small>Borrado ${escapeHtml(formatFecha(o.deletedAt))}${until ? ` · se elimina solo el ${until.toLocaleDateString("es-MX", { day: "numeric", month: "short" })}` : ""}</small></div>
        <button type="button" class="btn-primary" data-trash-restore="${escapeHtml(o.id)}">↩️ Restaurar</button>
        <button type="button" class="btn-danger" data-trash-purge="${escapeHtml(o.id)}">Borrar para siempre</button></div>`;
    }).join("");
  }

  async function restoreFromTrash(orderId) {
    try {
      const res = await fetch("/.netlify/functions/admin-trash", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ action: "restore", orderId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo restaurar.");
      trashOrders = trashOrders.filter((o) => o.id !== orderId);
      if (currentView === "papelera") renderTrash();
      showToast("↩️ Pedido restaurado.");
      fetchOrders();
    } catch (err) {
      showToast(`⚠️ ${err.message}`);
    }
  }

  async function purgeFromTrash(orderId) {
    if (!window.confirm("¿Borrar este pedido para siempre? Esto ya no se puede deshacer.")) return;
    try {
      const res = await fetch("/.netlify/functions/admin-trash", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ action: "purge", orderId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo borrar.");
      trashOrders = trashOrders.filter((o) => o.id !== orderId);
      renderTrash();
    } catch (err) {
      showToast(`⚠️ ${err.message}`);
    }
  }

  /* ---------- Avisos de pedidos nuevos ---------- */
  // Mientras el admin está abierto, cada 90 s revisa si entró un pedido
  // nuevo o se confirmó un pago (Mercado Pago) y avisa con un mensaje en
  // pantalla; si los activas en Más, también con sonido y notificación.
  const NOTIFY_KEY = "alpacca_admin_notify";
  const POLL_MS = 90 * 1000;
  let knownOrders = new Map(); // id -> status
  let pollTimer = null;
  let unseenCount = 0;
  let audioCtx = null;
  const baseTitle = document.title;
  let usaPendingCount = 0;
  let swmNewCount = 0;
  let psCount = 0;
  let pmCount = 0;
  // El número de "Por enviar" depende de los pedidos Y del casillero: se vuelve
  // a contar cada vez que llega cualquiera de los dos (antes se quedaba con el
  // primero y cambiaba al abrir la pantalla).
  function actualizarGloboPm() {
    if (!swmLoaded) return;
    pmCount = pmPorMandarN();
    const b = document.getElementById("pm-nav-badge");
    if (b) { b.textContent = pmCount ? String(pmCount) : ""; b.style.display = pmCount ? "inline-flex" : "none"; }
  }
  let swmLoaded = false;

  function notifyEnabled() {
    try { return localStorage.getItem(NOTIFY_KEY) === "1"; } catch (e) { return false; }
  }

  function rememberOrders(list) {
    knownOrders = new Map(list.map((o) => [o.id, o.status]));
  }

  function updateMoreBadge() {
    const n = (restockCount || 0) + (usaPendingCount || 0);
    const el = document.getElementById("more-badge");
    if (!el) return;
    el.textContent = n ? String(n) : "";
    el.style.display = n ? "inline-flex" : "none";
  }

  let toastTimer = null;
  function showToast(text, actionLabel, onAction) {
    const el = document.getElementById("toast");
    el.innerHTML = `<span>${escapeHtml(text)}</span>${actionLabel ? `<button type="button">${escapeHtml(actionLabel)}</button>` : ""}`;
    el.style.display = "flex";
    if (actionLabel) {
      el.querySelector("button").addEventListener("click", () => {
        el.style.display = "none";
        onAction();
      });
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = "none"; }, actionLabel ? 12000 : 4000);
  }

  function beep() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      [0, 0.18].forEach((t, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.frequency.value = i ? 1175 : 880;
        gain.gain.setValueAtTime(0.0001, audioCtx.currentTime + t);
        gain.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t + 0.16);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + t);
        osc.stop(audioCtx.currentTime + t + 0.18);
      });
    } catch (e) { /* sin sonido */ }
  }

  async function pollOrders() {
    if (!adminKey || !knownOrders.size) return;
    let list;
    try {
      const res = await fetch("/.netlify/functions/admin-orders", { headers: { "x-admin-key": adminKey } });
      if (!res.ok) return;
      list = (await res.json()).orders || [];
    } catch (e) {
      return;
    }
    const nuevos = list.filter((o) => !knownOrders.has(o.id));
    const pagados = list.filter((o) => o.status === "paid" && knownOrders.get(o.id) === "pending");
    const changed = list.length !== knownOrders.size || list.some((o) => knownOrders.get(o.id) !== o.status);
    rememberOrders(list);
    if (!changed) return;
    allOrders = list;
    actualizarGloboPm();
    // Solo se repinta solo lo que no tiene campos a medio escribir.
    refrescarInicio();
    if (currentView === "compras") renderAbw();
    if (currentView === "clientas") renderClients();
    if (!nuevos.length && !pagados.length) return;
    const msgs = [
      ...nuevos.map((o) => `🆕 Pedido nuevo de ${firstName(o) || "una clienta"} por ${formatPrice(o.grandTotal)}`),
      ...pagados.map((o) => `💰 ${firstName(o) || "Una clienta"} pagó ${formatPrice(o.grandTotal)}`),
    ];
    const text = msgs.length === 1 ? msgs[0] : `${msgs[0]} (+${msgs.length - 1} más)`;
    showToast(text, "Ver", () => {
      goToOrders(nuevos.some((o) => o.status === "pending") ? "pending" : "");
    });
    // En la pantalla de Pedidos no se repinta sola (podrías estar
    // escribiendo una guía): se repinta al tocar "Ver".
    if (document.hidden) {
      unseenCount += msgs.length;
      document.title = `(${unseenCount}) ${baseTitle}`;
    }
    if (notifyEnabled()) {
      beep();
      if ("Notification" in window && Notification.permission === "granted") {
        try { new Notification("Alpacca", { body: text, icon: "/favicon.ico", tag: "alpacca-admin" }); } catch (e) { /* sin notificación */ }
      }
    }
  }

  /* Comprobantes nuevos de Personal shopper, Dirección americana y Sephora
     Sale (los de la tienda ya los avisa pollOrders como pedido nuevo). Se
     consulta aparte, sin repintar pantallas donde Mae podría estar escribiendo. */
  let knownRev = null;
  async function pollComprobantes() {
    if (!adminKey) return;
    try {
      const [rs] = await Promise.all([
        fetch("/.netlify/functions/admin-swm", { headers: { "x-admin-key": adminKey } }),
        loadPvResumen(),
      ]);
      if (!rs.ok) return;
      const d = await rs.json();
      const enRev = (r) => r.pago && r.pago.status === "revision";
      const sw = [...(d.compras || []), ...(d.envios || []), ...(d.paquetes || [])].filter(enRev);
      const pv = PREVENTA_ACTIVA ? (pvApartadosLigeros || []).filter(pvPorRevisar) : [];
      const ahora = new Map([
        ...sw.map((r) => [`s:${r.id}:${r.pago.comprobanteAt || ""}`, `🔎 ${r.name || "Una clienta"} subió su comprobante (${r.folio || ""})`]),
        ...pv.map((a) => [`p:${a.id}:${(a.anticipo && a.anticipo.comprobanteAt) || ""}:${(a.resto && a.resto.comprobanteAt) || ""}`, `🔎 ${a.name || "Una clienta"} subió su comprobante del Sephora Sale (${a.folio})`]),
      ]);
      const primera = knownRev == null;
      const nuevos = primera ? [] : [...ahora.keys()].filter((k) => !knownRev.has(k));
      knownRev = new Set(ahora.keys());
      if (!nuevos.length) return;
      if (!["swm", "ps", "pm", "preventa"].includes(currentView)) { swmData = d; swmLoaded = true; }
      refrescarInicio();
      const msgs = nuevos.map((k) => ahora.get(k));
      const text = msgs.length === 1 ? msgs[0] : `${msgs[0]} (+${msgs.length - 1} más)`;
      const dest = nuevos.some((k) => k.startsWith("s:")) ? (sw.some((r) => (d.compras || []).includes(r)) ? "ps" : "swm") : "preventa";
      showToast(text, "Ver", () => showView(dest));
      if (document.hidden) { unseenCount += msgs.length; document.title = `(${unseenCount}) ${baseTitle}`; }
      if (notifyEnabled()) {
        beep();
        if ("Notification" in window && Notification.permission === "granted") {
          try { new Notification("Alpacca", { body: text, icon: "/favicon.ico", tag: "alpacca-admin-comprobante" }); } catch (e) { /* sin notificación */ }
        }
      }
    } catch (e) { /* se reintenta en la siguiente vuelta */ }
  }

  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(() => { pollOrders(); pollComprobantes(); }, POLL_MS);
    // Al entrar esos mismos datos ya se están bajando: la primera revisión espera un poco.
    setTimeout(() => { if (pollTimer) pollComprobantes(); }, 12000);
  }

  function stopPolling() {
    clearInterval(pollTimer);
    pollTimer = null;
  }

  function renderNotifyToggle() {
    const btn = document.getElementById("notify-toggle");
    const on = notifyEnabled();
    btn.classList.toggle("on", on);
    document.getElementById("notify-label").innerHTML = on
      ? "Avisos de pedidos nuevos: activados ✅<small>Toca para apagarlos en este dispositivo</small>"
      : "Avisos de pedidos nuevos<small>Sonido y notificación mientras el admin está abierto</small>";
  }

  async function toggleNotify() {
    if (notifyEnabled()) {
      try { localStorage.removeItem(NOTIFY_KEY); } catch (e) { /* nada */ }
      renderNotifyToggle();
      return;
    }
    if ("Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch (e) { /* nada */ }
    }
    try { localStorage.setItem(NOTIFY_KEY, "1"); } catch (e) { /* nada */ }
    beep();
    renderNotifyToggle();
    showToast("Avisos activados. Deja el admin abierto para recibirlos.");
  }

  /* Una sección a la vez: Pedidos, Inventario, Restock, Reseñas o
     Encargos USA. Antes cada panel se abría debajo de los pedidos (fuera
     de la pantalla en el celular) y parecía que el botón no hacía nada. */

  /* ====================================================================
     Shop with Mae: casillero de las clientas (paquetes, compras, envíos y
     pagos). Ver netlify/functions/admin-swm.js. La tarifa por peso es la
     misma que lib/swm-pricing.js y swm.js.
     ==================================================================== */
  const SWM_TARIFA = { 1: 250, 2: 350, 3: 450, 4: 450, 5: 550, 6: 900, 7: 900, 8: 1000, 9: 1000, 10: 1000, 11: 1000, 12: 1200, 13: 1200, 14: 1400, 15: 2000 };
  let swmData = { paquetes: [], compras: [], envios: [], almacenajeDias: 15 };
  let swmTab = "acciones";
  let swmSearch = "";
  let swmSinRegistroOpen = false;
  let swmNuevaCompraOpen = false;
  let swmConsolidarEmail = ""; // clienta con el formulario "Juntar en una caja" abierto
  let swmEnviarEmail = ""; // clienta con el formulario "Ya lo mandé: anotar guía" abierto
  const swmGuiaState = {}; // envioId -> { rates, selected }
  const swmCliOpen = new Set(); // clientas desplegadas (se conservan al recargar la lista)

  /* Agrupa tarjetas por clienta en un desplegable con su nombre, para que
     la lista no ocupe tanto. "items" pueden ser registros o [tipo, registro]. */
  function swmPorClienta(items, fn, scope) {
    const grupos = new Map();
    items.forEach((x) => {
      const r = Array.isArray(x) ? x[1] : x;
      const k = r.email || `sin:${r.id}`;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(x);
    });
    const buscando = !!swmSearch.trim();
    return [...grupos.entries()].map(([email, xs]) => {
      const r0 = Array.isArray(xs[0]) ? xs[0][1] : xs[0];
      const cas = r0.email && swmData.casilleros && swmData.casilleros[r0.email];
      const key = `${scope}|${email}`;
      const open = buscando || grupos.size === 1 || swmCliOpen.has(key);
      return `<details class="swm-cli" data-cli="${escapeHtml(key)}"${open ? " open" : ""}>
        <summary><span class="cli-n">${avatarHTML(r0.name || r0.email)}<b>${escapeHtml(r0.name || r0.email || "Sin dueña")}</b>${cas ? ` · ${escapeHtml(cas)}` : ""}</span><span class="swm-cli-n">${xs.length}</span></summary>
        <div class="swm-cli-body">${xs.map(fn).join("")}</div>
      </details>`;
    }).join("");
  }
  let swmEditCompraId = "";

  function swmCobrable(kg, alto, ancho, largo) {
    const vol = alto > 0 && ancho > 0 && largo > 0 ? (alto * ancho * largo) / 5000 : 0;
    const p = Math.max(kg || 0, vol);
    return p > 0 ? Math.ceil(p - 1e-9) : 0;
  }
  function swmCrucePeso(kg) {
    if (!kg) return 0;
    return kg <= 15 ? SWM_TARIFA[kg] : SWM_TARIFA[15] + (kg - 15) * 120;
  }
  const swmFecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "");
  const swmFechaHora = (iso) => (iso ? new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");
  /* Cuándo ella registró el paquete (el primer "registrado" del historial). */
  const swmSinGuia = (p) => Boolean(p.sinGuia) && !p.rastreo;
  const swmRegistradoAt = (p) => {
    if (p.guiaAt) return p.guiaAt; // lo registró sin guía: cuenta cuando la puso
    const h = (p.history || []).find((x) => x.status === "registrado");
    return (h && h.at) || p.createdAt || "";
  };
  const swmLocalInput = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };
  function swmVeredictoRegistro(regIso, llegoIso, cargo) {
    if (!regIso) return "";
    if (!llegoIso) return `Pon la fecha y hora a la que llegó para saber si lo registró a tiempo.`;
    const dif = new Date(regIso) - new Date(llegoIso);
    if (dif <= 0) return `✅ <b>A tiempo:</b> lo registró ${Math.max(1, Math.round(-dif / 36e5))} h antes de que llegara. No se cobra.`;
    const h = Math.round(dif / 36e5);
    const cuanto = h < 1 ? "menos de 1 hora" : h < 48 ? `${h} h` : `${Math.round(h / 24)} días`;
    return `⚠️ <b>Tarde:</b> lo registró ${cuanto} DESPUÉS de que llegó. Se cobran ${formatPrice(cargo || 80)}.`;
  }
  /* Lo registró con su número de pedido y no ha puesto la guía. */
  const swmVeredictoSinGuia = (p, cargo) => p.status === "registrado"
    ? (p.cargoRevisado ? `📝 <b>Todavía no pone la guía.</b> ${p.registroTardio ? "Se cobra" : "Decidiste no cobrar"} el cargo.` : `📝 <b>Todavía no pone la guía.</b> Si llega así, al marcarlo como llegado se cobran ${formatPrice(cargo)} solos.`)
    : `⚠️ <b>Llegó sin guía.</b> ${p.registroTardio ? `Se cobran ${formatPrice(p.cargoSinRegistro || cargo)}.` : "No se cobra cargo."}`;
  /* Registro a tiempo o tarde: hora de registro, hora de llegada y cobro de $80. */
  function swmRegistroTardioHTML(p) {
    if (!["registrado", "recibido"].includes(p.status) || p.envioId || p.origen === "compra") return "";
    const reg = swmRegistradoAt(p);
    const cargo = swmData.cargoSinRegistro || 80;
    const tarde = p.llegoDireccionAt && reg && new Date(reg) > new Date(p.llegoDireccionAt);
    const falta = swmSinGuia(p);
    return `<div data-swm-registro data-reg="${escapeHtml(reg)}" data-cargo="${cargo}"${falta ? " data-sin-guia" : ""} style="margin-top:8px;background:#f4f8ff;border-radius:10px;padding:8px 10px;">
      <div class="meta">📝 ${falta ? "Registró su pedido" : p.guiaAt ? "Puso la guía" : "Registró este paquete"}: <b>${escapeHtml(swmFechaHora(reg) || "—")}</b></div>
      <label>Llegó a la dirección americana (fecha y hora, según la paquetería)<input data-reg-llego type="datetime-local" value="${escapeHtml(swmLocalInput(p.llegoDireccionAt))}"></label>
      ${p.llegoAuto ? `<div class="meta" style="color:#2f6f4f;">🤖 La hora de llegada la detectó el sistema con la paquetería (revísala).${p.registroTardioAuto ? ` <b>El cargo de ${formatPrice(p.cargoSinRegistro || cargo)} se puso solo:</b> si está mal, quita la casilla y toca Guardar.` : ""}</div>` : ""}
      <div class="meta" data-reg-veredicto style="margin:6px 0;">${falta ? swmVeredictoSinGuia(p, cargo) : swmVeredictoRegistro(reg, p.llegoDireccionAt, cargo)}</div>
      <label style="display:block;"><input data-reg-cobrar type="checkbox" ${p.registroTardio || (!p.cargoRevisado && (tarde || falta)) ? "checked" : ""} style="width:auto;display:inline-block;margin:0 6px 0 0;vertical-align:middle;">Cobrar ${formatPrice(cargo)} ${falta ? "por llegar sin guía" : "por registrar la guía después de que llegó"} (se suma a su envío)</label>
      <div style="margin-top:8px;"><button type="button" class="btn-secondary" data-swm-reg-guardar style="padding:6px 12px;font-size:13px;">💾 Guardar</button>${p.registroTardio ? ` <span class="meta">✅ Ya tiene el cargo de ${formatPrice(p.cargoSinRegistro || cargo)}</span>` : ""}</div>
    </div>`;
  }
  const swmPorRevisar = () => [...swmData.compras.map((r) => ["compra", r]), ...swmData.envios.map((r) => ["envio", r]), ...swmData.paquetes.map((r) => ["paquete", r])]
    .filter(([k, r]) => r.pago && r.pago.status === "revision" && (k === "paquete" ? !r.crucePagado : r.status === "cotizado"));

  /* Lo que requiere que Mae haga algo. */
  /* Dirección americana = lo que la clienta compra por su cuenta.
     Personal shopper = lo que Mae compra por ella (compras y sus paquetes y
     envíos). Cada sección enseña solo lo suyo; al buscar se avisan entre sí. */
  const esPsPaquete = (p) => p.origen === "compra";
  function envioEsPs(e, d = swmData) {
    const ps = (e.paqueteIds || []).map((id) => d.paquetes.find((p) => p.id === id)).filter(Boolean);
    return ps.length > 0 && ps.every(esPsPaquete);
  }
  function swmSoloDA(d) {
    return { ...d, compras: [], paquetes: d.paquetes.filter((p) => !esPsPaquete(p)), envios: d.envios.filter((e) => !envioEsPs(e, d)) };
  }
  // Corre fn con swmData filtrado a solo Dirección americana.
  let swmDataFull = null; // mientras se dibuja Dirección americana, aquí queda todo
  function conSoloDA(fn) {
    const full = swmData;
    swmDataFull = full;
    swmData = swmSoloDA(full);
    try { return fn(); } finally { swmData = full; swmDataFull = null; }
  }
  function psPendientes() {
    const envs = swmData.envios.filter((e) => envioEsPs(e));
    return swmData.compras.filter((c) => (["solicitud", "pagado"].includes(c.status) && !psDifHecha(c)) || (c.pago && c.pago.status === "revision")).length
      + envs.filter((e) => ["solicitado", "pagado", "en_mexico"].includes(e.status) || (e.pago && e.pago.status === "revision")).length;
  }

  function swmPendientes() {
    return {
      cotizarCompra: swmData.compras.filter((c) => c.status === "solicitud"),
      comprar: swmData.compras.filter((c) => c.status === "pagado" && !psDifHecha(c)),
      cotizarEnvio: swmData.envios.filter((e) => e.status === "solicitado"),
      sinDuena: swmData.paquetes.filter((p) => p.status === "sin_dueña"),
      enviar: swmData.envios.filter((e) => e.status === "pagado" || e.status === "en_mexico"),
      pagos: swmPorRevisar(),
      // Servicios extra que pidió la clienta (revisión con fotos solo
      // cuando el paquete ya llegó).
      extras: swmData.paquetes.filter((p) => p.status === "recibido" && ((p.revision && p.revision.estado === "pedida") || (p.separar && p.separar.estado === "pedida"))),
      // La clienta ya corrigió lo que Mae le pidió: falta revisarlo.
      correcciones: swmData.paquetes.filter((p) => p.correccion && p.correccion.estado === "hecha"),
    };
  }

  async function loadSwm({ quiet = false } = {}) {
    const loading = document.getElementById("swm-loading");
    if (!quiet) loading.style.display = "block";
    try {
      const res = await pedirAdmin("/.netlify/functions/admin-swm");
      const data = await res.json();
      if (!res.ok) { if (!quiet) setStatus(data.error || "No se pudo cargar la dirección americana."); return; }
      swmData = data;
      swmLoaded = true;
      const pend = conSoloDA(swmPendientes);
      swmNewCount = pend.cotizarCompra.length + pend.comprar.length + pend.cotizarEnvio.length + pend.enviar.length + pend.pagos.length + pend.sinDuena.length + pend.extras.length + pend.correcciones.length;
      const badge = document.getElementById("swm-badge");
      badge.textContent = swmNewCount ? String(swmNewCount) : "";
      badge.style.display = swmNewCount ? "inline-flex" : "none";
      actualizarGloboPm();
      const psN = psPendientes();
      psCount = psN;
      const psBadge = document.getElementById("ps-nav-badge");
      if (psBadge) { psBadge.textContent = psN ? String(psN) : ""; psBadge.style.display = psN ? "inline-flex" : "none"; }
      const navBadge = document.getElementById("swm-nav-badge");
      navBadge.textContent = badge.textContent;
      navBadge.style.display = badge.style.display;
      updateMoreBadge();
      if (currentView === "swm" || currentView === "ps" || currentView === "pm") renderSwmAdmin();
      refrescarInicio();
    } catch (err) {
      if (!quiet) setStatus("No se pudo conectar con el servidor.");
    } finally {
      loading.style.display = "none";
    }
  }

  async function swmAct(body, btn) {
    if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = "Guardando..."; }
    try {
      const res = await fetch("/.netlify/functions/admin-swm", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
      showToast("Guardado ✅");
      await loadSwm({ quiet: true });
      return data;
    } catch (err) {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
      alert(err.message);
      return null;
    }
  }

  async function swmGuia(t) {
    const card = t.closest("[data-swm-id]");
    const id = card.dataset.swmId;
    const g = (k) => (card.querySelector(`[data-g="${k}"]`) || {}).value?.trim() || "";
    const errEl = card.querySelector("[data-guia-error]");
    const ratesEl = card.querySelector("[data-guia-rates]");
    const genBtn = card.querySelector("[data-guia-generar]");
    errEl.textContent = "";
    const kindKey = card.dataset.guiaKind === "orden" ? "orderId" : card.dataset.guiaKind === "apartado" ? "apartadoId" : "envioId";
    const rateEl = t.closest("[data-guia-rate]");
    if (rateEl) {
      swmGuiaState[id].selected = Number(rateEl.dataset.guiaRate);
      ratesEl.querySelectorAll("[data-guia-rate]").forEach((l) => l.classList.toggle("selected", l === rateEl));
      rateEl.querySelector("input").checked = true;
      genBtn.disabled = false;
      if (kindKey !== "envioId") { const nota = card.querySelector("[data-guia-tabla]"); if (nota) nota.innerHTML = pagoOrdenTexto(card, swmGuiaState[id].tabla, swmGuiaState[id].rates[swmGuiaState[id].selected]); }
      swmGuiaBoton(card, id);
      return;
    }
    const weight = parseFloat(g("peso"));
    if (!(weight > 0)) { errEl.textContent = "Escribe el peso de la caja."; return; }
    // Varias cajas en un solo paso: un peso por caja, la misma paquetería para todas.
    const nCajas = kindKey === "envioId" && !t.closest("[data-caja-extra]") ? (Number(g("cajas")) || 1) : 1;
    const pesos = [weight];
    for (let k = 2; k <= nCajas; k++) { const w = parseFloat(g(`peso${k}`)); if (!(w > 0)) { errEl.textContent = `Escribe el peso de la caja ${k}.`; return; } pesos.push(w); }
    if (!/^\d{5}$/.test(g("cp"))) { errEl.textContent = "Revisa el código postal."; return; }
    if (t.closest("[data-guia-cotizar]")) {
      genBtn.disabled = true; swmGuiaState[id] = null;
      // Se cotiza con lo que sea mayor: el peso de la báscula o el volumétrico
      // de las medidas (largo × ancho × alto / 5000), que es lo que cobra la paquetería.
      const dd = cajaDimsDe(card);
      const vol = dd ? Math.round((dd.largo * dd.ancho * dd.alto) / 5000 * 10) / 10 : 0;
      const cotizables = pesos.map((w) => Math.max(w, vol));
      ratesEl.textContent = nCajas > 1 ? `Cotizando ${nCajas} cajas en Envíos Perros y Skydropx...` : "Cotizando en Envíos Perros y Skydropx...";
      try {
        const cotiza = async (w) => {
          const res = await fetch("/.netlify/functions/admin-shipping-rates", {
            method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
            body: JSON.stringify({ [kindKey]: id, weight: w, dims: cajaDimsDe(card), destinationZipCode: g("cp"), destinationState: g("estado"), destinationCity: g("ciudad"), destinationNeighborhood: g("colonia") }),
          });
          const d = await res.json();
          if (!res.ok || !(d.rates || []).length) throw new Error(d.error || "No hay opciones de envío para esos datos.");
          return d;
        };
        let porCaja;
        try { porCaja = await Promise.all(cotizables.map(cotiza)); } catch (err) { ratesEl.textContent = ""; errEl.textContent = err.message; return; }
        // La misma paquetería y servicio en todas las cajas; el precio es la suma.
        const llave = (r) => [r.provider, r.carrier || r.carrierSlug || "", r.service || r.serviceCode || ""].join("|");
        const rates = porCaja[0].rates.map((r) => {
          const partes = porCaja.map((d) => d.rates.find((x) => llave(x) === llave(r)));
          if (partes.some((x) => !x)) return null;
          return nCajas > 1 ? { ...r, total: Math.round(partes.reduce((s2, x) => s2 + (Number(x.total) || 0), 0) * 100) / 100, partes } : { ...r, partes };
        }).filter(Boolean);
        if (!rates.length) { ratesEl.textContent = ""; errEl.textContent = "No hay una paquetería que sirva para todas las cajas."; return; }
        const tablas = porCaja.map((d) => (d.tabla != null ? Number(d.tabla) : null));
        const data = { rates, tabla: tablas.every((x) => x != null) ? tablas.reduce((a, b) => a + b, 0) : null };
        // Pedidos de la tienda: la tabla de envío nacional (cotizarEnvio en admin-pack-order.js),
        // para no trabajar en dos lugares: tabla − lo que ya pagó (+ consolidación).
        let cot = null;
        const nApart = (card.dataset.apartadoIds || "").split(",").filter(Boolean).length;
        const ordenIds = kindKey === "orderId" ? (card.dataset.orderIds || "").split(",").filter(Boolean) : [];
        if (ordenIds.length) {
          try {
            const rc = await fetch("/.netlify/functions/admin-pack-order", {
              method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
              body: JSON.stringify({ cotizarEnvio: { orderIds: ordenIds, apartados: nApart, kg: weight, alto: dd ? dd.alto : 0, ancho: dd ? dd.ancho : 0, largo: dd ? dd.largo : 0 } }),
            });
            const dc = await rc.json().catch(() => ({}));
            if (rc.ok && dc && dc.costo != null) cot = dc;
          } catch (err) { /* sin cobro automático: queda como antes */ }
        }
        if (cot) data.tabla = (Number(cot.costo) || 0) + (Number(cot.consolidacion) || 0);
        swmGuiaState[id] = { rates, selected: null, tabla: data.tabla, pesos, cotizables, cot, ordenIds };
        const kgTxt = (k) => (cotizables[k] > pesos[k] ? `${cotizables[k]} kg volumétricos, en báscula ${pesos[k]} kg,` : `${pesos[k]} kg`);
        const nota = card.querySelector("[data-guia-tabla]");
        if (kindKey !== "envioId") {
          if (nota) nota.innerHTML = pagoOrdenTexto(card, data.tabla, null);
        } else {
          const envPs = swmData.envios.find((x) => x.id === id);
          // La guía de otra caja no descuenta lo que ya pagó (eso ya se usó en la 1a caja).
          const deOtraCaja = !!t.closest("[data-caja-extra]");
          const enCompras = deOtraCaja ? 0 : psEnvioPagado(envPs ? envPs.paqueteIds : []);
          const yaPagado = deOtraCaja ? 0 : (Number((card.dataset.pmPagado)) || 0) + enCompras;
          const sugerido = data.tabla != null && yaPagado > 0 ? Math.max(0, Math.round(Number(data.tabla) - yaPagado)) : "";
        if (nota) nota.innerHTML = `${data.tabla != null ? `🧾 Envío según tu tabla (${nCajas > 1 ? `${nCajas} cajas: ${pesos.map((w, k) => kgTxt(k)).join(" + ")}` : kgTxt(0)} a CP ${escapeHtml(g("cp"))}): <b>${formatPrice(data.tabla)}</b>. La paquetería que elijas es lo que te cuesta a ti la guía.` : "⚠️ Su código postal no está en tu tabla (o pesa más de 30 kg): se le cobra lo que cueste la paquetería que elijas <b>+ $100</b>. Ella solo ve el total del envío, sin desglose."}
          <label style="display:inline-flex;align-items:center;gap:6px;margin-top:6px;font-weight:600;">💲 Cóbrale de envío <input data-g="cobrar" type="number" min="0" step="1" value="${sugerido}" placeholder="${data.tabla != null ? Math.round(data.tabla) : "tabla"}" style="width:110px;padding:6px 8px;"> <span style="font-weight:400;color:#6b6370;">(${yaPagado > 0 && data.tabla != null ? `tabla ${formatPrice(data.tabla)} − ${formatPrice(yaPagado)} que ya pagó${enCompras ? (yaPagado > enCompras ? " en sus pedidos y compras" : " en sus compras") : " en sus pedidos"}` : `vacío = ${data.tabla != null ? "lo de tu tabla" : "paquetería + $100"}`})</span></label>`;
        }
        if (vol && vol > Math.min(...pesos)) errEl.innerHTML = `<span style="color:#8a5a00;">⚠️ Por sus medidas, esta caja pesa ${vol} kg volumétricos (más que en la báscula): se cotizó con ${vol} kg, que es lo que cobra la paquetería.</span>`;
        const badge = { enviosperros: "📦 Envíos Perros", skydropx: "🛵 Skydropx" };
        ratesEl.innerHTML = zonaExtAviso(data.rates) + data.rates.map((r, i) => `<label class="rate-option" data-guia-rate="${i}"><input type="radio" name="guia-${escapeHtml(id)}"> ${i === 0 ? "🏆 " : ""}${escapeHtml(r.label || "")}${r.days ? " · " + escapeHtml(r.days) : ""}${zonaExtTag(r)} <span style="font-size:13px;color:#6b6370;">(${badge[r.provider] || r.provider})</span> <span class="price">${formatPrice(r.total)}${nCajas > 1 ? ` <span style="font-size:12px;font-weight:400;">(${nCajas} guías)</span>` : ""}</span></label>`).join("");
        // Ya marcada la de siempre: la Estafeta más barata (si no hay, la más barata de todas).
        let elegida = -1;
        data.rates.forEach((r, i) => { if (/estafeta/i.test(`${r.carrier || ""} ${r.carrierSlug || ""} ${r.label || ""}`) && (elegida < 0 || Number(r.total) < Number(data.rates[elegida].total))) elegida = i; });
        if (elegida < 0) elegida = data.rates.reduce((b, r, i) => (Number(r.total) < Number(data.rates[b].total) ? i : b), 0);
        const elEl = ratesEl.querySelector(`[data-guia-rate="${elegida}"]`);
        if (elEl) { swmGuiaState[id].selected = elegida; elEl.classList.add("selected"); elEl.querySelector("input").checked = true; genBtn.disabled = false; if (kindKey !== "envioId" && nota) nota.innerHTML = pagoOrdenTexto(card, data.tabla, data.rates[elegida]); swmGuiaBoton(card, id); }
      } catch (err) { ratesEl.textContent = ""; errEl.textContent = "No se pudo conectar con el servidor."; }
      return;
    }
    const st = swmGuiaState[id];
    if (!st || st.selected == null) { errEl.textContent = "Elige una paquetería primero."; return; }
    const envio = swmData.envios.find((x) => x.id === id);
    const pagado = envio && ["pagado", "en_mexico"].includes(envio.status);
    const solo = kindKey === "orderId" && !!t.closest("[data-guia-solo]");
    if (solo && st.rates[st.selected].provider !== "enviosperros") { errEl.textContent = "Para dejar la guía lista sin marcarlo enviado, elige una opción de Envíos Perros."; return; }
    if (t.closest("[data-guia-solo]") && !solo) { errEl.textContent = "La guía por adelantado es solo para pedidos de la tienda."; return; }
    if (solo ? !confirm("¿Hacer solo la guía? Se cobra ya en tu cuenta de Envíos Perros. El pedido NO se marca enviado: se queda en “Guía lista, falta empacar”.") : kindKey !== "envioId" ? !confirm("¿Generar la guía? Se cobra en tu cuenta de la paquetería y sus pedidos se marcan enviados juntos.") : !confirm(pagado ? "¿Generar la guía? Se cobra en tu cuenta de la paquetería y a la clienta le llega el aviso." : "¿Hacer la guía y cobrarle? La guía se paga en tu cuenta de la paquetería ya; a ella le llega lo que tiene que pagar y, en cuanto pague, su guía.")) return;
    const r = st.rates[st.selected];
    const destination = {
      name: g("nombre").slice(0, 30) || "Cliente", phone: g("telefono").replace(/[^0-9]/g, "").slice(-10),
      ...calleParaGuia(g("calle"), g("ext")), neighborhood: g("colonia").slice(0, 25), city: g("ciudad"), state: g("estado"),
      zipCode: g("cp"), references: g("referencias").slice(0, 25) || "Sin referencias",
    };
    if (g("int")) destination.interiorNumber = g("int");
    genBtn.disabled = true; const label = genBtn.textContent; genBtn.textContent = "Generando guía...";
    const pesosCajas = st.pesos || [weight];
    // ¿Quedan piezas sin caja después de estas guías? Entonces sus pedidos se quedan en "Por enviar".
    const envActual = kindKey === "envioId" ? swmData.envios.find((x) => x.id === id) : null;
    const esExtra = !!t.closest("[data-caja-extra]");
    const nCajasGuia = esExtra ? (envActual && envActual.guia ? 2 + (envActual.guiasExtra || []).length : 1) : pesosCajas.length;
    const faltanPzs = kindKey === "envioId" ? packFaltanTras(id, nCajasGuia) : 0;
    if (faltanPzs && !confirm(`Todavía quedan ${faltanPzs} pieza${faltanPzs === 1 ? "" : "s"} sin caja.\n\nSus pedidos se quedan en “Por enviar” (aunque pague) hasta que hagas la guía de la caja que falta con “No cupo todo: hacer guía de otra caja”.\n\n¿Hacer esta guía?`)) { genBtn.disabled = false; genBtn.textContent = label; return; }
    if (kindKey === "envioId" && pesosCajas.length > 1 && !t.closest("[data-caja-extra]")) {
      // Varias cajas: la 1a lleva el cobro de todas; las demás se agregan al mismo envío.
      const partes = r.partes || [r];
      const aMano = g("cobrar");
      const cobroTotal = aMano !== "" ? Number(aMano) : st.tabla != null ? st.tabla : Math.ceil(r.total) + 100;
      // Guías que ese envío ya tiene (la 1a + las de otras cajas). Si una guía
      // tarda más de 30 s el navegador ve un error aunque sí se hizo: antes de
      // darla por fallida se revisa el envío, y al volver a tocar el botón se
      // sigue con las cajas que faltan (no se repite ninguna).
      const guiasDelEnvio = () => { const e = swmData.envios.find((x) => x.id === id); return e && e.guia ? [e.guia, ...(e.guiasExtra || []).map((x) => x.guia)] : []; };
      const llamar = async (k, extra) => {
        const p = partes[k] || partes[partes.length - 1];
        let res = null, d = {};
        try {
          res = await fetch("/.netlify/functions/admin-generate-guide", {
            method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
            body: JSON.stringify({ envioId: id, cajaExtra: extra, faltanPiezas: faltanPzs > 0, weight: pesosCajas[k], kgTotal: pesosCajas.reduce((a, b) => a + b, 0), dims: cajaDimsDe(card), total: p.total, cobrarEnvio: extra ? 0 : cobroTotal, premioLealtad: !!(card.querySelector("[data-g-lealtad]") || {}).checked, provider: p.provider, courier: p.carrier, service: p.service, quotationId: p.quotationId, rateId: p.rateId, carrierSlug: p.carrierSlug, serviceCode: p.serviceCode, destination }),
          });
          d = await res.json().catch(() => ({}));
        } catch (err) { res = null; }
        if (res && res.ok && !d.error) return d;
        if (!res || res.status >= 500) {
          // Se tardó: puede que sí se haya hecho. Se revisa el envío.
          await loadSwm({ quiet: true });
          const ya = guiasDelEnvio();
          if (ya.length > k) return { guia: ya[k], envio: swmData.envios.find((x) => x.id === id) };
        }
        throw new Error(`La caja ${k + 1}: ${d.error || "no se pudo generar la guía (la paquetería tardó demasiado). Vuelve a tocar el botón para seguir con las que faltan."}`);
      };
      const previas = guiasDelEnvio();
      const hechas = [...previas]; let primera = previas.length ? { envio: swmData.envios.find((x) => x.id === id) } : null;
      if (previas.length >= pesosCajas.length) { errEl.textContent = `Este envío ya tiene ${previas.length} guía(s): ${previas.join(", ")}.`; genBtn.disabled = false; genBtn.textContent = label; return; }
      try {
        for (let k = previas.length; k < pesosCajas.length; k++) {
          genBtn.textContent = `Generando guía de la caja ${k + 1} de ${pesosCajas.length}...`;
          const d = await llamar(k, k > 0);
          if (!k) primera = d;
          hechas.push(k ? d.guia : (d.envio && d.envio.guia) || d.guia);
        }
        showToast(`✅ ${hechas.length} guías listas (${hechas.join(", ")}) y cobro enviado (${formatPrice(cobroTotal + (Number((card.querySelector("[data-cobro-base]") || {}).dataset?.cobroBase) || 0))}). Cuando pague, le llegan sus guías.`);
        if (card.dataset.pmKey) pmTerminar(card, primera);
      } catch (err) {
        if (hechas.length) alert(`Ya quedaron ${hechas.length} guía(s): ${hechas.join(", ")}.\n${err.message}\nHaz la que falta con “No cupo todo: hacer guía de otra caja” en su envío.`);
        else { errEl.textContent = err.message; genBtn.disabled = false; genBtn.textContent = label; return; }
        if (card.dataset.pmKey && primera) pmTerminar(card, primera);
      }
      await loadSwm({ quiet: true });
      return;
    }
    try {
      // Caja de pedidos con cobro pendiente: se pone el cobro (sin avisar; el aviso de pago
      // lo manda la guía) y la guía se queda guardada hasta que Mae apruebe el pago.
      if (kindKey === "orderId" && st.cot && (st.ordenIds || []).length) {
        const monto = Math.ceil(Math.max(0, Number(g("cobrar")) || 0));
        const dc = st.cot;
        const rc = await fetch("/.netlify/functions/admin-pack-order", {
          method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
          body: JSON.stringify({ cobrarEnvio: { orderIds: st.ordenIds, monto, kg: weight, alto: (cajaDimsDe(card) || {}).alto || 0, ancho: (cajaDimsDe(card) || {}).ancho || 0, largo: (cajaDimsDe(card) || {}).largo || 0, desglose: dc, avisar: solo } }),
        });
        const dj = await rc.json().catch(() => ({}));
        if (!rc.ok && !/ya está puesto/i.test(dj.error || "")) throw new Error(dj.error || "No se pudo poner el cobro de envío.");
        (dj.orders || []).forEach((u) => { const k = allOrders.findIndex((x) => x.id === u.id); if (k >= 0) allOrders[k] = u; });
      }
      const res = await fetch("/.netlify/functions/admin-generate-guide", {
        method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ [kindKey]: id, ...(solo ? { soloGuia: true, avisar: !!(card.querySelector("[data-guia-solo-avisar]") || {}).checked } : {}), cajaExtra: kindKey === "envioId" && !!t.closest("[data-caja-extra]"), faltanPiezas: faltanPzs > 0, apartadoIds: kindKey === "envioId" ? [] : (card.dataset.apartadoIds || "").split(",").filter(Boolean), weight, kgTotal: weight, dims: cajaDimsDe(card), total: r.total, cobrarEnvio: kindKey === "orderId" ? null : g("cobrar") !== "" ? Number(g("cobrar")) : null, premioLealtad: !!(card.querySelector("[data-g-lealtad]") || {}).checked, provider: r.provider, courier: r.carrier, service: r.service, quotationId: r.quotationId, rateId: r.rateId, carrierSlug: r.carrierSlug, serviceCode: r.serviceCode, destination }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo generar la guía.");
      if (data.soloGuia) {
        showToast(`🧾 Guía ${data.guia} lista. Está en “Guía lista, falta empacar”.${data.avisado ? " Ya se le avisó." : ""}`);
        pmCaja = null; pmDesmarcados.clear();
        await fetchOrders(); await loadSwm({ quiet: true });
        return;
      }
      if (data.error) alert(data.error);
      else if (data.guiaPendiente) alert("La guía sí se hizo, pero Skydropx todavía no da el número. En un minuto toca \"🔄 Buscar número de guía\" en su envío/pedido. Todavía no le avisé a la clienta.");
      else if (kindKey !== "envioId" && data.guiaRetenida) showToast(`✅ Guía ${data.order.trackingNumber} generada. Falta pagar ${formatPrice(data.debe)} de envío: le llegó el aviso de pago y su guía le llega cuando apruebes el pago.`);
      else if (kindKey !== "envioId") showToast(`✅ Guía ${(data.order || data).trackingNumber} generada: todo marcado enviado`);
      else if (data.cajaExtra && data.aparte) showToast(`✅ Guía de la otra caja lista: ${data.guia}. Le llegó un cobro aparte de ${formatPrice(data.cobro)} (${(data.envioCobro && data.envioCobro.folio) || "envío nuevo"}); cuando lo pague, sale esta caja.`);
      else if (data.cajaExtra) showToast(`✅ Guía de la otra caja lista: ${data.guia}${data.cobro ? `. Se le sumó ${formatPrice(data.cobro)} a su cobro (total ${formatPrice(data.envio.cotizacion.total)})` : ""}.`);
      else showToast(data.guiaAnticipada ? `✅ Guía ${data.envio.guia} lista y cobro enviado (${formatPrice(data.envio.cotizacion.total)}). Cuando pague, le llega su guía sola.` : `✅ Guía ${data.envio.guia} generada y aviso enviado`);
      if (card.dataset.pmKey && !data.error) pmTerminar(card, data);
      if (kindKey !== "envioId") { if (kindKey === "orderId") await fetchOrders(); if ((card.dataset.apartadoIds || kindKey === "apartadoId")) await loadPreventaAdmin({ quiet: true }); }
      await loadSwm({ quiet: true });
    } catch (err) {
      errEl.textContent = err.message; genBtn.disabled = false; genBtn.textContent = label;
    }
  }

  /* Lo sugerido de un envío, con los servicios extra (revisión con fotos,
     separar) leídos de sus paquetes ahora mismo: el servidor los vuelve a
     sumar al cotizar, aunque se hayan agregado después de crear el envío. */
  /* Envío nacional que ya pagó dentro de sus compras de Personal shopper
     (renglones "Envío nacional…" o "Diferencia de envío…" de la cotización)
     de los paquetes que van en esta caja. No cuenta el envío de la tienda en
     EE.UU. (renglón marcado envio:true). Cada compra se cuenta una vez. */
  function psEnvioPagado(paqueteIds) {
    const ids = paqueteIds || [];
    const compras = swmData.compras.filter((c) => c.status !== "cancelado" && c.pago && c.pago.status === "pagado"
      && ids.some((pid) => (c.paqueteIds || []).includes(pid) || (swmData.paquetes.find((p) => p.id === pid) || {}).compraId === c.id));
    return compras.reduce((t, c) => t + ((c.cotizacion && c.cotizacion.items) || [])
      .filter((it) => !it.envio && /env[ií]o/i.test(it.nombre || "") && !/env[ií]o de la tienda/i.test(it.nombre || ""))
      .reduce((u, it) => u + (Number(it.precio) || 0) * (Number(it.cantidad) || 1), 0), 0);
  }

  function swmSugerido(e) {
    const s = { ...((e && e.sugerido) || {}) };
    const paqs = ((e && e.paqueteIds) || []).map((id) => swmData.paquetes.find((p) => p.id === id)).filter(Boolean);
    if (paqs.length) s.extras = paqs.reduce((t, p) => t + (p.cargos || []).reduce((u, c) => u + (Number(c.monto) || 0), 0), 0);
    return s;
  }

  function swmMatches(r, q) {
    if (typeof q !== "string") q = swmSearch.trim();
    if (!q) return true;
    const cas = r.email && swmData.casilleros ? swmData.casilleros[r.email] : "";
    const d = r.direccion || {};
    // Un envío también se encuentra por el rastreo original o folio de sus paquetes.
    const suyos = (r.paqueteIds || []).map((id) => swmData.paquetes.find((x) => x.id === id)).filter(Boolean);
    return buscaEnTodo([...suyos.flatMap((x) => [x.folio, x.rastreo, x.tienda]), r.folio, r.name, r.email, r.phone, r.tienda, r.paqueteria, r.rastreo, r.guia, r.contenido, r.contenidoCaja, r.links, cas, r.etiqueta, r.ordenTienda, r.pedidoTienda, ...(r.guiasUSA || []),
      d.nombre, d.telefono, d.calle, d.colonia, d.ciudad, d.estado, d.cp, d.referencias], q);
  }

  /* ---------- 📦 Por enviar: todo lo de cada clienta junto, sin importar
     de dónde venga (pedidos de la tienda o de Corea, paquetes de su
     casillero, compras de Personal shopper). Dice qué ya se puede mandar,
     qué todavía falta y deja armar UNA caja con lo que esté listo.
     Comparte el panel de Dirección americana (swm-panel) para usar sus
     mismos botones de guía y cobro. ---------- */
  let pmFiltro = "listas";
  let pmCaja = null; // { key, nombre, tel, orderIds, paqueteIds, kg, kgOrdenes, pagado, paso: "dir" | "guia", envioId, orderId }
  let pmAviso = null; // { nombre, tel, html, texto }
  const pmDesmarcados = new Set(); // cosas listas que Mae sacó de la caja
  const pmAbiertos = new Set(); // filas con su lista de productos desplegada ahí mismo

  const pmEmail = (x) => String(x || "").trim().toLowerCase();
  const pmTel = (x) => String(x || "").replace(/\D/g, "").slice(-10);

  function pmGrupos({ porDireccion = true } = {}) {
    const D = swmLoaded ? swmData : { paquetes: [], compras: [], envios: [], casilleros: {} };
    const entradas = [];
    const E = (x) => { entradas.push(x); };
    const kgOrden = (o) => { try { return orderPiecesAndWeight(o).weightKg || 0; } catch (err) { return 0; } };
    const folioEnvio = (id) => { const e = D.envios.find((x) => x.id === id); return e ? e.folio : ""; };
    // Cuándo lo pidió: si el paquete es de una compra de Mae, la fecha de esa compra.
    const fechaPaq = (p) => (p && p.origen === "compra" && (D.compras.find((c) => c.id === p.compraId || (c.paqueteIds || []).includes(p.id)) || {}).createdAt) || (p && p.createdAt) || "";
    const fechaEnvio = (e) => (e.paqueteIds || []).map((id) => fechaPaq(D.paquetes.find((p) => p.id === id))).filter(Boolean).sort()[0] || e.createdAt;

    allOrders.forEach((o) => {
      if (o.status === "cancelled" || o.status === "failed") return;
      const c = o.customer || {};
      const piezas = (o.items || []).reduce((t, it) => t + (it.qty || 0), 0);
      const base = {
        tipo: "pedido", id: o.id, o, email: pmEmail(o.customerEmail), tel: pmTel(c.phone), nombre: c.name || "", kg: kgOrden(o), fecha: o.createdAt,
        titulo: `🧾 Pedido #${orderNumber(o)}`,
        detalle: `${piezas} pieza${piezas === 1 ? "" : "s"} · ${(o.items || []).slice(0, 2).map((it) => it.nombre).join(", ")}${(o.items || []).length > 2 ? "…" : ""}${o.extras && o.extras.embalaje ? " · 📦 EMBALAJE EXTRA" : ""}${o.extras && o.extras.seguro ? " · 🛡️ CON SEGURO: guía A MANO, no desde aquí" : ""}`,
        // En la tarjeta: solo las piezas (los productos se ven con "Ver productos") y lo que no se puede olvidar, aparte.
        corto: `${piezas} pieza${piezas === 1 ? "" : "s"}`,
        avisos: [o.extras && o.extras.embalaje ? "📦 EMBALAJE EXTRA" : "", o.extras && o.extras.seguro ? "🛡️ CON SEGURO: guía A MANO, no desde aquí" : ""].filter(Boolean),
        go: { go: pedidoTipo(o) === "corea" ? "corea" : "pedidos", q: `#${orderNumber(o)}` },
      };
      if (o.status === "pending") return E({ ...base, estado: "falta", nota: `💳 falta su pago (${formatPrice(o.grandTotal)})` });
      const b = orderBucket(o);
      if (!b || b === "enviado" || b === "entregado") return;
      if (b === "por_abw") return E({ ...base, estado: "falta", nota: "🇰🇷 hay que pedirlo a Corea" });
      if (b === "esperando_abw") return E({ ...base, estado: "falta", nota: "🇰🇷 viene de Corea" });
      if (isEntregaPersonal(o)) return E({ ...base, estado: "personal", nota: "📍 se lo entregas en persona (Juárez)" });
      if (o.cajaEnvioId) return E({ ...base, estado: "proceso", nota: (D.envios.find((x) => x.id === o.cajaEnvioId) || {}).faltaCaja ? `⚠️ falta hacer la guía de la otra caja del envío ${folioEnvio(o.cajaEnvioId)} (ábrelo y toca “No cupo todo”)` : `📦 ya va en la caja del envío ${folioEnvio(o.cajaEnvioId)}` });
      if (b === "guia_lista") return E({ ...base, estado: "guia", nota: "" });
      if (b === "guardado") return E({ ...base, estado: "guardado", nota: o.enEspera && o.enEspera.nota ? `🧺 ${o.enEspera.nota}` : "🧺 pidió que no se lo mandes todavía" });
      E({ ...base, estado: "listo" });
    });

    D.paquetes.forEach((p) => {
      if (!p.email || ["sin_dueña", "cancelado", "enviado", "entregado", "en_envio"].includes(p.status)) return;
      const ps = p.origen === "compra";
      const base = {
        tipo: "paquete", id: p.id, p, email: pmEmail(p.email), tel: pmTel(p.phone), nombre: p.name || "", kg: Number(p.cobrable) || Number(p.kg) || 0,
        // De una compra de Mae: la fecha en que la clienta hizo esa compra.
        fecha: fechaPaq(p),
        titulo: `${ps ? "🛍️" : "🇺🇸"} Paquete ${p.folio}`,
        detalle: [p.tienda, ps ? "compra de Mae" : "", !ps && p.rastreo ? `rastreo ${p.rastreo}` : !ps && p.pedidoTienda ? `pedido ${p.pedidoTienda}, sin guía` : ""].filter(Boolean).join(" · "),
        go: { go: ps ? "ps" : "swm", q: p.folio },
      };
      if (p.status === "registrado") return E({ ...base, estado: "falta", nota: swmSinGuia(p) ? "📝 falta que ponga la guía" : "🇺🇸 viene en camino a la dirección americana" });
      if (p.datosPendientes) return E({ ...base, estado: "falta", nota: "✏️ falta que diga qué trae" });
      if ((p.correccion && p.correccion.estado === "pedida") || (p.separar && p.separar.estado === "pedida")) return E({ ...base, estado: "falta", nota: "✏️ tiene una corrección o separación pendiente" });
      if (!p.enMexicoAt) return E({ ...base, estado: "falta", nota: "🇺🇸 ya llegó a EE.UU.; falta cruzarlo a México" });
      E({ ...base, estado: "listo" });
    });

    D.compras.forEach((c) => {
      if (!c.email || ["comprado", "cancelado"].includes(c.status) || psDifHecha(c)) return;
      const nota = c.status === "solicitud" ? "🆕 hay que cotizarle" : c.status === "cotizado" ? `💳 falta su pago (${formatPrice(c.cotizacion ? c.cotizacion.total : 0)})` : "🛒 ya pagó: hay que comprarlo";
      E({ tipo: "compra", id: c.id, c, fecha: c.createdAt, email: pmEmail(c.email), tel: pmTel(c.phone), nombre: c.name || "", titulo: `🛍️ Compra ${c.folio}`, detalle: c.tienda || "compra por ella", estado: "falta", nota, go: { go: "ps", q: c.folio } });
    });

    D.envios.forEach((e) => {
      if (!e.email || ["enviado", "entregado", "cancelado"].includes(e.status)) return;
      const nota = e.guia && e.status !== "pagado" ? "guía lista, esperando su pago" : { solicitado: "hay que cotizarle", cotizado: "esperando su pago", pagado: "ya pagó: falta hacerle su guía", en_mexico: "ya pagó: falta hacerle su guía" }[e.status] || e.status;
      // Envío que ella pidió, todavía sin cobrar ni guía, con TODOS sus
      // paquetes ya en México: se puede juntar en la misma caja con sus
      // pedidos de la tienda (se le cotiza todo junto).
      const paqs = (e.paqueteIds || []).map((id) => D.paquetes.find((p) => p.id === id));
      const pagoEnCurso = e.pago && ["pagado", "revision"].includes(e.pago.status);
      if (["solicitado", "cotizado"].includes(e.status) && !e.guia && !pagoEnCurso && paqs.length && paqs.every((p) => p && p.enMexicoAt)) {
        const kgE = paqs.reduce((t, p) => t + (Number(p.cobrable) || Number(p.kg) || 0), 0);
        return E({ tipo: "envio", id: e.id, e, fecha: fechaEnvio(e), email: pmEmail(e.email), tel: pmTel(e.phone), nombre: e.name || "", kg: kgE, titulo: `📦 Envío ${e.folio}`,
          detalle: `su caja de la dirección americana · ${paqs.map((p) => p.folio).join(", ")}`, estado: "listo",
          nota: `🇲🇽 sus paquetes ya están en México (${e.status === "cotizado" ? "ya cotizado; se vuelve a cotizar con lo que agregues" : "falta cotizarle"})`, go: { go: envioEsPs(e, D) ? "ps" : "swm", q: e.folio } });
      }
      E({ tipo: "envio", id: e.id, e, fecha: fechaEnvio(e), email: pmEmail(e.email), tel: pmTel(e.phone), nombre: e.name || "", titulo: `📦 Envío ${e.folio}`, detalle: "su caja a México", estado: "proceso", nota, go: { go: envioEsPs(e, D) ? "ps" : "swm", q: e.folio } });
    });

    // Sephora Sale (preventa): sus apartados también cuentan como cosas por mandar.
    ((PREVENTA_ACTIVA && pvData && pvData.apartados) || []).forEach((a) => {
      if (!a.cuenta || ["cancelado", "enviado", "entregado"].includes(a.status)) return;
      const piezas = (a.items || []).reduce((t, it) => t + (it.qty || 0), 0);
      const base = {
        tipo: "apartado", id: a.id, a, fecha: a.createdAt, email: pmEmail(a.email), tel: pmTel(a.phone || (a.direccion && a.direccion.telefono)), nombre: a.name || (a.direccion && a.direccion.nombre) || "",
        kg: Number(a.pesoCobrableKg) || Number(a.pesoKg) || 0,
        titulo: `🛍️ Sephora Sale ${a.folio}`,
        detalle: `${piezas} pieza${piezas === 1 ? "" : "s"} · ${(a.items || []).slice(0, 2).map((it) => it.nombre).join(", ")}${(a.items || []).length > 2 ? "…" : ""}`,
        go: { go: "preventa", q: a.folio, first: a.id },
      };
      if (a.status === "nuevo") return E({ ...base, estado: "falta", nota: "💳 falta que pague su anticipo" });
      if (a.status === "apartado") return E({ ...base, estado: "falta", nota: "🛍️ apartado: esperando a que llegue la mercancía" });
      if (a.status === "llego") return E({ ...base, estado: "falta", nota: `📦 ya llegó: falta que pague ${formatPrice(a.resto ? a.resto.monto : 0)}` });
      if (a.entrega === "personal") return E({ ...base, estado: "personal", nota: "📍 se lo entregas en persona (Juárez)" });
      if (a.cajaEnvioId) { const ea = D.envios.find((x) => x.id === a.cajaEnvioId) || {}; return E({ ...base, estado: "proceso", nota: ea.faltaCaja ? `⚠️ falta hacer la guía de la otra caja del envío ${ea.folio || ""} (ábrelo y toca “No cupo todo”)` : `📦 ya va en la caja del envío ${ea.folio || ""}` }); }
      E({ ...base, estado: "listo" });
    });

    // Una misma clienta puede venir con correo en unas cosas y solo teléfono en otras.
    const padre = new Map();
    const raiz = (k) => { while (padre.get(k) !== k) { padre.set(k, padre.get(padre.get(k))); k = padre.get(k); } return k; };
    entradas.forEach((x) => {
      const ks = [x.email && `e:${x.email}`, x.tel && `t:${x.tel}`].filter(Boolean);
      if (!ks.length) ks.push(`i:${x.id}`);
      ks.forEach((k) => { if (!padre.has(k)) padre.set(k, k); });
      for (let i = 1; i < ks.length; i++) padre.set(raiz(ks[0]), raiz(ks[i]));
      x.k0 = ks[0];
    });
    const grupos = new Map();
    entradas.forEach((x) => {
      const r = raiz(x.k0);
      let g = grupos.get(r);
      if (!g) { g = { raiz: r, nombre: "", email: "", tel: "", entradas: [] }; grupos.set(r, g); }
      g.entradas.push(x);
      if (!g.nombre && x.nombre) g.nombre = x.nombre;
      if (!g.email && x.email) g.email = x.email;
      if (!g.tel && x.tel) g.tel = x.tel;
    });
    // Si la misma clienta pidió a direcciones diferentes, cada dirección va en
    // su propio apartado (no se juntan por error). Lo que no trae dirección
    // (paquetes del casillero, compras) se queda con su dirección de siempre.
    let lista = [...grupos.values()];
    if (porDireccion) {
      lista = lista.flatMap((g) => {
        const dirs = new Map();
        g.entradas.forEach((x) => { const d = pmDirDe(x); if (d && !dirs.has(d.key)) dirs.set(d.key, { ...d, x }); });
        if (dirs.size < 2) return [g];
        const base = pmDireccion({ email: g.email, tel: g.tel, nombre: g.nombre });
        const kBase = dirs.has(pmDirKey(base.calle, base.cp)) ? pmDirKey(base.calle, base.cp) : [...dirs.keys()][0];
        return [...dirs.entries()].map(([k, d], i) => {
          const ents = g.entradas.filter((x) => { const dd = pmDirDe(x); return dd ? dd.key === k : k === kBase; });
          const nom = (ents.find((x) => x.nombre) || {}).nombre || g.nombre;
          return { ...g, raiz: `${g.raiz}@${k}`, nombre: nom, entradas: ents, dirKey: k, dirTxt: d.txt, dirN: i + 1, dirTotal: dirs.size, dirBase: k === kBase, dir: pmDirCompleta(d.x, g) };
        });
      });
    }
    return lista.map((g) => {
      g.id = (g.email || g.tel || g.raiz) + (g.dirKey ? `@${g.dirKey}` : "");
      g.casillero = g.email && D.casilleros ? D.casilleros[g.email] || "" : "";
      // Pidió "mándame todo junto" desde su cuenta.
      g.pidio = g.dirKey && !g.dirBase ? null : (D.juntar || []).find((j) => j.email === g.email && j.status === "pendiente") || null;
      ["listo", "guia", "guardado", "personal", "falta", "proceso"].forEach((s) => { g[s] = g.entradas.filter((x) => x.estado === s); });
      return g;
    });
  }

  // La dirección con la que se arma la caja: la del último envío de su
  // casillero; si no hay, la de su último pedido.
  function pmDireccion(g) {
    if (g.dir) return { ...g.dir };
    const envs = swmLoaded ? swmData.envios.filter((e) => e.email === g.email && e.direccion && /^\d{5}$/.test(String(e.direccion.cp || ""))).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) : [];
    if (envs[0]) return { ...envs[0].direccion };
    // Su último pedido de la tienda con dirección, aunque ya se haya enviado.
    const suyo = (o) => (g.email && pmEmail(o.customerEmail) === g.email) || (g.tel && pmTel((o.customer || {}).phone) === g.tel);
    const o = (allOrders || []).filter((o) => o.customer && /^\d{5}$/.test(String(o.customer.cp || "").trim()) && String(o.customer.street || "").trim() && suyo(o)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
    const c = (o && o.customer) || {};
    return { nombre: c.name || g.nombre || "", telefono: c.phone || g.tel || "", calle: c.street || "", colonia: c.colonia || "", ciudad: c.municipio || "", estado: c.estado || "", cp: c.cp || "", referencias: c.referencias || "" };
  }

  const pmBuscar = (g, q) => buscaEnTodo([g.nombre, g.email, g.tel, g.casillero], q) || g.entradas.some((x) => (x.tipo === "pedido" ? matchesSearch(x.o, q) : x.tipo === "paquete" || x.tipo === "envio" ? swmMatches(x.p || x.e, q) : x.tipo === "apartado" ? buscaEnTodo([x.a.folio, x.a.name, x.a.phone, x.a.email, ...Object.values(x.a.direccion || {}), ...(x.a.items || []).map((it) => `${it.marca || ""} ${it.nombre || ""} ${it.variante || ""}`)], q) : buscaEnTodo([x.titulo, x.detalle], q)));
  // Una caja por clienta (y dirección), aunque lleve varios pedidos. Quien pidió
  // "todo junto" pero todavía no tiene nada listo no cuenta: sale en "Todavía falta algo".
  const pmPorMandarN = () => pmGrupos().filter((g) => g.listo.length).length;

  const pmSeleccion = (g) => g.listo.filter((x) => !pmDesmarcados.has(`${x.tipo}:${x.id}`));

  // "3 dic" (o "3 dic 2025" si no es de este año).
  function pmFechaCorta(iso) {
    const d = new Date(iso || "");
    if (isNaN(d)) return "";
    const o = { day: "numeric", month: "short", timeZone: "America/Ciudad_Juarez" };
    if (d.getFullYear() !== new Date().getFullYear()) o.year = "numeric";
    return d.toLocaleDateString("es-MX", o).replace(/\./g, "");
  }

  /* Dirección de cada cosa (pedido, envío, apartado), para avisar cuando una
     misma clienta pidió a direcciones diferentes y no juntarlas por error. */
  const pmNorm = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  // Misma dirección = mismo código postal y mismo número de casa (el último número de la calle),
  // aunque la calle esté escrita distinto ("Calle Revolución #402" = "Revolucion 402").
  const pmDirKey = (calle, cp) => { const nums = String(calle || "").match(/\d+/g); return `${String(cp || "").trim()}|${nums ? nums[nums.length - 1] : pmNorm(calle)}`; };
  function pmDirDe(x) {
    if (x.tipo === "pedido" && x.o && x.o.customer) {
      const c = x.o.customer;
      if (c.entregaPersonal) return { txt: "Entrega en persona en Cd. Juárez", key: "personal" };
      if (!String(c.street || "").trim() && !c.cp) return null;
      return { txt: [c.street, c.colonia, c.municipio, c.estado, c.cp && `CP ${c.cp}`].filter(Boolean).join(", "), key: pmDirKey(c.street, c.cp) };
    }
    const d = (x.tipo === "envio" && x.e && x.e.direccion) || (x.tipo === "apartado" && x.a && x.a.direccion) || null;
    if (!d || (!String(d.calle || "").trim() && !d.cp)) return null;
    return { txt: [d.calle, d.colonia, d.ciudad, d.estado, d.cp && `CP ${d.cp}`].filter(Boolean).join(", "), key: pmDirKey(d.calle, d.cp) };
  }
  // La dirección completa (para la guía) de un pedido, envío o apartado.
  function pmDirCompleta(x, g) {
    if (x.tipo === "pedido") {
      const c = x.o.customer || {};
      return { nombre: c.name || g.nombre || "", telefono: c.phone || g.tel || "", calle: c.street || "", colonia: c.colonia || "", ciudad: c.municipio || "", estado: c.estado || "", cp: c.cp || "", referencias: c.referencias || "" };
    }
    const d = (x.e && x.e.direccion) || (x.a && x.a.direccion) || {};
    return { nombre: d.nombre || g.nombre || "", telefono: d.telefono || g.tel || "", calle: d.calle || "", colonia: d.colonia || "", ciudad: d.ciudad || "", estado: d.estado || "", cp: d.cp || "", referencias: d.referencias || "" };
  }
  function pmVariasDirs(g) {
    const keys = new Set([...g.listo, ...g.guia, ...g.guardado, ...g.proceso, ...g.falta].map(pmDirDe).filter(Boolean).map((d) => d.key));
    return keys.size > 1;
  }

  function pmFila(x, { check = false, marcada = true, dir = false } = {}) {
    const dd = dir ? pmDirDe(x) : null;
    const color = { listo: "#17803d", guia: "#0b5a9e", guardado: "#6a45b8", personal: "#9b2c4f", falta: "#8a5a00", proceso: "#1b6fb3" }[x.estado];
    return `<div data-pm-fila style="display:flex;align-items:flex-start;gap:8px;">
      ${check ? `<input type="checkbox" data-pm-chk="${x.tipo}:${escapeHtml(x.id)}" ${marcada ? "checked" : ""} style="width:22px;height:22px;margin-top:2px;flex:none;accent-color:#c4466e;">` : ""}
      <div style="flex:1;min-width:0;font-size:14px;"><b>${escapeHtml(x.titulo)}</b> <span class="meta">${escapeHtml(x.corto || x.detalle || "")}${x.kg ? ` · ${x.kg.toFixed(x.kg < 1 ? 2 : 1)} kg` : ""}${pmFechaCorta(x.fecha) ? ` · 📅 ${x.tipo === "paquete" && x.p && x.p.origen !== "compra" ? "registrado" : "pidió"} el ${pmFechaCorta(x.fecha)}` : ""}</span>
        ${(x.avisos || []).map((a) => `<div class="pm-aviso">${escapeHtml(a)}</div>`).join("")}
        ${x.tipo === "pedido" ? notaCajaHTML(x.o) : ""}
        ${x.nota ? `<div style="color:${color};font-size:13px;">${escapeHtml(x.nota)}</div>` : ""}
        ${dir ? `<div style="font-size:13px;color:#9a3412;margin-top:2px;">📍 ${dd ? escapeHtml(dd.txt) : "sin dirección en este pedido"}</div>` : ""}
      ${pmProductos(x) ? tiraFotosHTML(pmProductos(x), 5) : ""}
      <div class="pm-fila-btns">
        ${x.estado === "personal" && x.tipo === "pedido" ? `<button type="button" class="btn-primary" data-pm-entregado="${escapeHtml(x.id)}" style="padding:4px 10px;font-size:12px;">🎁 Ya se lo entregué</button>` : ""}
        ${x.estado === "guardado" && x.tipo === "pedido" ? `<button type="button" class="btn-secondary" data-pm-ya="${escapeHtml(x.id)}" style="padding:4px 10px;font-size:12px;">▶️ Ya puede salir</button>` : ""}
        ${pmProductos(x) ? `<button type="button" class="btn-secondary" data-pm-ver="${x.tipo}:${escapeHtml(x.id)}" aria-expanded="${pmAbiertos.has(`${x.tipo}:${x.id}`)}" style="padding:4px 10px;font-size:12px;">${pmAbiertos.has(`${x.tipo}:${x.id}`) ? "Ocultar ▴" : "Ver productos ▾"}</button>`
          : x.go ? `<button type="button" class="btn-secondary" data-global-go="${x.go.go}" data-global-q="${escapeHtml(x.go.q)}"${x.go.first ? ` data-global-first="${escapeHtml(x.go.first)}"` : ""} style="padding:4px 10px;font-size:12px;">Abrir</button>` : ""}
        ${x.tipo === "pedido" && x.estado !== "personal" ? notaCajaBotonHTML(x.o) : ""}
      </div></div></div>${pmAbiertos.has(`${x.tipo}:${x.id}`) ? pmProductosHTML(x) : ""}`;
  }

  /* Lista de productos de un pedido o apartado, para verla ahí mismo en
     Por enviar sin irse a otra pantalla. */
  function pmProductos(x) {
    if (x.tipo === "pedido") return (x.o && x.o.items) || null;
    if (x.tipo === "apartado") return (x.a && x.a.items) || null;
    return null;
  }
  function pmProductosHTML(x) {
    const items = pmProductos(x) || [];
    const total = items.reduce((t, it) => t + (Number(it.qty) || 0), 0);
    const fila = (it) => {
      const v = INV_VARIANT_RE.exec(it.nombre || "");
      const tono = [v ? v[2].replace(/^#/, "") : "", it.variante || ""].filter(Boolean).join(" · ");
      return `<li class="pi">${miniHTML(itemImagen(it))}<span class="pi-t"><span class="pi-n">${escapeHtml(sinMarca(v ? v[1] : it.nombre || it.sku || "", it.marca))}</span>${tono ? `<span class="pi-tono">${escapeHtml(tono)}</span>` : ""}<span class="pi-d">${[escapeHtml(it.marca || ""), it.tamano ? escapeHtml(it.tamano) : "", it.enStock === false && x.tipo === "pedido" ? "🇰🇷 Corea" : ""].filter(Boolean).join(" · ")}</span></span><span class="pi-r"><b class="pi-q${Number(it.qty) > 1 ? " varias" : ""}">×${Number(it.qty) || 0}</b></span></li>`;
    };
    return `<div data-pm-prod class="pm-prod">
      <ul class="pis">${items.map(fila).join("")}</ul>
      <div class="meta" style="margin-top:6px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;">${total} pieza${total === 1 ? "" : "s"} en total${x.go ? ` · <button type="button" class="link-btn" data-global-go="${x.go.go}" data-global-q="${escapeHtml(x.go.q)}"${x.go.first ? ` data-global-first="${escapeHtml(x.go.first)}"` : ""} style="background:none;border:0;padding:0;color:#a33a63;text-decoration:underline;cursor:pointer;font-size:13px;">Ir al ${x.tipo === "apartado" ? "apartado" : "pedido"} completo ›</button>` : ""}</div>
    </div>`;
  }

  /* Recuadro "📦 Para:" con el destinatario y la dirección del envío, para
     escribirlo en la caja (a veces quien recibe no es la dueña de la cuenta). */
  function pmParaHTML(d, g) {
    if (!d) return "";
    const nombre = d.nombre || "";
    const dir = [d.calle, d.colonia, d.ciudad, d.estado, d.cp && `CP ${d.cp}`].filter(Boolean).join(", ");
    if (!nombre && !dir) return "";
    const dueña = (g && (((g.entradas || []).find((x) => x.o && x.o.cuentaNombre) || {}).o || {}).cuentaNombre) || (g && g.nombre) || "";
    const otra = nombre && dueña && pmNombreDistinto(nombre, dueña);
    return `<div data-pm-para style="background:#eef6ff;border:2px solid #9cc3ee;border-radius:12px;padding:8px 12px;margin:8px 0;font-size:14px;">
      <div>📦 <b>Para:</b> <span style="font-size:16px;font-weight:800;">${escapeHtml(nombre || "(sin nombre)")}</span>${d.telefono ? ` · 📞 ${escapeHtml(d.telefono)}` : ""}${otra ? ` <span class="meta">(no es la dueña de la cuenta: ${escapeHtml(dueña)})</span>` : ""}</div>
      ${dir ? `<div>📍 ${escapeHtml(dir)}</div>` : ""}${d.referencias ? `<div class="meta">📝 ${escapeHtml(d.referencias)}</div>` : ""}
    </div>`;
  }

  function pmCajaHTML(g) {
    const c = pmCaja;
    if (!c || c.key !== g.id) return "";
    // Pedidos de esta caja que llevan SEGURO: su guía se hace a mano.
    const segs = (c.orderIds || []).map((id) => allOrders.find((x) => x.id === id)).filter((o) => o && conSeguro(o));
    if (c.paso === "dir") {
      const d = c.dir;
      const inp = (k, l, v, extra = "") => `<label>${l}<input data-pmf="${k}" type="text" value="${escapeHtml(v || "")}" ${extra}></label>`;
      return `<div style="background:#fdf6f9;border:2px solid #f0d5e0;border-radius:14px;padding:12px;margin-top:10px;">
        <div style="font-weight:700;">📦 Armar la caja: ${c.paqueteIds.length ? `${c.paqueteIds.length} paquete${c.paqueteIds.length > 1 ? "s" : ""}` : ""}${c.paqueteIds.length && c.orderIds.length ? " + " : ""}${c.orderIds.length ? `${c.orderIds.length} pedido${c.orderIds.length > 1 ? "s" : ""}` : ""}${(c.apartadoIds || []).length ? ` + ${c.apartadoIds.length} del Sephora Sale` : ""}</div>
        <div class="meta">¿A dónde va? Revisa la dirección; en el siguiente paso eliges paquetería y se hace la guía.</div>
        ${segs.length ? avisoSeguroHTML(segs) : ""}
        <button type="button" class="btn-primary" data-pm-checklist style="padding:6px 12px;font-size:13px;margin:6px 0;">✅ Checklist para armar la caja</button>
        <div class="grid" style="margin-top:8px;">${inp("nombre", "Nombre de quien recibe", d.nombre)}${inp("telefono", "Teléfono", d.telefono)}${inp("calle", "Calle y número", d.calle)}${inp("colonia", "Colonia", d.colonia)}${inp("ciudad", "Ciudad", d.ciudad)}${inp("estado", "Estado", d.estado)}${inp("cp", "Código postal", d.cp, 'maxlength="5" inputmode="numeric"')}${inp("referencias", "Referencias", d.referencias)}</div>
        <div data-pm-err style="color:#b33660;font-size:13px;margin-top:6px;"></div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-pm-dir-seguir>Seguir: elegir paquetería ›</button><button type="button" class="btn-secondary" data-pm-cancelar>Cancelar</button></div>
      </div>`;
    }
    // Con seguro no se hace la guía aquí: se hace a mano y se pega el número.
    if (segs.length) {
      return `<div style="background:#fdf6f9;border:2px solid #f0d5e0;border-radius:14px;padding:12px;margin-top:10px;">
        <div style="font-weight:700;">📦 Armar la caja</div>
        ${avisoSeguroHTML(segs)}
        ${guiaSeguroHTML((c.orderIds || []).map((id) => allOrders.find((x) => x.id === id)).filter(Boolean), c.dir)}
        <div class="meta">Cuando tengas la guía, pega su número en la tarjeta del pedido y se marca como enviado.</div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-pm-checklist style="padding:6px 12px;font-size:13px;">✅ Checklist para armar la caja</button><button type="button" class="btn-secondary" data-global-go="pedidos" data-global-q="#${escapeHtml(orderNumber(segs[0]))}" style="padding:6px 12px;font-size:13px;">🧾 Pegar su número de guía ›</button><button type="button" class="btn-secondary" data-pm-cancelar>Cerrar</button></div>
      </div>`;
    }
    // paso "guia": mismo formulario de guía de Dirección americana.
    const pagadoCompras = psEnvioPagado(c.paqueteIds);
    const nota = c.pagado + pagadoCompras > 0 ? `<div class="meta" style="margin-top:6px;">💡 Ya pagó ${formatPrice(c.pagado + pagadoCompras)} de envío${pagadoCompras ? (c.pagado ? " en sus pedidos y compras" : " en sus compras") : " en sus pedidos"}; abajo se le descuenta del envío de esta caja (puedes cambiarlo).</div>` : "";
    if (c.envioId) {
      const e = swmData.envios.find((x) => x.id === c.envioId);
      if (!e) return `<div class="meta">Cargando el envío…</div>`;
      return `<div class="swm-card" data-swm-id="${escapeHtml(e.id)}" data-kind="envio" data-pm-key="${escapeHtml(g.id)}" data-pm-pagado="${c.pagado || 0}" style="margin-top:10px;border:2px solid #f0d5e0;">
        <h4><span>📦 Caja ${escapeHtml(e.folio)}</span><button type="button" class="btn-secondary" data-pm-cancelar style="padding:4px 10px;font-size:12px;">Cerrar</button></h4>
        <div class="meta">${c.paqueteIds.length} paquete${c.paqueteIds.length === 1 ? "" : "s"}${c.orderIds.length ? ` + ${c.orderIds.length} pedido${c.orderIds.length === 1 ? "" : "s"}` : ""}${(c.apartadoIds || []).length ? ` + ${c.apartadoIds.length} del Sephora Sale` : ""}. A ella le llega el cobro del envío; cuando pague, sale su guía${c.orderIds.length || (c.apartadoIds || []).length ? " y lo demás se marca enviado" : ""}.</div>${nota}
        ${pmParaHTML(e.direccion || c.dir, g)}
        <button type="button" class="btn-primary" data-pm-checklist style="padding:6px 12px;font-size:13px;margin:6px 0;">✅ Checklist para armar la caja</button>
        ${swmGuiaForm({ ...e, kgExtra: c.kgOrdenes }, true)}</div>`;
    }
    const nCaja = c.orderIds.length + (c.apartadoIds || []).length;
    const soloApartados = !c.orderId;
    const primario = c.orderId || c.apartadoId;
    return `<div class="swm-card" data-swm-id="${escapeHtml(primario)}" data-kind="orden" data-guia-kind="${soloApartados ? "apartado" : "orden"}" data-apartado-ids="${escapeHtml((c.apartadoIds || []).join(","))}" data-pm-key="${escapeHtml(g.id)}" data-pm-pagado="${c.pagadoEnvio || 0}" data-order-ids="${escapeHtml((c.orderIds || []).join(","))}" style="margin-top:10px;border:2px solid #f0d5e0;">
      <h4><span>📦 Caja con ${nCaja} ${(c.apartadoIds || []).length && !c.orderIds.length ? "apartado" : "pedido"}${nCaja === 1 ? "" : "s"}${(c.apartadoIds || []).length && c.orderIds.length ? ` (${(c.apartadoIds || []).length} del Sephora Sale)` : ""}</span><button type="button" class="btn-secondary" data-pm-cancelar style="padding:4px 10px;font-size:12px;">Cerrar</button></h4>
      <div class="meta">Su envío ya está pagado. Al hacer la guía, todo se marca enviado junto y se le avisa.</div>
      ${pmParaHTML(c.dir, g)}
      <button type="button" class="btn-primary" data-pm-checklist style="padding:6px 12px;font-size:13px;margin:6px 0;">✅ Checklist para armar la caja</button>
      ${swmGuiaForm({ id: primario, email: g.email, direccion: c.dir, paqueteIds: [], kgExtra: c.kgOrdenes, sugerido: {} }, "orden")}</div>`;
  }

  /* "👉 Qué hacer" con cada clienta en Por enviar. */
  function pmQueHacer(g) {
    const out = [];
    const envListo = g.listo.find((x) => x.tipo === "envio");
    const otrosListos = g.listo.filter((x) => x.tipo !== "envio");
    const cotizada = envListo && envListo.e.status === "cotizado";
    if (envListo && otrosListos.length) out.push({ txt: `👉 Junta todo en su caja <b>${escapeHtml(envListo.e.folio)}</b>: deja las palomitas de abajo y dale <b>“📦 Armar caja”</b>. Luego pésala y ${cotizada ? "vuelve a cotizarla (ya estaba cotizada sin lo nuevo)" : "cotízala"}.` });
    else if (cotizada) out.push({ txt: `⏳ Su caja <b>${escapeHtml(envListo.e.folio)}</b> ya está cotizada${envListo.e.cotizacion ? ` (${formatPrice(envListo.e.cotizacion.total)})` : ""}: esperando su pago. Si ya te pagó por fuera, márcalo como pagado.` });
    else if (envListo) out.push({ txt: `👉 Su caja <b>${escapeHtml(envListo.e.folio)}</b> ya está en México: dale <b>“📦 Armar caja”</b>, pésala y cotízala.` });
    else if (g.listo.length > 1) out.push({ txt: `👉 Tiene ${g.listo.length} cosas listas: deja las palomitas y dale <b>“📦 Armar caja”</b> para mandarle todo en una sola caja.`, simple: true });
    else if (g.listo.length) out.push({ txt: `👉 Ya puedes mandarle ${escapeHtml(g.listo[0].titulo.replace(/^\S+\s/, ""))}: dale <b>“📦 Armar caja”</b>.`, simple: true });
    if (g.listo.length && g.falta.some((x) => /Corea|cruzar|camino/.test(x.nota || ""))) out.push({ txt: "💡 Todavía le falta algo que viene en camino (abajo). Si prefieres mandarle todo junto, espera a que llegue." });
    // Cajas en proceso (esperando pago, guía, etc.)
    const enCajas = pmEnviosEnCajas(g);
    enCajas.forEach((e) => {
      const arm = e.cajasArmado || [];
      const faltan = arm.length ? Math.max(0, (Number(arm[arm.length - 1].total) || 0) - arm.reduce((t, c) => t + (Number(c.piezas) || 0), 0)) : 0;
      const nGuias = e.guia ? 1 + (e.guiasExtra || []).length : 0;
      if (faltan > 0) out.push({ txt: `👉 Arma la <b>caja ${Math.max(arm.length, nGuias) + 1}</b> (quedan ${faltan} piezas): toca <b>“✅ Abrir checklist”</b> en el recuadro azul, palomea lo que eches y ciérrala.` });
      else if (arm.length > nGuias) out.push({ txt: `👉 Hazle la guía a la <b>caja ${nGuias + 1}</b>: abajo en el recuadro azul, botón <b>“🧾 Hacer la guía de la caja ${nGuias + 1}”</b>: pon el peso, cotiza y genera.` });
      else if (e.status === "cotizado") out.push({ txt: `⏳ Todas sus cajas ya tienen guía. Salen en cuanto pague ${e.cotizacion ? formatPrice(e.cotizacion.total) : ""}.` });
    });
    const envsProc = g.proceso.filter((x) => x.tipo === "envio" && !enCajas.includes(x.e)).map((x) => x.e);
    if (envsProc.length) swmQueHacer({ email: g.email, envs: envsProc, sueltos: [] }, { sinPm: true }).forEach((x) => out.push(x));
    return out;
  }

  /* Envío que va en varias cajas (cerradas en el checklist): un solo
     recuadro con cada caja, su guía y lo que falta, en vez de repetir el
     aviso en cada pedido. */
  function pmEnviosEnCajas(g) {
    return g.proceso.filter((x) => x.tipo === "envio" && x.e && ((x.e.cajasArmado || []).length || x.e.faltaCaja)).map((x) => x.e);
  }
  function pmCajasEnvioHTML(e) {
    const arm = e.cajasArmado || [];
    const cajas = cajasConGuiaAdmin(e, true);
    const total = arm.length ? Number(arm[arm.length - 1].total) || 0 : 0;
    const enCajas = arm.reduce((t, c) => t + (Number(c.piezas) || 0), 0);
    const faltan = Math.max(0, total - enCajas);
    const nGuias = e.guia ? 1 + (e.guiasExtra || []).length : 0;
    const pedidos = (allOrders || []).filter((o) => o.cajaEnvioId === e.id && o.status === "paid" && !o.trackingNumber);
    const estado = e.status === "cotizado" ? `sale cuando pague ${e.cotizacion ? formatPrice(e.cotizacion.total) : ""}` : ["enviado", "entregado"].includes(e.status) ? "ya salió" : "";
    const fila = (ico, titulo, detalle, extra = "") => `<div style="border-top:1px solid #dbe8f7;padding:8px 0;">${ico} <b>${titulo}</b>${detalle ? ` <span class="meta">· ${detalle}</span>` : ""}${extra}</div>`;
    const filas = cajas.map((c, i) => c.guia
      ? fila("✅", `Caja ${c.n}: guía lista`, `${escapeHtml(c.paqueteria || "")} ${escapeHtml(c.guia)} · ${c.piezas} piezas${c.porPagar ? " · falta que pague su envío" : estado ? ` · ${estado}` : ""}`, c.items.length ? `<details class="meta" style="margin-top:2px;"><summary style="cursor:pointer;">Ver qué lleva</summary>${c.items.map((x) => `${x.q} × ${escapeHtml(x.t)}`).join("<br>")}</details>` : "")
      : fila("📦", `Caja ${c.n}: armada, falta su guía`, `${c.piezas} piezas`)).join("");
    const sigN = Math.max(arm.length, nGuias) + 1;
    const sig = faltan > 0 ? fila("⏳", `Caja ${sigN}: falta armarla`, `quedan ${faltan} piezas`, `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;"><button type="button" class="btn-primary" data-pm-envio-checklist="${escapeHtml(e.id)}" style="padding:6px 12px;font-size:13px;">✅ Abrir checklist para armar la caja ${sigN}</button></div>`) : "";
    const guiaPend = arm.length > nGuias && nGuias > 0;
    return `<div style="background:#f5faff;border:2px solid #9cc3ee;border-radius:12px;padding:10px 12px;margin-top:8px;font-size:14px;">
      <div style="font-weight:800;">📦 Su envío ${escapeHtml(e.folio || "")} va en ${Math.max(cajas.length, arm.length) + (faltan > 0 ? 1 : 0)} cajas</div>
      <div class="meta" style="margin-bottom:4px;">Lleva ${pedidos.length ? `${pedidos.length} pedido${pedidos.length === 1 ? "" : "s"} (${pedidos.map((o) => "#" + orderNumber(o)).join(", ")})` : ""}${pedidos.length && (e.paqueteIds || []).length ? " y " : ""}${(e.paqueteIds || []).length ? `${e.paqueteIds.length} paquete${e.paqueteIds.length === 1 ? "" : "s"} de su casillero` : ""}. Nada se marca enviado hasta que todas las cajas tengan guía.</div>
      ${filas}${sig}
      ${guiaPend || (!faltan && e.faltaCaja) ? `<div class="swm-card" data-swm-id="${escapeHtml(e.id)}" style="margin:6px 0 0;border:none;padding:0;background:none;">${swmCajaExtraHTML(e)}</div>` : ""}
    </div>`;
  }

  function pmCardHTML(g) {
    const sel = pmSeleccion(g);
    const pasos = pmQueHacer(g);
    const envCajas = pmEnviosEnCajas(g);
    const idsEnCajas = new Set(envCajas.map((e) => e.id));
    const fueraDeCajas = (x) => !(x.tipo === "envio" && idsEnCajas.has(x.id)) && !(x.tipo === "pedido" && idsEnCajas.has(x.o.cajaEnvioId)) && !(x.tipo === "apartado" && idsEnCajas.has(x.a.cajaEnvioId));
    const pasosUtiles = pasos.filter((x) => !x.simple);
    const soloUno = g.listo.length === 1 && !g.guia.length && !g.guardado.length && !g.personal.length && !g.falta.length && !g.proceso.length;
    const chips = soloUno ? "" : [g.listo.length ? `✅ ${g.listo.length} lista${g.listo.length === 1 ? "" : "s"}` : "", g.guia.length ? `🧾 ${g.guia.length} falta empacar` : "", g.guardado.length ? `🧺 ${g.guardado.length} guardada${g.guardado.length === 1 ? "" : "s"}` : "", g.personal.length ? `📍 ${g.personal.length} entrega personal` : "", (g.falta.length + g.proceso.length) ? `⏳ ${g.falta.length + g.proceso.length} en proceso` : ""].filter(Boolean).join(" · ");
    const wa = waLinkFromPhone(g.tel);
    const abierta = pmCaja && pmCaja.key === g.id;
    const varias = pmVariasDirs(g);
    return `<div class="swm-card" data-pm-card="${escapeHtml(g.id)}" style="margin:12px 0;border:2px solid #f6dfe7;">
      <div class="quien">${avatarHTML(g.nombre || g.email)}<div class="quien-t"><h4>${perfilLink(g.nombre || g.email || g.tel || "Clienta", { email: g.email, tel: g.tel, nombre: g.nombre })}</h4>
        <div class="meta">${[chips, g.casillero ? escapeHtml(g.casillero) : "", wa ? "" : escapeHtml(g.email || "")].filter(Boolean).join(" · ")}</div>
        ${g.tel ? `<span class="cs-tel" role="link" tabindex="0" data-wa-tel="${escapeHtml(wa)}" title="Abrir WhatsApp">📱 ${escapeHtml(telBonito(g.tel))}</span>` : ""}</div>
        ${wa ? `<a class="wa-boton" href="${escapeHtml(wa)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${escapeHtml(g.nombre || g.tel)}" title="${escapeHtml(g.tel)}">💬</a>` : ""}</div>
      ${g.dirKey ? `<div style="background:#eef6ff;border:2px solid #9cc3ee;border-radius:12px;padding:8px 12px;margin-top:8px;font-size:14px;"><b>📍 Dirección ${g.dirN} de ${g.dirTotal}:</b> ${escapeHtml(g.dirTxt)}<div class="meta">Esta clienta tiene pedidos a ${g.dirTotal} direcciones diferentes; cada una va en su propio apartado y su propia caja.</div></div>` : ""}
      ${pasosUtiles.length && !abierta ? `<div style="background:#fff7e8;border:1px solid #f3dca8;border-radius:12px;padding:10px 12px;margin-top:8px;font-size:14px;"><div style="font-weight:800;margin-bottom:4px;">Qué hacer</div>${pasosUtiles.map((x) => `<div style="padding:3px 0;">${x.txt}</div>`).join("")}</div>` : ""}
      ${g.pidio ? `<div class="pm-junto"><span>💬 <b>Quiere todo en una sola caja</b> <span class="meta">(${new Date(g.pidio.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short" })})</span></span>
        <button type="button" class="btn-secondary" data-pm-atendida="${escapeHtml(g.email)}">✅ Ya lo atendí</button></div>` : ""}
      ${varias ? `<div style="background:#fff1e6;border:2px solid #f5b98a;border-radius:12px;padding:8px 12px;margin-top:8px;font-size:14px;"><b>⚠️ Tiene pedidos a direcciones diferentes.</b> Revisa el 📍 de cada uno y deja palomeado solo lo que va a la misma dirección antes de armar la caja.</div>` : ""}
      ${g.listo.length ? `<div style="margin-top:8px;font-weight:700;color:#17803d;font-size:14px;"${soloUno ? " hidden" : ""}>✅ Listo para mandar${g.listo.length > 1 ? ` <span class="meta" style="font-weight:400;">(quita la palomita a lo que no vaya)</span>` : ""}</div>${g.listo.map((x) => pmFila(x, { check: true, marcada: !pmDesmarcados.has(`${x.tipo}:${x.id}`), dir: varias })).join("")}
        ${abierta ? "" : `<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-pm-armar="${escapeHtml(g.id)}" ${sel.length ? "" : "disabled"}>📦 Armar caja${g.listo.length > 1 ? ` con lo marcado (${sel.length})` : ""}</button>${g.listo.some((x) => x.tipo === "paquete") && g.email ? `<button type="button" class="btn-secondary" data-pm-personal="${escapeHtml(g.id)}">📍 Se lo entregué en persona</button>` : ""}</div>`}` : ""}
      ${envCajas.map(pmCajasEnvioHTML).join("")}
      ${pmCajaHTML(g)}
      ${g.guia.length ? `<div style="margin-top:10px;font-weight:700;color:#0b5a9e;font-size:14px;">🧾 Guía lista · falta empacar</div>${g.guia.map((x) => `${pmFila(x, { dir: varias })}`).join("")}${[...new Map(g.guia.map((x) => [x.o.guiaLista.guia, x.o])).values()].map(guiaListaHTML).join("")}` : ""}
      ${g.personal.length ? `<div style="margin-top:10px;font-weight:700;color:#9b2c4f;font-size:14px;">📍 Entrega personal <span class="meta" style="font-weight:400;">(se la das en persona en Juárez, no lleva guía)</span></div>${g.personal.map((x) => pmFila(x)).join("")}` : ""}
      ${g.guardado.length ? `<div style="margin-top:10px;font-weight:700;color:#6a45b8;font-size:14px;">🧺 No mandar todavía</div>${g.guardado.map((x) => pmFila(x, { dir: varias })).join("")}` : ""}
      ${[...g.proceso, ...g.falta].filter(fueraDeCajas).length ? `<div style="margin-top:10px;font-weight:700;color:#8a5a00;font-size:14px;">⏳ Todavía falta / en proceso</div>${[...g.proceso, ...g.falta].filter(fueraDeCajas).map((x) => pmFila(x, { dir: varias })).join("")}` : ""}
    </div>`;
  }

  const PM_AYUDA = "Aquí está todo lo de cada clienta junto, venga de donde venga (tienda, Corea, su casillero o Personal shopper). 1) Abre “✅ Listas para mandar”: cada tarjeta es una clienta con lo que ya puedes mandar. 2) Quita la palomita a lo que no vaya en esa caja y toca “📦 Armar caja”. 3) Revisa la dirección, elige paquetería y se hace UNA sola guía. Si lleva cosas de su casillero, a ella le llega el cobro del envío y, cuando paga, sale su guía y sus pedidos se marcan enviados solos; si solo son pedidos de la tienda, se marcan enviados al momento. Lo que le falta (Corea, cruzar, pago) sale abajo, en gris, para que no se te olvide.";

  // Fechas, dinero, peso y cantidad de cosas de cada clienta en Por enviar.
  const pmFechas = (g) => g.entradas.map((x) => String(((x.o || x.p || x.e || x.a || x.c) || {}).createdAt || "")).filter(Boolean).sort();
  const pmMonto = (x) => Number(x.o ? x.o.grandTotal : x.a ? x.a.total : (x.e || x.c) && (x.e || x.c).cotizacion ? (x.e || x.c).cotizacion.total : 0) || 0;
  const PM_ORDEN = {
    prioridad: ["⭐ Lo listo primero", (a, b) => (!!b.pidio - !!a.pidio) || (b.listo.length - a.listo.length) || String(a.nombre).localeCompare(String(b.nombre), "es")],
    ...ordenOpciones({
      fecha: (g) => pmFechas(g).slice(-1)[0], fechaMin: (g) => pmFechas(g)[0],
      total: (g) => g.entradas.reduce((t, x) => t + pmMonto(x), 0),
      kg: (g) => g.entradas.reduce((t, x) => t + (Number(x.kg) || 0), 0),
      // Piezas reales: productos de pedidos y apartados; cada paquete, envío o compra cuenta como 1.
      piezas: (g) => g.entradas.reduce((t, x) => t + (pmProductos(x) ? pmProductos(x).reduce((s, it) => s + (Number(it.qty) || 0), 0) : 1), 0),
      nombre: (g) => g.nombre || g.email || "",
      piezasTxt: "📦 Más extenso → más pequeño (piezas)",
    }),
  };
  PM_ORDEN.antiguo[0] = "⏳ Lleva más tiempo esperando";

  function renderPmAdmin() {
    const label = document.querySelector("#swm-panel .filters-label");
    if (label) label.textContent = "📦 Por enviar";
    const ayuda = document.querySelector("#swm-panel details.help p");
    if (ayuda) ayuda.textContent = PM_AYUDA;
    const todos = pmGrupos();
    actualizarGloboPm();
    const FILTROS = [
      ["listas", "✅ Listas para mandar", (g) => g.listo.length],
      ["guia", "🧾 Guía lista, falta empacar", (g) => g.guia.length],
      ["personal", "📍 Entrega personal", (g) => g.personal.length],
      ["guardadas", "🧺 No mandar todavía", (g) => g.guardado.length],
      ["faltan", "⏳ Todavía falta algo", (g) => g.falta.length || g.proceso.length],
      ["todas", "Todas", () => true],
    ];
    document.getElementById("swm-filters").innerHTML = `${FILTROS.map(([k, l, fn]) => `<button type="button" class="btn-secondary ${pmFiltro === k ? "on" : ""}" data-pm-filtro="${k}">${l} (${todos.filter(fn).length})</button>`).join("")}
      <input type="search" id="swm-search" placeholder="🔍 Busca una clienta, pedido, calle, ciudad…" value="${escapeHtml(swmSearch)}" style="flex:1;min-width:200px;padding:10px 12px;border-radius:8px;border:1px solid #ddd;font-size:14px;">
      ${ordenSelectHTML("pm", PM_ORDEN, "prioridad")}
      <button type="button" class="btn-primary" data-pm-dia aria-pressed="${pmDia}" style="padding:8px 14px;">🗓️ Envíos del día</button>`;
    const q = swmSearch.trim();
    const fn = FILTROS.find(([k]) => k === pmFiltro)[2];
    let lista = todos.filter((g) => (q ? pmBuscar(g, q) : fn(g)) || (pmCaja && pmCaja.key === g.id));
    lista = ordenarCon("pm", lista, PM_ORDEN, "prioridad");
    const vacio = { listas: "Nada listo por ahora 🎉. Cuando una clienta tenga algo para mandar, aparece aquí.", personal: "No tienes entregas personales pendientes.", guardadas: "Nadie te pidió que le guardes su pedido.", faltan: "No hay nada en proceso.", guia: "No tienes guías esperando caja. Para adelantar una, arma la caja y toca “🧾 Solo hacer la guía”.", todas: "Todavía no hay nada." }[pmFiltro];
    document.getElementById("swm-empty").style.display = "none";
    const aviso = pmAviso ? `<div style="background:#eaf8f0;border:1px solid #bfe6cf;border-radius:14px;padding:12px;margin:10px 0;">
      <div style="font-weight:700;">${pmAviso.html}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">${pmAviso.tel ? `<a class="btn-primary" style="text-decoration:none;padding:8px 14px;" target="_blank" rel="noopener" href="${escapeHtml(`${waLinkFromPhone(pmAviso.tel)}?text=${encodeURIComponent(pmAviso.texto)}`)}">💬 Avisarle por WhatsApp</a>` : ""}<button type="button" class="btn-secondary" data-pm-aviso-cerrar>Cerrar</button></div></div>` : "";
    document.getElementById("swm-list").innerHTML = (pmDia ? pmDiaHTML(todos) : "") + aviso
      + (lista.map(pmCardHTML).join("") || `<p style="color:#5f5866;font-size:14px;">${q ? `No encontré nada con "${escapeHtml(q)}".` : vacio}</p>`);
    pmAutoCotizar();
  }

  // Al abrir la caja salen solos los precios de envío (con la de siempre ya marcada).
  function pmAutoCotizar() {
    if (!pmCaja || pmCaja.paso !== "guia") return;
    const card = document.querySelector(`[data-pm-card="${CSS.escape(pmCaja.key)}"] [data-swm-id]`);
    const btn = card && card.querySelector("[data-guia-cotizar]");
    const rates = card && card.querySelector("[data-guia-rates]");
    const cp = card && card.querySelector('[data-g="cp"]');
    if (btn && rates && !rates.innerHTML.trim() && cp && /^\d{5}$/.test(cp.value.trim())) swmGuia(btn);
  }
  document.getElementById("swm-panel").addEventListener("change", (e) => {
    if (e.target.matches('[data-g="caja"]') && !e.target.closest("[data-pm-key]")) {
      const card = e.target.closest("[data-swm-id]");
      if (card) { swmGuiaState[card.dataset.swmId] = null; const r = card.querySelector("[data-guia-rates]"); if (r) r.innerHTML = ""; const gb = card.querySelector("[data-guia-generar]"); if (gb) gb.disabled = true; }
      return;
    }
    if (e.target.matches('[data-caja-dims] input') && !e.target.closest("[data-pm-key]")) {
      const card = e.target.closest("[data-swm-id]");
      if (card) { swmGuiaState[card.dataset.swmId] = null; const r = card.querySelector("[data-guia-rates]"); if (r) r.innerHTML = ""; const gb = card.querySelector("[data-guia-generar]"); if (gb) gb.disabled = true; }
      return;
    }
    if (!e.target.matches('[data-g="peso"], [data-g="peso2"], [data-g="peso3"], [data-g="cp"], [data-g="caja"], [data-caja-dims] input')) return;
    const card = e.target.closest("[data-pm-key]");
    const btn = card && card.querySelector("[data-guia-cotizar]");
    if (btn && /^\d{5}$/.test((card.querySelector('[data-g="cp"]') || {}).value?.trim() || "")) swmGuia(btn);
  });

  /* ---------- 🗓️ Envíos del día: lista para surtir (todo lo que hay que
     sacar, sumado por producto), hojas por caja para imprimir y las
     etiquetas de las guías de hoy en un solo PDF. ---------- */
  let pmDia = false;
  let pmDiaGuias = null; // registro del servidor (guías del día elegido)
  let pmDiaFecha = ""; // AAAA-MM-DD elegido en "Guías del día" ("" = hoy)
  const hoyJuarez = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Ciudad_Juarez" });
  const pmDiaDe = () => pmDiaFecha || hoyJuarez();
  const esHoy = (iso) => !!iso && new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Ciudad_Juarez" }) === pmDiaDe();

  // Clientas con algo listo y lo que va en su caja (respeta las palomitas).
  function pmDiaCajas(todos) {
    return todos.filter((g) => pmSeleccion(g).length).map((g) => ({ g, sel: pmSeleccion(g) }));
  }
  function pmDiaSurtir(cajas) {
    const prods = new Map(); const paqs = [];
    cajas.forEach(({ g, sel }) => sel.forEach((x) => {
      const items = pmProductos(x);
      if (items) items.forEach((it) => {
        const k = [it.marca || "", it.nombre || it.sku || "", it.variante || "", it.tamano || ""].join("|").toLowerCase();
        const p = prods.get(k) || { marca: it.marca || "", nombre: it.nombre || it.sku || "", variante: it.variante || "", tamano: it.tamano || "", sku: it.sku || "", imagen: it.imagen || "", qty: 0, quien: new Map() };
        const n = Number(it.qty) || 0; p.qty += n;
        const quien = g.nombre || g.email || g.tel || "Clienta"; p.quien.set(quien, (p.quien.get(quien) || 0) + n);
        prods.set(k, p);
      });
      else if (x.tipo === "paquete") paqs.push({ folio: x.p.folio, tienda: x.p.tienda || "", quien: g.nombre || g.email || "" });
      else if (x.tipo === "envio") (x.e.paqueteIds || []).forEach((pid) => { const p = swmData.paquetes.find((y) => y.id === pid); if (p) paqs.push({ folio: p.folio, tienda: p.tienda || "", quien: g.nombre || g.email || "" }); });
    }));
    const lista = [...prods.values()].sort((a, b) => `${a.marca} ${a.nombre}`.localeCompare(`${b.marca} ${b.nombre}`, "es"));
    return { lista, paqs };
  }
  // Guías de hoy: las del registro del servidor + las que ya traen los pedidos, envíos y apartados.
  function pmDiaGuiasHoy() {
    const m = new Map();
    const add = (guia, paqueteria, quien) => { const g = String(guia || "").trim(); if (!g || /\s/.test(g) || m.has(g)) return; m.set(g, { guia: g, paqueteria: paqueteria || "", quien: quien || "" }); };
    (pmDiaGuias || []).forEach((x) => add(x.guia, x.paqueteria, x.quien));
    (allOrders || []).forEach((o) => {
      const quien = (o.customer && o.customer.name) || "";
      if (o.trackingNumber && esHoy(o.shippedAt)) add(o.trackingNumber, o.carrier, quien);
      (o.guiasExtra || []).forEach((x) => { if (esHoy(x.at)) add(x.guia, x.paqueteria, quien); });
    });
    if (swmLoaded) swmData.envios.forEach((e) => {
      const quien = (e.direccion && e.direccion.nombre) || e.name || "";
      if (e.guia && (esHoy(e.guiaAt) || esHoy(e.enviadoAt))) add(e.guia, e.paqueteria, quien);
      (e.guiasExtra || []).forEach((x) => { if (esHoy(x.at)) add(x.guia, x.paqueteria, quien); });
    });
    ((pvData && pvData.apartados) || []).forEach((a) => { if (a.guia && esHoy(a.enviadoAt)) add(a.guia, a.paqueteria, a.name || ""); });
    return [...m.values()];
  }
  function pmDiaHTML(todos) {
    const cajas = pmDiaCajas(todos);
    const { lista, paqs } = pmDiaSurtir(cajas);
    const piezas = lista.reduce((t, p) => t + p.qty, 0);
    const guias = pmDiaGuiasHoy();
    const prodTxt = (p) => `${p.marca ? `<span class="meta">${escapeHtml(p.marca)} ·</span> ` : ""}${escapeHtml(p.nombre)}${p.variante ? ` · ${escapeHtml(p.variante)}` : ""}${p.tamano ? ` <span class="meta">(${escapeHtml(p.tamano)})</span>` : ""}`;
    return `<div class="swm-card" style="margin:10px 0;border:2px solid #f4b8cc;background:#fffafc;">
      <h4><span>🗓️ Envíos del día</span><button type="button" class="btn-secondary" data-pm-dia style="padding:4px 10px;font-size:12px;">Cerrar</button></h4>
      <div class="meta">${cajas.length} caja${cajas.length === 1 ? "" : "s"} lista${cajas.length === 1 ? "" : "s"} · ${piezas} pieza${piezas === 1 ? "" : "s"}${paqs.length ? ` · ${paqs.length} paquete${paqs.length === 1 ? "" : "s"} del almacén` : ""}. Si quitas una palomita en una clienta, eso tampoco sale aquí.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn-primary" data-pm-dia-imp="surtir" ${cajas.length ? "" : "disabled"}>🧺 Imprimir lista para surtir</button>
        <button type="button" class="btn-primary" data-pm-dia-imp="cajas" ${cajas.length ? "" : "disabled"}>📦 Imprimir hojas por caja</button>
      </div>
      ${lista.length ? `<div style="margin-top:10px;font-weight:700;">🧺 Qué sacar del inventario</div>
        <ul class="pis">${lista.map((p) => { const v = INV_VARIANT_RE.exec(p.nombre); const tono = [v ? v[2].replace(/^#/, "") : "", p.variante, p.tamano].filter(Boolean).join(" · ");
          return `<li class="pi">${miniHTML(itemImagen(p))}<span class="pi-t"><span class="pi-n">${escapeHtml(sinMarca(v ? v[1] : p.nombre, p.marca))}</span>${tono ? `<span class="pi-tono">${escapeHtml(tono)}</span>` : ""}<span class="pi-d">${[...p.quien].map(([n, q]) => `${escapeHtml(String(n).split(/\s+/).slice(0, 2).join(" "))}${q > 1 ? ` ×${q}` : ""}`).join(", ")}</span></span><span class="pi-r"><b class="pi-q${p.qty > 1 ? " varias" : ""}">×${p.qty}</b></span></li>`; }).join("")}</ul>` : ""}
      ${paqs.length ? `<div style="margin-top:10px;font-weight:700;">📦 Paquetes que sacar del almacén</div>
        <ul style="margin:4px 0 0;padding-left:18px;font-size:14px;">${paqs.map((x) => `<li>${escapeHtml(x.folio)}${x.tienda ? ` · ${escapeHtml(x.tienda)}` : ""} <span class="meta">— ${escapeHtml(x.quien)}</span></li>`).join("")}</ul>` : ""}
      <div style="margin-top:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><b>🏷️ Guías ${pmDiaDe() === hoyJuarez() ? "de hoy" : `del ${escapeHtml(new Date(`${pmDiaDe()}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }))}`} (${guias.length})</b>
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#6b6370;">Ver otro día <input type="date" data-pm-dia-fecha value="${pmDiaDe()}" max="${hoyJuarez()}" style="padding:6px 8px;border-radius:8px;border:1px solid #ddd;font-size:14px;"></label>
        ${pmDiaDe() !== hoyJuarez() ? `<button type="button" class="btn-secondary" data-pm-dia-hoy style="padding:4px 10px;font-size:12px;">Hoy</button>` : ""}</div>
      ${guias.length ? `<ul style="margin:4px 0 0;padding-left:18px;font-size:14px;">${guias.map((x) => `<li>${escapeHtml(x.guia)} <span class="meta">${escapeHtml([x.paqueteria, x.quien].filter(Boolean).join(" · "))}</span></li>`).join("")}</ul>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;"><button type="button" class="btn-primary" data-pm-dia-pdf="letter">🖨️ Todas las guías en un PDF (hoja carta)</button><button type="button" class="btn-secondary" data-pm-dia-pdf="thermal">🖨️ PDF para impresora térmica (4×6)</button></div>
        <div class="meta" data-pm-dia-pdf-msg style="margin-top:6px;"></div>`
        : `<div class="meta">Todavía no hay guías hoy. Conforme las hagas, aparecen aquí.</div>`}
    </div>`;
  }
  function pmDiaImprimirHTML(tipo, todos) {
    const cajas = pmDiaCajas(todos);
    const { lista, paqs } = pmDiaSurtir(cajas);
    const fecha = new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
    const prodTxt = (p) => `${p.marca ? `${escapeHtml(p.marca)} · ` : ""}${escapeHtml(p.nombre)}${p.variante ? ` · ${escapeHtml(p.variante)}` : ""}${p.tamano ? ` (${escapeHtml(p.tamano)})` : ""}`;
    let cuerpo = "";
    if (tipo === "surtir") {
      cuerpo = `<h1>🧺 Lista para surtir · ${escapeHtml(fecha)}</h1><p class="m">${cajas.length} cajas · ${lista.reduce((t, p) => t + p.qty, 0)} piezas</p>
        <table><thead><tr><th></th><th>Cant.</th><th>Producto</th><th>Para</th></tr></thead><tbody>${lista.map((p) => `<tr><td class="c">☐</td><td><b>${p.qty}</b></td><td>${prodTxt(p)}</td><td class="m">${[...p.quien].map(([n, q]) => `${escapeHtml(n)}${q > 1 ? ` ×${q}` : ""}`).join(", ")}</td></tr>`).join("")}</tbody></table>
        ${paqs.length ? `<h2>📦 Paquetes del almacén</h2><table><tbody>${paqs.map((x) => `<tr><td class="c">☐</td><td><b>${escapeHtml(x.folio)}</b></td><td>${escapeHtml(x.tienda)}</td><td class="m">${escapeHtml(x.quien)}</td></tr>`).join("")}</tbody></table>` : ""}`;
    } else {
      cuerpo = cajas.map(({ g, sel }) => {
        const d = pmDireccion(g);
        const filas = sel.map((x) => {
          const items = pmProductos(x);
          if (items) return items.map((it) => `<tr><td class="c">☐</td><td><b>${Number(it.qty) || 0}</b></td><td>${prodTxt({ marca: it.marca, nombre: it.nombre || it.sku || "", variante: it.variante, tamano: it.tamano })}</td><td class="m">${escapeHtml(x.titulo.replace(/^\S+\s/, ""))}</td></tr>`).join("");
          return `<tr><td class="c">☐</td><td><b>1</b></td><td>${escapeHtml(x.titulo.replace(/^\S+\s/, ""))}${x.detalle ? ` · ${escapeHtml(x.detalle)}` : ""}</td><td class="m"></td></tr>`;
        }).join("");
        return `<section><h1>📦 ${escapeHtml(g.nombre || g.email || "Clienta")}</h1>
          <p class="m">${escapeHtml([d.calle, d.colonia, d.ciudad, d.estado, d.cp].filter(Boolean).join(", "))}${d.telefono || g.tel ? ` · Tel. ${escapeHtml(d.telefono || g.tel)}` : ""}</p>
          <table><thead><tr><th></th><th>Cant.</th><th>Producto</th><th>De</th></tr></thead><tbody>${filas}</tbody></table>
          <p class="m" style="margin-top:14px;">Peso: ________ kg &nbsp;&nbsp; Guía: ______________________</p></section>`;
      }).join("");
    }
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${tipo === "surtir" ? "Lista para surtir" : "Hojas por caja"}</title><style>
      body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#2b1f25;margin:0;padding:16px;background:#fff}
      h1{font-size:20px;color:#b33660;margin:0 0 4px}h2{font-size:16px;margin:18px 0 4px}.m{color:#6b6370;font-size:13px}
      table{width:100%;border-collapse:collapse;margin-top:8px;font-size:14px}th{text-align:left;font-size:12px;color:#6b6370;border-bottom:1px solid #ddd;padding:6px}
      td{padding:7px 6px;border-bottom:1px solid #eee;vertical-align:top}.c{width:22px;font-size:18px}
      section{page-break-after:always;padding-bottom:10px}section:last-child{page-break-after:auto}
      .acc{display:flex;gap:8px;margin-bottom:14px}.acc button{border:1.5px solid #f4b8cc;background:#fde8f0;color:#b33660;border-radius:999px;padding:10px 18px;font-weight:700;font-size:15px}
      @media print{.acc{display:none}body{padding:0}}
    </style></head><body><div class="acc"><button type="button" data-imp-print>🖨️ Imprimir</button><button type="button" data-imp-close><svg class="ico-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg> Cerrar</button></div>${cuerpo || "<p>No hay nada listo.</p>"}</body></html>`;
  }
  document.getElementById("swm-panel").addEventListener("change", (e) => {
    const f = e.target.closest && e.target.closest("[data-pm-dia-fecha]");
    if (!f || !/^\d{4}-\d{2}-\d{2}$/.test(f.value)) return;
    pmDiaFecha = f.value === hoyJuarez() ? "" : f.value; pmDiaGuias = null;
    renderSwmAdmin(); pmDiaCargarGuias();
  });
  async function pmDiaCargarGuias() {
    try {
      const res = await fetch(`/.netlify/functions/admin-guias-dia?fecha=${pmDiaDe()}`, { headers: { "x-admin-key": adminKey } });
      const d = await res.json().catch(() => ({}));
      if (res.ok) pmDiaGuias = d.guias || [];
    } catch (err) { /* se queda con las que traen los pedidos */ }
    if (pmDia && currentView === "pm") renderSwmAdmin();
  }
  async function pmDiaPdf(btn, tamano) {
    const msg = document.querySelector("[data-pm-dia-pdf-msg]");
    const label = btn.textContent; btn.disabled = true; btn.textContent = "⏳ Juntando las guías…";
    try {
      const res = await fetch("/.netlify/functions/admin-guias-dia", {
        method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ fecha: pmDiaDe(), tamano, guias: pmDiaGuiasHoy().map((x) => x.guia) }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.pdf) throw new Error(d.error || "No se pudo armar el PDF.");
      const bin = atob(d.pdf); const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const nombre = `Guias-${pmDiaDe()}${tamano === "thermal" ? "-termica" : ""}.pdf`;
      const file = new File([bytes], nombre, { type: "application/pdf" });
      if (msg) msg.innerHTML = `✅ ${d.incluidas} guía${d.incluidas === 1 ? "" : "s"} en el PDF.${(d.fallas || []).length ? ` <span style="color:#b33660;">No pude bajar: ${d.fallas.map((f) => escapeHtml(f.guia)).join(", ")} (bájalas desde tu panel de la paquetería).</span>` : ""}`;
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: nombre }).catch(() => {}); }
      else { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); }
    } catch (err) { if (msg) msg.innerHTML = `<span style="color:#b33660;">${escapeHtml(err.message)}</span>`; else alert(err.message); }
    btn.disabled = false; btn.textContent = label;
  }

  // Quita de la vista el aviso y la caja abierta, y refresca contadores.
  function pmTerminar(card, data) {
    const c = pmCaja;
    if (!c) return;
    const wa = c.tel ? true : false;
    if (card.dataset.guiaKind === "orden" || card.dataset.guiaKind === "apartado") {
      const o = data.order || { trackingNumber: data.trackingNumber, carrier: data.carrier };
      const nCaja = c.orderIds.length + (c.apartadoIds || []).length;
      pmAviso = { nombre: c.nombre, tel: c.tel, html: `✅ Caja de ${escapeHtml(c.nombre || "la clienta")} lista: guía ${escapeHtml(o.trackingNumber || "")}${o.carrier ? ` (${escapeHtml(o.carrier)})` : ""}. ${nCaja === 1 ? "Su pedido ya está marcado enviado" : `Sus ${nCaja} pedidos ya están marcados enviados`} y se le avisó.${data.whatsappSent ? " Ya se le avisó por WhatsApp." : ""}`,
        texto: `Hola${c.nombre ? ` ${String(c.nombre).split(/\s+/)[0]}` : ""} 💕 ¡Ya salió tu caja! 📦 Paquetería: ${o.carrier || ""} · Guía: ${o.trackingNumber || ""}. Incluye todos tus pedidos. Cualquier cosa aquí estoy 🌸` };
    } else {
      const e = data.envio || {};
      pmAviso = { nombre: c.nombre, tel: c.tel, folio: e.folio || "", html: `✅ Caja ${escapeHtml(e.folio || "")} de ${escapeHtml(c.nombre || "la clienta")} lista. ${data.guiaAnticipada ? `Ya le llegó el cobro del envío (${formatPrice(e.cotizacion ? e.cotizacion.total : 0)}); cuando pague, sale su guía${c.orderIds.length ? " y sus pedidos se marcan enviados" : ""}.` : "Ya salió con su guía."}`,
        texto: `Hola${c.nombre ? ` ${String(c.nombre).split(/\s+/)[0]}` : ""} 💕 Ya preparé tu caja ${e.folio || ""} 📦. Te mandé el cobro del envío; entra aquí para pagarlo y en cuanto pague te llega tu guía: ${location.origin}/?ver=direccion-americana` };
    }
    pmCaja = null;
    pmDesmarcados.clear();
  }

  async function pmApi(url, body) {
    const res = await fetch(`/.netlify/functions/${url}`, { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
    return data;
  }
  const pmActualizaApartados = (data) => (data.apartados || []).forEach((u) => { const l = pvData && pvData.apartados; if (!l) return; const i = l.findIndex((x) => x.id === u.id); if (i >= 0) l[i] = { ...l[i], ...u }; });
  const pmActualizaOrdenes = (data) => (data.orders || []).forEach((u) => { const i = allOrders.findIndex((x) => x.id === u.id); if (i >= 0) allOrders[i] = u; });

  document.getElementById("swm-panel").addEventListener("click", async (e) => {
    const t = e.target;
    const f = t.closest("[data-pm-filtro]");
    if (f) { e.stopPropagation(); pmFiltro = f.dataset.pmFiltro; swmSearch = ""; renderSwmAdmin(); return; }
    if (t.closest("[data-pm-dia]")) { e.stopPropagation(); pmDia = !pmDia; renderSwmAdmin(); if (pmDia) { pmDiaCargarGuias(); window.scrollTo({ top: 0, behavior: "smooth" }); } return; }
    const imp = t.closest("[data-pm-dia-imp]");
    if (imp) { e.stopPropagation();
      const w = window.open("", "_blank");
      if (!w) { alert("Tu navegador bloqueó la ventana nueva. Permite ventanas emergentes para alpacca.mx."); return; }
      w.document.open(); w.document.write(pmDiaImprimirHTML(imp.dataset.pmDiaImp, pmGrupos())); w.document.close();
      // La ventana nueva no deja correr scripts propios (CSP): los botones se conectan desde aquí.
      const pb = w.document.querySelector("[data-imp-print]"), cb = w.document.querySelector("[data-imp-close]");
      if (pb) pb.addEventListener("click", () => { w.focus(); w.print(); });
      if (cb) cb.addEventListener("click", () => { w.close(); window.focus(); });
      return;
    }
    if (t.closest("[data-pm-dia-hoy]")) { e.stopPropagation(); pmDiaFecha = ""; pmDiaGuias = null; renderSwmAdmin(); pmDiaCargarGuias(); return; }
    const pdfB = t.closest("[data-pm-dia-pdf]");
    if (pdfB) { e.stopPropagation(); pmDiaPdf(pdfB, pdfB.dataset.pmDiaPdf); return; }
    if (t.closest("[data-pm-aviso-cerrar]")) { e.stopPropagation(); pmAviso = null; renderSwmAdmin(); return; }
    if (t.closest("[data-pm-cancelar]")) { e.stopPropagation(); pmCaja = null; renderSwmAdmin(); return; }
    const ec = t.closest("[data-pm-envio-checklist]");
    if (ec) {
      e.stopPropagation();
      const env = swmData.envios.find((x) => x.id === ec.dataset.pmEnvioChecklist);
      if (!env) return;
      const ords = (allOrders || []).filter((o) => o.cajaEnvioId === env.id && o.status === "paid" && !o.trackingNumber).map((o) => o.id);
      const aps = ((pvData && pvData.apartados) || pvApartadosLigeros || []).filter((a) => a.cajaEnvioId === env.id).map((a) => a.id);
      packOpenCaja({ orderIds: ords, apartadoIds: aps, paqueteIds: env.paqueteIds || [], nombre: env.name || "", cajaKey: `e:${env.id}` });
      return;
    }
    if (t.closest("[data-pm-checklist]")) { e.stopPropagation(); if (pmCaja) packOpenCaja({ orderIds: pmCaja.orderIds || [], apartadoIds: pmCaja.apartadoIds || [], paqueteIds: pmCaja.paqueteIds || [], nombre: pmCaja.nombre, cajaKey: pmCaja.envioId ? `e:${pmCaja.envioId}` : (pmCaja.orderIds || [])[0] ? `o:${pmCaja.orderIds[0]}` : pmCaja.key }); return; }
    const ver = t.closest("[data-pm-ver]");
    if (ver) { e.stopPropagation();
      // Sin volver a pintar todo (no se pierde lo que Mae haya escrito en la caja).
      const k = ver.dataset.pmVer;
      const fila = ver.closest("[data-pm-fila]");
      const abierto = fila && fila.nextElementSibling && fila.nextElementSibling.matches("[data-pm-prod]") ? fila.nextElementSibling : null;
      if (abierto) { abierto.remove(); pmAbiertos.delete(k); ver.textContent = "Ver productos ▾"; ver.setAttribute("aria-expanded", "false"); return; }
      const [tipo, ...rest] = k.split(":");
      const x = pmGrupos().flatMap((g) => g.entradas).find((y) => y.tipo === tipo && y.id === rest.join(":"));
      if (!x || !fila) return;
      fila.insertAdjacentHTML("afterend", pmProductosHTML(x));
      pmAbiertos.add(k); ver.textContent = "Ocultar ▴"; ver.setAttribute("aria-expanded", "true");
      return;
    }
    const chk = t.closest("[data-pm-chk]");
    if (chk) { e.stopPropagation();
      if (chk.checked) pmDesmarcados.delete(chk.dataset.pmChk); else pmDesmarcados.add(chk.dataset.pmChk);
      const card = chk.closest("[data-pm-card]");
      const g = pmGrupos().find((x) => x.id === card.dataset.pmCard);
      const b = card.querySelector("[data-pm-armar]");
      if (g && b) { const n = pmSeleccion(g).length; b.textContent = `📦 Armar caja con lo marcado (${n})`; b.disabled = !n; }
      return;
    }
    const at = t.closest("[data-pm-atendida]");
    if (at) {
      e.stopPropagation();
      at.disabled = true;
      try { await pmApi("admin-swm", { accion: "juntar_atendida", email: at.dataset.pmAtendida }); await loadSwm({ quiet: true }); } catch (err) { alert(err.message); }
      renderSwmAdmin();
      return;
    }
    const entr = t.closest("[data-pm-entregado]");
    if (entr) { e.stopPropagation();
      if (!confirm("¿Ya se lo entregaste en persona? Se marca como entregado.")) return;
      entr.disabled = true;
      await updateStage([entr.dataset.pmEntregado], "entregado");
      renderSwmAdmin();
      return;
    }
    const ya = t.closest("[data-pm-ya]");
    if (ya) { e.stopPropagation();
      ya.disabled = true;
      try { pmActualizaOrdenes(await pmApi("admin-link-orders", { orderId: ya.dataset.pmYa, espera: false })); showToast("▶️ Listo: ya puede salir."); applyFilters(); } catch (err) { alert(err.message); ya.disabled = false; }
      renderSwmAdmin();
      return;
    }
    // Juárez: sus paquetes marcados se entregan en persona (sin guía) y pasan a entregados.
    const pers = t.closest("[data-pm-personal]");
    if (pers) { e.stopPropagation();
      const g = pmGrupos().find((x) => x.id === pers.dataset.pmPersonal);
      if (!g) return;
      const paqs = pmSeleccion(g).filter((x) => x.tipo === "paquete");
      if (!paqs.length) { alert("Marca con la palomita los paquetes que le entregaste."); return; }
      const otros = pmSeleccion(g).length - paqs.length;
      if (!confirm(`¿Marcar como entregado en persona ${paqs.map((x) => x.p.folio).join(", ")}? Le llega un correo avisándole.${otros ? `\n(Los pedidos de la tienda marcados no se tocan.)` : ""}`)) return;
      pers.disabled = true;
      try { await pmApi("admin-swm", { accion: "enviar_directo", personal: true, email: g.email, paqueteIds: paqs.map((x) => x.id), avisar: true }); showToast("📍 Listo: marcado como entregado en persona."); await loadSwm({ quiet: true }); }
      catch (err) { alert(err.message); pers.disabled = false; }
      renderSwmAdmin();
      return;
    }
    const armar = t.closest("[data-pm-armar]");
    if (armar) { e.stopPropagation();
      const g = pmGrupos().find((x) => x.id === armar.dataset.pmArmar);
      if (!g) return;
      const sel = pmSeleccion(g);
      if (!sel.length) return;
      const ords = sel.filter((x) => x.tipo === "pedido");
      const paqs = sel.filter((x) => x.tipo === "paquete");
      const aps = sel.filter((x) => x.tipo === "apartado");
      const envs = sel.filter((x) => x.tipo === "envio");
      if (envs.length) {
        // Juntar sus pedidos en el envío de su dirección americana que ya existe.
        if (envs.length > 1) { alert("Solo se puede juntar con un envío a la vez. Quita la palomita a uno."); return; }
        const env = envs[0].e;
        armar.disabled = true;
        try {
          if (paqs.length) {
            const r = await pmApi("admin-swm", { accion: "agregar_a_envio", id: env.id, paqueteIds: paqs.map((x) => x.id) });
            if (r.envio) Object.assign(env, r.envio);
            await loadSwm({ quiet: true });
          }
          if (ords.length) pmActualizaOrdenes(await pmApi("admin-link-orders", { orderIds: ords.map((x) => x.id), cajaEnvioId: env.id }));
          if (aps.length) pmActualizaApartados(await pmApi("admin-preventa", { accion: "caja_envio", ids: aps.map((x) => x.id), cajaEnvioId: env.id }));
        } catch (err) { alert(err.message); armar.disabled = false; return; }
        // También lo que ya se había metido antes a esta caja (para que su peso cuente al cotizar).
        const enCaja = [...ords, ...g.entradas.filter((x) => x.tipo === "pedido" && x.o.cajaEnvioId === env.id && !ords.some((y) => y.id === x.id))];
        const apsCaja = [...aps, ...g.entradas.filter((x) => x.tipo === "apartado" && x.a.cajaEnvioId === env.id && !aps.some((y) => y.id === x.id))];
        pmCaja = { key: g.id, nombre: g.nombre, tel: g.tel, email: g.email, orderIds: enCaja.map((x) => x.id), apartadoIds: apsCaja.map((x) => x.id), paqueteIds: [...(env.paqueteIds || [])],
          kgOrdenes: [...enCaja, ...apsCaja].reduce((s, x) => s + (x.kg || 0), 0),
          pagado: enCaja.reduce((s, x) => s + (Number(x.o.shippingNacionalMXN) || 0), 0) + apsCaja.reduce((s, x) => s + (Number(x.a.envio) || 0), 0),
          dir: env.direccion || pmDireccion(g), paso: "guia", envioId: env.id, orderId: "", apartadoId: "" };
        applyFilters();
        renderSwmAdmin();
        const el = document.querySelector(`[data-pm-card="${CSS.escape(g.id)}"] [data-swm-id]`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      const kgOrdenes = [...ords, ...aps].reduce((s, x) => s + (x.kg || 0), 0);
      // Pedidos marcados con direcciones distintas: no se juntan en una sola guía.
      const dirsSel = new Map([...ords, ...aps].map((x) => [x, pmDirDe(x)]).filter(([, d]) => d).map(([x, d]) => [d.key, d.txt]));
      if (dirsSel.size > 1 && !confirm(`⚠️ Marcaste pedidos que van a direcciones diferentes:\n\n${[...dirsSel.values()].map((t) => "📍 " + t).join("\n")}\n\nLo normal es armar una caja por dirección. ¿Juntarlos de todos modos en una sola caja?`)) return;
      // La dirección de la caja es la del pedido marcado (no la del último pedido de la clienta).
      const o1 = ords.map((x) => x.o).find((o) => o.customer && /^\d{5}$/.test(String(o.customer.cp || "").trim()) && String(o.customer.street || "").trim());
      const dirBase = o1 ? { nombre: o1.customer.name || g.nombre || "", telefono: o1.customer.phone || g.tel || "", calle: o1.customer.street || "", colonia: o1.customer.colonia || "", ciudad: o1.customer.municipio || "", estado: o1.customer.estado || "", cp: o1.customer.cp || "", referencias: o1.customer.referencias || "" } : pmDireccion(g);
      const dirAp = aps[0] && aps[0].a.direccion && aps[0].a.direccion.cp ? { ...dirBase, ...aps[0].a.direccion } : dirBase;
      pmCaja = { key: g.id, nombre: g.nombre, tel: g.tel, email: g.email, orderIds: ords.map((x) => x.id), apartadoIds: aps.map((x) => x.id), paqueteIds: paqs.map((x) => x.id), kgOrdenes,
        pagado: paqs.length ? ords.reduce((s, x) => s + (Number(x.o.shippingNacionalMXN) || 0), 0) + aps.reduce((s, x) => s + (Number(x.a.envio) || 0), 0) : 0,
        // Lo que ya pagó de envío en estos pedidos/apartados (para verlo al hacer la guía).
        pagadoEnvio: ords.reduce((s, x) => s + (Number(x.o.shippingNacionalMXN != null ? x.o.shippingNacionalMXN : x.o.shippingMXN) || 0), 0) + aps.reduce((s, x) => s + (Number(x.a.envio) || 0), 0), dir: ords.length ? dirBase : dirAp, paso: "dir", envioId: "", orderId: "", apartadoId: "" };
      if (!paqs.length) {
        // Solo pedidos de la tienda: se ligan (para que salgan juntos) y se pasa directo a la guía.
        armar.disabled = true;
        try {
          if (ords.length > 1) pmActualizaOrdenes(await pmApi("admin-link-orders", { orderIds: ords.map((x) => x.id) }));
        } catch (err) { alert(err.message); pmCaja = null; armar.disabled = false; return; }
        pmCaja.orderId = ords[0] ? ords[0].id : ""; pmCaja.apartadoId = aps[0] ? aps[0].id : ""; pmCaja.paso = "guia";
      }
      renderSwmAdmin();
      const el = document.querySelector(`[data-pm-card="${CSS.escape(g.id)}"] [data-swm-id], [data-pm-card="${CSS.escape(g.id)}"] [data-pmf]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (t.closest("[data-pm-dir-seguir]")) { e.stopPropagation();
      const box = t.closest("[data-pm-card]");
      const v = (k) => (box.querySelector(`[data-pmf="${k}"]`) || {}).value?.trim() || "";
      const dir = { nombre: v("nombre"), telefono: v("telefono"), calle: v("calle"), colonia: v("colonia"), ciudad: v("ciudad"), estado: v("estado"), cp: v("cp"), referencias: v("referencias") };
      const err = box.querySelector("[data-pm-err]");
      if (!dir.nombre || !dir.telefono || !dir.calle || !dir.ciudad || !/^\d{5}$/.test(dir.cp)) { err.textContent = "Completa nombre, teléfono, calle y número, ciudad y código postal de 5 dígitos."; return; }
      const btn = t.closest("[data-pm-dir-seguir]");
      btn.disabled = true; btn.textContent = "Preparando la caja…";
      try {
        const r = await pmApi("admin-swm", { accion: "crear_envio", email: pmCaja.email, paqueteIds: pmCaja.paqueteIds, direccion: dir });
        if (pmCaja.orderIds.length) pmActualizaOrdenes(await pmApi("admin-link-orders", { orderIds: pmCaja.orderIds, cajaEnvioId: r.envio.id }));
        if ((pmCaja.apartadoIds || []).length) pmActualizaApartados(await pmApi("admin-preventa", { accion: "caja_envio", ids: pmCaja.apartadoIds, cajaEnvioId: r.envio.id }));
        // Lo que ya cerró en el checklist pasa al envío nuevo.
        const keyAntes = (pmCaja.orderIds || [])[0] ? `o:${pmCaja.orderIds[0]}` : pmCaja.key;
        const cajasTmp = packCajasDe(keyAntes);
        await loadSwm({ quiet: true });
        if (cajasTmp.length) { packCajasPoner(`e:${r.envio.id}`, cajasTmp); packCajasPoner(keyAntes, []); }
        pmCaja.dir = dir; pmCaja.envioId = r.envio.id; pmCaja.paso = "guia";
        await loadSwm({ quiet: true });
        applyFilters();
      } catch (ex) { err.textContent = ex.message; btn.disabled = false; btn.textContent = "Seguir: elegir paquetería ›"; return; }
      renderSwmAdmin();
      return;
    }
  }, true);

  /* ---------- 🛍️ Personal shopper: las compras que Mae hace por sus
     clientas, en un solo lugar: factura → cobro → compra → cruce →
     dirección y envío. Usa la misma información y los mismos botones que
     Dirección americana (comparten el panel swm-panel). ---------- */
  let swmModo = ""; // "ps" = vista de Personal shopper
  const PS_AYUDA = "Aquí está todo lo que compras tú por tus clientas, en tienda o en línea (lo que ellas compran por su cuenta está en Dirección americana). 1) Compra en tienda: toca “🧾 Nueva factura”, busca a la clienta, sube la foto de tu factura y pon el total en pesos. Compra en línea: “🛒 Nueva cotización” con los artículos en dólares; cuando la pague, la compras y la registras con “Ya compré”. También llegan aquí las que te piden en “Que Mae compre por mí”. 2) Mándale el link por WhatsApp: ahí ve la foto de su factura y paga con tarjeta o transferencia. Si te paga por fuera, toca “✅ Ya me pagó (por fuera)”. 3) En cuanto paga, pasa sola a “🚚 Por enviar” y le pido su dirección de envío. 4) Cuando la cruces, toca “🇲🇽 Ya cruzó a México” con el peso: su envío se arma solo con la dirección que puso. 5) Genera la guía: a ella le llega el cobro del envío y en cuanto paga, le llega su guía. Si no tiene dirección, toca “📍 Pedirle su dirección por WhatsApp”.";
  let psTab = "cobrar";
  let psNuevaTipo = "tienda"; // "tienda" (factura en foto) o "linea" (cotización con artículos en dólares)
  const psPaquetes = (c) => (c.paqueteIds || []).map((id) => swmData.paquetes.find((p) => p.id === id)).filter(Boolean);
  const psEnvios = (c) => { const ids = new Set(c.paqueteIds || []); return swmData.envios.filter((e) => e.status !== "cancelado" && (e.paqueteIds || []).some((x) => ids.has(x))); };
  function psEtapa(c) {
    if (c.status === "cancelado") return "terminadas";
    if (["solicitud", "cotizado"].includes(c.status)) return "cobrar";
    if (c.status === "pagado") return "pagadas";
    const ps = psPaquetes(c).filter((p) => p.status !== "cancelado");
    return ps.length && ps.every((p) => ["enviado", "entregado"].includes(p.status)) ? "terminadas" : "envio";
  }
  // Dentro de "Por enviar": en qué va cada compra, paquete por paquete.
  let psDonde = "llegar";
  let psDondeElegido = false;
  const PS_FASES = [
    ["pedir", "🛒 Por pedir"],
    ["llegar", "⏳ Por llegar"],
    ["usa", "🇺🇸 En dirección americana"],
    ["mx", "🇲🇽 En México"],
    ["enviados", "🚚 Enviados"],
    ["entregados", "🎁 Entregados"],
  ];
  // Una compra con paquetes en distintas etapas sale en cada una de ellas.
  // Una compra que solo es la diferencia de otra (ej. C-0032 de C-0031) no trae
  // paquete propio: va en el de la compra principal y sigue sus etapas.
  function psPrincipal(c) {
    if (!c.diferenciaDeId || psPaquetes(c).some((p) => p.status !== "cancelado")) return null;
    const m = swmData.compras.find((x) => x.id === c.diferenciaDeId);
    return m && m !== c ? m : null;
  }
  // Diferencia ya pagada de una compra que Mae ya hizo: no hay nada que comprar.
  function psDifHecha(c) {
    const m = c.status === "pagado" && psPrincipal(c);
    return !!m && m.status === "comprado";
  }
  function psFasesDe(c) {
    if (c.status === "cancelado") return [];
    if ((c.status === "comprado" || psDifHecha(c)) && psPrincipal(c)) return psFasesDe(psPrincipal(c));
    if (c.status === "pagado") return ["pedir"];
    if (c.status !== "comprado") return [];
    const ps = psPaquetes(c).filter((p) => p.status !== "cancelado");
    if (!ps.length) return ["llegar"];
    const out = new Set();
    // El paquete se queda "enviado"; lo que se marca "entregado" es su envío.
    const entregados = new Set(swmData.envios.filter((e) => e.status === "entregado").flatMap((e) => e.paqueteIds || []));
    ps.forEach((p) => {
      if (p.status === "entregado" || entregados.has(p.id)) out.add("entregados");
      else if (p.status === "enviado") out.add("enviados");
      else if (psPaqEnMexico(p)) out.add("mx");
      else if (p.receivedAt || ["recibido", "recibido_usa"].includes(p.status)) out.add("usa");
      else out.add("llegar");
    });
    return [...out];
  }
  const psPaqEnMexico = (p) => !!p.enMexicoAt || ["en_mexico", "en_envio", "enviado", "entregado"].includes(p.status);

  // Desde cuándo está la compra en esa etapa (el paquete más viejo en ella) y
  // cuántos días se le da antes de marcarla como atrasada.
  const PS_FASE_DIAS = { pedir: 2, llegar: 10, usa: 5, mx: 3, enviados: 7 };
  function psDesdeEnFase(c, fase) {
    if (fase !== "pedir" && c.status === "comprado" && psPrincipal(c)) return psDesdeEnFase(psPrincipal(c), fase);
    const t = (x) => (x ? new Date(x).getTime() : NaN);
    if (fase === "pedir") return t((c.pago && c.pago.paidAt) || c.updatedAt);
    const entregados = new Set(swmData.envios.filter((e) => e.status === "entregado").flatMap((e) => e.paqueteIds || []));
    const envioDe = (p) => swmData.envios.find((e) => (e.paqueteIds || []).includes(p.id));
    const fechas = psPaquetes(c).filter((p) => p.status !== "cancelado").map((p) => {
      const enEntregado = p.status === "entregado" || entregados.has(p.id);
      const f = enEntregado ? "entregados" : p.status === "enviado" ? "enviados" : psPaqEnMexico(p) ? "mx" : (p.receivedAt || ["recibido", "recibido_usa"].includes(p.status)) ? "usa" : "llegar";
      if (f !== fase) return NaN;
      const e = envioDe(p);
      return { llegar: t(p.createdAt), usa: t(p.receivedAt), mx: t(p.enMexicoAt), enviados: t(e && e.enviadoAt), entregados: t(e && e.entregadoAt) }[f];
    }).filter((x) => !isNaN(x));
    if (!fechas.length) return fase === "llegar" ? t(c.updatedAt) : NaN;
    return Math.min(...fechas);
  }
  const psDiasEn = (c, fase) => { const d = psDesdeEnFase(c, fase); return isNaN(d) ? null : Math.floor((Date.now() - d) / 864e5); };
  const psAtrasada = (c, fase) => { const lim = PS_FASE_DIAS[fase]; const d = psDiasEn(c, fase); return lim != null && d != null && d > lim; };
  const PS_FASE_TXT = { pedir: "pagada sin pedir", llegar: "en camino a la dirección americana", usa: "en la dirección americana", mx: "en México sin mandar", enviados: "en camino con la paquetería", entregados: "entregada" };
  // Comprobantes que subió la clienta (de la compra o del envío de su caja) y Mae no ha revisado.
  const psEnRevision = (c) => c.status !== "cancelado" && ((c.pago && c.pago.status === "revision") || psEnvios(c).some((e) => e.pago && e.pago.status === "revision"));
  const PS_TABS = [
    ["revisar", "🔎 Por revisar"],
    ["cobrar", "💳 Por cobrar"],
    ["pagadas", "✅ Pagadas"],
    ["envio", "🚚 Por enviar"],
    ["terminadas", "🎁 Terminadas"],
  ];
  const psCasilleroLink = () => `${location.origin}/?ver=direccion-americana`;
  function psDireccionWa(c, cruzo) {
    const wa = waLinkFromPhone(c.phone);
    const nombre = String(c.name || "").split(/\s+/)[0];
    const txt = `Hola${nombre ? ` ${nombre}` : ""} 💕 ${cruzo ? `Tu compra ${c.folio} ya está en México 🇲🇽` : `Ya tengo tu compra ${c.folio} 🛍️`}. Para mandártela necesito tu dirección: ponla aquí en "Tu dirección de envío en México" (entra con tu correo ${c.email}) y en cuanto la tenga te llega el cobro del envío.\n${psCasilleroLink()}`;
    return wa ? `${wa}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`;
  }
  // Le avisa a la clienta lo que sigue según cómo va su compra.
  function psSiguienteHTML(c) {
    const pk = psPaquetes(c).filter((p) => p.status !== "cancelado");
    const envs = psEnvios(c);
    const out = [];
    if (c.status === "pagado") {
      out.push(c.yaComprado
        ? `<button type="button" class="btn-secondary" data-ps-en-mano="${escapeHtml(c.id)}">📦 Pasar a “Por enviar”</button><span class="meta">Normalmente pasa solo al pagarse.</span>`
        : `<span class="meta">Cuando la compres, llena abajo "Ya compré" con su número de orden.</span>`);
    }
    if (c.status === "comprado") {
      const cruzo = pk.some((p) => p.enMexicoAt);
      const sinEnvio = cruzo && !envs.length;
      if (sinEnvio) out.push(`<div class="meta" style="color:#b33660;font-weight:700;">⚠️ Ya cruzó pero todavía no tiene su dirección de envío guardada: pídesela.</div>`);
      if (!envs.length) out.push(`<a class="btn-secondary" style="text-decoration:none;padding:6px 12px;font-size:13px;" target="_blank" rel="noopener" href="${escapeHtml(psDireccionWa(c, cruzo))}">📍 Pedirle su dirección por WhatsApp</a>`);
    }
    return out.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;">${out.join("")}</div>` : "";
  }
  let psVerEnviados = false;
  let psFaseCard = "";
  function psCard(c) {
    const pk = psPaquetes(c).filter((p) => !["enviado", "entregado", "cancelado"].includes(p.status) || psEtapa(c) === "terminadas" || psVerEnviados);
    const envs = psEnvios(c);
    const enEnvio = new Set(envs.flatMap((e) => e.paqueteIds || []));
    return `<div class="ps-wrap" style="border:2px solid #f6dfe7;border-radius:18px;padding:10px;margin:12px 0;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px;">
        ${psFaseCard ? (() => { const d = psDiasEn(c, psFaseCard); if (d == null) return ""; const tarde = psAtrasada(c, psFaseCard); return `<span style="font-size:13px;font-weight:700;border-radius:999px;padding:4px 10px;${tarde ? "background:#fde2e4;color:#b3261e" : "background:#f3eef7;color:#5f4b6e"}">${tarde ? "⚠️" : "⏱"} ${d === 0 ? "Hoy" : `${d} día${d === 1 ? "" : "s"}`} ${PS_FASE_TXT[psFaseCard]}${tarde ? (psFaseCard === "enviados" ? " · ¿ya se entregó?" : " · revisar") : ""}</span>`; })() : ""}
        ${c.yaComprado ? `<span class="meta">🛒 Comprado en tienda${c.fechaCompra ? ` el ${escapeHtml(new Date(`${c.fechaCompra}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long" }))}` : ""}</span>` : ""}
      </div>
      ${swmCompraCard(c)}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        ${(c.facturaFotos || []).length
          ? c.facturaFotos.map((f, i) => `<button type="button" class="btn-secondary" data-swm-file="foto/${escapeHtml(f)}" style="padding:6px 12px;font-size:13px;">🧾 Factura${c.facturaFotos.length > 1 ? ` ${i + 1}` : ""}</button>`).join("")
          : `<button type="button" class="btn-secondary" data-ps-factura="${escapeHtml(c.id)}" style="padding:6px 12px;font-size:13px;">📄 Ver / descargar factura</button>`}
      </div>
      ${psSiguienteHTML(c)}
      ${(() => {
        const sueltos = pk.filter((p) => !enEnvio.has(p.id));
        if (!sueltos.length && !envs.length) return "";
        swmCompacto = true;
        try {
          return `<div class="ps-sub"><div class="ps-sub-t">📦 Paquetes y envío de esta compra</div>${sueltos.map(swmPaqueteCard).join("")}${envs.map(swmEnvioCard).join("")}</div>`;
        } finally { swmCompacto = false; }
      })()}
    </div>`;
  }

  function renderPsAdmin() {
    const label = document.querySelector("#swm-panel .filters-label");
    if (label) label.textContent = "🛍️ Personal shopper";
    const ayuda = document.querySelector("#swm-panel details.help p");
    if (ayuda) ayuda.textContent = PS_AYUDA;
    const compras = swmData.compras;
    const enTab = (c, k) => (k === "revisar" ? psEnRevision(c) : psEtapa(c) === k);
    const cuenta = (k) => compras.filter((c) => enTab(c, k)).length;
    if (psTab === "revisar" && !cuenta("revisar")) psTab = "cobrar";
    document.getElementById("swm-filters").innerHTML = `${PS_TABS.filter(([k]) => !["pagadas", "revisar"].includes(k) || cuenta(k) || psTab === k).map(([k, l]) => `<button type="button" class="btn-secondary ${psTab === k ? "on" : ""}" data-ps-tab="${k}">${l} (${cuenta(k)})</button>`).join("")}
      <input type="search" id="swm-search" placeholder="🔍 Busca por clienta, folio, tienda, producto…" value="${escapeHtml(swmSearch)}" style="flex:1;min-width:200px;padding:10px 12px;border-radius:8px;border:1px solid #ddd;font-size:14px;">
      ${ordenSelectHTML("ps", SWM_ORDEN, "reciente")}
      <button type="button" class="btn-primary" data-swm-nc-toggle data-ps-tipo="tienda" title="Compra en tienda">🧾 Nueva factura</button>
      <button type="button" class="btn-secondary" data-swm-nc-toggle data-ps-tipo="linea" title="Compra en línea">🛒 Nueva cotización</button>
      <div id="swm-nc-box" style="width:100%;">${swmNuevaCompraOpen ? swmNuevaCompraForm(null, { ps: psNuevaTipo !== "linea" }) : ""}</div>`;
    const q = swmSearch.trim();
    const match = (c) => !q || swmMatches(c, q) || buscaEnTodo((c.cotizacion && c.cotizacion.items || []).map((x) => x.nombre), q)
      || psPaquetes(c).some((p) => swmMatches(p, q)) || psEnvios(c).some((e) => swmMatches(e, q));
    const porDonde = psTab === "envio" && !q;
    const enEtapa = compras.filter((c) => enTab(c, psTab));
    // Las 6 etapas toman todas las compras (también las pagadas sin pedir y las ya enviadas).
    const enFase = (k) => compras.filter((c) => psFasesDe(c).includes(k));
    const nDonde = (k) => enFase(k).length;
    // Si no has elegido etapa, abre en la primera que tenga algo pendiente.
    if (porDonde && !psDondeElegido && !nDonde(psDonde)) psDonde = (PS_FASES.find(([k]) => !["enviados", "entregados"].includes(k) && nDonde(k)) || [psDonde])[0];
    const nTarde = (k) => enFase(k).filter((c) => psAtrasada(c, k)).length;
    let lista = ordenarCon("ps", q ? compras.filter(match) : porDonde ? enFase(psDonde) : enEtapa, SWM_ORDEN, "reciente");
    // En cada etapa primero lo que lleva más tiempo esperando (en entregados, lo más reciente).
    if (porDonde && psDonde !== "entregados") lista = lista.slice().sort((a, b) => (psDesdeEnFase(a, psDonde) || 0) - (psDesdeEnFase(b, psDonde) || 0));
    psVerEnviados = porDonde && ["enviados", "entregados"].includes(psDonde);
    psFaseCard = porDonde ? psDonde : "";
    const tardeHoy = porDonde ? nTarde(psDonde) : 0;
    const donde = porDonde ? `<div class="pills" style="margin:0 0 12px;">${PS_FASES.map(([k, l]) => { const t = nTarde(k); return `<button type="button" class="btn-secondary ${psDonde === k ? "on" : ""}" data-ps-donde="${k}">${l.replace(/^[^\p{L}]+/u, "")}<span class="cnt${t ? " mal" : ""}">${nDonde(k)}${t ? " ⚠️" : ""}</span></button>`; }).join("")}</div>`
      + (tardeHoy ? `<div class="meta" style="color:#b3261e;font-weight:700;margin:-4px 0 10px;">⚠️ ${tardeHoy} compra${tardeHoy === 1 ? "" : "s"} lleva${tardeHoy === 1 ? "" : "n"} más de ${PS_FASE_DIAS[psDonde]} días ${PS_FASE_TXT[psDonde]}. ${psDonde === "enviados" ? " Si ya les llegó, márcalas como entregadas." : psDonde === "llegar" ? " Revisa su rastreo: puede que ya hayan llegado y falte registrarlas, o que se hayan perdido." : ""} Van primero.</div>` : "") : "";
    const vacioFase = { pedir: "No hay compras pagadas por pedir.", llegar: "No hay compras en camino a la dirección americana.", usa: "No hay compras esperando en la dirección americana.", mx: "No hay compras en México por mandar.", enviados: "No hay compras enviadas en camino.", entregados: "Todavía no hay compras entregadas." };
    const vacio = { revisar: "No hay comprobantes por revisar.", cobrar: "No hay facturas por cobrar. Toca “🧾 Nueva factura” para hacer una.", pagadas: "No hay compras pagadas pendientes de comprar.", envio: vacioFase[psDonde] || "No hay compras aquí.", terminadas: "Todavía no hay compras terminadas." }[psTab];
    document.getElementById("swm-empty").style.display = "none";
    document.getElementById("swm-list").innerHTML = (q ? globalHitsHTML(q, "ps") : "") + donde
      + (lista.map(psCard).join("") || `<p style="color:#5f5866;font-size:14px;">${q ? `No encontré nada con "${escapeHtml(q)}".` : vacio}</p>`);
  }

  /* Factura para mandarle a la clienta (se abre en otra pestaña; de ahí se
     imprime o se guarda en PDF). */
  function psFacturaHTML(c) {
    const q = c.cotizacion || {};
    const items = (q.items || []).filter((x) => !x.envio);
    const envioTienda = (q.items || []).find((x) => x.envio);
    const usd = (n) => `US$${(Number(n) || 0).toFixed(2)}`;
    const conUSD = items.some((x) => x.precioUSD > 0);
    const subUSD = items.reduce((t, x) => t + (x.precioUSD || 0) * x.cantidad, 0);
    const tax = q.taxPct != null ? q.taxPct : 0;
    const taxUSD = Math.round(subUSD * tax) / 100;
    const totUSD = subUSD + taxUSD + (envioTienda ? envioTienda.precioUSD || 0 : 0);
    const fecha = new Date(c.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
    const pagada = c.pago && c.pago.status === "pagado";
    const fila = (a, b, strong) => `<tr${strong ? ' class="strong"' : ""}><td>${a}</td><td class="r">${b}</td></tr>`;
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Factura ${escapeHtml(c.folio)} · Alpacca</title>
<style>
  body{font-family:Inter,system-ui,sans-serif;color:#2b1f25;background:#fdf2f6;margin:0;padding:24px 12px;}
  .hoja{max-width:720px;margin:0 auto;background:#fff;border-radius:18px;padding:28px 24px;box-shadow:0 2px 20px rgba(196,70,110,.08);}
  .top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;border-bottom:2px solid #f6dfe7;padding-bottom:16px;}
  .top img{height:56px} h1{font-size:20px;margin:0 0 4px;color:#c4466e} .muted{color:#7d6570;font-size:13px;line-height:1.5}
  table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px} th{text-align:left;font-size:12px;color:#7d6570;border-bottom:1px solid #f6dfe7;padding:8px 6px}
  td{padding:8px 6px;border-bottom:1px solid #f9edf2;vertical-align:top} .r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
  .tot{margin-top:14px;margin-left:auto;max-width:360px;font-size:14px} .tot td{border:none;padding:4px 6px} .tot .strong td{font-size:18px;font-weight:800;color:#c4466e;border-top:2px solid #f6dfe7;padding-top:10px}
  .pill{display:inline-block;border-radius:999px;padding:4px 12px;font-weight:700;font-size:13px} .ok{background:#eaf8f0;color:#17803d} .pend{background:#fff1d8;color:#8a5a00}
  .pagar{margin-top:18px;background:#fdf2f6;border-radius:12px;padding:12px 14px;font-size:14px;word-break:break-all}
  .acc{max-width:720px;margin:14px auto 0;display:flex;gap:8px;justify-content:center} .acc button{border:1.5px solid #f4b8cc;background:#fde8f0;color:#b33660;border-radius:999px;padding:10px 18px;font-weight:700;font-size:14px;cursor:pointer}
  @media print{body{background:#fff;padding:0}.hoja{box-shadow:none}.acc{display:none}}
</style></head><body>
<div class="acc" style="margin:0 auto 12px;justify-content:flex-start;"><button type="button" data-fac-cerrar>← Regresar al admin</button></div>
<div class="hoja">
  <div class="top">
    <div><img src="${location.origin}/assets/logo-wordmark.png" alt="Alpacca"><div class="muted">Personal shopper · alpacca.mx</div></div>
    <div style="text-align:right"><h1>Factura ${escapeHtml(c.folio)}</h1><div class="muted">${fecha}${c.fechaCompra ? `<br>Compra en tienda: ${escapeHtml(new Date(`${c.fechaCompra}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }))}` : ""}${c.tienda ? `<br>Tienda: ${escapeHtml(c.tienda)}` : ""}</div>
      <div style="margin-top:6px;"><span class="pill ${pagada ? "ok" : "pend"}">${pagada ? "✅ Pagada" : "⏳ Pendiente de pago"}</span></div></div>
  </div>
  <div class="muted" style="margin-top:12px;">Para: <b style="color:#2b1f25">${escapeHtml(c.name || "")}</b>${c.phone ? ` · ${escapeHtml(c.phone)}` : ""}</div>
  <table><thead><tr><th>Cant.</th><th>Artículo</th>${conUSD ? '<th class="r">Precio c/u</th><th class="r">Importe</th>' : '<th class="r">Importe</th>'}</tr></thead><tbody>
    ${items.map((x) => `<tr><td>${x.cantidad}</td><td>${escapeHtml(x.nombre)}${x.tono ? `<div class="muted">${escapeHtml(x.tono)}</div>` : ""}</td>${conUSD ? `<td class="r">${usd(x.precioUSD)}</td><td class="r">${usd(x.precioUSD * x.cantidad)}</td>` : `<td class="r">${formatPrice(x.precio * x.cantidad)}</td>`}</tr>`).join("")}
  </tbody></table>
  <table class="tot"><tbody>
    ${conUSD ? fila("Subtotal", usd(subUSD)) + (tax ? fila(`Tax (${tax}%)`, usd(taxUSD)) : "") + (envioTienda ? fila("Envío de la tienda", usd(envioTienda.precioUSD)) : "") + fila("Total en dólares", usd(totUSD)) + (q.tipoCambio ? fila(`Tipo de cambio`, `$${Number(q.tipoCambio).toFixed(2)} MXN`) : "") : ""}
    ${fila("Productos en pesos", formatPrice(q.productos))}
    ${q.cruce ? fila("Comisión y cruce a México (15%)", formatPrice(q.cruce)) : ""}
    ${q.descuento ? fila(`Descuento${q.cupon ? ` (${escapeHtml(q.cupon)})` : ""}`, `−${formatPrice(q.descuento)}`) : ""}
    ${fila("Total a pagar", formatPrice(q.total), true)}
  </tbody></table>
  ${pagada ? "" : `<div class="pagar">💳 Págala con tarjeta o transferencia aquí: <b>${escapeHtml(swmCompraLink(c))}</b></div>`}
  <p class="muted" style="margin-top:14px;">${c.cobro === "comision" ? "El cruce a México ya va incluido. " : "El cruce a México se cobra por peso cuando se envíe. "}El envío dentro de México se cobra aparte cuando tu compra cruce, según tu dirección.</p>
</div>
<div class="acc" style="flex-wrap:wrap;"><button type="button" data-fac-print>📄 Guardar PDF o imprimir</button><button type="button" data-fac-cerrar><svg class="ico-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg> Cerrar y regresar al admin</button></div>
<p class="muted acc" style="justify-content:center;">Para guardarla en PDF: toca “Guardar PDF o imprimir” y elige “Guardar como PDF” (en iPhone: Compartir → Guardar en Archivos).</p>
</body></html>`;
  }

  const swmRec = (x) => (Array.isArray(x) ? x[1] : x) || {};
  const SWM_ORDEN = ordenOpciones({
    fecha: (x) => swmRec(x).createdAt,
    total: (x) => { const r = swmRec(x); return Number((r.cotizacion && r.cotizacion.total) || (r.pago && r.pago.monto)) || 0; },
    kg: (x) => { const r = swmRec(x); return Number(r.cobrable) || Number(r.kg) || 0; },
    piezas: (x) => { const r = swmRec(x); return (r.articulos || []).reduce((t, a) => t + (Number(a.cant) || 1), 0) || (r.items || []).reduce((t, a) => t + (Number(a.cantidad) || 1), 0) || (r.paqueteIds || []).length; },
    nombre: (x) => swmRec(x).name || swmRec(x).email || "",
    grandeTxt: "💰 Más grande primero ($ o kg)", chicoTxt: "🪙 Más chico primero ($ o kg)",
  });
  ordenRender.da = () => renderSwmAdmin();
  ordenRender.ps = () => renderSwmAdmin();
  ordenRender.pm = () => renderSwmAdmin();

  function renderSwmAdmin() {
    if (swmModo === "ps") { renderPsAdmin(); return; }
    if (swmModo === "pm") { renderPmAdmin(); return; }
    conSoloDA(renderDaAdmin);
  }

  function renderDaAdmin() {
    { const label = document.querySelector("#swm-panel .filters-label"); if (label) label.textContent = "🇺🇸 Dirección americana";
      const ayuda = document.querySelector("#swm-panel details.help p"); if (ayuda) { if (!ayuda.dataset.swm) ayuda.dataset.swm = ayuda.textContent; ayuda.textContent = ayuda.dataset.swm; } }
    const pend = swmPendientes();
    const P = swmData.paquetes;
    const tabs = [
      ["acciones", `⚡ Por hacer (${swmNewCount})`],
      ["llegar", `⏳ Por llegar (${P.filter((p) => p.status === "registrado").length})`],
      ["almacen", `📥 En almacén (${P.filter((p) => p.status === "recibido" && !p.enMexicoAt).length})`],
      // Una sola pestaña para lo que ya está en México: sus envíos por mandar y los paquetes que todavía no tienen envío.
      ["mexico", `🇲🇽 En México / por mandar (${swmData.envios.filter((e) => !["enviado", "entregado", "cancelado"].includes(e.status)).length + P.filter((p) => p.status === "recibido" && p.enMexicoAt).length})`],
      ["sindueña", `❓ Sin dueña (${P.filter((p) => p.status === "sin_dueña").length})`],
      ["enviados", `✈️ Enviados (${swmData.envios.filter((e) => e.status === "enviado").length})`],
      ["entregados", `✅ Entregados (${swmData.envios.filter((e) => e.status === "entregado").length})`],
      ["historial", "🗂️ Historial"],
    ];
    document.getElementById("swm-filters").innerHTML = `${tabs.map(([k, l]) => `<button type="button" class="btn-secondary ${swmTab === k ? "on" : ""}" data-swm-tab="${k}">${l}</button>`).join("")}
      <input type="search" id="swm-search" placeholder="🔍 Busca por nombre, folio, rastreo, calle, ciudad, estado, CP…" value="${escapeHtml(swmSearch)}" style="flex:1;min-width:200px;padding:10px 12px;border-radius:8px;border:1px solid #ddd;font-size:14px;">
      ${ordenSelectHTML("da", SWM_ORDEN, "reciente")}
      <button type="button" class="btn-primary" data-swm-sinreg-toggle>📦 Llegó un paquete sin registrar</button>
      <div id="swm-sinreg-box" style="width:100%;">${swmSinRegistroOpen ? swmSinRegistroForm() : ""}</div>`;
    let html = "";
    const ord = (items) => ordenarCon("da", items, SWM_ORDEN, "reciente");
    const sec = (title, items, fn) => (items.length ? `<h4 style="margin:14px 0 8px;font-size:15px;">${title} (${items.length})</h4>${swmPorClienta(ord(items), fn, title)}` : "");
    const lista = (items, fn, vacio) => (items.length ? swmPorClienta(ord(items), fn, swmTab) : `<p style="color:#5f5866;font-size:14px;">${vacio}</p>`);
    if (swmSearch.trim()) {
      html = globalHitsHTML(swmSearch.trim(), "swm") + (sec("Paquetes", P.filter((r) => swmMatches(r)), swmPaqueteCard) + sec("Compras", swmData.compras.filter((r) => swmMatches(r)), swmCompraCard) + sec("Envíos", swmData.envios.filter((r) => swmMatches(r)), swmEnvioCard)
        || `<p style="color:#5f5866;font-size:14px;">No encontré nada con "${escapeHtml(swmSearch)}" en Dirección americana.</p>`);
    } else if (swmTab === "acciones") {
      html = sec("🔎 Pagos por revisar", pend.pagos.filter(([, r]) => swmMatches(r)), ([k, r]) => (k === "compra" ? swmCompraCard(r) : k === "paquete" ? swmPaqueteCard(r) : swmEnvioCard(r)))
        + sec("🛍️ Compras por cotizar", pend.cotizarCompra.filter(swmMatches), swmCompraCard)
        + sec("🛒 Compras pagadas: hay que comprar", pend.comprar.filter(swmMatches), swmCompraCard)
        + sec("🚚 Envíos por cotizar", pend.cotizarEnvio.filter(swmMatches), swmEnvioCard)
        + sec("📦 Envíos pagados: hay que mandar", pend.enviar.filter(swmMatches), swmEnvioCard)
        + sec("❓ Paquetes sin dueña", pend.sinDuena.filter(swmMatches), swmPaqueteCard)
        + sec("📸 Revisiones y separaciones pedidas", pend.extras.filter(swmMatches), swmPaqueteCard)
        + sec("✏️ Ya corrigieron sus datos: revísalos", pend.correcciones.filter(swmMatches), swmPaqueteCard);
      if (!html) html = `<p style="color:#5f5866;font-size:14px;">No hay nada pendiente 🎉</p>`;
    } else if (swmTab === "llegar") {
      html = lista(P.filter((p) => p.status === "registrado" && swmMatches(p)), swmPaqueteCard, "No hay paquetes por llegar.");
    } else if (swmTab === "sindueña") {
      html = ord(P.filter((p) => p.status === "sin_dueña")).map(swmPaqueteCard).join("") || `<p style="color:#5f5866;font-size:14px;">No hay paquetes sin dueña.</p>`;
    } else if (swmTab === "almacen") {
      html = lista(P.filter((p) => p.status === "recibido" && !p.enMexicoAt && swmMatches(p)), swmPaqueteCard, "No hay paquetes en el almacén.");
    } else if (swmTab === "mexico" || swmTab === "envios") {
      // Una tarjeta por clienta con "👉 Qué hacer" arriba: sus cajas (envíos)
      // y sus paquetes en México que todavía no van en ninguna caja.
      const envs = swmData.envios.filter((e) => !["enviado", "entregado", "cancelado"].includes(e.status) && swmMatches(e));
      const mx = P.filter((p) => p.status === "recibido" && p.enMexicoAt && swmMatches(p));
      const porClienta = new Map();
      const meter = (r, k) => { const e = r.email || `sin:${r.id}`; if (!porClienta.has(e)) porClienta.set(e, { email: r.email || "", envs: [], sueltos: [], r0: r }); porClienta.get(e)[k].push(r); };
      ord([...envs, ...mx]).forEach((r) => meter(r, r.folio && r.folio.startsWith("E-") ? "envs" : "sueltos"));
      html = [...porClienta.values()].map(swmMexicoClienta).join("") || `<p style="color:#5f5866;font-size:14px;">No hay nada en México por mandar.</p>`;
    } else if (swmTab === "compras") {
      html = lista(swmData.compras.filter((c) => !["comprado", "cancelado"].includes(c.status) && swmMatches(c)), swmCompraCard, "No hay compras activas.");
    } else if (swmTab === "enviados") {
      html = lista(swmData.envios.filter((e) => e.status === "enviado" && swmMatches(e)), swmEnvioCard, "No hay envíos en camino. Cuando anotes una guía aparecen aquí hasta que los marques entregados.");
    } else if (swmTab === "entregados") {
      html = lista(swmData.envios.filter((e) => e.status === "entregado" && swmMatches(e)), swmEnvioCard, "Todavía no hay envíos entregados.");
    } else {
      html = sec("Envíos cancelados", swmData.envios.filter((e) => e.status === "cancelado" && swmMatches(e)), swmEnvioCard)
        + sec("Compras", swmData.compras.filter((c) => ["comprado", "cancelado"].includes(c.status) && swmMatches(c)), swmCompraCard)
        + sec("Paquetes", P.filter((p) => ["en_envio", "en_mexico", "enviado", "entregado", "cancelado"].includes(p.status) && swmMatches(p)), swmPaqueteCard)
        || `<p style="color:#5f5866;font-size:14px;">Todavía no hay historial.</p>`;
    }
    document.getElementById("swm-empty").style.display = "none";
    document.getElementById("swm-list").innerHTML = html;
  }

  // En Personal shopper, los paquetes y el envío van dentro de la tarjeta de su
  // compra: los datos de la clienta y los productos salen una sola vez, arriba.
  let swmCompacto = false;
  // Dentro del grupo de una clienta no se repite su nombre en cada tarjeta.
  function enCompacto(fn) { const antes = swmCompacto; swmCompacto = true; try { return fn(); } finally { swmCompacto = antes; } }
  function swmWho(r) {
    if (swmCompacto) return "";
    const wa = waLinkFromPhone(r.phone);
    const cas = r.email && swmData.casilleros && swmData.casilleros[r.email];
    return `${cas ? `<b>${escapeHtml(cas)}</b> · ` : ""}${perfilLink(r.name || r.email || "Clienta", { email: r.email, tel: r.phone, nombre: r.name })}${wa ? ` <a class="wa-mini" href="${wa}" target="_blank" rel="noopener">💬 ${escapeHtml(r.phone)}</a>` : ` · ${escapeHtml(r.phone || r.email)}`}`;
  }
  // Encabezado de compra o envío: quién es, folio y fecha, su etapa y su WhatsApp.
  function swmQuienHTML(r, titulo, pill, extra = "") {
    if (swmCompacto) return `<h4><span>${titulo}</span>${pill}</h4><div class="meta">${swmFecha(r.createdAt)}${extra}</div>`;
    const wa = waLinkFromPhone(r.phone);
    const cas = r.email && swmData.casilleros && swmData.casilleros[r.email];
    return `<div class="quien">${avatarHTML(r.name || r.email)}<div class="quien-t"><h4>${perfilLink(r.name || r.email || "Clienta", { email: r.email, tel: r.phone, nombre: r.name })}</h4>
      <div class="meta">${[titulo, swmFecha(r.createdAt), cas ? escapeHtml(cas) : "", wa ? "" : escapeHtml(r.phone || r.email || "")].filter(Boolean).join(" · ")}${extra}</div></div>
      ${wa ? `<a class="wa-boton" href="${escapeHtml(wa)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${escapeHtml(r.name || r.phone)}" title="${escapeHtml(r.phone)}">💬</a>` : ""}</div><div class="quien-st">${pill}</div>`;
  }
  const swmPillA = (t, cls = "") => `<span class="swm-pill ${cls}">${t}</span>`;
  const swmCancelBtn = (kind, r) => (["cancelado", "entregado", "comprado", "en_mexico", "enviado"].includes(r.status) || r.enMexicoAt ? "" : `<button type="button" class="btn-secondary" data-swm-cancel="${kind}:${escapeHtml(r.id)}" style="padding:6px 12px;font-size:13px;">Cancelar</button>`);

  /* "≈ $1,080 MXN" del valor declarado con el tipo de cambio de Ajustes y,
     si paga el cruce con el 15%, cuánto le toca. */
  // Paquetes que valen más de 1,000 dólares (en pesos, con el tipo de cambio de Ajustes).
  const SWM_VALOR_ALTO_USD = 1000;
  function swmValorAlto(p) {
    const rates = swmData.tiposCambio || {};
    const rate = p.moneda === "MXN" ? 1 : rates[p.moneda];
    const pesos = Number(p.valorTotal) > 0 && rate ? Number(p.valorTotal) * rate : (Number(p.valorUSD) || 0) * (rates.USD || 0);
    return rates.USD > 0 && pesos >= SWM_VALOR_ALTO_USD * rates.USD;
  }

  function swmValorPesosHTML(p) {
    const rates = swmData.tiposCambio || {};
    const rate = p.moneda === "MXN" ? 1 : rates[p.moneda];
    if (!(Number(p.valorTotal) > 0) || !p.moneda) return "";
    if (!rate) return ` · <span style="color:#b33660">falta el tipo de cambio de ${escapeHtml(p.moneda)} en Ajustes</span>`;
    const pesos = Number(p.valorTotal) * rate;
    const cruce = Math.ceil(pesos * (swmData.comisionPct || 15) / 100);
    return `${p.moneda === "MXN" ? "" : ` ≈ <b>${formatPrice(pesos)}</b>`}${swmValorAlto(p) ? ` <b style="color:#b33660">⚠️ Valor alto: revísalo bien antes de cruzarlo</b>` : ""}${p.cobro === "comision" && !p.crucePagado ? ` → cruce (${swmData.comisionPct || 15}%): <b>${formatPrice(cruce)}</b>` : ""}`;
  }

  /* Qué significa el peso para el cobro: si el cruce ya está pagado (15%
     o de una compra de Mae) o es por comisión, el peso NO se cobra, solo
     sirve para la guía de envío. */
  function swmPesoTexto(p, kg) {
    if (p.crucePagado) return `${kg} kg · cruce ya pagado (15%): el peso no se cobra, solo es para la guía de envío`;
    if (p.cobro === "comision") return `${kg} kg · cruce por porcentaje (15% del valor): el peso no se cobra, solo es para la guía`;
    if (p.cobro === "auto") return `${kg} kg · se cobra lo más barato entre por peso (${formatPrice(swmCrucePeso(kg))}) y el 15% del valor`;
    return `Se cobran ${kg} kg → cruce ${formatPrice(swmCrucePeso(kg))}`;
  }

  // Contenido de la caja en la tarjeta del paquete: la lista de artículos que
  // registró la clienta y, si subió capturas, las capturas en miniatura.
  function swmContenidoHTML(p) {
    const arts = (p.articulos || []).filter((a) => a && (a.desc || a.nombre));
    const lista = arts.length
      ? `<div style="margin-top:6px;"><b>📦 Contenido:</b><ul style="margin:2px 0 0 18px;padding:0;">${arts.map((a) => `<li>${Number(a.cant) > 1 ? `${Number(a.cant)} × ` : ""}${escapeHtml(a.desc || a.nombre)}${Number(a.costo) > 0 ? ` · ${escapeHtml(Number(a.costo).toLocaleString("es-MX", { maximumFractionDigits: 2 }))} ${escapeHtml(p.moneda || "")}` : ""}</li>`).join("")}</ul></div>`
      : p.contenido && !/^ver captura$/i.test(String(p.contenido).trim()) ? `<div style="margin-top:6px;"><b>📦 Contenido:</b> ${escapeHtml(p.contenido)}</div>` : "";
    const imgs = (p.facturas || []).map((f, i) => ({ f, i })).filter(({ f }) => f.tipo !== "application/pdf");
    const thumbs = imgs.length
      ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">${imgs.map(({ f, i }) => { const key = `factura/paquete/${p.id}/${Number(f.n ?? i)}`; return `<button type="button" data-swm-file="${escapeHtml(key)}" style="padding:0;border:1px solid #f0d6e0;border-radius:10px;overflow:hidden;background:#fff;cursor:zoom-in;" aria-label="Ver captura ${i + 1}"><img data-swm-thumb="${escapeHtml(key)}" alt="Captura ${i + 1}" style="display:block;max-height:220px;max-width:min(100%,320px);min-width:80px;min-height:60px;object-fit:contain;"></button>`; }).join("")}</div>`
      : "";
    return lista + thumbs;
  }

  const swmThumbCache = new Map();
  async function swmLoadThumbs(root) {
    const imgs = [...(root || document).querySelectorAll("img[data-swm-thumb]:not([src])")];
    for (const img of imgs) {
      const key = img.dataset.swmThumb;
      try {
        if (!swmThumbCache.has(key)) {
          swmThumbCache.set(key, fetch(`/.netlify/functions/admin-swm?archivo=${encodeURIComponent(key)}`, { headers: { "x-admin-key": adminKey } })
            .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("HTTP " + r.status))))
            .then((b) => URL.createObjectURL(b)));
        }
        img.src = await swmThumbCache.get(key);
      } catch (err) {
        swmThumbCache.delete(key);
        img.replaceWith(Object.assign(document.createElement("span"), { textContent: "📄 Ver captura", style: "display:inline-block;padding:6px 10px;font-size:12px;" }));
      }
    }
  }
  {
    const panel = document.getElementById("swm-panel");
    let t = 0;
    if (panel) new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => swmLoadThumbs(panel), 60); }).observe(panel, { childList: true, subtree: true });
  }

  // Lo que trae un paquete de una compra de Mae (igual que en el servidor).
  function swmItemsPaqCompra(p) {
    if (Array.isArray(p.items)) return p.items;
    const c = swmData.compras.find((x) => x.id === p.compraId);
    if (!c || (c.paqueteIds || []).length > 1) return [];
    return ((c.cotizacion && c.cotizacion.items) || []).filter((x) => !x.envio).map((x) => ({ nombre: x.nombre || "", tono: x.tono || "", cantidad: Number(x.cantidad) || 1 }));
  }
  // "Llegó solo una parte": la tienda mandó la compra en varias cajas. Lo que
  // llegó pasa a un paquete nuevo (se cruza y se manda ya, o se junta con
  // otros pedidos de ella) y lo demás se queda esperando.
  function swmParteHTML(p) {
    if (p.origen !== "compra" || !["registrado", "recibido"].includes(p.status) || p.enMexicoAt) return "";
    const its = swmItemsPaqCompra(p);
    const total = its.reduce((t, x) => t + (Number(x.cantidad) || 1), 0);
    if (its.length && total < 2) return "";
    return `<details class="swm-peso" style="margin-top:8px;">
      <summary>✂️ Llegó solo una parte (la tienda lo mandó en varias cajas)</summary>
      <div data-parte style="margin-top:8px;">
        <div class="meta" style="margin-bottom:6px;">Palomea lo que <b>ya llegó</b>. Eso se pasa a un paquete nuevo para que lo cruces y se lo mandes ya (o lo juntes con otro pedido de ella); lo demás se queda aquí como "Por llegar".</div>
        ${its.length ? `<div style="display:flex;flex-direction:column;gap:4px;max-height:320px;overflow:auto;background:#faf7fb;border-radius:10px;padding:8px;">${its.map((x, i) => `<label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:400;">
            <input type="checkbox" data-parte-i="${i}" style="width:auto;">
            <span style="flex:1;">${escapeHtml(x.nombre)}${x.tono ? ` · ${escapeHtml(x.tono)}` : ""}</span>
            ${Number(x.cantidad) > 1 ? `<input type="number" data-parte-q="${i}" min="1" max="${Number(x.cantidad)}" value="${Number(x.cantidad)}" style="width:64px;padding:4px 6px;"> <span class="meta">de ${Number(x.cantidad)}</span>` : ""}
          </label>`).join("")}</div>`
        : `<label>¿Qué llegó?<textarea data-parte-texto rows="2" placeholder="Ej. 6 cremas Ultimate Hydration y 3 mists"></textarea></label>`}
        <div class="grid" style="grid-template-columns:1fr auto;align-items:end;margin-top:8px;">
          <label>Guía de USA de esa caja (opcional)<input data-parte-guia type="text" placeholder="Ej. 1Z999AA10123456784"></label>
          <button type="button" class="btn-primary" data-swm-parte style="padding:8px 14px;font-size:13px;">✂️ Separar lo que llegó</button>
        </div>
      </div>
    </details>`;
  }

  function swmPaqueteCard(p) {
    const st = { sin_dueña: "❓ Sin dueña", registrado: "⏳ Por llegar", recibido: p.datosPendientes ? "⚠️ Sin registrar · faltan datos" : p.enMexicoAt ? "🇲🇽 En México" : "🇺🇸 En dirección americana", en_envio: "📦 En un envío", en_mexico: "🇲🇽 En México", enviado: "🚚 Enviado", entregado: "🎁 Entregado", cancelado: "❌ Cancelado" }[p.status] || p.status;
    // El almacenaje gratis corre desde que el paquete llega a México.
    const hasta = p.enMexicoAt ? new Date(new Date(p.enMexicoAt).getTime() + (swmData.almacenajeAntes && String(p.enMexicoAt) < swmData.almacenajeAntes.hasta ? swmData.almacenajeAntes.dias : swmData.almacenajeDias) * 864e5) : null;
    const vence = hasta ? Math.ceil((hasta - Date.now()) / 864e5) : null;
    const fotos = (p.fotos || []).map((f) => `<button type="button" class="btn-secondary" data-swm-file="foto/${escapeHtml(f)}" style="padding:4px 10px;font-size:12px;">📷 Foto</button>`).join(" ");
    const editable = ["registrado", "recibido"].includes(p.status);
    // Paso 2: ya está en la dirección americana y falta cruzarlo.
    const enUSA = p.status === "recibido" && !p.enMexicoAt && !p.datosPendientes;
    const sinDuena = p.status === "sin_dueña";
    const diasAqui = p.receivedAt ? Math.floor((Date.now() - new Date(p.receivedAt)) / 864e5) : 0;
    const limite = swmData.diasSinDuena || 7;
    return `<div class="swm-card" data-swm-id="${escapeHtml(p.id)}" data-kind="paquete">
      <h4><span>${escapeHtml(p.folio)} · ${escapeHtml(p.tienda || "Paquete")}${p.paqueteria ? ` · ${escapeHtml(p.paqueteria)}` : ""}${p.guiasUSA && p.guiasUSA.length ? ` · ${p.guiasUSA.map(escapeHtml).join(" · ")}` : p.rastreo ? ` · ${escapeHtml(p.rastreo)}` : ""}${p.ordenTienda ? ` · 🧾 orden ${escapeHtml(p.ordenTienda)}` : ""}${p.pedidoTienda ? ` · 🧾 pedido ${escapeHtml(p.pedidoTienda)}` : ""}</span>${p.status === "registrado" && swmSinGuia(p) ? swmPillA("📝 Sin guía", "new") : ""}${swmValorAlto(p) ? swmPillA("⚠️ Valor alto", "new") : ""}${swmPillA(st, ["registrado", "sin_dueña"].includes(p.status) || p.datosPendientes ? "new" : "")}</h4>
      ${!p.pago && p.cobro !== "comision" && p.status !== "cancelado" ? (() => { const e = swmData.envios.find((x) => x.status !== "cancelado" && (x.paqueteIds || []).includes(p.id)); const q = e && e.cotizacion; return `<div class="meta">💲 Cruce por peso${p.cobrable ? ` (${p.cobrable} kg)` : ""}: ${e ? `se cobra en su envío <b>${escapeHtml(e.folio)}</b>${q ? ` · cruce cotizado ${formatPrice(q.cruce)}${e.pago && e.pago.status === "pagado" ? " · ✅ pagado" : " · sin pagar"}` : " · todavía sin cotizar"}` : "se cobra cuando pida su envío"}</div>`; })() : ""}
      ${p.pago && p.crucePagado ? `<div class="meta">✅ <b>Pagó de cruce ${formatPrice(swmCrucePagado(p))}</b> en total${(p.pagosCruce || []).length ? ` (${[...(p.pagosCruce || []).filter((x) => x.status === "pagado").map((x) => formatPrice(x.monto)), p.pago.status === "pagado" ? formatPrice(p.pago.monto) : ""].filter(Boolean).join(" + ")})` : ""}</div>` : ""}
      ${p.pago ? `<div class="meta">💲 Cruce del 15% por adelantado: <b>${formatPrice(p.pago.monto || 0)}</b>${p.cruceYaPagado ? ` (diferencia por valor corregido; ya había pagado ${formatPrice(p.cruceYaPagado)})` : ""}${p.crucePagado ? " · ✅ pagado (en su envío solo se cobra la guía)" : ""}</div>${swmPagoBox("paquete", p)}` : ""}
      ${sinDuena ? `<div class="meta">Etiqueta: <b>${escapeHtml(p.etiqueta || "—")}</b> · ${p.cobrable || "?"} kg · llegó ${swmFecha(p.receivedAt)} · <b style="color:${diasAqui >= limite ? "#b33660" : "inherit"}">${diasAqui} día${diasAqui === 1 ? "" : "s"}${diasAqui >= limite ? ` (ya pasaron ${limite}: puedes disponer de él)` : ` de ${limite}`}</b></div>
      <div class="grid" style="grid-template-columns:1fr auto;align-items:end;"><label>Buscar a la dueña (nombre, correo o teléfono)<input data-swm-buscar type="search" placeholder="Ej. Ana López"></label></div>
      <div data-swm-resultados style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;"></div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">${fotosHtml(p)}<button type="button" class="btn-secondary" data-swm-cancel="paquete:${escapeHtml(p.id)}" style="padding:6px 12px;font-size:13px;">Ya dispuse de él</button></div>
    </div>` : ""}${sinDuena ? "" : `
      ${p.divididoDe ? `<div class="meta" style="color:#6a45b8;">🧩 Parte que ya llegó de <b>${escapeHtml(p.divididoDe)}</b> (lo demás sigue en camino)</div>` : ""}
      ${(p.partes || []).length && !["enviado", "entregado", "cancelado"].includes(p.status) ? `<div class="meta" style="color:#6a45b8;">🧩 Ya llegó una parte: ${p.partes.map(escapeHtml).join(", ")}. Aquí queda lo que falta.</div>` : ""}
      ${p.parteDe ? `<div class="meta" style="color:#6a45b8;">🧩 Otra caja de la orden <b>${escapeHtml(p.parteDeFolio || "")}</b> (la tienda la dividió). El valor declarado va en ${escapeHtml(p.parteDeFolio || "esa")}.</div>` : ""}
      ${p.ordenDividida && !p.parteDe ? `<div class="meta" style="color:#6a45b8;">🧩 Orden dividida en varias cajas${(() => { const otras = (swmData.paquetes || []).filter((x) => x.parteDe === p.id && x.status !== "cancelado").map((x) => x.folio); return otras.length ? `: también ${otras.map(escapeHtml).join(", ")}` : ""; })()}${p.contenidoCaja ? ` · esta caja trae: ${escapeHtml(p.contenidoCaja)}` : ""}</div>` : ""}
      ${(() => { const c = (p.history || []).filter((h) => h.status === "rastreo_cambiado").pop(); return c ? `<div class="meta" style="color:#8a5a00;">🔁 La clienta cambió el rastreo el ${swmFecha(c.at)} (antes: ${escapeHtml(c.antes || "—")})</div>` : ""; })()}
      <div class="meta">${swmWho(p)}${swmCompacto ? "" : "<br>"}${p.origen === "sin_registro" ? `⚠️ Llegó sin registrar (cargo ${formatPrice(p.cargoSinRegistro || 0)})${p.datosPendientes ? " · <b>ella todavía no dice qué trae</b>" : ""} · ` : ""}${p.origen === "compra" && !swmCompacto ? "🛍️ De una compra de Mae · " : ""}Cruce ${p.crucePagado ? "ya pagado (15%)" : p.cobro === "auto" ? "lo más barato (peso o 15%)" : p.cobro === "comision" ? (p.valorTotal && p.moneda ? `15% de ${Number(p.valorTotal).toLocaleString("es-MX", { maximumFractionDigits: 2 })} ${escapeHtml(p.moneda)}` : `15% de US$${Number(p.valorUSD || 0).toFixed(2)}`) : "por peso"}${p.contenido && !swmCompacto ? ` · ${escapeHtml(p.contenido)}` : ""}
        ${p.valorTotal ? `<br>Valor declarado (con tax, sin envío): <b>${escapeHtml(Number(p.valorTotal).toLocaleString("es-MX", { maximumFractionDigits: 2 }))} ${escapeHtml(p.moneda || "")}</b>` : ""}${swmValorPesosHTML(p)}
        ${p.factura ? ` <button type="button" class="btn-secondary" data-swm-file="factura/paquete/${escapeHtml(p.id)}" style="padding:4px 10px;font-size:12px;">📄 Ver factura</button>` : ""}
        ${swmContenidoHTML(p)}
        ${(p.facturas || []).length ? `<br>${p.facturas.map((f, i) => `<button type="button" class="btn-secondary" data-swm-file="factura/paquete/${escapeHtml(p.id)}/${Number(f.n ?? i)}" style="padding:4px 10px;font-size:12px;margin:2px 4px 2px 0;">📄 ${f.tipo === "application/pdf" ? "PDF" : "Captura"} ${i + 1}</button>`).join("")}` : ""}
        ${p.receivedAt ? `<br>Llegó ${swmFecha(p.receivedAt)}${p.enMexicoAt ? ` · en México desde ${swmFecha(p.enMexicoAt)} · almacenaje gratis ${vence > 0 ? `${vence} días más` : "<b style='color:#b33660'>vencido</b>"}` : ""}` : ""}</div>
      ${fotos ? `<div style="margin-top:6px;">${fotos}</div>` : ""}
      ${p.status === "recibido" && p.phone ? `<div style="margin-top:8px;"><a class="btn-primary" href="${escapeHtml(swmPaqueteWa(p))}" target="_blank" rel="noopener" style="text-decoration:none;display:inline-flex;padding:8px 16px;font-size:13px;background:#25D366;border-radius:999px;color:#fff;font-weight:600;">💬 Avisar por WhatsApp (y mandarle las fotos)</a></div>` : ""}
      ${swmCorreccionAdmin(p)}
      ${swmExtrasAdmin(p)}
      ${p.origen === "compra" ? `<div style="margin-top:8px;background:#faf7fb;border-radius:10px;padding:8px 10px;">
        <div class="meta" style="margin-bottom:4px;">🔒 Notas solo para ti (la clienta no las ve)</div>
        <div class="grid" style="grid-template-columns:1fr 1fr auto;align-items:end;">
          <label>Número de pedido (tienda)<input data-nota-orden type="text" value="${escapeHtml(p.ordenTienda || "")}" placeholder="Ej. W174130258"></label>
          <label>Guía de USA (con la que te llega)<span data-guias style="display:flex;flex-direction:column;gap:4px;">${(p.guiasUSA && p.guiasUSA.length ? p.guiasUSA : [p.rastreo || ""]).map((g) => `<input data-nota-guia type="text" value="${escapeHtml(g)}" placeholder="Ej. 1Z999AA10123456784">`).join("")}</span><button type="button" class="btn-ghost" data-swm-mas-guia style="margin:4px 0 0;padding:2px 6px;font-size:12px;text-align:left;">+ otra guía (la tienda dividió el pedido)</button></label>
          <button type="button" class="btn-secondary" data-swm-nota-priv style="padding:8px 12px;font-size:13px;">💾 Guardar</button>
        </div></div>` : ""}
      ${swmParteHTML(p)}`}
      ${editable ? swmRegistroTardioHTML(p) : ""}
      ${editable ? `<details class="swm-peso"${(p.status === "recibido" && !p.cobrable) || enUSA ? " open" : ""}>
        <summary>${p.status === "registrado" ? "🇺🇸 Ya llegó a la dirección americana: avisarle" : enUSA ? "🇲🇽 Siguiente paso: cruzarlo a México" : `⚖️ Peso, medidas y fotos${p.cobrable ? ` · ${p.cobrable} kg` : ""}`}</summary>
      <div class="grid">
        ${unidadSelHTML()}
        <label>Peso (kg)<input data-f="kg" type="number" step="0.01" min="0" value="${p.kg || ""}"></label>
        <label>Alto (cm)<input data-f="alto" type="number" min="0" value="${p.alto || ""}"></label>
        <label>Ancho (cm)<input data-f="ancho" type="number" min="0" value="${p.ancho || ""}"></label>
        <label>Largo (cm)<input data-f="largo" type="number" min="0" value="${p.largo || ""}"></label>
      </div>
      <div class="meta" data-swm-calc>${p.cobrable ? swmPesoTexto(p, p.cobrable) : ""}</div>
      <div class="grid" style="grid-template-columns:1fr 1fr;">
        <label>Fotos (opcional)<input data-f="fotos" type="file" accept="image/*" multiple></label>
        <label>Nota para la clienta<input data-f="notaClienta" type="text" value="${escapeHtml(p.notaClienta || "")}"></label>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
        ${p.status === "registrado" ? `<button type="button" class="btn-primary" data-swm-recibir data-usa="1">🇺🇸 Ya llegó a la dirección americana</button>`
          : enUSA ? `<button type="button" class="btn-primary" data-swm-cruzar>🇲🇽 Ya cruzó a México (y armar su envío)</button><button type="button" class="btn-secondary" data-swm-recibir>Solo guardar peso / fotos</button>`
          : `<button type="button" class="btn-primary" data-swm-recibir>Guardar peso / fotos</button>`}
      </div></details>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
        ${swmCancelBtn("paquete", p)}
      </div>` : p.status === "en_envio" && !p.enMexicoAt ? `<div style="display:flex;gap:8px;margin-top:10px;"><button type="button" class="btn-secondary" data-swm-pkg-mx>🇲🇽 Cruzado a México</button></div>` : ""}
    ${sinDuena ? "" : "</div>"}`;
  }

  /* Pedirle a la clienta que corrija lo que declaró (no puede pedir envío
     hasta hacerlo) y ver si ya lo corrigió. */
  function swmCorreccionAdmin(p) {
    if (p.origen === "compra" || !["registrado", "recibido"].includes(p.status)) return "";
    const c = p.correccion;
    const id = escapeHtml(p.id);
    if (c && c.estado === "pedida") return `<div class="meta" style="margin-top:6px;background:#fdf2f6;border-radius:8px;padding:6px 8px;">✏️ Le pediste corregir: <i>${escapeHtml(c.motivo || "")}</i> · ${swmFecha(c.at)} <button type="button" class="btn-secondary" data-swm-quitar-correccion="${id}" style="padding:2px 8px;font-size:12px;">Ya no hace falta</button></div>`;
    if (c && c.estado === "hecha") return `<div class="meta" style="margin-top:6px;background:#eef8f2;border-radius:8px;padding:6px 8px;">✅ Ya corrigió sus datos (${swmFecha(c.hechaAt)}). Lo que pediste: <i>${escapeHtml(c.motivo || "")}</i> <button type="button" class="btn-secondary" data-swm-quitar-correccion="${id}" style="padding:2px 8px;font-size:12px;">Ya lo revisé</button> <button type="button" class="btn-secondary" data-swm-pedir-correccion="${id}" style="padding:2px 8px;font-size:12px;">Pedir otra corrección</button></div>`;
    return `<div style="margin-top:6px;"><button type="button" class="btn-secondary" data-swm-pedir-correccion="${id}" style="padding:4px 10px;font-size:12px;">✏️ Pedir corrección a la clienta</button></div>`;
  }

  /* Mensaje de "ya llegó tu paquete" para mandar por WhatsApp con las
     fotos (WhatsApp no deja adjuntarlas desde un link: Mae las agrega). */
  function swmPaqueteWa(p) {
    const nombre = String(p.name || "").split(/\s+/)[0];
    const que = [p.tienda, p.rastreo && `guía ${p.rastreo}`].filter(Boolean).join(", ");
    const txt = `¡Hola${nombre ? ` ${nombre}` : ""}! 📦 Ya llegó tu paquete ${p.folio}${que ? ` (${que})` : ""} a nuestro almacén. Te mando las fotos 👇\n\nTe aviso en cuanto cruce a México y ahí pides tu envío a casa en tu casillero: https://alpacca.mx/?ver=direccion-americana`;
    return `${waLinkFromPhone(p.phone)}?text=${encodeURIComponent(txt)}`;
  }

  /* Revisión con fotos y separar paquete (los pide la clienta). */
  function swmExtrasAdmin(p) {
    const out = [];
    const rv = p.revision, sp = p.separar;
    if (rv && rv.estado === "hecha") out.push(`<div class="meta">📸 Revisión hecha · ${(rv.fotos || []).map((f) => `<button type="button" class="btn-secondary" data-swm-file="foto/${escapeHtml(f)}" style="padding:4px 10px;font-size:12px;">📷</button>`).join(" ")}${rv.nota ? ` · ${escapeHtml(rv.nota)}` : ""}</div>`);
    if (rv && rv.estado === "pedida") {
      out.push(p.status === "recibido"
        ? `<div class="swm-sub" style="margin-top:10px;padding:10px;border-radius:12px;background:#fff6e5;"><b>📸 Pidió revisión con fotos</b>
          <div class="grid" style="grid-template-columns:1fr 1fr;"><label>Fotos del contenido<input data-f="revFotos" type="file" accept="image/*" multiple></label><label>Nota para ella<input data-f="revNota" type="text" placeholder="Ej. Todo completo y sin daños"></label></div>
          <button type="button" class="btn-primary" data-swm-revision-hecha style="margin-top:8px;">📸 Mandar fotos (y avisarle)</button></div>`
        : `<div class="meta">📸 Pidió revisión con fotos (hazla cuando llegue).</div>`);
    }
    if (sp && sp.estado === "pedida") {
      const f = (k, l, t = "number") => `<label>${l}<input data-f="${k}" type="${t}"${t === "number" ? ' step="0.01" min="0"' : ""}></label>`;
      out.push(`<div style="margin-top:10px;padding:10px;border-radius:12px;background:#fff6e5;"><b>✂️ Quiere separar:</b> ${escapeHtml(sp.nota)}
        <div class="meta" style="margin-top:6px;">Lo que se va ahora (paquete nuevo):</div>
        <div class="grid">${f("nKg", "Peso (kg)")}${f("nAlto", "Alto")}${f("nAncho", "Ancho")}${f("nLargo", "Largo")}</div>
        <div class="grid" style="grid-template-columns:1fr 1fr 1fr;">${f("nContenido", "Qué lleva", "text")}${f("nValor", "Valor USD (si es 15%)")}<label>Fotos<input data-f="nFotos" type="file" accept="image/*" multiple></label></div>
        <div class="meta" style="margin-top:6px;">Lo que se queda guardado (${escapeHtml(p.folio)}):</div>
        <div class="grid">${f("rKg", "Peso (kg)")}${f("rAlto", "Alto")}${f("rAncho", "Ancho")}${f("rLargo", "Largo")}</div>
        <div class="grid" style="grid-template-columns:1fr 1fr;">${f("rContenido", "Qué lleva", "text")}${f("rValor", "Valor USD (si es 15%)")}</div>
        <button type="button" class="btn-primary" data-swm-separar-hecho style="margin-top:8px;">✂️ Separar (y avisarle)</button></div>`);
    }
    if ((p.cargos || []).length) out.push(`<div class="meta">Extras: ${p.cargos.map((c) => `${escapeHtml(c.concepto)} ${formatPrice(c.monto)}`).join(" · ")} (se suman a su envío)</div>`);
    return out.join("");
  }

  function fotosHtml(p) {
    return (p.fotos || []).map((f) => `<button type="button" class="btn-secondary" data-swm-file="foto/${escapeHtml(f)}" style="padding:6px 12px;font-size:13px;">📷 Foto</button>`).join("");
  }

  /* Cotización armada por Mae con lo que la clienta mandó por WhatsApp
     (capturas de su carrito). Al guardarla, le manda el link para pagar. */
  const swmNcItemRow = (x = {}) => `<div class="grid" data-swm-nc-item style="grid-template-columns:minmax(0,1fr) 64px minmax(0,1fr) auto;border-top:1px solid #f0e6ec;padding-top:8px;">
      <label style="grid-column:1/-1;">Artículo<input data-k="nombre" type="text" placeholder="Ej. Rare Beauty Blush" value="${escapeHtml(x.nombre || "")}"></label>
      <label>Tono / talla<input data-k="tono" type="text" value="${escapeHtml(x.tono || "")}"></label>
      <label>Cant.<input data-k="cantidad" type="number" min="1" step="1" value="${x.cantidad || 1}"></label>
      <label>Precio c/u (USD, sin tax)<input data-k="precioUSD" type="number" min="0" step="0.01" value="${x.precioUSD || ""}"></label>
      <button type="button" class="btn-secondary" data-swm-nc-del title="Quitar artículo" style="align-self:end;padding:8px 10px;">🗑️</button>
      <label style="grid-column:1/-1;font-size:12px;">…o precio c/u en pesos (MXN, ya final: sin tax ni dólar; ej. envío nacional)<input data-k="precioMXN" type="number" min="0" step="0.01" value="${x.precioUSD ? "" : x.precio || x.precioMXN || ""}"></label>
    </div>`;
  /* Lista pegada, un artículo por renglón: "Nombre x2 $1.95", "2 x Nombre - 1.95",
     "Nombre · tono (x3) US$2.25"... Cantidad = "x2" / "2x" / "2 ×"; precio =
     el último número con punto decimal o con "$". */
  function swmNcParse(txt) {
    return String(txt || "").split(/\n+/).map((line) => {
      let s = line.replace(/^[\s•*\-–\d]+[.)]\s+/, (m) => (/\d/.test(m) && !/[.)]/.test(m) ? m : "")).replace(/^\s*[•*\-–]\s*/, "").trim();
      if (!s) return null;
      let precioUSD = 0, precioMXN = 0;
      // "$260 MXN" / "260 pesos": precio final en pesos (envío nacional, etc.).
      const mxn = s.match(/\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(?:mxn|pesos?)\b/i);
      if (mxn) { precioMXN = parseFloat(mxn[1].replace(/,/g, "")) || 0; s = s.replace(mxn[0], " "); }
      const pm = mxn ? null : s.match(/(?:US)?\$\s*(\d+(?:[.,]\d{1,2})?)|(\d+[.,]\d{2})(?!.*\d)/i);
      if (pm) { precioUSD = parseFloat((pm[1] || pm[2]).replace(",", ".")) || 0; s = s.replace(pm[0], " "); }
      let cantidad = 1;
      const qm = s.match(/(?:^|\s|\()(?:x|×)\s*(\d{1,3})\b|\b(\d{1,3})\s*(?:x|×)(?:\s|$)|(?:cant(?:idad)?|qty)\.?\s*:?\s*(\d{1,3})/i);
      if (qm) { cantidad = parseInt(qm[1] || qm[2] || qm[3], 10) || 1; s = s.replace(qm[0], " "); }
      s = s.replace(/[()]/g, " ").replace(/\s*[-–:,]\s*$/, "").replace(/\s{2,}/g, " ").trim();
      const [nombre, ...rest] = s.split(/\s+[·|]\s+/);
      return nombre ? { nombre: nombre.trim(), tono: rest.join(" · ").trim(), cantidad, precioUSD, precioMXN } : null;
    }).filter(Boolean);
  }
  /* Sin "c": nueva cotización. Con "c": editar esa cotización (misma clienta). */
  function swmNuevaCompraForm(c = null, opts = {}) {
    const q = (c && c.cotizacion) || {};
    const ps = !!(opts.ps || (c && c.ps));
    const cobro = c ? c.cobro : ps ? "comision" : "peso";
    return `<div class="${c ? "" : "swm-card"}" data-swm-nc ${ps ? "data-ps=\"1\"" : ""} ${c ? `data-edit-id="${escapeHtml(c.id)}" style="margin-top:10px;border-top:2px dashed #f0d5e0;padding-top:10px;"` : ""}>
      <h4><span>${c ? `✏️ Editar ${ps ? "factura" : "cotización"} ${escapeHtml(c.folio)}` : ps ? "🧾 Nueva factura · compra en tienda" : "🛒 Nueva cotización · compra en línea"}</span></h4>
      ${ps ? `<div class="grid">
        <label>Fecha de la compra en tienda<input data-n="fechaCompra" type="date" value="${escapeHtml((c && c.fechaCompra) || new Date().toISOString().slice(0, 10))}"></label>
      </div>` : ""}
      ${!c && ps ? `<div class="meta">Sube la foto de tu factura y pon el total. Al guardarla le llega un correo con la foto y te doy el link para mandárselo por WhatsApp; ahí ve su factura y la paga (tarjeta o transferencia). Si te paga por fuera, toca “✅ Ya me pagó (por fuera)”.</div>
      <div class="grid"><label>Buscar a la clienta (código ALP-…, nombre, correo o teléfono)<input data-swm-buscar type="search"></label></div>
      <div data-swm-resultados style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;"></div>` : c ? `<div class="meta">Al guardar le llega un correo con la cotización corregida; el link que ya le mandaste sigue sirviendo.${q.cupon ? ` Tiene el cupón ${escapeHtml(q.cupon)}: el descuento se recalcula.` : ""}</div>
      <input data-n="email" type="hidden" value="${escapeHtml(c.email)}">` : `<div class="meta">Arma la cotización con las capturas que te mandó. Al guardarla le llega un correo y te doy el link para mandárselo por WhatsApp; ahí la ve y la paga (tarjeta o transferencia).</div>
      <div class="grid"><label>Buscar a la clienta (código ALP-…, nombre, correo o teléfono)<input data-swm-buscar type="search"></label></div>
      <div data-swm-resultados style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;"></div>`}
      <div class="grid">
        ${c ? "" : `<label>Correo de su cuenta<input data-n="email" type="email" placeholder="Si no tiene cuenta, el correo con el que la va a crear"></label>
        <label>Nombre<input data-n="name" type="text"></label>
        <label>WhatsApp<input data-n="phone" type="tel"></label>`}
        <label>Tienda<input data-n="tienda" type="text" placeholder="Sephora, Ulta, Amazon…" value="${escapeHtml((c && c.tienda) || "")}"></label>
      </div>
      ${ps ? `<div class="grid">
        <label>🧾 Foto(s) de la factura (la ve la clienta)${c && (c.facturaFotos || []).length ? ` · ya tiene ${c.facturaFotos.length}` : " *"}<input data-n="facturaFotos" type="file" accept="image/*" multiple></label>
        <label>💲 Total a cobrar en pesos *<input data-n="totalMXN" type="number" min="0" step="0.01" placeholder="Ej. 8499.35" value="${c && c.cotizacion ? c.cotizacion.total : ""}"></label>
        <label>Nota para la clienta<input data-n="notaClienta" type="text" value="${escapeHtml((c && c.notaClienta) || "")}"></label>
      </div>
      <div class="meta">El total ya debe traer tu comisión y el cruce (como en tu factura). El envío dentro de México se le cobra después, cuando cruce.</div>` : `
      <details style="margin-top:10px;" ${c ? "" : "open"}><summary style="cursor:pointer;font-weight:600;color:#a33a63;">📋 Pegar la lista de artículos (más rápido)</summary>
        <div class="meta" style="margin-top:4px;">Un artículo por renglón: nombre, cantidad y precio en dólares. Ej.:<br><code>Winterberry Ice x2 $1.95</code><br><code>Champagne Toast · Moisturizing x3 $2.25</code><br><code>Envío nacional (Estafeta) x1 $260 MXN</code> ← si dice MXN o pesos, va en pesos tal cual<br>Puedes pedirle a Claude (en Chrome) que te dé el carrito así y pegarlo aquí.</div>
        <textarea data-swm-nc-paste rows="5" style="width:100%;margin-top:6px;border:1px solid #e5d6de;border-radius:10px;padding:8px;font-size:14px;" placeholder="Winterberry Ice x2 $1.95"></textarea>
        <button type="button" class="btn-secondary" data-swm-nc-paste-go style="margin-top:6px;padding:6px 12px;font-size:13px;">Agregar artículos</button>
      </details>
      <div data-swm-nc-items style="margin-top:6px;">${(q.items && q.items.filter((x) => !x.envio).length ? q.items.filter((x) => !x.envio) : [{}]).map(swmNcItemRow).join("")}</div>
      <button type="button" class="btn-secondary" data-swm-nc-add style="margin-top:8px;padding:6px 12px;font-size:13px;">+ Otro artículo</button>
      <div class="grid">
        <label>Tax de la tienda (%)<input data-n="taxPct" type="number" min="0" step="0.01" value="${q.taxPct != null ? q.taxPct : 8.25}"></label>
        <label>Envío de la tienda (USD, si cobra)<input data-n="envioUSD" type="number" min="0" step="0.01" value="${((q.items || []).find((x) => x.envio) || {}).precioUSD || ""}"></label>
      </div>
      <div class="grid">
        <label>Cruce<select data-n="cobro"><option value="peso" ${cobro === "peso" ? "selected" : ""}>Por peso (se cobra al enviar)</option><option value="comision" ${cobro === "comision" ? "selected" : ""}>15% del valor (se cobra ahora)</option></select></label>
        ${(() => {
          // Al editar, un cruce puesto a mano (ej. 15% de las 6 piezas en un
          // "compra 3 y llévate 3") se queda; si no, se vuelve a calcular solo.
          // Un cruce de 0 puesto a mano (los precios ya lo incluyen) también se queda.
          const manual = c && (q.cruceManual || (q.cruce > 0 && q.cruce !== Math.ceil((Number(q.productos) || 0) * 0.15)));
          return `<label>Cruce 15% (${manual ? "lo pusiste a mano; bórralo para calcularlo solo" : "vacío = automático"})<input data-n="cruce" type="number" min="0" step="0.01" value="${manual ? q.cruce : ""}"></label>`;
        })()}
        <label>Nota para la clienta<input data-n="notaClienta" type="text" value="${escapeHtml((c && c.notaClienta) || "")}"></label>
        <label>${c ? "Agregar " : ""}${ps ? "Fotos de los tickets" : "Capturas"} (solo para ti)<input data-n="fotos" type="file" accept="image/*" multiple></label>
      </div>
      <div class="meta" data-swm-nc-total style="font-size:15px;"></div>`}
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-swm-nc-save>${c ? "Guardar cambios" : ps ? "Guardar factura y sacar link" : "Guardar y sacar link"}</button><button type="button" class="btn-secondary" ${c ? "data-swm-nc-edit-cancel" : "data-swm-nc-toggle"}>Cancelar</button></div>
    </div>`;
  }
  function swmNcLeer(box) {
    const items = [...box.querySelectorAll("[data-swm-nc-item]")].map((row) => {
      const k = (n) => row.querySelector(`[data-k="${n}"]`).value;
      const precioUSD = parseFloat(k("precioUSD")) || 0;
      // Precio en pesos (ya final) solo cuenta si no trae precio en dólares.
      const precio = precioUSD ? 0 : parseFloat(k("precioMXN")) || 0;
      return { nombre: k("nombre").trim(), tono: k("tono").trim(), cantidad: Math.max(1, parseInt(k("cantidad"), 10) || 1), precioUSD, ...(precio ? { precio } : {}) };
    }).filter((x) => x.nombre || x.precioUSD || x.precio);
    const n = (k) => { const el = box.querySelector(`[data-n="${k}"]`); return el ? el.value : ""; };
    // Estimado en pesos con el tipo de cambio de Config (el servidor hace la cuenta final).
    const tc = pricingConfig.exchangeRate || 0;
    const tax = n("taxPct") === "" ? 8.25 : parseFloat(n("taxPct")) || 0;
    const usd = items.reduce((t, x) => t + x.precioUSD * x.cantidad, 0) * (1 + tax / 100) + (parseFloat(n("envioUSD")) || 0);
    const mxn = items.reduce((t, x) => t + (x.precio || 0) * x.cantidad, 0);
    const productos = Math.round((usd * tc + mxn) * 100) / 100;
    const cruce = n("cobro") === "comision" ? (n("cruce") !== "" ? parseFloat(n("cruce")) || 0 : Math.ceil(productos * 0.15)) : 0;
    return { items, productos, cruce, n };
  }
  function swmNcTotal(box) {
    if (!box.querySelector("[data-swm-nc-total]")) return; // factura en foto: no hay lista
    const { productos, cruce } = swmNcLeer(box);
    const tc = pricingConfig.exchangeRate || 0;
    box.querySelector("[data-swm-nc-total]").innerHTML = productos ? `Productos con tax ${formatPrice(productos)}${cruce ? ` + cruce ${formatPrice(cruce)}` : ""} = <b>${formatPrice(productos + cruce)}</b> <small>(dólar a $${tc})</small>` : "";
  }
  const swmCompraLink = (c) => `${location.origin}/?ver=direccion-americana&compra=${encodeURIComponent(c.id)}`;
  function swmCompraWa(c) {
    const wa = waLinkFromPhone(c.phone);
    const nombre = String(c.name || "").split(/\s+/)[0];
    const txt = `Hola${nombre ? ` ${nombre}` : ""} 💕 Ya está tu ${c.ps ? "factura" : "cotización"} ${c.folio}${c.tienda ? ` de ${c.tienda}` : ""}: ${formatPrice(c.cotizacion ? c.cotizacion.total : 0)}.\nAquí la ves y la pagas (tarjeta o transferencia): ${swmCompraLink(c)}\nSi todavía no tienes cuenta, créala con este correo: ${c.email}`;
    return wa ? `${wa}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`;
  }

  function swmSinRegistroForm() {
    return `<div class="swm-card" data-swm-sinreg>
      <h4><span>📦 Llegó un paquete sin registrar</span></h4>
      <div class="meta">Busca primero en "Por llegar" por el rastreo, el número de pedido o su nombre: si ya lo registró (aunque sea sin guía), márcalo ahí como recibido. Si no aparece, regístralo aquí; se le cobra ${formatPrice(swmData.cargoSinRegistro || 80)} y le llega un correo para que diga qué trae. Si no sabes de quién es, déjalo sin dueña (tienes ${swmData.diasSinDuena || 7} días antes de disponer de él).</div>
      <div class="grid">
        <label>Last name de la etiqueta (código ALP-…)<input data-g="etiqueta" type="text"></label>
        <label>Tienda<input data-g="tienda" type="text"></label>
        <label>Rastreo<input data-g="rastreo" type="text"></label>
      </div>
      <div class="grid"><label>Buscar a la dueña (código ALP-…, nombre, correo o teléfono)<input data-swm-buscar type="search" placeholder="Opcional"></label></div>
      <div data-swm-resultados style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;"></div>
      <div class="meta" data-swm-elegida>Sin dueña (se queda en "Sin dueña")</div>
      <div class="grid">
        ${unidadSelHTML()}
        <label>Peso (kg)<input data-g="kg" type="number" step="0.01" min="0"></label>
        <label>Alto (cm)<input data-g="alto" type="number" min="0"></label>
        <label>Ancho (cm)<input data-g="ancho" type="number" min="0"></label>
        <label>Largo (cm)<input data-g="largo" type="number" min="0"></label>
      </div>
      <div class="grid" style="grid-template-columns:1fr 1fr;"><label>Fotos<input data-g="fotos" type="file" accept="image/*" multiple></label><label>Nota para la clienta<input data-g="notaClienta" type="text"></label></div>
      <div style="display:flex;gap:8px;margin-top:10px;"><button type="button" class="btn-primary" data-swm-sinreg-save>Guardar paquete</button><button type="button" class="btn-secondary" data-swm-sinreg-toggle>Cancelar</button></div>
    </div>`;
  }

  // Lo que pagó de cruce un paquete por adelantado (pagos anteriores + el último).
  function swmCrucePagado(p) {
    const ant = (p.pagosCruce || []).filter((x) => x.status === "pagado").reduce((t, x) => t + (Number(x.monto) || 0), 0);
    const ult = p.pago && p.pago.status === "pagado" ? Number(p.pago.monto) || 0 : 0;
    return ant + ult || Number(p.cruceYaPagado) || 0;
  }
  function swmPagoBox(kind, r) {
    if (!r.pago) return "";
    const st = { pendiente: "⏳ Esperando pago", revision: "🔎 Comprobante por revisar", pagado: "✅ Pagado" }[r.pago.status] || r.pago.status;
    const met = r.pago.metodo === "mercadopago" ? "Tarjeta (Mercado Pago)" : r.pago.metodo === "transferencia" ? "Transferencia" : "";
    return `<div class="pay pay-${r.pago.status}"><b>${st}</b>${[met, r.pago.paidAt ? swmFecha(r.pago.paidAt) : ""].filter(Boolean).join(" · ")}${r.pago.motivo ? ` · ⚠️ ${escapeHtml(r.pago.motivo)}` : ""}
      ${r.pago.status === "pagado" && r.pago.comprobanteAt ? `<button type="button" class="btn-secondary" data-swm-file="comprobante/${kind}/${escapeHtml(r.id)}" style="padding:4px 10px;font-size:13px;">📄 Ver comprobante</button>` : ""}
      ${r.pago.status === "pendiente" ? `<button type="button" class="btn-secondary" data-swm-aprobar="${kind}:${escapeHtml(r.id)}" data-por-fuera="1" style="padding:6px 12px;font-size:13px;">✅ Ya me pagó (por fuera)</button>` : ""}
      ${r.pago.status === "revision" ? `${r.pago.comprobanteAt ? `<button type="button" class="btn-secondary" data-swm-file="comprobante/${kind}/${escapeHtml(r.id)}" style="padding:4px 10px;font-size:13px;">📄 Ver comprobante</button>` : ""}
        <button type="button" class="btn-primary" data-swm-aprobar="${kind}:${escapeHtml(r.id)}" style="padding:6px 12px;font-size:13px;">✅ Aprobar pago</button>
        <button type="button" class="btn-secondary" data-swm-rechazar="${kind}:${escapeHtml(r.id)}" style="padding:6px 12px;font-size:13px;">Rechazar</button>` : ""}
    </div>`;
  }

  function swmCompraCard(c) {
    const st = { solicitud: "🆕 Por cotizar", cotizado: "💳 Cotizada", pagado: "✅ Pagada · hay que comprar", comprado: "🛍️ Comprada", cancelado: "❌ Cancelada" }[c.status] || c.status;
    const q = c.cotizacion;
    let action = "";
    const porPagar = c.status === "cotizado" && (!c.pago || c.pago.status === "pendiente");
    const linkBtns = c.status === "cotizado" ? `<a class="btn-primary" href="${escapeHtml(swmCompraWa(c))}" target="_blank" rel="noopener" style="text-decoration:none;">💬 Mandar link por WhatsApp</a><button type="button" class="btn-secondary" data-swm-copy-link="${escapeHtml(swmCompraLink(c))}">🔗 Copiar link</button>` : "";
    if (c.origen === "whatsapp" && porPagar) {
      action = swmEditCompraId === c.id ? swmNuevaCompraForm(c)
        : `<div class="acc-ps">${linkBtns}<button type="button" class="btn-secondary" data-swm-nc-edit>✏️ Editar</button>${swmCancelBtn("compra", c)}</div>`;
    } else if (c.status === "solicitud" || porPagar) {
      action = `<div class="grid">
          <label>Productos (MXN, con tax y envío dentro de EE.UU.)<input data-f="productos" type="number" step="0.01" min="0" value="${q ? q.productos : ""}"></label>
          ${c.cobro === "comision" ? `<label>Cruce 15% (vacío = automático)<input data-f="cruce" type="number" step="0.01" min="0" value="" placeholder="${q ? q.cruce : ""}"></label>` : ""}
          <label>Nota para la clienta<input data-f="notaClienta" type="text" value="${escapeHtml(c.notaClienta || "")}"></label>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-swm-cotizar-compra>${c.status === "cotizado" ? "Actualizar cotización" : "Mandar cotización"}</button>${linkBtns}${swmCancelBtn("compra", c)}</div>`;
    }
    // Ya mandó comprobante o ya pagó, pero todavía no se compra: se puede
    // editar igual; su pago se queda y la diferencia se cobra o reembolsa aparte.
    const editConPago = c.origen === "whatsapp" && ["cotizado", "pagado"].includes(c.status) && c.pago && ["revision", "pagado"].includes(c.pago.status);
    const editRow = editConPago ? (swmEditCompraId === c.id ? swmNuevaCompraForm(c)
      : `<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;"><button type="button" class="btn-secondary" data-swm-nc-edit style="padding:6px 12px;font-size:13px;">✏️ Editar</button><span class="meta">Su pago se queda; si el total cambia, la diferencia se le cobra o se le reembolsa aparte.</span></div>`) : "";
    if (editConPago && swmEditCompraId === c.id) {
      action = editRow;
    } else if (c.status === "pagado") {
      action = `${editRow}<div style="margin-top:10px;font-size:13px;font-weight:600;">Ya compré: ¿qué paquetes van a llegar?</div>
        <div data-swm-pkgs><div class="grid" data-swm-pkg><label>Tienda<input data-k="tienda" type="text" value="${escapeHtml(c.tienda || "")}"></label><label>Número de orden de la tienda (solo para ti)<input data-k="orden" type="text"></label><label>Guía de USA con la que te llegará (solo para ti)<span data-guias style="display:flex;flex-direction:column;gap:4px;"><input data-k="rastreo" type="text"></span><button type="button" class="btn-ghost" data-swm-mas-guia style="margin:4px 0 0;padding:2px 6px;font-size:12px;text-align:left;">+ otra guía (la tienda dividió el pedido)</button></label></div></div>
        <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;"><button type="button" class="btn-secondary" data-swm-add-pkg style="padding:6px 12px;font-size:13px;">+ Otro paquete</button><button type="button" class="btn-primary" data-swm-comprada>🛍️ Ya compré (avisarle)</button></div>`;
    }
    return `<div class="swm-card" data-swm-id="${escapeHtml(c.id)}" data-kind="compra">
      ${swmQuienHTML(c, `<b>${escapeHtml(c.folio)}</b>${c.tienda ? ` · ${escapeHtml(c.tienda)}` : ""}`, swmPillA(st, ["solicitud", "pagado"].includes(c.status) ? "new" : ""))}
      ${c.links ? `<div style="margin-top:8px;font-size:13px;white-space:pre-wrap;word-break:break-all;background:#faf7fb;border-radius:8px;padding:8px;">${escapeHtml(c.links)}</div>` : ""}
      ${c.origen === "whatsapp" ? `${(c.capturas || []).length ? `<div class="meta">${c.capturas.map((f) => `<button type="button" class="btn-secondary" data-swm-file="foto/${escapeHtml(f)}" style="padding:4px 10px;font-size:12px;">📷 Captura</button>`).join(" ")}</div>` : ""}` : ""}
      ${q && q.items ? `<div style="margin-top:8px;font-size:13px;background:#faf7fb;border-radius:8px;padding:8px;">${q.items.map((x) => `<div style="display:flex;justify-content:space-between;gap:8px;"><span>${x.cantidad} × ${(c.facturaFotos || []).length && /ver tu factura/i.test(x.nombre || "") ? `<a href="#" data-swm-file="foto/${escapeHtml(c.facturaFotos[0])}" style="color:#b33660;font-weight:600;">${escapeHtml(x.nombre)}</a>` : escapeHtml(x.nombre)}${x.tono ? ` · ${escapeHtml(x.tono)}` : ""}</span><span>${formatPrice(x.precio * x.cantidad)}</span></div>`).join("")}${(c.facturaFotos || []).length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">${c.facturaFotos.map((f, i) => `<button type="button" data-swm-file="foto/${escapeHtml(f)}" style="padding:0;border:1px solid #f0d6e0;border-radius:10px;overflow:hidden;background:#fff;cursor:zoom-in;" aria-label="Ver factura ${i + 1}"><img data-swm-thumb="foto/${escapeHtml(f)}" alt="Factura ${i + 1}" style="display:block;max-height:220px;max-width:min(100%,320px);min-width:80px;min-height:60px;object-fit:contain;"></button>`).join("")}</div>` : ""}</div>` : ""}
      ${c.notas ? `<div class="meta">📝 ${escapeHtml(c.notas)}</div>` : ""}
      ${q ? `<div class="suma"><span>Productos ${precioLimpio(q.productos)}${q.cruce ? `<br>${c.cobro === "comision" ? "Cruce 15%" : "Cruce"} ${precioLimpio(q.cruce)}` : c.cobro === "comision" ? "" : "<br>El cruce se cobra al enviar, por peso"}</span><b>${precioLimpio(q.total)}</b></div>` : ""}
      ${c.ajustePago ? `<div class="meta" style="color:${c.ajustePago.tipo === "falta" ? "#8a5a00" : "#b33660"};font-weight:600;">${c.ajustePago.tipo === "falta" ? `➕ Por el cambio le falta pagar ${formatPrice(c.ajustePago.monto)}${c.ajustePago.folio ? ` (cotización ${escapeHtml(c.ajustePago.folio)}; cuando pague las dos, únelas)` : ""}` : `💸 Reembolso pendiente: ${formatPrice(c.ajustePago.monto)} (bajó el total después de que pagó)`}</div>` : ""}
      ${c.diferenciaDe ? `<div class="meta">🔗 Es la diferencia de su pedido <b>${escapeHtml(c.diferenciaDe)}</b>${psPrincipal(c) ? `: no trae paquete propio, va en el de ${escapeHtml(c.diferenciaDe)} y avanza con él` : ""}.</div>` : ""}
      ${swmPagoBox("compra", c)}${action}${c.status === "cotizado" && editConPago && swmEditCompraId !== c.id ? editRow : ""}
    </div>`;
  }

  /* Pestaña "En México": paquetes por clienta, con la opción de juntar
     varios en una sola caja (un envío con una sola guía). */
  /* "👉 Qué hacer" con una clienta en la pestaña En México / por mandar.
     Regresa renglones { txt, btn } en el orden en que conviene hacerlos. */
  function swmQueHacer(c, { sinPm = false } = {}) {
    const out = [];
    const fol = (xs) => xs.map((p) => p.folio).join(" + ");
    const listos = c.sueltos.filter((p) => !p.datosPendientes && !(p.separar && p.separar.estado === "pedida"));
    const atorados = c.sueltos.filter((p) => !listos.includes(p));
    const abierta = c.envs.find((e) => ["solicitado", "cotizado"].includes(e.status) && !e.guia && !(e.pago && ["revision", "pagado"].includes(e.pago.status)));
    if (listos.length && abierta) {
      out.push({ txt: `👉 Mete ${listos.length === 1 ? "el paquete" : "los paquetes"} <b>${escapeHtml(fol(listos))}</b> en su caja <b>${escapeHtml(abierta.folio)}</b>, que todavía no está cobrada. Así le mandas todo junto en un solo envío.`,
        btn: `<button type="button" class="btn-primary" data-swm-agregar="${escapeHtml(abierta.id)}" data-ids="${escapeHtml(listos.map((p) => p.id).join(","))}" style="padding:8px 14px;font-size:13px;">📦 Meter en ${escapeHtml(abierta.folio)}</button>` });
    } else if (listos.length) {
      out.push({ txt: `👉 Arma una caja con <b>${escapeHtml(fol(listos))}</b> y créale su envío.`,
        btn: `<button type="button" class="btn-primary" data-cons-toggle="${escapeHtml(c.email)}" style="padding:8px 14px;font-size:13px;">📦 Armar su caja</button>` });
    }
    atorados.forEach((p) => out.push({ txt: `✏️ <b>${escapeHtml(p.folio)}</b>: todavía no se puede mandar (${p.datosPendientes ? "falta que diga qué trae" : "tiene una separación pendiente"}).` }));
    c.envs.forEach((e) => {
      const f = `<b>${escapeHtml(e.folio)}</b>`;
      const pago = e.pago && e.pago.status;
      if (pago === "revision") out.push({ txt: `🔎 Revisa el comprobante que subió para la caja ${f} y apruébalo.` });
      else if (e.status === "solicitado") out.push({ txt: `👉 Cotiza la caja ${f}: pésala, ponle el peso, dale <b>“Ver precios de envío”</b> y luego <b>“Hacer guía y cobrarle”</b>.` });
      else if (e.status === "cotizado" && e.guia) out.push({ txt: `⏳ La guía de ${f} ya está hecha. Sale en cuanto pague ${e.cotizacion ? formatPrice(e.cotizacion.total) : ""}.` });
      else if (e.status === "cotizado") out.push({ txt: `⏳ Esperando que pague la caja ${f}${e.cotizacion ? ` (${formatPrice(e.cotizacion.total)})` : ""}. Si ya te pagó por fuera, márcalo como pagado.` });
      else if (["pagado", "en_mexico"].includes(e.status) && !e.guia) out.push({ txt: `👉 Ya pagó la caja ${f}: hazle su guía.` });
      else if (e.guia) out.push({ txt: `🚚 ${f} ya tiene guía: cuando la entregues a la paquetería, márcala como enviada.` });
    });
    // Lo que tiene listo en la tienda o en el Sephora Sale: se junta desde Por enviar.
    if (!sinPm && c.email && typeof pmGrupos === "function") {
      const g = pmGrupos({ porDireccion: false }).find((x) => x.email === c.email);
      const otros = g ? g.listo.filter((x) => x.tipo === "pedido" || x.tipo === "apartado") : [];
      if (otros.length) out.push({ txt: `🧾 También tiene listo ${otros.map((x) => escapeHtml(x.titulo.replace(/^\S+\s/, ""))).join(", ")}. Júntalo en la misma caja desde <b>Por enviar</b>.`,
        btn: `<button type="button" class="btn-secondary" data-global-go="pm" data-global-q="${escapeHtml(c.email)}" style="padding:8px 14px;font-size:13px;">Ir a Por enviar ›</button>` });
    }
    return out;
  }

  function swmMexicoClienta(c) {
    const r0 = c.r0;
    const cas = c.email && swmData.casilleros && swmData.casilleros[c.email];
    const pasos = swmQueHacer(c);
    return `<div class="swm-card" style="margin:12px 0;border:2px solid #f6dfe7;">
      <h4><span class="cli-n">${avatarHTML(r0.name || c.email)}${c.email ? perfilLink(r0.name || c.email, { email: c.email, tel: r0.phone, nombre: r0.name }) : escapeHtml(r0.name || "Sin dueña")}${cas ? ` · ${escapeHtml(cas)}` : ""}</span><span class="meta" style="font-weight:600;">${c.envs.length ? `📦 ${c.envs.length} caja${c.envs.length === 1 ? "" : "s"}` : ""}${c.envs.length && c.sueltos.length ? " · " : ""}${c.sueltos.length ? `🇲🇽 ${c.sueltos.length} paquete${c.sueltos.length === 1 ? "" : "s"} sin caja` : ""}</span></h4>
      ${pasos.length ? `<div style="background:#fff7e8;border:1px solid #f3dca8;border-radius:12px;padding:10px 12px;margin-top:8px;">
        <div style="font-weight:800;font-size:14px;margin-bottom:4px;">Qué hacer</div>
        ${pasos.map((x) => `<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:4px 0;font-size:14px;"><span style="flex:1;min-width:220px;">${x.txt}</span>${x.btn || ""}</div>`).join("")}
      </div>` : ""}
      ${enCompacto(() => c.envs.map(swmEnvioCard).join(""))}
      ${c.sueltos.length ? swmMexicoGrupo(c.email || "—", c.sueltos) : ""}
    </div>`;
  }

  function swmMexicoGrupo(email, ps) {
    const libres = ps.filter((p) => p.status === "recibido" && !p.datosPendientes);
    const p0 = ps[0];
    const ultimo = swmData.envios.filter((e) => e.email === email && e.direccion).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
    const d = (ultimo && ultimo.direccion) || { nombre: p0.name || "", telefono: p0.phone || "" };
    const abierto = swmConsolidarEmail === email;
    const inp = (k, l, extra = "") => `<label>${l}<input data-dir="${k}" type="text" value="${escapeHtml(d[k] || "")}" ${extra}></label>`;
    const form = abierto ? `<div class="swm-card" data-swm-consolidar="${escapeHtml(email)}" style="background:#fdf6f9;">
        <div class="meta" style="font-weight:700;">¿Qué paquetes van en la caja?</div>
        ${libres.map((p) => `<label class="swm-check"><input type="checkbox" data-cons-pick="${escapeHtml(p.id)}" checked> ${escapeHtml(p.folio)} · ${escapeHtml(p.tienda || "")} · ${p.cobrable || "?"} kg</label>`).join("")}
        <div class="meta" style="font-weight:700;margin-top:8px;">Dirección de entrega${ultimo ? " (la de su último envío)" : ""}</div>
        <div class="grid">${inp("nombre", "Nombre de quien recibe")}${inp("telefono", "Teléfono")}${inp("calle", "Calle y número")}${inp("colonia", "Colonia")}${inp("ciudad", "Ciudad")}${inp("estado", "Estado")}${inp("cp", "Código postal", 'maxlength="5" inputmode="numeric"')}${inp("referencias", "Referencias")}</div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-cons-save>📦 Crear envío en una sola caja</button><button type="button" class="btn-secondary" data-cons-toggle="">Cancelar</button></div>
        <div class="meta">Después lo cotizas arriba, en "Envíos por mandar", y a ella le llega para pagar.</div>
      </div>` : "";
    // "Ya lo mandé": paquetes sueltos o que ya tienen envío; se anota la guía a mano y pasan a Enviados.
    const mandables = ps.filter((p) => (p.status === "recibido" && !p.datosPendientes) || p.status === "en_envio");
    const enviando = swmEnviarEmail === email;
    const formGuia = enviando ? `<div class="swm-card" data-swm-enviar="${escapeHtml(email)}" style="background:#f3f8fd;">
        <div class="meta" style="font-weight:700;">¿Qué paquetes mandaste con esta guía?</div>
        ${mandables.map((p) => `<label class="swm-check"><input type="checkbox" data-env-pick="${escapeHtml(p.id)}" checked> ${escapeHtml(p.folio)} · ${escapeHtml(p.tienda || "")}${p.status === "en_envio" ? " · ya tenía envío" : ""}</label>`).join("")}
        <div class="grid"><label>Paquetería<input data-env-paq type="text" value="Estafeta" list="swm-paqs"></label><label>Número de guía<input data-env-guia type="text" placeholder="Ej. 1234567890"></label></div>
        <datalist id="swm-paqs"><option>Estafeta</option><option>DHL</option><option>FedEx</option><option>Paquetexpress</option><option>J&T</option><option>99minutos</option><option>Redpack</option><option>Entrega en persona</option></datalist>
        <label class="swm-check"><input type="checkbox" data-env-avisar checked> Mandarle correo con su guía</label>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-env-save>🚚 Marcar como enviado</button><button type="button" class="btn-secondary" data-env-personal>📍 Se lo entregué en persona</button><button type="button" class="btn-secondary" data-env-toggle="">Cancelar</button></div>
        <div class="meta">Con guía pasan a "Enviados"; ahí los marcas entregados o corriges la guía. Si se los entregaste en persona (Juárez), no necesitas guía: pasan directo a "Entregados".</div>
      </div>` : "";
    const cas = swmData.casilleros && swmData.casilleros[email];
    const key = `mexico|${email}`;
    const open = abierto || enviando || !!swmSearch.trim() || swmCliOpen.has(key);
    return `<details class="swm-cli" data-cli="${escapeHtml(key)}"${open ? " open" : ""}>
      <summary><span class="cli-n">${avatarHTML(p0.name || email)}<b>${escapeHtml(p0.name || email)}</b>${cas ? ` · ${escapeHtml(cas)}` : ""}</span><span class="swm-cli-n">${ps.length}</span></summary>
      <div class="swm-cli-body">
        ${libres.length && !abierto ? `<button type="button" class="btn-primary" data-cons-toggle="${escapeHtml(email)}" style="padding:8px 14px;font-size:13px;margin-bottom:8px;">📦 ${libres.length > 1 ? "Juntar en una caja y crear envío" : "Crear envío"}</button>` : ""}
        ${mandables.length && !enviando ? `<button type="button" class="btn-secondary" data-env-toggle="${escapeHtml(email)}" style="padding:8px 14px;font-size:13px;margin-bottom:8px;">🚚 Ya lo mandé: anotar guía</button>
          <button type="button" class="btn-secondary" data-env-personal-todo="${escapeHtml(email)}" data-env-ids="${escapeHtml(mandables.map((p) => p.id).join(","))}" data-env-folios="${escapeHtml(mandables.map((p) => p.folio).join(", "))}" style="padding:8px 14px;font-size:13px;margin-bottom:8px;">📍 Se lo entregué en persona</button>` : ""}
        ${form}${formGuia}${enCompacto(() => ps.map(swmPaqueteCard).join(""))}
      </div></details>`;
  }

  /* Guía real para un envío de Dirección americana (Envíos Perros /
     Skydropx), igual que en los pedidos de la tienda. */
  /* Guía de otra caja del mismo envío (no cupo todo en una). Si todavía no
     paga, su envío se le suma al cobro. */
  function swmCajaExtraHTML(e) {
    const extra = e.guiasExtra || [];
    const lista = extra.length ? `<div class="meta" style="margin-top:6px;">${extra.map((x, i) => `📦 Caja ${i + 2}: <b>${escapeHtml(x.paqueteria || "")} ${escapeHtml(x.guia)}</b>${x.kg ? ` · ${x.kg} kg` : ""}${x.cobro ? ` · se le cobró ${formatPrice(x.cobro)}` : ""}`).join("<br>")}</div>` : "";
    const pagado = !["solicitado", "cotizado"].includes(e.status);
    // Si ya cerró esa caja en el checklist, el formulario sale abierto y con
    // botón claro (antes era una línea que no parecía botón).
    const nSig = extra.length + 2;
    const yaArmada = (e.cajasArmado || []).length >= nSig;
    const sumEstilo = yaArmada ? "cursor:pointer;display:inline-block;font-weight:700;font-size:15px;color:#fff;background:#c4466e;border-radius:12px;padding:10px 16px;list-style:none;" : "cursor:pointer;font-weight:700;font-size:14px;color:#b33660;";
    return `${lista}<details style="margin-top:10px;"${yaArmada ? " open" : ""}><summary style="${sumEstilo}">${yaArmada ? `🧾 Hacer la guía de la caja ${nSig}` : `📦➕ No cupo todo: hacer guía de otra caja (caja ${nSig})`}</summary>
      <div data-caja-extra>${swmGuiaForm({ ...e, paqueteIds: [], kgExtra: 0, sugerido: {} }, true)}</div>
      <div class="meta">${pagado ? "Ya pagó su envío: el de esta caja le llega como un <b>cobro aparte</b> (lo de tu tabla o lo que pongas en \"Cóbrale de envío\"; pon 0 si no se lo quieres cobrar). Cuando lo pague, le llega la guía de esta caja y sus pedidos se marcan enviados." : "El envío de esta caja se le suma a lo que tiene que pagar (lo de tu tabla o lo que pongas en \"Cóbrale de envío\"). Cuando pague, le llegan las guías de todas sus cajas."}</div>
    </details>`;
  }

  function swmGuiaForm(e, cobrar = false) {
    const d = e.direccion || {};
    const pk = (e.paqueteIds || []).map((id) => swmData.paquetes.find((p) => p.id === id)).filter(Boolean);
    // Caja ya medida al cruzarla: si es un solo paquete con medidas, se usan esas.
    const reg = pk.length === 1 && Number(pk[0].largo) > 0 && Number(pk[0].ancho) > 0 && Number(pk[0].alto) > 0 && !(Number(e.kgExtra) > 0)
      ? { largo: Number(pk[0].largo), ancho: Number(pk[0].ancho), alto: Number(pk[0].alto), kg: Number(pk[0].kg) || Number(pk[0].cobrable) || 0, folio: pk[0].folio } : null;
    // Peso: lo que suman sus paquetes registrados; si no hay, el de la caja de plantilla (se puede cambiar).
    const kgReg = Math.ceil(pk.reduce((s, p) => s + (Number(p.kg) || Number(p.cobrable) || 0), 0) + (Number(e.kgExtra) || 0));
    const kg = kgReg > 0 && pk.length ? Math.max(1, kgReg) : Math.max(cajaKg(CAJA_DEF) || 1, kgReg || Math.ceil((e.sugerido && e.sugerido.kg) || 1));
    const cajaUI = cajaElegirHTML(reg);
    const inp = (k, l, v, extra = "") => `<label>${l}<input data-g="${k}" type="text" value="${escapeHtml(v || "")}" ${extra}></label>`;
    const dir = `<div class="grid" style="margin-top:8px;">
        ${inp("nombre", "Nombre", d.nombre)}${inp("telefono", "Teléfono", d.telefono)}
        ${inp("calle", "Calle", d.calle)}${inp("ext", "Núm. exterior", "")}${inp("int", "Núm. interior", "")}
        ${inp("colonia", "Colonia", d.colonia)}${inp("ciudad", "Ciudad", d.ciudad)}${inp("estado", "Estado", d.estado)}${inp("cp", "Código postal", d.cp)}${inp("referencias", "Referencias", d.referencias)}
      </div>`;
    const rates = `<div data-guia-error style="color:#b33660;font-size:13px;margin-top:6px;"></div>
      <div class="rate-options" data-guia-rates style="margin-top:6px;"></div>`;
    if (cobrar === "orden") {
      // Caja solo con pedidos de la tienda: su envío ya está pagado en los pedidos.
      return `<div style="margin-top:10px;">
        ${cajaUI}
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;">
          <label style="max-width:170px;">Peso de la caja (kg) <span class="meta">cámbialo si pesa más</span><input data-g="peso" type="text" inputmode="decimal" value="${kg}"></label>
          <button type="button" class="btn-secondary" data-guia-cotizar style="padding:8px 14px;">1️⃣ Ver precios de envío</button>
        </div>
        <div class="meta" data-guia-tabla style="margin-top:6px;"></div>
        ${rates}
        <details style="margin-top:8px;" open><summary style="cursor:pointer;font-size:13px;color:#6b6370;">📍 Dirección de envío (revísala si quieres)</summary>${dir}</details>
        <div style="margin-top:10px;"><button type="button" class="btn-primary" data-guia-generar disabled>2️⃣ Hacer guía y marcar enviados</button></div>
        <div style="margin-top:10px;border-top:1px dashed #e3c3d0;padding-top:10px;">
          <button type="button" class="btn-secondary" data-guia-solo>🧾 Solo hacer la guía, la empaco después</button>
          <div style="display:flex;align-items:center;gap:10px;margin-top:10px;font-size:14px;"><input type="checkbox" id="gsa-${escapeHtml(e.id || "x")}" data-guia-solo-avisar style="width:22px;height:22px;margin:0;flex:none;accent-color:#c4466e;"><label for="gsa-${escapeHtml(e.id || "x")}" style="margin:0;">Avisarle que su guía ya está lista</label></div>
          <div class="meta">No se marca enviado: se queda en “🧾 Guía lista, falta empacar”. Pon el peso y la caja que de verdad vas a usar.</div>
        </div>
      </div>`;
    }
    if (cobrar) {
      // Cobro en un solo paso: la guía + cruce + envío con el precio de la paquetería.
      const s = swmSugerido(e);
      const base = (s.cruce || 0) + (s.consolidacion || 0) + (s.sinRegistro || 0) + (s.extras || 0);
      const libres = swmLealtadLibres(e.email);
      const extraCaja = cobrar === true && !!e.guia; // "Guía de otra caja": siempre de una en una
      // Cajas cerradas en el checklist: cuántas son y qué lleva cada una.
      const cerradas = packCajasDe(`e:${e.id}`);
      const nGuias = e.guia ? 1 + (e.guiasExtra || []).length : 0;
      const pendCajas = extraCaja ? cerradas.slice(nGuias, nGuias + 1) : cerradas;
      const nCajasSel = extraCaja ? 1 : Math.min(3, Math.max(1, cerradas.length));
      const cajasInfo = pendCajas.length ? `<div class="meta" style="background:#eef6ff;border:1px solid #cfe0f5;border-radius:10px;padding:8px 10px;margin-bottom:8px;">📦 ${extraCaja ? `Esta guía es de la <b>caja ${pendCajas[0].n}</b> que cerraste en el checklist (${pendCajas[0].piezas} piezas).` : (cerradas.length === 1 ? `Cerraste la <b>caja 1</b> en el checklist (${cerradas[0].piezas} piezas). Esta guía es solo para esa caja. Sus pedidos se quedan en “Por enviar” hasta que hagas la guía de lo que falta con “No cupo todo: hacer guía de otra caja”.` : `Cerraste <b>${cerradas.length} cajas</b> en el checklist: ${cerradas.map((c) => `caja ${c.n} (${c.piezas} piezas)`).join(" · ")}. Pon el peso de cada una.`)}${cerradas.length > 3 && !extraCaja ? " Aquí se hacen hasta 3; las demás con “No cupo todo”." : ""}</div>` : "";
      return `<div data-cobro-base="${base}" data-cruce="${s.cruce || 0}" style="margin-top:10px;">
        ${cajasInfo}
        ${cajaUI}
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;">
          ${extraCaja ? "" : `<label style="max-width:120px;">¿Cuántas cajas?<select data-g="cajas" style="padding:9px 10px;border-radius:8px;border:1px solid #ddd;font-size:14px;">${[1, 2, 3].map((n) => `<option value="${n}"${n === nCajasSel ? " selected" : ""}>${n} caja${n === 1 ? "" : "s"}</option>`).join("")}</select></label>`}
          <label style="max-width:170px;"><span data-peso-label>${nCajasSel > 1 ? "Peso caja 1 (kg)" : "Peso de la caja (kg)"}</span> <span class="meta">cámbialo si pesa más</span><input data-g="peso" type="text" inputmode="decimal" value="${kg}"></label>
          <label data-peso-n="2" style="max-width:150px;${nCajasSel >= 2 ? "" : "display:none;"}">Peso caja 2 (kg)<input data-g="peso2" type="text" inputmode="decimal"></label>
          <label data-peso-n="3" style="max-width:150px;${nCajasSel >= 3 ? "" : "display:none;"}">Peso caja 3 (kg)<input data-g="peso3" type="text" inputmode="decimal"></label>
          <button type="button" class="btn-secondary" data-guia-cotizar style="padding:8px 14px;">1️⃣ Ver precios de envío</button>
        </div>
        <div class="meta" data-guia-tabla style="margin-top:6px;"></div>
        ${rates}
        ${libres ? `<label class="swm-check" style="margin-top:8px;"><input type="checkbox" data-g-lealtad> 🎁 Cruce al 50% por lealtad (le quedan ${libres})</label>` : ""}
        <details style="margin-top:8px;"><summary style="cursor:pointer;font-size:13px;color:#6b6370;">📍 Dirección de envío (revísala si quieres)</summary>${dir}</details>
        <div style="margin-top:10px;"><button type="button" class="btn-primary" data-guia-generar disabled>2️⃣ Hacer guía y cobrarle</button></div>
        <div class="meta" style="margin-top:4px;" data-cobro-desglose>Le cobro ${[["cruce", s.cruce], ["consolidación", s.consolidacion], ["paquete sin registrar", s.sinRegistro], ["servicios extra", s.extras]].filter(([, v]) => Number(v) > 0).map(([l, v]) => `${l} <b>${formatPrice(v)}</b>`).join(" + ") || "nada de cruce"} + el envío (el de tu tabla, o el que pongas en "Cóbrale de envío").${Number(s.consolidacion) > 0 ? " La consolidación se ajusta al peso de la caja que pongas ($100 por cada 12 kg)." : ""} Cuando pague, le llega su guía sola.</div>
      </div>`;
    }
    return `<details style="margin-top:10px;"><summary style="cursor:pointer;font-weight:700;font-size:14px;">🧾 Hacer la guía</summary>
      <div class="grid" style="margin-top:8px;">${inp("peso", "Peso total de la caja (kg)", kg, 'inputmode="decimal"')}</div>
      ${cajaUI}
      ${dir}
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" class="btn-secondary" data-guia-cotizar>Cotizar paqueterías</button><button type="button" class="btn-primary" data-guia-generar disabled>Generar guía y avisarle</button></div>
      ${rates}
    </details>`;
  }

  /* Descuentos de lealtad (cruce al 50%) que le quedan a la clienta (cada
     5 envíos entregados; lo mismo que lealtadDe en swm-core.js). */
  const SWM_LEALTAD_CADA = 5;
  function swmLealtadLibres(email) {
    const suyos = swmData.envios.filter((x) => x.email === email);
    const entregados = suyos.filter((x) => x.status === "entregado").length;
    const usados = suyos.filter((x) => x.premioLealtad && x.status !== "cancelado").length;
    return Math.max(0, Math.floor(entregados / SWM_LEALTAD_CADA) - usados);
  }

  function swmEnvioCard(e) {
    const st = { solicitado: "🆕 Por cotizar", cotizado: "💳 Cotizado", pagado: "✅ Pagado · hay que mandar", en_mexico: "🇲🇽 En México · hay que mandar", enviado: "🚚 Enviado", entregado: "🎁 Entregado", cancelado: "❌ Cancelado" }[e.status] || e.status;
    const pk = (e.paqueteIds || []).map((id) => swmData.paquetes.find((p) => p.id === id)).filter(Boolean);
    const d = e.direccion || {};
    const q = e.cotizacion; const sug = swmSugerido(e);
    let action = "";
    if (e.status === "solicitado" || (e.status === "cotizado" && (!e.pago || e.pago.status === "pendiente"))) {
      const personal = e.entrega === "personal";
      const juarez = personal || /ju[aá]rez/i.test(`${d.ciudad || ""}`);
      // Lo de antes (montos a mano, sin guía): plegado, para casos especiales.
      const manual = `<details style="margin-top:10px;"${e.guia ? "" : ""}><summary style="cursor:pointer;font-size:13px;color:#6b6370;">✏️ Anotar la guía a mano o ajustar montos</summary>
        <div class="meta" style="margin-top:6px;">Si hiciste la guía por fuera, anótala aquí: le llega sola en cuanto pague. Si no, déjala vacía.</div>
        <div class="grid">
          <label>Paquetería<input data-f="paqueteria" type="text" placeholder="Estafeta" value="${escapeHtml(e.paqueteria || "")}"></label>
          <label>Número de guía (opcional)<input data-f="guia" type="text" value=""></label>
          <label>Envío nacional (MXN)<input data-f="envio" type="number" step="0.01" min="0" value="${q ? q.envio : ""}"></label>
          <label>Cruce (vacío = ${formatPrice(sug.cruce || 0)})<input data-f="cruce" type="number" step="0.01" min="0" placeholder="${sug.cruce || 0}"></label>
          <label>Consolidación (vacío = ${formatPrice(sug.consolidacion || 0)})<input data-f="consolidacion" type="number" step="0.01" min="0" placeholder="${sug.consolidacion || 0}"></label>
          ${sug.sinRegistro ? `<label>Cargo sin registrar (vacío = ${formatPrice(sug.sinRegistro)})<input data-f="sinRegistro" type="number" step="0.01" min="0" placeholder="${sug.sinRegistro}"></label>` : ""}
          ${sug.extras ? `<label>Servicios extra (vacío = ${formatPrice(sug.extras)})<input data-f="extras" type="number" step="0.01" min="0" placeholder="${sug.extras}"></label>` : ""}
          <label>Nota para la clienta<input data-f="notaClienta" type="text" value="${escapeHtml(e.notaClienta || "")}"></label>
        </div>
        ${swmLealtadLibres(e.email) || e.premioLealtad ? `<label class="swm-check" style="margin-top:8px;"><input type="checkbox" data-f="premioLealtad"${e.premioLealtad ? " checked" : ""}> 🎁 Cruce al 50% por lealtad</label>` : ""}
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" class="btn-primary" data-swm-cotizar-envio>${e.status === "cotizado" ? "Actualizar cobro" : "Mandar cobro"}</button></div>
      </details>`;
      action = e.guia
        ? `<div class="meta" style="margin-top:10px;font-size:14px;">📦 Guía lista: <b>${escapeHtml(e.paqueteria || "")} ${escapeHtml(e.guia)}</b>${skyGuiaBtn(e.guia, `data-envio="${escapeHtml(e.id)}"`)}<br>⏳ Esperando que pague ${q ? formatPrice(q.total) : ""}. En cuanto pague, le llega su guía sola.</div>
          ${swmCajaExtraHTML(e)}
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">${swmCancelBtn("envio", e)}</div>`
        : `${juarez ? `<div style="margin-top:10px;"><button type="button" class="${personal ? "btn-primary" : "btn-secondary"}" data-swm-envio-personal>📍 Se lo entrego en Juárez: ${(sug.cruce || 0) + (sug.consolidacion || 0) + (sug.sinRegistro || 0) + (sug.extras || 0) ? `cobrarle solo el cruce (${formatPrice((sug.cruce || 0) + (sug.consolidacion || 0) + (sug.sinRegistro || 0) + (sug.extras || 0))})` : "no hay nada que cobrar"}</button></div>` : ""}
          ${personal ? "" : swmGuiaForm(e, true)}
          ${manual}
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">${swmCancelBtn("envio", e)}</div>`;
    } else if (e.entrega === "personal" && (e.status === "pagado" || e.status === "en_mexico")) {
      action = `<div class="meta" style="margin-top:10px;">📍 Entrega personal: acuerda con ella lugar y hora por WhatsApp.</div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">${e.status === "pagado" ? `<button type="button" class="btn-secondary" data-swm-en-mexico>🇲🇽 Ya está en México</button>` : ""}<button type="button" class="btn-primary" data-swm-entregado>🎁 Ya se lo entregué</button></div>`;
    } else if (e.status === "pagado" || e.status === "en_mexico") {
      action = `<div class="grid"><label>Paquetería<input data-f="paqueteria" type="text" value="${escapeHtml(e.paqueteria || "Estafeta")}"></label><label>Número de guía<input data-f="guia" type="text" value="${escapeHtml(e.guia || "")}"></label></div>
        <div style="display:flex;gap:8px;margin-top:10px;">${e.status === "pagado" ? `<button type="button" class="btn-secondary" data-swm-en-mexico>🇲🇽 Ya está en México</button>` : ""}<button type="button" class="btn-primary" data-swm-enviado>🚚 Marcar enviado (mandarle la guía)</button></div>
        ${e.guia ? "" : swmGuiaForm(e)}`;
    } else if (e.status === "enviado") {
      action = `<div style="display:flex;gap:8px;margin-top:10px;"><button type="button" class="btn-secondary" data-swm-entregado>🎁 Marcar entregado</button></div>${e.entrega === "personal" ? "" : swmCajaExtraHTML(e)}`;
    }
    if (e.status === "enviado" || e.status === "entregado") {
      action += `<details style="margin-top:10px;"><summary style="cursor:pointer;font-size:13px;color:#6b6370;">✏️ Corregir la guía</summary>
        <div class="grid"><label>Paquetería<input data-f="paqueteria" type="text" value="${escapeHtml(e.paqueteria || "Estafeta")}"></label><label>Número de guía<input data-f="guia" type="text" value="${escapeHtml(e.guia || "")}"></label></div>
        <div style="display:flex;gap:8px;margin-top:10px;"><button type="button" class="btn-primary" data-swm-corregir-guia>💾 Guardar y avisarle</button></div>
      </details>`;
    }
    return `<div class="swm-card" data-swm-id="${escapeHtml(e.id)}" data-kind="envio">
      ${swmQuienHTML(e, `<b>${escapeHtml(e.folio)}</b> · Envío`, swmPillA(st, ["solicitado", "pagado", "en_mexico"].includes(e.status) ? "new" : ""), e.consolidar ? " · <b>consolidar</b>" : "")}
      <ul style="margin:8px 0 0;padding-left:18px;font-size:14px;">${pk.map((p) => `<li>${escapeHtml([p.folio, p.tienda].filter(Boolean).join(" · "))}${p.rastreo ? ` · 🔎 rastreo original: <b>${escapeHtml(p.paqueteria ? `${p.paqueteria} ` : "")}${escapeHtml(p.rastreo)}</b>` : ""} · ${p.cobrable || "?"} kg · cruce ${p.crucePagado ? `ya pagado: <b>${formatPrice(swmCrucePagado(p))}</b>${p.pago && p.pago.comprobanteAt ? ` <button type="button" class="btn-secondary" data-swm-file="comprobante/paquete/${escapeHtml(p.id)}" style="padding:2px 8px;font-size:12px;">📄 comprobante</button>` : ""}` : p.cobro === "auto" ? "lo más barato" : p.cobro === "comision" ? "15% (sin pagar)" : "por peso (se cobra en este envío)"}</li>`).join("")}</ul>
      ${pk.some((p) => p.crucePagado) ? `<div class="meta">💲 Cruces que ya pagó por adelantado: <b>${formatPrice(pk.reduce((t, p) => t + (p.crucePagado ? swmCrucePagado(p) : 0), 0))}</b>${pk.some((p) => !p.crucePagado) ? " · los demás se cobran en este envío" : ""}</div>` : ""}
      <div class="meta">${e.entrega === "personal" ? `<b>📍 Entrega personal en Ciudad Juárez</b> · ${escapeHtml([d.nombre, d.telefono].filter(Boolean).join(", "))}` : `📍 ${escapeHtml([d.nombre, d.telefono, d.calle, d.colonia, d.ciudad, d.estado, d.cp].filter(Boolean).join(", "))}${d.referencias ? ` (${escapeHtml(d.referencias)})` : ""}`}</div>
      ${q ? "" : `<div class="meta">Sugerido: cruce ${formatPrice(sug.cruce || 0)}${sug.consolidacion ? ` + consolidación ${formatPrice(sug.consolidacion)}` : ""}${sug.sinRegistro ? ` + sin registrar ${formatPrice(sug.sinRegistro)}` : ""}${sug.extras ? ` + extras ${formatPrice(sug.extras)}` : ""} · ${sug.kg || 0} kg en total</div>`}
      ${q ? `<div class="suma"><span>${[[`Cruce`, q.cruce], ["Consolidación", q.consolidacion], ["Sin registrar", q.sinRegistro], ["Extras", q.extras], ["Envío", q.envio]].filter(([k, v]) => Number(v) || k === "Envío").map(([k, v]) => `${k} ${precioLimpio(v)}`).join("<br>")}${sug.kg ? `<br>${sug.kg} kg en total` : ""}</span><b>${precioLimpio(q.total)}</b></div>` : ""}
      ${e.guia && !(["solicitado", "cotizado"].includes(e.status) && (!e.pago || e.pago.status === "pendiente")) ? `<div class="meta">🚚 ${escapeHtml(e.paqueteria)} · ${escapeHtml(e.guia)}${skyGuiaBtn(e.guia, `data-envio="${escapeHtml(e.id)}"`)}</div>` : ""}
      ${e.faltaCaja ? `<div class="meta" style="margin-top:4px;background:#fff8ea;border:1px solid #f6dcbd;border-radius:8px;padding:6px 8px;">⚠️ <b>Falta la guía de otra caja.</b> Sus pedidos siguen en “Por enviar” hasta que la hagas con “No cupo todo: hacer guía de otra caja”.</div>` : ""}
      ${cajasHTMLAdmin(cajasConGuiaAdmin(e, true))}
      ${swmPagoBox("envio", e)}${action}
    </div>`;
  }

  /* Achica fotos del celular antes de subirlas (máx. 1600 px, JPEG). */
  /* Fotos HEIC (las del iPhone): Chrome no las sabe leer, así que se
     pasan a JPG en el servidor (admin-heic.js). Si una foto no se puede
     leer, se avisa (antes se perdía sin decir nada). */
  const swmEsHeic = (f) => /hei[cf]/i.test(f.type || "") || /\.(heic|heif)$/i.test(f.name || "");
  const fileToBase64 = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] || ""); r.onerror = rej; r.readAsDataURL(f); });
  let fotosFallidas = [];
  let fotosFallidasTimer = null;
  function swmFotoFallida(file) {
    fotosFallidas.push(file.name || "foto");
    clearTimeout(fotosFallidasTimer);
    fotosFallidasTimer = setTimeout(() => {
      alert(`⚠️ No pude leer ${fotosFallidas.length === 1 ? "esta foto" : `estas ${fotosFallidas.length} fotos`}: ${fotosFallidas.join(", ")}.\nNo se guardó${fotosFallidas.length === 1 ? "" : "ron"}. Prueba con una captura de pantalla o guárdala como JPG.`);
      fotosFallidas = [];
    }, 300);
  }
  /* El botón "Hacer guía y cobrarle $X" se recalcula al elegir paquetería,
     al escribir en "Cóbrale de envío" o al marcar la lealtad. */
  // Caja de pedidos ya pagados: cuánto pagó de envío, cuánto cuesta la guía
  // elegida y cuánto le queda a Mae.
  /* Cobro de la caja de pedidos: lo que debe pagar en total es lo mayor entre
     la tabla (+ consolidación) y la guía + $100; se le cobra lo que le falta. */
  function cobroOrdenCalc(card, rate) {
    const st = swmGuiaState[card.dataset.swmId];
    const cot = st && st.cot;
    if (!cot || !rate) return null;
    const guia = Number(rate.total) || 0;
    const pagado = Number(cot.pagado) || 0;
    const tablaTotal = (Number(cot.costo) || 0) + (Number(cot.consolidacion) || 0);
    const necesario = Math.max(tablaTotal, Math.ceil(guia + 100));
    const falta = Math.max(0, necesario - pagado);
    return { guia, pagado, tablaTotal, necesario, falta, gan: Math.round((pagado + falta - guia) * 100) / 100, consolidacion: Number(cot.consolidacion) || 0, kg: cot.kg, kgVol: cot.kgVol, kgReal: cot.kgReal };
  }
  function pagoOrdenTexto(card, tabla, rate) {
    const calc = cobroOrdenCalc(card, rate);
    const stCot = swmGuiaState[card.dataset.swmId];
    if (stCot && stCot.cot && !rate) {
      const c0 = stCot.cot;
      return `🧾 Según tu tabla, esta caja es <b>${formatPrice((Number(c0.costo) || 0) + (Number(c0.consolidacion) || 0))}</b>${c0.consolidacion ? ` (con consolidación ${formatPrice(c0.consolidacion)})` : ""} · ya pagó <b>${formatPrice(Number(c0.pagado) || 0)}</b>. Elige la paquetería.`;
    }
    if (calc) {
      const porGuia = calc.necesario > calc.tablaTotal;
      return `🧾 Según tu tabla, esta caja es <b>${formatPrice(calc.tablaTotal)}</b> (${calc.kg} kg cobrables${calc.consolidacion ? `, con consolidación ${formatPrice(calc.consolidacion)}` : ""}) · ya pagó <b>${formatPrice(calc.pagado)}</b>.
        <br>Guía: <b>${formatPrice(calc.guia)}</b>${porGuia ? ` · la tabla no alcanza para tus $100 de ganancia, así que debe pagar <b>${formatPrice(calc.necesario)}</b> en total` : ""}
        <br>${calc.falta > 0 ? `Le faltan <b style="color:#b33660;">${formatPrice(calc.falta)}</b>` : `<b style="color:#17803d;">No le falta nada</b>`} · Te queda: <b style="color:${calc.gan >= 100 ? "#17803d" : "#b33660"};">${formatPrice(calc.gan)}</b>${calc.gan < 100 ? " ⚠️ menos de $100" : ""}
        <br><label style="display:inline-flex;align-items:center;gap:6px;margin-top:6px;font-weight:600;">💲 Cóbrale de envío <input data-g="cobrar" type="number" min="0" step="1" value="${calc.falta}" style="width:110px;padding:6px 8px;"> <span style="font-weight:400;color:#6b6370;">(al hacer la guía se le cobra y le llega el aviso de pago; la guía le llega cuando apruebes su pago)</span></label>`;
    }
    const pagado = Number(card.dataset.pmPagado) || 0;
    const guia = rate ? Number(rate.total) || 0 : null;
    let t = `🧾 Su envío ya lo pagó en sus pedidos: <b>pagó ${formatPrice(pagado)}</b>.`;
    if (tabla != null) t += ` <span style="color:#6b6370;">(Según tu tabla, esta caja es ${formatPrice(tabla)}.)</span>`;
    if (guia != null) {
      const gan = Math.round((pagado - guia) * 100) / 100;
      t += `<br>Guía: <b>${formatPrice(guia)}</b> · Te queda: <b style="color:${gan >= 100 ? "#17803d" : "#b33660"};">${formatPrice(gan)}</b>${gan < 100 ? " ⚠️ menos de $100" : ""}`;
    } else t += " La paquetería que elijas es lo que te cuesta a ti la guía.";
    return t;
  }
  function swmGuiaBoton(card, id) {
    const st = swmGuiaState[id];
    const genBtn = card.querySelector("[data-guia-generar]");
    const cobro = card.querySelector("[data-cobro-base]");
    if (!st || st.selected == null || !cobro || !genBtn) return;
    const r = st.rates[st.selected];
    const lealtad = card.querySelector("[data-g-lealtad]");
    const cruce = Number(cobro.dataset.cruce) || 0;
    const aMano = (card.querySelector('[data-g="cobrar"]') || {}).value;
    // A la clienta se le cobra lo que Mae puso a mano; si no, el envío de su
    // tabla; si su CP no está, la paquetería + $100.
    const envioCobro = aMano !== "" && aMano != null && Number(aMano) >= 0 ? Number(aMano) : st.tabla != null ? st.tabla : (Number(r.total) || 0) + 100;
    // La consolidación se cobra por el peso de la(s) caja(s) que salen ($100 por cada 12 kg).
    const envR = swmData.envios.find((x) => x.id === id) || {};
    const consolSug = Number((envR.sugerido || {}).consolidacion) || 0;
    const kgCajas = (st.pesos || []).reduce((a, b) => a + (Number(b) || 0), 0);
    const consol = consolSug > 0 && kgCajas > 0 ? Math.max(1, Math.ceil(kgCajas / 12 - 1e-9)) * 100 : consolSug;
    const total = (Number(cobro.dataset.cobroBase) || 0) - consolSug + consol - (lealtad && lealtad.checked ? cruce / 2 : 0) + envioCobro;
    genBtn.textContent = `2️⃣ Hacer guía y cobrarle ${formatPrice(total)}`;
    const des = card.querySelector("[data-cobro-desglose]");
    if (des) {
      const env = swmData.envios.find((x) => x.id === id) || {};
      const sg = swmSugerido(env);
      const partes = [["cruce", (Number(sg.cruce) || 0) - (lealtad && lealtad.checked ? cruce / 2 : 0)], [`consolidación (caja de ${kgCajas} kg)`, consol], ["paquete sin registrar", sg.sinRegistro], ["servicios extra", sg.extras], ["envío", envioCobro]]
        .filter(([, v]) => Number(v) > 0).map(([l, v]) => `${l} <b>${formatPrice(v)}</b>`);
      des.innerHTML = `Le cobro ${partes.join(" + ")} = <b>${formatPrice(total)}</b>. Cuando pague, le llega su guía sola.`;
    }
  }
  document.getElementById("swm-panel").addEventListener("change", (e) => {
    if (!e.target.matches('[data-g="cajas"]')) return;
    const box = e.target.closest("[data-cobro-base]"); const n = Number(e.target.value) || 1;
    box.querySelectorAll("[data-peso-n]").forEach((l) => { l.style.display = Number(l.dataset.pesoN) <= n ? "" : "none"; });
    const lab = box.querySelector("[data-peso-label]"); if (lab) lab.textContent = n > 1 ? "Peso caja 1 (kg)" : "Peso de la caja (kg)";
    const card = e.target.closest("[data-swm-id]"); if (card) { swmGuiaState[card.dataset.swmId] = null; const r = card.querySelector("[data-guia-rates]"); if (r) r.innerHTML = ""; const gb = card.querySelector("[data-guia-generar]"); if (gb) gb.disabled = true; }
  });
  document.getElementById("swm-panel").addEventListener("input", (e) => {
    if (!e.target.matches('[data-g="cobrar"], [data-g-lealtad]')) return;
    const card = e.target.closest("[data-swm-id]");
    if (card) swmGuiaBoton(card, card.dataset.swmId);
  });

  async function swmResize(file) {
    if (swmEsHeic(file)) {
      if (file.size > 4.3 * 1024 * 1024) { swmFotoFallida(file); return null; }
      try {
        const res = await fetch("/.netlify/functions/admin-heic", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ dataBase64: await fileToBase64(file) }) });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.dataBase64) return { contentType: "image/jpeg", dataBase64: d.dataBase64 };
      } catch (err) { /* abajo se avisa */ }
      swmFotoFallida(file);
      return null;
    }
    const r = await swmResizeImg(file);
    if (!r) swmFotoFallida(file);
    return r;
  }
  function swmResizeImg(file) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve({ contentType: "image/jpeg", dataBase64: c.toDataURL("image/jpeg", 0.82).split(",")[1] });
        URL.revokeObjectURL(img.src);
      };
      img.onerror = () => resolve(null);
      img.src = URL.createObjectURL(file);
    });
  }

  // Se muestra en el mismo visor de los comprobantes de la tienda. Abrir
  // una pestaña nueva con blob: se quedaba en about:blank en el iPhone.
  async function swmOpenFile(key) {
    try {
      const res = await fetch(`/.netlify/functions/admin-swm?archivo=${encodeURIComponent(key)}`, { headers: { "x-admin-key": adminKey } });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const blob = await res.blob();
      openProofViewer(URL.createObjectURL(blob), blob.type);
    } catch (err) {
      alert("No se pudo abrir el archivo.");
    }
  }

  document.getElementById("swm-panel").addEventListener("toggle", (e) => {
    const d = e.target;
    if (!d.matches || !d.matches("details[data-cli]")) return;
    if (d.open) swmCliOpen.add(d.dataset.cli); else swmCliOpen.delete(d.dataset.cli);
  }, true);

  document.getElementById("swm-panel").addEventListener("click", async (e) => {
    const t = e.target;
    const tab = t.closest("[data-swm-tab]");
    if (tab) { swmTab = tab.dataset.swmTab; renderSwmAdmin(); return; }
    const psT = t.closest("[data-ps-tab]");
    if (psT) { psTab = psT.dataset.psTab; psDondeElegido = false; swmSearch = ""; renderSwmAdmin(); return; }
    const psD = t.closest("[data-ps-donde]");
    if (psD) { psDondeElegido = true; psDonde = psD.dataset.psDonde; renderSwmAdmin(); return; }
    const psF = t.closest("[data-ps-factura]");
    if (psF) {
      const c = swmData.compras.find((x) => x.id === psF.dataset.psFactura);
      const w = c && window.open("", "_blank");
      if (w) {
        w.document.open(); w.document.write(psFacturaHTML(c)); w.document.close();
        // La ventana nueva no deja correr scripts propios (CSP): los botones se conectan desde aquí.
        w.document.querySelectorAll("[data-fac-print]").forEach((b) => b.addEventListener("click", () => { w.focus(); w.print(); }));
        w.document.querySelectorAll("[data-fac-cerrar]").forEach((b) => b.addEventListener("click", () => { w.close(); window.focus(); }));
      }
      else if (c) alert("Tu navegador bloqueó la ventana nueva. Permite ventanas emergentes para alpacca.mx.");
      return;
    }
    const psM = t.closest("[data-ps-en-mano]");
    if (psM) {
      if (!confirm("¿Pasarla a “Por enviar”?")) return;
      const data = await swmAct({ accion: "compra_en_mano", id: psM.dataset.psEnMano }, psM);
      if (data) { psTab = "envio"; renderSwmAdmin(); showToast("📦 Listo. Cuando la cruces toca “🇲🇽 Ya cruzó a México” y su envío se arma solo."); }
      return;
    }
    const agregar = t.closest("[data-swm-agregar]");
    if (agregar) {
      const ok = await swmAct({ accion: "agregar_a_envio", id: agregar.dataset.swmAgregar, paqueteIds: agregar.dataset.ids.split(",").filter(Boolean) }, agregar);
      if (ok) { renderSwmAdmin(); showToast(`📦 Listo: ya van en ${ok.envio ? ok.envio.folio : "su caja"}. Ahora cotízala.`); }
      return;
    }
    const consToggle = t.closest("[data-cons-toggle]");
    if (consToggle) { swmConsolidarEmail = consToggle.dataset.consToggle; renderSwmAdmin(); return; }
    if (t.closest("[data-cons-save]")) {
      const box = t.closest("[data-swm-consolidar]");
      const paqueteIds = [...box.querySelectorAll("[data-cons-pick]:checked")].map((c) => c.dataset.consPick);
      if (!paqueteIds.length) { alert("Elige al menos un paquete."); return; }
      const direccion = Object.fromEntries([...box.querySelectorAll("[data-dir]")].map((i) => [i.dataset.dir, i.value.trim()]));
      const ok = await swmAct({ accion: "crear_envio", email: box.dataset.swmConsolidar, paqueteIds, direccion }, t.closest("button"));
      if (ok) { swmConsolidarEmail = ""; swmTab = "mexico"; renderSwmAdmin(); }
      return;
    }
    const envToggle = t.closest("[data-env-toggle]");
    if (envToggle) { swmEnviarEmail = envToggle.dataset.envToggle; renderSwmAdmin(); return; }
    // "Se lo entregué en persona" afuera del cuadro: todos sus paquetes en México.
    const personalTodo = t.closest("[data-env-personal-todo]");
    if (personalTodo) {
      const paqueteIds = personalTodo.dataset.envIds.split(",").filter(Boolean);
      if (!confirm(`¿Marcar como entregado en persona ${personalTodo.dataset.envFolios}? Le llega un correo avisándole.`)) return;
      const ok = await swmAct({ accion: "enviar_directo", personal: true, email: personalTodo.dataset.envPersonalTodo, paqueteIds, avisar: true }, personalTodo);
      if (ok) { swmTab = "entregados"; renderSwmAdmin(); }
      return;
    }
    if (t.closest("[data-env-personal]")) {
      const box = t.closest("[data-swm-enviar]");
      const paqueteIds = [...box.querySelectorAll("[data-env-pick]:checked")].map((c) => c.dataset.envPick);
      if (!paqueteIds.length) { alert("Elige al menos un paquete."); return; }
      if (!confirm(`¿Marcar ${paqueteIds.length === 1 ? "este paquete" : `estos ${paqueteIds.length} paquetes`} como entregados en persona?`)) return;
      const ok = await swmAct({ accion: "enviar_directo", personal: true, email: box.dataset.swmEnviar, paqueteIds, avisar: box.querySelector("[data-env-avisar]").checked }, t.closest("button"));
      if (ok) { swmEnviarEmail = ""; swmTab = "entregados"; renderSwmAdmin(); }
      return;
    }
    if (t.closest("[data-env-save]")) {
      const box = t.closest("[data-swm-enviar]");
      const paqueteIds = [...box.querySelectorAll("[data-env-pick]:checked")].map((c) => c.dataset.envPick);
      const paqueteria = box.querySelector("[data-env-paq]").value.trim();
      const guia = box.querySelector("[data-env-guia]").value.trim();
      if (!paqueteIds.length) { alert("Elige al menos un paquete."); return; }
      if (!guia) { alert("Pon el número de guía."); box.querySelector("[data-env-guia]").focus(); return; }
      const ok = await swmAct({ accion: "enviar_directo", email: box.dataset.swmEnviar, paqueteIds, paqueteria, guia, avisar: box.querySelector("[data-env-avisar]").checked }, t.closest("button"));
      if (ok) { swmEnviarEmail = ""; swmTab = "enviados"; renderSwmAdmin(); }
      return;
    }
    if (t.closest("[data-guia-cotizar]") || t.closest("[data-guia-generar]") || t.closest("[data-guia-solo]") || t.closest("[data-guia-rate]")) {
      swmGuia(t);
      return;
    }
    if (t.closest("[data-swm-nc-toggle]")) {
      const tipo = t.closest("[data-swm-nc-toggle]").dataset.psTipo;
      if (tipo && swmNuevaCompraOpen && tipo !== psNuevaTipo) swmNuevaCompraOpen = false; // cambia de una a otra
      if (tipo) psNuevaTipo = tipo;
      swmNuevaCompraOpen = !swmNuevaCompraOpen;
      document.getElementById("swm-nc-box").innerHTML = swmNuevaCompraOpen ? swmNuevaCompraForm(null, { ps: swmModo === "ps" && psNuevaTipo !== "linea" }) : "";
      return;
    }
    if (t.closest("[data-swm-nc-edit]")) {
      swmEditCompraId = t.closest("[data-swm-id]").dataset.swmId;
      renderSwmAdmin();
      const box = document.querySelector(`[data-swm-nc][data-edit-id="${CSS.escape(swmEditCompraId)}"]`);
      if (box) { swmNcTotal(box); box.scrollIntoView({ behavior: "smooth", block: "start" }); }
      return;
    }
    if (t.closest("[data-swm-nc-edit-cancel]")) { swmEditCompraId = ""; renderSwmAdmin(); return; }
    if (t.closest("[data-swm-nc-del]")) {
      const box = t.closest("[data-swm-nc]");
      const rows = box.querySelectorAll("[data-swm-nc-item]");
      if (rows.length > 1) t.closest("[data-swm-nc-item]").remove();
      else rows[0].querySelectorAll("input").forEach((i) => { i.value = i.dataset.k === "cantidad" ? "1" : ""; });
      swmNcTotal(box);
      return;
    }
    if (t.closest("[data-swm-nc-paste-go]")) {
      const box = t.closest("[data-swm-nc]");
      const ta = box.querySelector("[data-swm-nc-paste]");
      const items = swmNcParse(ta.value);
      if (!items.length) { alert("No encontré artículos. Pon uno por renglón, por ejemplo: Winterberry Ice x2 $1.95"); return; }
      const cont = box.querySelector("[data-swm-nc-items]");
      // Quita los renglones vacíos antes de agregar los pegados.
      cont.querySelectorAll("[data-swm-nc-item]").forEach((row) => { if (!row.querySelector('[data-k="nombre"]').value.trim()) row.remove(); });
      cont.insertAdjacentHTML("beforeend", items.map(swmNcItemRow).join(""));
      ta.value = "";
      swmNcTotal(box);
      const sinPrecio = items.filter((x) => !x.precioUSD && !x.precioMXN).length;
      showToast(`✅ ${items.length} artículo${items.length === 1 ? "" : "s"} agregado${items.length === 1 ? "" : "s"}${sinPrecio ? ` · ${sinPrecio} sin precio, ponlo a mano` : ""}`);
      return;
    }
    if (t.closest("[data-swm-nc-add]")) {
      t.closest("[data-swm-nc]").querySelector("[data-swm-nc-items]").insertAdjacentHTML("beforeend", swmNcItemRow());
      return;
    }
    const copyLink = t.closest("[data-swm-copy-link]");
    if (copyLink) {
      navigator.clipboard.writeText(copyLink.dataset.swmCopyLink).then(() => showToast("🔗 Link copiado"), () => prompt("Copia el link:", copyLink.dataset.swmCopyLink));
      return;
    }
    const ncSave = t.closest("[data-swm-nc-save]");
    if (ncSave) {
      const box = ncSave.closest("[data-swm-nc]");
      if (box.dataset.ps) {
        const n = (k) => { const el = box.querySelector(`[data-n="${k}"]`); return el ? el.value : ""; };
        if (!n("email").trim()) { alert("Busca a la clienta o pon su correo."); return; }
        const total = parseFloat(n("totalMXN")) || 0;
        if (!(total > 0)) { alert("Pon el total a cobrar en pesos."); return; }
        const files = [...(box.querySelector('[data-n="facturaFotos"]').files || [])].slice(0, 6);
        if (!box.dataset.editId && !files.length) { alert("Sube la foto de la factura."); return; }
        const facturaFotos = (await Promise.all(files.map(swmResize))).filter(Boolean);
        const body = { ps: true, totalMXN: total, facturaFotos, tienda: n("tienda"), notaClienta: n("notaClienta"),
          yaComprado: true, fechaCompra: n("fechaCompra") };
        if (box.dataset.editId) {
          const id = box.dataset.editId;
          swmEditCompraId = "";
          const ok = await swmAct({ accion: "editar_compra", id, ...body, quitarFactura: facturaFotos.length > 0 }, ncSave);
          if (!ok) swmEditCompraId = id;
          return;
        }
        const data = await swmAct({ accion: "crear_compra", email: n("email"), name: n("name"), phone: n("phone"), ...body }, ncSave);
        if (data && data.compra) {
          swmNuevaCompraOpen = false; swmSearch = ""; psTab = "cobrar"; renderSwmAdmin();
          if (!data.tieneCuenta) alert(`Ese correo todavía no tiene cuenta. Cuando ${data.compra.name || "la clienta"} la cree con ${data.compra.email}, verá su factura y la podrá pagar.`);
          const card = document.querySelector(`[data-swm-id="${CSS.escape(data.compra.id)}"]`);
          if (card) { card.scrollIntoView({ behavior: "smooth", block: "start" }); card.style.outline = "3px solid #c4466e"; }
          showToast("✅ Factura lista: toca “💬 Mandar link por WhatsApp”.");
        }
        return;
      }
      const { items, n } = swmNcLeer(box);
      if (!n("email").trim()) { alert("Busca a la clienta o pon su correo."); return; }
      if (!items.length || items.some((x) => !x.nombre || !(x.precioUSD > 0 || x.precio > 0))) { alert("Cada artículo necesita nombre y precio (en dólares, o en pesos si ya es final)."); return; }
      const fotos = (await Promise.all([...(box.querySelector('[data-n="fotos"]').files || [])].slice(0, 8).map(swmResize))).filter(Boolean);
      const psExtra = box.dataset.ps ? { ps: true, yaComprado: true, fechaCompra: n("fechaCompra") } : {};
      if (box.dataset.editId) {
        const id = box.dataset.editId;
        swmEditCompraId = "";
        const ok = await swmAct({ accion: "editar_compra", id, tienda: n("tienda"), items, taxPct: n("taxPct"), envioUSD: n("envioUSD"), cobro: n("cobro"), cruce: n("cruce"), notaClienta: n("notaClienta"), fotos, ...psExtra }, ncSave);
        if (!ok) swmEditCompraId = id;
        return;
      }
      const data = await swmAct({ accion: "crear_compra", email: n("email"), name: n("name"), phone: n("phone"), tienda: n("tienda"), items, taxPct: n("taxPct"), envioUSD: n("envioUSD"), cobro: n("cobro"), cruce: n("cruce"), notaClienta: n("notaClienta"), fotos, ...psExtra }, ncSave);
      if (data && data.compra) {
        swmNuevaCompraOpen = false; swmSearch = "";
        psTab = "cobrar";
        renderSwmAdmin();
        if (!data.tieneCuenta) alert(`Ese correo todavía no tiene cuenta. Cuando ${data.compra.name || "la clienta"} la cree con ${data.compra.email}, verá su cotización.`);
        const card = document.querySelector(`[data-swm-id="${CSS.escape(data.compra.id)}"]`);
        if (card) { card.scrollIntoView({ behavior: "smooth", block: "start" }); card.style.outline = "3px solid #c4466e"; }
        showToast("✅ Cotización lista: toca “💬 Mandar link por WhatsApp”.");
      }
      return;
    }
    if (t.closest("[data-swm-sinreg-toggle]")) {
      swmSinRegistroOpen = !swmSinRegistroOpen;
      document.getElementById("swm-sinreg-box").innerHTML = swmSinRegistroOpen ? swmSinRegistroForm() : "";
      return;
    }
    const pick = t.closest("[data-swm-pick-email]");
    if (pick) {
      const nc = pick.closest("[data-swm-nc]");
      if (nc) {
        const c = swmBuscados[pick.dataset.swmPickEmail] || {};
        nc.querySelector('[data-n="email"]').value = pick.dataset.swmPickEmail;
        nc.querySelector('[data-n="name"]').value = c.name || "";
        nc.querySelector('[data-n="phone"]').value = c.phone || "";
        pick.parentElement.innerHTML = `<span class="meta">✅ ${escapeHtml(pick.textContent)}</span>`;
        return;
      }
      const box = pick.closest("[data-swm-sinreg]");
      if (box) {
        box.dataset.email = pick.dataset.swmPickEmail;
        // Si tiene pedidos registrados sin guía, puede ser uno de esos.
        const sinG = swmData.paquetes.filter((p) => p.status === "registrado" && swmSinGuia(p) && String(p.email).toLowerCase() === String(pick.dataset.swmPickEmail).toLowerCase());
        box.querySelector("[data-swm-elegida]").innerHTML = `Dueña: <b>${escapeHtml(pick.textContent)}</b>${sinG.length ? `<br><b style="color:#b33660;">⚠️ Tiene ${sinG.length === 1 ? "un pedido registrado" : "pedidos registrados"} sin guía: ${sinG.map((p) => escapeHtml([p.folio, p.tienda, p.pedidoTienda && `pedido ${p.pedidoTienda}`].filter(Boolean).join(" · "))).join(" / ")}.</b> Si es ${sinG.length === 1 ? "ese" : "uno de esos"}, márcalo como llegado en "Por llegar" (el cargo se pone solo).` : ""}`;
        return;
      }
      const card = pick.closest("[data-swm-id]");
      if (card && confirm(`¿Asignar este paquete a ${pick.textContent}? Le llega un correo y se le cobra el cargo por no registrarlo.`)) {
        swmAct({ accion: "asignar_paquete", id: card.dataset.swmId, email: pick.dataset.swmPickEmail }, pick);
      }
      return;
    }
    const sinregSave = t.closest("[data-swm-sinreg-save]");
    if (sinregSave) {
      const box = sinregSave.closest("[data-swm-sinreg]");
      const g = (k) => box.querySelector(`[data-g="${k}"]`).value;
      const fotos = (await Promise.all([...(box.querySelector('[data-g="fotos"]').files || [])].slice(0, 6).map(swmResize))).filter(Boolean);
      const ok = await swmAct({ accion: "sin_registrar", email: box.dataset.email || "", etiqueta: g("etiqueta"), tienda: g("tienda"), rastreo: g("rastreo"), kg: g("kg"), alto: g("alto"), ancho: g("ancho"), largo: g("largo"), notaClienta: g("notaClienta"), fotos }, sinregSave);
      if (ok) { swmSinRegistroOpen = false; swmTab = box.dataset.email ? "almacen" : "sindueña"; renderSwmAdmin(); }
      return;
    }
    const file = t.closest("[data-swm-file]");
    if (file) { e.preventDefault(); galeriaAbrir(file); return; }
    const pc = t.closest("[data-swm-pedir-correccion]");
    if (pc) {
      const motivo = prompt("¿Qué tiene que corregir? (se lo mandamos por correo)", "El valor que registraste no coincide con lo que trae el paquete.");
      if (motivo && motivo.trim()) swmAct({ accion: "pedir_correccion", id: pc.dataset.swmPedirCorreccion, motivo: motivo.trim() }, pc);
      return;
    }
    const qc = t.closest("[data-swm-quitar-correccion]");
    if (qc) { swmAct({ accion: "quitar_correccion", id: qc.dataset.swmQuitarCorreccion }, qc); return; }
    const ap = t.closest("[data-swm-aprobar]");
    if (ap) {
      const [kind, id] = ap.dataset.swmAprobar.split(":");
      const pregunta = ap.dataset.porFuera ? "¿Marcarlo como pagado? (te pagó por fuera: efectivo, transferencia directa…). Le llega el aviso a la clienta y sigue el proceso." : "¿Ya verificaste que el dinero llegó a tu cuenta?";
      if (confirm(pregunta)) swmAct({ accion: "aprobar_pago", kind, id }, ap);
      return;
    }
    const re = t.closest("[data-swm-rechazar]");
    if (re) { const [kind, id] = re.dataset.swmRechazar.split(":"); const motivo = prompt("¿Por qué lo rechazas? (se lo mandamos a la clienta)", "No encontramos tu transferencia, revisa el comprobante."); if (motivo != null) swmAct({ accion: "rechazar_pago", kind, id, motivo }, re); return; }
    const ca = t.closest("[data-swm-cancel]");
    if (ca) { const [kind, id] = ca.dataset.swmCancel.split(":"); const motivo = prompt("¿Cancelar? Escribe el motivo para la clienta (o deja vacío):", ""); if (motivo != null) swmAct({ accion: "cancelar", kind, id, motivo }, ca); return; }
    const masGuia = t.closest("[data-swm-mas-guia]");
    if (masGuia) {
      const caja = masGuia.parentElement.querySelector("[data-guias]");
      const nuevo = caja.querySelector("input").cloneNode(true);
      nuevo.value = "";
      caja.appendChild(nuevo);
      nuevo.focus();
      return;
    }
    const parteBtn = t.closest("[data-swm-parte]");
    if (parteBtn) {
      const c = parteBtn.closest("[data-swm-id]");
      const box = parteBtn.closest("[data-parte]");
      const items = [...box.querySelectorAll("[data-parte-i]")].filter((x) => x.checked).map((x) => {
        const i = Number(x.dataset.parteI);
        const q = box.querySelector(`[data-parte-q="${i}"]`);
        return { i, cantidad: q ? Number(q.value) || 1 : 1 };
      });
      const texto = box.querySelector("[data-parte-texto]");
      if (!texto && !items.length) { alert("Palomea lo que ya llegó."); return; }
      if (texto && !texto.value.trim()) { alert("Escribe qué fue lo que ya llegó."); return; }
      if (!confirm("¿Separar lo que ya llegó en un paquete nuevo? Lo demás se queda como \"Por llegar\".")) return;
      const data = await swmAct({ accion: "llego_una_parte", id: c.dataset.swmId, items, contenido: texto ? texto.value.trim() : "", rastreo: box.querySelector("[data-parte-guia]").value.trim() }, parteBtn);
      if (data && data.nuevo) showToast(`✂️ Listo: lo que llegó quedó en ${data.nuevo.folio}. Ahí toca "Ya llegó a la dirección americana" y luego crúzalo; se puede juntar con sus otros pedidos.`);
      return;
    }
    const nota = t.closest("[data-swm-nota-priv]");
    if (nota) {
      const c = nota.closest("[data-swm-id]");
      swmAct({ accion: "nota_paquete", id: c.dataset.swmId, ordenTienda: c.querySelector("[data-nota-orden]").value, rastreos: [...c.querySelectorAll("[data-nota-guia]")].map((i) => i.value.trim()).filter(Boolean) }, nota);
      return;
    }
    const add = t.closest("[data-swm-add-pkg]");
    if (add) {
      const box = add.closest(".swm-card").querySelector("[data-swm-pkgs]");
      const clone = box.querySelector("[data-swm-pkg]").cloneNode(true);
      clone.querySelectorAll("[data-guias]").forEach((g) => [...g.querySelectorAll("input")].slice(1).forEach((i) => i.remove()));
      clone.querySelectorAll("input").forEach((i) => { i.value = ""; });
      box.appendChild(clone);
      return;
    }
    const card = t.closest("[data-swm-id]");
    if (!card) return;
    const id = card.dataset.swmId;
    const v = (k) => { const el = card.querySelector(`[data-f="${k}"]`); return el ? el.value : undefined; };
    const btn = t.closest("button");
    if (t.closest("[data-swm-recibir]")) {
      const input = card.querySelector('[data-f="fotos"]');
      const fotos = (await Promise.all([...(input.files || [])].slice(0, 6).map(swmResize))).filter(Boolean);
      const enUSA = !!t.closest("[data-usa]");
      const nuevo = !enUSA && t.closest("[data-swm-recibir]").textContent.includes("Recibido en México");
      const data = await swmAct({ accion: "recibir_paquete", id, kg: v("kg"), alto: v("alto"), ancho: v("ancho"), largo: v("largo"), notaClienta: v("notaClienta"), fotos, enUSA }, btn);
      if (data && enUSA) showToast("🇺🇸 Listo: quedó en la dirección americana y ya le avisé. Cuando lo cruces toca \"🇲🇽 Cruzado a México\" y su envío se arma solo.");
      if (data && nuevo) showToast(data.envio ? `✅ Recibido. Su envío ${data.envio.folio} ya está en "Envíos por cotizar": haz la guía y cóbrale.` : "✅ Recibido. Todavía no tiene su dirección guardada; le pedí que la ponga y su envío se arma solo.");
    } else if (t.closest("[data-swm-reg-guardar]")) {
      const box = t.closest("[data-swm-registro]");
      const llegoVal = box.querySelector("[data-reg-llego]").value;
      const cobrar = box.querySelector("[data-reg-cobrar]").checked;
      const data = await swmAct({ accion: "llegada_registro", id, llegoAt: llegoVal ? new Date(llegoVal).toISOString() : "", cobrar }, btn);
      if (data) showToast(cobrar ? "✅ Guardado: se cobra el cargo y se suma a su envío." : "✅ Guardado. No se cobra cargo.");
    } else if (t.closest("[data-swm-cruzar]")) {
      if (!(parseFloat(v("kg")) > 0)) { alert("Pon el peso del paquete para poder armar su envío."); return; }
      if (!confirm("¿Ya lo cruzaste a México? Le aviso a la clienta y se arma su envío a casa.")) return;
      const input = card.querySelector('[data-f="fotos"]');
      const fotos = (await Promise.all([...(input.files || [])].slice(0, 6).map(swmResize))).filter(Boolean);
      const ok = await swmAct({ accion: "recibir_paquete", id, kg: v("kg"), alto: v("alto"), ancho: v("ancho"), largo: v("largo"), notaClienta: v("notaClienta"), fotos, sinAviso: true }, btn);
      if (!ok) return;
      const data = await swmAct({ accion: "paquete_en_mexico", id }, null);
      if (data) showToast(data.envio ? `🇲🇽 Cruzado. Su envío ${data.envio.folio} ya está en "Envíos por cotizar": haz la guía y cóbrale.` : "🇲🇽 Cruzado y ya le avisé. Todavía no tiene su dirección guardada; le pedí que la ponga.");
    } else if (t.closest("[data-swm-cotizar-compra]")) {
      if (!(parseFloat(v("productos")) > 0)) { alert("Pon el costo de los productos."); return; }
      swmAct({ accion: "cotizar_compra", id, productos: v("productos"), cruce: v("cruce"), notaClienta: v("notaClienta") }, btn);
    } else if (t.closest("[data-swm-comprada]")) {
      const paquetes = [...card.querySelectorAll("[data-swm-pkg]")].map((row) => ({ ...Object.fromEntries([...row.querySelectorAll("[data-k]")].filter((i) => i.dataset.k !== "rastreo").map((i) => [i.dataset.k, i.value])), rastreos: [...row.querySelectorAll('[data-k="rastreo"]')].map((i) => i.value.trim()).filter(Boolean) }));
      swmAct({ accion: "compra_comprada", id, paquetes }, btn);
    } else if (t.closest("[data-swm-envio-personal]")) {
      if (!confirm("¿Cobrarle solo el cruce? Le aviso que se lo entregas en Juárez.")) return;
      swmAct({ accion: "cotizar_envio", id, envio: 0, notaClienta: "Te lo entrego personalmente en Ciudad Juárez." }, btn);
    } else if (t.closest("[data-swm-cotizar-envio]")) {
      if (v("envio") === "") { alert("Pon el costo del envío nacional."); return; }
      const premio = card.querySelector('[data-f="premioLealtad"]');
      swmAct({ accion: "cotizar_envio", id, envio: v("envio"), cruce: v("cruce"), consolidacion: v("consolidacion"), sinRegistro: v("sinRegistro"), extras: v("extras"), notaClienta: v("notaClienta"), paqueteria: v("paqueteria"), guia: v("guia"), ...(premio ? { premioLealtad: premio.checked } : {}) }, btn);
    } else if (t.closest("[data-swm-revision-hecha]")) {
      const input = card.querySelector('[data-f="revFotos"]');
      const fotos = (await Promise.all([...(input.files || [])].slice(0, 10).map(swmResize))).filter(Boolean);
      if (!fotos.length) { alert("Sube al menos una foto del contenido."); return; }
      swmAct({ accion: "revision_hecha", id, fotos, nota: v("revNota") }, btn);
    } else if (t.closest("[data-swm-separar-hecho]")) {
      if (!(parseFloat(v("nKg")) > 0) || !(parseFloat(v("rKg")) > 0)) { alert("Pon el peso de las dos partes."); return; }
      const input = card.querySelector('[data-f="nFotos"]');
      const fotos = (await Promise.all([...(input.files || [])].slice(0, 6).map(swmResize))).filter(Boolean);
      swmAct({ accion: "separar_paquete", id, fotos,
        nuevo: { contenido: v("nContenido"), valorUSD: v("nValor"), kg: v("nKg"), alto: v("nAlto"), ancho: v("nAncho"), largo: v("nLargo") },
        resto: { contenido: v("rContenido"), valorUSD: v("rValor"), kg: v("rKg"), alto: v("rAlto"), ancho: v("rAncho"), largo: v("rLargo") } }, btn);
    } else if (t.closest("[data-swm-pkg-mx]")) {
      if (!confirm("¿Marcar este paquete como cruzado a México? Le llega un aviso a la clienta.")) return;
      const data = await swmAct({ accion: "paquete_en_mexico", id }, btn);
      if (data) showToast(data.envio ? `🇲🇽 Cruzado. Su envío ${data.envio.folio} ya está en "Envíos por cotizar".` : "🇲🇽 Cruzado y ya le avisé.");
    } else if (t.closest("[data-swm-en-mexico]")) {
      swmAct({ accion: "marcar_en_mexico", id }, btn);
    } else if (t.closest("[data-swm-enviado]")) {
      if (!v("guia")) { alert("Pon el número de guía."); return; }
      swmAct({ accion: "marcar_enviado", id, paqueteria: v("paqueteria"), guia: v("guia") }, btn);
    } else if (t.closest("[data-swm-corregir-guia]")) {
      if (!v("guia")) { alert("Pon el número de guía."); return; }
      swmAct({ accion: "corregir_guia", id, paqueteria: v("paqueteria"), guia: v("guia") }, btn);
    } else if (t.closest("[data-swm-entregado]")) {
      swmAct({ accion: "marcar_entregado", id }, btn);
    }
  });

  let swmBuscarTimer = null;
  const swmBuscados = {};
  document.getElementById("swm-panel").addEventListener("input", (e) => {
    const llegoInp = e.target.closest("[data-reg-llego]");
    if (llegoInp) {
      const box = llegoInp.closest("[data-swm-registro]");
      const reg = box.dataset.reg;
      if (box.hasAttribute("data-sin-guia")) return; // sin guía: el cargo no depende de la hora
      const llegoIso = llegoInp.value ? new Date(llegoInp.value).toISOString() : "";
      box.querySelector("[data-reg-veredicto]").innerHTML = swmVeredictoRegistro(reg, llegoIso, Number(box.dataset.cargo) || 80);
      if (llegoIso && reg) box.querySelector("[data-reg-cobrar]").checked = new Date(reg) > new Date(llegoIso);
      return;
    }
    const nc = e.target.closest("[data-swm-nc]");
    if (nc && !e.target.matches("[data-swm-buscar]")) { swmNcTotal(nc); return; }
    const buscar = e.target.closest("[data-swm-buscar]");
    if (buscar) {
      clearTimeout(swmBuscarTimer);
      const out = buscar.closest(".swm-card").querySelector("[data-swm-resultados]");
      swmBuscarTimer = setTimeout(async () => {
        const q = buscar.value.trim();
        if (q.length < 2) { out.innerHTML = ""; return; }
        out.textContent = "Buscando...";
        try {
          const res = await fetch(`/.netlify/functions/admin-swm?buscarClienta=${encodeURIComponent(q)}`, { headers: { "x-admin-key": adminKey } });
          const data = await res.json();
          (data.clientas || []).forEach((c) => { swmBuscados[c.email] = c; });
          out.innerHTML = (data.clientas || []).map((c) => `<button type="button" class="btn-secondary" data-swm-pick-email="${escapeHtml(c.email)}" style="padding:6px 10px;font-size:13px;">${c.casillero ? `${escapeHtml(c.casillero)} · ` : ""}${escapeHtml(c.name || c.email)} · ${escapeHtml(c.email)}</button>`).join("") || "No encontré ninguna cuenta.";
        } catch (err) { out.textContent = "No se pudo buscar."; }
      }, 350);
      return;
    }
    if (e.target.id === "swm-search") {
      swmSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderSwmAdmin();
      const s = document.getElementById("swm-search");
      s.focus(); s.setSelectionRange(pos, pos);
      return;
    }
    const card = e.target.closest('[data-kind="paquete"]');
    if (!card || !["kg", "alto", "ancho", "largo"].includes(e.target.dataset.f)) return;
    const n = (k) => parseFloat(card.querySelector(`[data-f="${k}"]`).value) || 0;
    const kg = swmCobrable(n("kg"), n("alto"), n("ancho"), n("largo"));
    const p = swmData.paquetes.find((x) => x.id === card.dataset.swmId) || {};
    card.querySelector("[data-swm-calc]").textContent = kg ? swmPesoTexto(p, kg) : "";
  });

  /* ===== Preventa (ej. Sephora Sale): campaña, productos con cupo y
     apartados con anticipo. Backend: admin-preventa.js. ===== */
  let pvData = null; // { config, productos, apartados }
  let pvApartadosLigeros = null; // solo estado de cada apartado (ver loadPvResumen)
  let pvAjustesAbierto = false; // "Productos y ajustes" desplegado
  let pvFiltro = ""; // vacío = el primero que tenga algo (comprobantes por revisar, si hay)
  let pvEditando = ""; // id del producto que está en el formulario

  const PV_ESTADOS = {
    nuevo: ["💳 Falta anticipo", "#fff1d8", "#8a5a00"],
    apartado: ["✅ Apartado (anticipo pagado)", "#e2f4ea", "#1f7a4d"],
    llego: ["📦 Llegó · falta el resto", "#fde8f0", "#b33660"],
    liquidado: ["💰 Liquidado · por entregar", "#e2f0fb", "#0b6bc2"],
    enviado: ["🚚 Enviado", "#efe8fb", "#6a45b8"],
    entregado: ["🎁 Entregado", "#f1f0f3", "#5f5866"],
    cancelado: ["Cancelado", "#f1f0f3", "#8a828f"],
    vencido: ["⌛ Venció sin pagar", "#f1f0f3", "#8a828f"],
  };
  const pvEstado = (a) => (a.status === "cancelado" ? "cancelado" : !a.cuenta ? "vencido" : a.status);
  const pvPorRevisar = (a) => a.cuenta && ((a.anticipo && a.anticipo.status === "revision") || (a.resto && a.resto.status === "revision"));
  const PV_FILTROS = [
    ["activos", "📋 Todos los activos", (a) => a.cuenta && !["entregado", "cancelado"].includes(a.status)],
    ["revisar", "🔎 Comprobantes por revisar", pvPorRevisar],
    ["anticipo", "💳 Falta anticipo", (a) => a.cuenta && a.status === "nuevo" && !pvPorRevisar(a)],
    ["apartado", "✅ Apartados", (a) => a.cuenta && a.status === "apartado"],
    ["llego", "📦 Llegó · falta el resto", (a) => a.cuenta && a.status === "llego" && !pvPorRevisar(a)],
    ["liquidado", "💰 Por entregar", (a) => a.status === "liquidado"],
    ["enviado", "🚚 Enviados", (a) => a.status === "enviado"],
    ["entregado", "🎁 Entregados", (a) => a.status === "entregado"],
    ["cancelado", "Cancelados / vencidos", (a) => a.status === "cancelado" || !a.cuenta],
  ];
  const pvLocal = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  async function loadPreventaAdmin({ quiet = false } = {}) {
    // Archivada: solo carga cuando Mae la abre desde Más → Archivo.
    if (!PREVENTA_ACTIVA && currentView !== "preventa") return;
    const box = document.getElementById("pv-admin");
    if (!quiet && !pvData) box.innerHTML = `<p class="abw-intro">Cargando…</p>`;
    try {
      const res = await fetch("/.netlify/functions/admin-preventa", { headers: { "x-admin-key": adminKey }, cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo cargar.");
      pvData = data;
      renderPreventaAdmin();
      // Los apartados liquidados también salen en "Por enviar".
      if (typeof pmPorMandarN === "function" && swmLoaded) {
        actualizarGloboPm();
      }
      if (currentView === "pm") renderSwmAdmin();
    } catch (err) {
      if (!quiet) box.innerHTML = `<p class="guide-error">${escapeHtml(err.message)}</p>`;
    }
  }

  /* Resumen de apartados para Inicio y Pedidos (sin cargar los ~2,600
     productos de la preventa). */
  const pvActivo = (a) => a.cuenta && !["entregado", "cancelado"].includes(a.status);
  function pvResumen() {
    const aps = pvApartadosLigeros || [];
    return { activos: aps.filter(pvActivo).length, revisar: aps.filter(pvPorRevisar).length };
  }
  async function loadPvResumen() {
    if (!PREVENTA_ACTIVA) return;
    try {
      const res = await fetch("/.netlify/functions/admin-preventa?solo=apartados", { headers: { "x-admin-key": adminKey }, cache: "no-store" });
      const data = await res.json();
      if (!res.ok) return;
      pvApartadosLigeros = data.apartados || [];
      pvBadge();
    } catch (err) { /* el aviso es opcional */ }
  }

  function pvBadge() {
    if (pvData) pvApartadosLigeros = pvData.apartados;
    const { activos, revisar } = pvResumen();
    const b = document.getElementById("preventa-badge");
    if (b) { b.textContent = revisar; b.style.display = revisar ? "inline-flex" : "none"; }
    const aviso = document.getElementById("pv-orders-banner");
    if (aviso && !PREVENTA_ACTIVA) aviso.style.display = "none";
    else if (aviso) {
      aviso.style.display = activos || revisar ? "" : "none";
      aviso.innerHTML = `🛍️ <b>Preventa Sephora:</b> ${activos} apartado${activos === 1 ? "" : "s"}${revisar ? ` · <b>${revisar} comprobante${revisar === 1 ? "" : "s"} por revisar</b>` : ""} <span style="text-decoration:underline;">Ver apartados ›</span>`;
    }
    refrescarInicio();
  }

  async function pvAct(body, btn) {
    if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = "Guardando..."; }
    try {
      const res = await fetch("/.netlify/functions/admin-preventa", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar.");
      showToast("Guardado ✅");
      await loadPreventaAdmin({ quiet: true });
      return data;
    } catch (err) {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
      alert(err.message);
      return null;
    }
  }

  function pvConfigHTML(c) {
    const abierta = c.activa && (!c.cierre || Date.now() < Date.parse(c.cierre));
    const estado = abierta ? `<span class="badge" style="background:#e2f4ea;color:#1f7a4d;">🟢 Abierta en la tienda</span>`
      : `<span class="badge" style="background:#f1f0f3;color:#5f5866;">🔴 ${c.activa ? "Ya pasó la fecha de cierre" : "Cerrada"}</span>`;
    return `<div class="swm-card" data-pv-config>
      <h4><span>📣 Campaña</span>${estado}</h4>
      <div class="grid">
        <label>Título<input data-c="titulo" type="text" value="${escapeHtml(c.titulo || "")}"></label>
        <label>Cierra el (fecha y hora)<input data-c="cierre" type="datetime-local" value="${pvLocal(c.cierre)}"></label>
        <label>Llega aprox.<input data-c="llegada" type="text" value="${escapeHtml(c.llegada || "")}" placeholder="Ej. a mediados de diciembre"></label>
        <label>% de anticipo<input data-c="anticipoPct" type="number" min="1" max="100" value="${c.anticipoPct || 50}"></label>
      </div>
      <label style="margin-top:8px;">Descripción (sale en la tienda)<textarea data-c="descripcion" rows="2" style="width:100%;">${escapeHtml(c.descripcion || "")}</textarea></label>
      <label class="swm-check"><input data-c="activa" type="checkbox" ${c.activa ? "checked" : ""}> Preventa abierta (se ve en la tienda)</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn-primary" data-pv-guardar-config>💾 Guardar campaña</button>
        <a class="btn-secondary" href="https://alpacca.mx/?ver=preventa" target="_blank" rel="noopener" style="text-decoration:none;padding:12px 18px;">Ver en la tienda ↗</a>
        <button type="button" class="btn-secondary" data-pv-copiar-link>📋 Copiar link para tus clientas</button>
      </div>
    </div>`;
  }

  function pvProductoFormHTML() {
    const p = (pvEditando && pvData.productos.find((x) => x.id === pvEditando)) || {};
    return `<details class="swm-card" data-pv-prod-form ${pvEditando ? "open" : ""}>
      <summary style="cursor:pointer;font-weight:700;">${pvEditando ? "✏️ Editando producto" : "➕ Agregar un producto a mano"}</summary>
      <div class="grid">
        <label>Nombre *<input data-p="nombre" type="text" value="${escapeHtml(p.nombre || "")}" placeholder="Ej. Soft Pinch Liquid Blush"></label>
        <label>Marca<input data-p="marca" type="text" value="${escapeHtml(p.marca || "")}" placeholder="Ej. Rare Beauty"></label>
        <label>${p.numVariantes > 1 ? "Precio (cada tono tiene el suyo)" : "Precio por pieza ($) *"}<input data-p="precio" type="number" min="0" step="1" value="${p.precio || ""}"></label>
        <label>Precio antes ($, opcional)<input data-p="precioAntes" type="number" min="0" step="1" value="${p.precioAntes || ""}"></label>
        <label>Piezas para apartar (vacío = sin límite)<input data-p="piezas" type="number" min="0" step="1" value="${p.piezas != null ? p.piezas : ""}"></label>
        <label>Peso por pieza (kg)${p.numVariantes ? " · vacío = el estimado de cada tono" : ""}<input data-p="peso" type="number" min="0" step="0.01" value="${p.peso || ""}" placeholder="Ej. 0.15"></label>
      </div>
      <label style="margin-top:8px;">Link de la foto (clic derecho en la foto de Sephora → "Copiar dirección de imagen")<input data-p="imagen" type="text" value="${escapeHtml(p.imagen || "")}" placeholder="https://..." style="width:100%;"></label>
      <label style="margin-top:8px;">Descripción o tono (opcional)<input data-p="descripcion" type="text" value="${escapeHtml(p.descripcion || "")}" placeholder="Ej. Tono Joy, 7.5 ml" style="width:100%;"></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <button type="button" class="btn-primary" data-pv-guardar-prod>💾 ${pvEditando ? "Guardar cambios" : "Agregar a la preventa"}</button>
        ${pvEditando ? `<button type="button" class="btn-secondary" data-pv-cancelar-edicion>Cancelar</button>` : ""}
      </div>
    </details>`;
  }

  let pvGrupo = "";
  let pvBuscar = "";
  let pvMostrar = 30;
  let pvVerCompra = false;

  /* Piezas con anticipo pagado, agrupadas por producto + tono + tamaño
     (lo que Mae tiene que comprar). */
  function pvListaCompra() {
    const m = new Map();
    pvData.apartados.forEach((a) => {
      if (!a.cuenta || a.status === "nuevo") return;
      (a.items || []).forEach((it) => {
        const k = `${it.id}|${it.sku || ""}`;
        const r = m.get(k) || { marca: it.marca || "", nombre: it.nombre, variante: it.variante || "", tamano: it.tamano || "", sku: it.sku || "", qty: 0, folios: [] };
        r.qty += it.qty;
        r.folios.push(a.folio);
        m.set(k, r);
      });
    });
    return [...m.values()].sort((x, y) => `${x.marca} ${x.nombre} ${x.variante}`.localeCompare(`${y.marca} ${y.nombre} ${y.variante}`));
  }
  const pvCompraTexto = (r) => `${r.qty} × ${r.marca ? `${r.marca} · ` : ""}${r.nombre}${r.variante ? ` · ${r.variante}` : ""}${r.tamano ? ` (${r.tamano})` : ""}${r.sku ? ` [SKU ${r.sku}]` : ""}`;

  function pvProductosHTML() {
    if (!pvData.productos.length) return `<p class="abw-intro">Todavía no subes productos.</p>`;
    const compra = pvListaCompra();
    const totalComprar = compra.reduce((s, r) => s + r.qty, 0);
    const conteo = {};
    pvData.productos.forEach((p) => { const g = p.grupo || "Otros"; conteo[g] = (conteo[g] || 0) + 1; });
    const grupos = Object.keys(conteo);
    const q = pvBuscar.trim().toLowerCase();
    const lista = pvData.productos.filter((p) => (!pvGrupo || (p.grupo || "Otros") === pvGrupo) && (!q || `${p.marca} ${p.nombre}`.toLowerCase().includes(q)));
    const vis = lista.slice(0, pvMostrar);
    const ocultosGrupo = lista.filter((p) => p.activo === false).length;
    return `<div class="swm-card">
        <h4><span>🛒 Lista de compra</span><span class="badge" style="background:#fde8f0;color:#b33660;">${totalComprar} pieza${totalComprar === 1 ? "" : "s"} pagada${totalComprar === 1 ? "" : "s"}</span></h4>
        <p class="meta">Solo cuenta apartados con anticipo pagado, separado por tono y tamaño.</p>
        ${compra.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="btn-secondary" data-pv-ver-compra>${pvVerCompra ? "Ocultar lista" : `Ver lista (${compra.length} renglones)`}</button>
          <button type="button" class="btn-secondary" data-pv-copiar-compra>📋 Copiar lista</button></div>
          ${pvVerCompra ? `<ul style="margin:10px 0 0;padding-left:20px;font-size:14px;">${compra.map((r) => `<li><b>${r.qty} ×</b> ${escapeHtml(r.marca ? `${r.marca} · ` : "")}${escapeHtml(r.nombre)}${r.variante ? ` · <b>${escapeHtml(r.variante)}</b>` : ""}${r.tamano ? ` <span style="color:#6b6b6b;">(${escapeHtml(r.tamano)})</span>` : ""} <span style="color:#6b6b6b;font-size:12px;">${escapeHtml(r.folios.join(", "))}</span></li>`).join("")}</ul>` : ""}` : ""}
      </div>
      ${grupos.length > 1 ? `<div class="tabs" style="flex-wrap:wrap;"><button type="button" class="tab ${!pvGrupo ? "active" : ""}" data-pv-grupo="">Todo (${pvData.productos.length})</button>${grupos.map((g) => `<button type="button" class="tab ${pvGrupo === g ? "active" : ""}" data-pv-grupo="${escapeHtml(g)}">${escapeHtml(g)} (${conteo[g]})</button>`).join("")}</div>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input type="search" data-pv-buscar value="${escapeHtml(pvBuscar)}" placeholder="🔍 Buscar producto" style="flex:1;min-width:180px;">
        ${pvGrupo ? `<button type="button" class="btn-secondary" data-pv-grupo-activo="${ocultosGrupo === lista.length ? "1" : "0"}">${ocultosGrupo === lista.length ? `👀 Mostrar todo ${escapeHtml(pvGrupo)}` : `🙈 Ocultar todo ${escapeHtml(pvGrupo)}`}</button>` : ""}
      </div>
      <p class="meta">${lista.length} producto${lista.length === 1 ? "" : "s"}${ocultosGrupo ? ` · ${ocultosGrupo} oculto${ocultosGrupo === 1 ? "" : "s"}` : ""}</p>
      ${vis.map((p) => `<div class="cat-row" style="cursor:default;">
        ${p.imagen ? `<img src="${escapeHtml(p.imagen)}" alt="" loading="lazy">` : `<span style="width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:26px;">🛍️</span>`}
        <div class="info"><b>${escapeHtml(p.marca ? `${p.marca} · ` : "")}${escapeHtml(p.nombre)}</b>
          <small>${p.numVariantes > 1 ? `desde ` : ""}${formatPrice(p.precio)}${p.precioAntes ? ` (antes ${formatPrice(p.precioAntes)})` : ""}${p.numVariantes > 1 ? ` · ${p.numVariantes} ${/size/i.test(p.variacion || "") ? "tamaños" : "tonos"}` : ""} · ⚖️ ${p.peso ? `${p.peso} kg` : p.pesoEst ? `~${p.pesoEst} kg` : "sin peso"}${p.volEst ? ` (vol. ~${Math.round(p.volEst * 1.2 / 50) / 100} kg)` : ""} · 💗 ${p.apartadas} apartada${p.apartadas === 1 ? "" : "s"} · ${p.piezas == null ? "sin límite" : `quedan ${p.disponibles} de ${p.piezas}`}${p.activo === false ? " · 🙈 oculto" : ""}</small></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
          <button type="button" class="btn-secondary" data-pv-editar="${escapeHtml(p.id)}" style="padding:6px 12px;font-size:13px;">✏️ Editar</button>
          <button type="button" class="btn-secondary" data-pv-ocultar="${escapeHtml(p.id)}" style="padding:6px 12px;font-size:13px;">${p.activo === false ? "👀 Mostrar" : "🙈 Ocultar"}</button>
          <button type="button" class="btn-danger" data-pv-borrar="${escapeHtml(p.id)}" style="padding:6px 12px;font-size:13px;">🗑️</button>
        </div>
      </div>`).join("")}
      ${lista.length > vis.length ? `<button type="button" class="btn-secondary" data-pv-mas>Ver más (${lista.length - vis.length})</button>` : ""}`;
  }

  function pvApartadoHTML(a) {
    const [txt, bg, fg] = pvPorRevisar(a) ? ["🔎 Comprobante por revisar", "#fff1d8", "#8a5a00"] : PV_ESTADOS[pvEstado(a)] || [a.status, "#eee", "#333"];
    const id = escapeHtml(a.id);
    const tel = String(a.phone || (a.direccion && a.direccion.telefono) || "").replace(/\D/g, "").slice(-10);
    const d = a.direccion || {};
    const pago = (etapa) => {
      const p = a[etapa] || {};
      const st = { pagado: "✅ pagado", revision: "🔎 por revisar", pendiente: "⏳ pendiente", espera: "al llegar" }[p.status] || p.status || "";
      return `${formatPrice(p.monto)} <span style="color:#6b6b6b;">(${st}${p.metodo && p.status !== "espera" ? ` · ${p.metodo === "mercadopago" ? "tarjeta" : p.metodo}` : ""})</span>`;
    };
    const acciones = [];
    for (const etapa of ["anticipo", "resto"]) {
      const p = a[etapa] || {};
      if (!a.cuenta || p.status === "pagado") continue;
      if (etapa === "anticipo" && a.status !== "nuevo") continue;
      if (etapa === "resto" && a.status !== "llego" && !(a.status === "apartado" && a.adelantado)) continue;
      if (p.status === "revision") {
        if (p.comprobanteAt) {
          const n = Math.max(1, Math.min(3, Number(p.comprobanteN) || 1));
          for (let i = 1; i <= n; i++) acciones.push(`<button type="button" class="btn-secondary" data-pv-file="comprobante/${id}/${etapa}${i > 1 ? `/${i}` : ""}">📄 Ver comprobante${n > 1 ? ` ${i}` : ""}</button>`);
        }
        acciones.push(`<button type="button" class="btn-primary" data-pv-aprobar="${id}:${etapa}">✅ Aprobar ${etapa}</button>`);
        acciones.push(`<button type="button" class="btn-secondary" data-pv-rechazar="${id}:${etapa}">❌ Rechazar</button>`);
      } else {
        acciones.push(`<button type="button" class="btn-secondary" data-pv-aprobar="${id}:${etapa}">✅ Ya me pagó ${a.pagoCompleto ? (etapa === "anticipo" ? "todo" : "el envío") : `el ${etapa}`} (por fuera)</button>`);
      }
    }
    if (a.cuenta && a.status === "apartado") {
      acciones.push(a.entrega === "personal"
        ? `<button type="button" class="btn-primary" data-pv-llego="${id}">📦 Ya llegó: cobrar el resto</button>`
        : `<span style="display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;"><input data-pv-envio="${id}" type="number" min="0" step="1" value="${a.envioEstimado != null ? a.envioEstimado : ""}" placeholder="Envío $" style="width:110px;"><button type="button" class="btn-primary" data-pv-llego="${id}">📦 Ya llegó: cobrar resto + envío</button></span>`);
    }
    if (a.status === "liquidado") {
      if (a.entrega === "envio") acciones.push(`<span style="display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;"><input data-pv-paq="${id}" type="text" value="Estafeta" list="pv-paqs" style="width:120px;"><input data-pv-guia="${id}" type="text" placeholder="Número de guía" style="width:160px;"><button type="button" class="btn-primary" data-pv-enviar="${id}">🚚 Marcar enviado</button></span>`);
      acciones.push(`<button type="button" class="btn-secondary" data-pv-entregado="${id}">🎁 Ya se entregó</button>`);
    }
    if (a.status === "enviado") acciones.push(`<button type="button" class="btn-secondary" data-pv-entregado="${id}">🎁 Marcar entregado</button>`);
    if (a.llegoAt && (a.status === "llego" || (a.status === "liquidado" && a.resto && a.resto.metodo === "nada")) && !(a.resto && a.resto.status === "revision")) acciones.push(`<button type="button" class="btn-secondary" data-pv-deshacer-llego="${id}">↩️ Deshacer "Ya llegó"</button>`);
    if (a.cuenta && ["nuevo", "apartado", "llego"].includes(a.status)) acciones.push(`<button type="button" class="btn-secondary" data-pve-abrir="${id}">✏️ Cambiar productos</button>`);
    if (a.status !== "cancelado" && a.status !== "entregado") acciones.push(`<button type="button" class="btn-ghost" data-pv-cancelar="${id}" style="margin-left:0;padding:8px 10px;">Cancelar${pvYaPago(a) > 0 ? " (con reembolso)" : ""}</button>`);
    return `<div class="swm-card" id="pv-ap-${id}">
      <h4><span>${escapeHtml(a.folio)} · ${escapeHtml(a.name || a.email)}</span><span class="badge" style="background:${bg};color:${fg};">${txt}</span></h4>
      <div class="meta">${escapeHtml(a.email)}${tel ? ` · <a href="https://wa.me/52${tel}" target="_blank" rel="noopener">📱 ${tel}</a>` : ""} · ${formatFecha(a.createdAt)}</div>
      <ul style="margin:8px 0;padding-left:20px;font-size:14px;">${(a.items || []).map((it) => `<li>${it.qty} × ${escapeHtml(it.marca ? `${it.marca} · ` : "")}${escapeHtml(it.nombre)}${it.variante ? ` · <b>${escapeHtml(it.variante)}</b>` : ""}${it.tamano ? ` (${escapeHtml(it.tamano)})` : ""} <span style="color:#6b6b6b;">(${formatPrice(it.precio)} c/u)</span></li>`).join("")}</ul>
      <div class="meta">${a.pesoKg ? `⚖️ ${a.pesoKg} kg real${a.pesoVolKg ? ` · ${a.pesoVolKg} kg volumétrico` : ""}${a.pesoCobrableKg ? ` → se cobra ${a.pesoCobrableKg} kg` : ""}${a.entrega === "envio" && a.envioEstimado != null && a.status === "apartado" ? ` · envío estimado ${formatPrice(a.envioEstimado)}` : ""} · ` : ""}Total <b>${formatPrice(a.total)}</b> · ${a.pagoCompleto ? `<b style="color:#17803d;">💳 Pago completo</b> ${pago("anticipo")} · Envío al llegar ${pago("resto")}` : `Anticipo ${pago("anticipo")} · Resto ${pago("resto")}`}${a.envio ? ` · incluye envío ${formatPrice(a.envio)}` : ""}</div>
      ${a.adelantado ? `<div class="meta" style="color:#8a5a00;font-weight:600;">💳 Quiere liquidar antes de que lleguen: está pendiente su pago del resto.</div>` : ""}${a.liquidadoAntesAt ? `<div class="meta" style="color:#17803d;font-weight:600;">✅ Ya liquidó antes de que llegaran (al llegar solo falta el envío).</div>` : ""}
      <div class="meta">${a.entrega === "personal" ? "📍 Entrega personal en Ciudad Juárez" : `📦 Envío a: ${escapeHtml([d.nombre, d.calle, d.colonia, d.ciudad, d.estado, d.cp && `CP ${d.cp}`].filter(Boolean).join(", "))}${d.referencias ? ` (${escapeHtml(d.referencias)})` : ""}`}</div>
      ${a.nota ? `<div class="meta">📝 ${escapeHtml(a.nota)}</div>` : ""}
      ${a.guia ? `<div class="meta">🚚 ${escapeHtml(a.paqueteria || "")} · guía <b>${escapeHtml(a.guia)}</b></div>` : ""}
      ${[a.anticipo, a.resto].some((p) => p && p.rechazo && p.status !== "pagado") ? `<div class="meta" style="color:#b42318;">Rechazaste un comprobante: ${escapeHtml((a.resto.rechazo && a.resto.status !== "pagado" ? a.resto : a.anticipo).rechazo)}</div>` : ""}
      ${pvReembolsoHTML(a)}
      ${acciones.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center;">${acciones.join("")}</div>` : ""}
      ${pvEdit && pvEdit.id === a.id ? pvEditHTML(a) : ""}
    </div>`;
  }

  /* Lo que la clienta ya pagó de este apartado. */
  const pvYaPago = (a) => Math.max(0, (a.anticipo && a.anticipo.status === "pagado" ? Number(a.anticipo.monto) || 0 : 0) + (a.resto && a.resto.status === "pagado" ? Number(a.resto.monto) || 0 : 0) - (Number(a.devuelto) || 0));

  function pvReembolsoHTML(a) {
    const r = a.reembolso;
    if (!r || r.status !== "pendiente") return "";
    const tel = String(a.phone || (a.direccion && a.direccion.telefono) || "").replace(/\D/g, "").slice(-10);
    const txt = `Hola ${String(a.name || "").split(/\s+/)[0]} 💕 sobre tu apartado ${a.folio} del Sephora Sale: te reembolso ${formatPrice(r.monto)}. ¿Me pasas tu CLABE o cuenta para depositártelo?`;
    return `<div style="background:#fff3f3;border:1px solid #f3c9c9;border-radius:12px;padding:10px 12px;margin:10px 0;">
      <div style="font-weight:700;font-size:14px;">💸 Reembolso pendiente: ${formatPrice(r.monto)}</div>
      <div class="meta">${(a.anticipo && a.anticipo.metodo === "mercadopago") || (a.resto && a.resto.metodo === "mercadopago") ? "Pagó (al menos en parte) con tarjeta: esa parte hazla desde Mercado Pago." : "Pagó por transferencia."} El reembolso lo haces tú.</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
        ${tel ? `<a class="btn-secondary" style="text-decoration:none;" target="_blank" rel="noopener" href="https://wa.me/52${tel}?text=${encodeURIComponent(txt)}">💬 Escribirle por WhatsApp</a>` : ""}
        <button type="button" class="btn-secondary" data-pv-reembolsado="${escapeHtml(a.id)}">✅ Ya le reembolsé</button>
      </div></div>`;
  }

  /* Cambiar los productos de un apartado: mismo buscador que el apartado nuevo. */
  function pvEditHTML(a) {
    return `<div id="pve" style="margin-top:12px;border:2px solid #c4466e;border-radius:14px;padding:12px;background:#fffafc;">
      <b>✏️ Cambiar los productos de ${escapeHtml(a.folio)}</b>
      <p class="meta">Busca para agregar, o quita con la cruz. Se conserva el precio de lo que ya tenía; lo nuevo va a precio de hoy.</p>
      <input type="search" data-pvn-buscar placeholder="🔍 Busca un producto para agregar" style="width:100%;">
      <div id="pvn-res" style="margin-top:6px;"></div>
      <div id="pvn-items" style="margin-top:8px;"></div>
      <p id="pve-resumen" style="font-weight:700;margin:8px 0;"></p>
      <label class="swm-check"><input type="checkbox" data-pve-avisar checked> Avisarle por correo y WhatsApp lo que cambió</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn-primary" data-pve-guardar>💾 Guardar cambios</button>
        <button type="button" class="btn-secondary" data-pve-cerrar>Cancelar</button>
      </div></div>`;
  }

  /* Qué pasa con el dinero si se guarda como está. */
  function pvEditResumen() {
    const el = document.getElementById("pve-resumen");
    const a = pvEdit && pvData.apartados.find((x) => x.id === pvEdit.id);
    if (!el || !a) return;
    const total = Math.round(pvNuevoTotal() * 100) / 100;
    const pagado = pvYaPago(a);
    let txt = `Total nuevo ${formatPrice(total)} (antes ${formatPrice(a.total)}). `;
    if (a.status === "nuevo") {
      txt += `Su anticipo sería de ${formatPrice(Math.ceil(total * (a.anticipoPct || 50) / 100))}.`;
    } else {
      const falta = Math.round((total + (a.status === "llego" ? a.envio || 0 : 0) - pagado) * 100) / 100;
      txt += falta < 0 ? `💸 Ya pagó ${formatPrice(pagado)}: le debes reembolsar ${formatPrice(-falta)}.`
        : a.status === "llego" ? (falta > 0 ? `💳 Le falta pagar ${formatPrice(falta)}.` : "Ya queda todo pagado.")
        : `Cuando lleguen paga ${formatPrice(Math.max(0, falta))}${a.entrega === "envio" ? " + envío" : ""}.`;
    }
    el.textContent = txt;
  }


  /* ----- ➕ Agregar un apartado a una clienta (por su correo) ----- */
  let pvNuevo = null; // null = cerrado
  let pvEdit = null; // { id, items, prod, buscar } cuando Mae cambia los productos de un apartado
  const pvSel = () => pvEdit || pvNuevo;
  const pvNuevoVacio = () => ({ items: [], prod: null, buscar: "" });

  function pvNuevoHTML() {
    if (!pvNuevo) return `<button type="button" class="btn-primary" data-pvn-abrir style="margin-bottom:12px;">➕ Agregar apartado a una clienta</button>`;
    const campo = (k, t, tipo = "text", ph = "") => `<label>${t}<input data-pvn="${k}" type="${tipo}" placeholder="${ph}" ${tipo === "email" ? 'autocapitalize="off" inputmode="email"' : ""}></label>`;
    return `<div class="swm-card" id="pvn" style="border:2px solid #c4466e;">
      <h4><span>➕ Apartado nuevo para una clienta</span><button type="button" class="btn-ghost" data-pvn-cerrar style="margin-left:0;"><svg class="ico-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg> Cerrar</button></h4>
      <p class="meta">1) Pon su correo (el mismo con el que entra a alpacca.mx). 2) Busca y agrega sus productos. 3) Guardar: le llega el aviso para pagar.</p>
      <div class="grid">
        ${campo("email", "Correo de la clienta *", "email", "ejemplo@gmail.com")}
        ${campo("nombre", "Nombre", "text", "Se llena solo si ya tiene cuenta")}
        ${campo("telefono", "WhatsApp (10 dígitos)", "tel")}
      </div>
      <p class="meta" data-pvn-cuenta></p>
      <h4 style="margin:12px 0 6px;font-size:15px;">🛍️ Productos</h4>
      <input type="search" data-pvn-buscar placeholder="🔍 Busca el producto (marca o nombre)" style="width:100%;">
      <div id="pvn-res" style="margin-top:6px;"></div>
      <div id="pvn-items" style="margin-top:8px;"></div>
      <h4 style="margin:12px 0 6px;font-size:15px;">📦 Entrega</h4>
      <div style="display:flex;gap:14px;flex-wrap:wrap;">
        <label class="swm-check"><input type="radio" name="pvn-entrega" value="envio" data-pvn-entrega checked> Envío a domicilio</label>
        <label class="swm-check"><input type="radio" name="pvn-entrega" value="personal" data-pvn-entrega> Entrega personal en Juárez</label>
      </div>
      <div class="grid" data-pvn-dir style="margin-top:6px;">
        ${campo("calle", "Calle y número")}${campo("colonia", "Colonia")}${campo("ciudad", "Ciudad")}${campo("estado", "Estado")}${campo("cp", "Código postal", "text", "5 dígitos")}${campo("referencias", "Referencias")}
      </div>
      <p class="meta" data-pvn-dir-nota>La dirección es opcional: puedes dejarla vacía y poner el envío cuando llegue.</p>
      <h4 style="margin:12px 0 6px;font-size:15px;">💳 Pago</h4>
      <label class="swm-check"><input type="checkbox" data-pvn-completo> Va a pagar todo ahora (al llegar solo paga el envío)</label>
      <label class="swm-check"><input type="checkbox" data-pvn-ya> Ya me pagó el anticipo (por fuera) · queda apartado de una vez</label>
      <label class="swm-check"><input type="checkbox" data-pvn-avisar checked> Avisarle por correo y WhatsApp</label>
      <label style="margin-top:6px;">Nota (opcional)<input data-pvn="nota" type="text" style="width:100%;"></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
        <button type="button" class="btn-primary" data-pvn-guardar>💾 Guardar apartado</button>
        <button type="button" class="btn-secondary" data-pvn-cerrar>Cancelar</button>
      </div>
    </div>`;
  }

  const pvNuevoTotal = (st = pvSel()) => st.items.reduce((s, it) => s + it.precio * it.qty, 0);

  function pvNuevoPintar() {
    const st = pvSel();
    if (!st) return;
    const items = document.getElementById("pvn-items");
    if (items) {
      items.innerHTML = st.items.length
        ? `<div style="border:1px solid #eee;border-radius:12px;padding:8px 10px;">${st.items.map((it, i) => `<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:4px 0;font-size:14px;">
            <span>${it.qty} × ${escapeHtml(it.marca ? `${it.marca} · ` : "")}${escapeHtml(it.nombre)}${it.variante ? ` · <b>${escapeHtml(it.variante)}</b>` : ""} <span style="color:#6b6b6b;">(${formatPrice(it.precio)} c/u)</span></span>
            <button type="button" class="btn-ghost" data-pvn-quitar="${i}" style="margin-left:0;padding:4px 8px;" aria-label="Quitar"><svg class="ico-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></div>`).join("")}
          <div style="text-align:right;font-weight:700;margin-top:4px;">Total ${formatPrice(pvNuevoTotal())}</div></div>`
        : `<p class="meta">Todavía no agregas productos.</p>`;
    }
    if (pvEdit) pvEditResumen();
    const res = document.getElementById("pvn-res");
    if (!res) return;
    if (st.prod) {
      const p = st.prod;
      const vs = p.variantes || [];
      res.innerHTML = `<div style="background:#fff6f9;border-radius:12px;padding:10px;">
        <b>${escapeHtml(p.marca ? `${p.marca} · ` : "")}${escapeHtml(p.nombre)}</b>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px;">
          ${vs.length ? `<select data-pvn-var style="max-width:100%;">${vs.map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.nombre)}${v.tamano ? ` (${escapeHtml(v.tamano)})` : ""} · ${formatPrice(v.precio)}${v.agotado ? " · agotado" : ""}</option>`).join("")}</select>` : `<span>${formatPrice(p.precio)}</span>`}
          <input type="number" data-pvn-qty min="1" max="20" value="1" style="width:70px;">
          <button type="button" class="btn-primary" data-pvn-poner>Agregar</button>
          <button type="button" class="btn-ghost" data-pvn-otro style="margin-left:0;">Elegir otro</button>
        </div></div>`;
      return;
    }
    const q = (st.buscar || "").trim().toLowerCase();
    if (!q) { res.innerHTML = ""; return; }
    const lista = pvData.productos.filter((p) => `${p.marca} ${p.nombre}`.toLowerCase().includes(q)).slice(0, 8);
    res.innerHTML = lista.length
      ? lista.map((p) => `<button type="button" class="btn-secondary" data-pvn-elegir="${escapeHtml(p.id)}" style="display:block;width:100%;text-align:left;margin-bottom:4px;">${escapeHtml(p.marca ? `${p.marca} · ` : "")}${escapeHtml(p.nombre)} <span style="color:#6b6b6b;">${p.numVariantes > 1 ? `desde ${formatPrice(p.precio)} · ${p.numVariantes} opciones` : formatPrice(p.precio)}</span></button>`).join("")
      : `<p class="meta">No encontré ese producto en la preventa.</p>`;
  }

  /* Si la pantalla se vuelve a pintar (llegan datos nuevos), lo que Mae ya
     escribió en el formulario no se pierde. */
  function pvNuevoGuardarCampos() {
    const box = document.getElementById("pvn");
    if (!pvNuevo || !box) return;
    const vals = {};
    box.querySelectorAll("[data-pvn]").forEach((i) => { vals[i.dataset.pvn] = i.value; });
    vals._entrega = (box.querySelector("[data-pvn-entrega]:checked") || {}).value || "envio";
    ["completo", "ya", "avisar"].forEach((k) => { const c = box.querySelector(`[data-pvn-${k}]`); if (c) vals["_" + k] = c.checked; });
    pvNuevo.vals = vals;
  }
  function pvNuevoRestaurarCampos() {
    const box = document.getElementById("pvn");
    if (!pvNuevo || !box || !pvNuevo.vals) return;
    const vals = pvNuevo.vals;
    box.querySelectorAll("[data-pvn]").forEach((i) => { if (vals[i.dataset.pvn] != null) i.value = vals[i.dataset.pvn]; });
    const r = box.querySelector(`[data-pvn-entrega][value="${vals._entrega}"]`);
    if (r) { r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); }
    ["completo", "ya", "avisar"].forEach((k) => { const c = box.querySelector(`[data-pvn-${k}]`); if (c && vals["_" + k] != null) c.checked = vals["_" + k]; });
  }

  let pvnTimer = null;
  document.getElementById("pv-admin").addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches("[data-pvn-buscar]")) {
      clearTimeout(pvnTimer);
      pvnTimer = setTimeout(() => { const st = pvSel(); if (!st) return; st.buscar = t.value; st.prod = null; pvNuevoPintar(); }, 200);
    }
  });
  document.getElementById("pv-admin").addEventListener("change", async (e) => {
    const t = e.target;
    if (t.matches('[data-pvn="email"]')) {
      const em = t.value.trim();
      const nota = document.querySelector("[data-pvn-cuenta]");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { if (nota) nota.textContent = ""; return; }
      try {
        const res = await fetch(`/.netlify/functions/admin-preventa?cliente=${encodeURIComponent(em)}`, { headers: { "x-admin-key": adminKey } });
        const d = await res.json();
        const n = document.querySelector('[data-pvn="nombre"]');
        const tel = document.querySelector('[data-pvn="telefono"]');
        if (d.existe) {
          if (n && !n.value) n.value = d.nombre || "";
          if (tel && !tel.value) tel.value = d.telefono || "";
        }
        if (nota) nota.innerHTML = d.existe ? `✅ Ya tiene cuenta${d.nombre ? ` (${escapeHtml(d.nombre)})` : ""}: verá su apartado al entrar.` : `⚠️ Todavía no tiene cuenta con este correo. Pídele que se registre con este mismo correo para ver y pagar su apartado.`;
      } catch (err) { /* sin aviso */ }
    }
    if (t.matches("[data-pvn-entrega]")) {
      const dir = document.querySelector("[data-pvn-dir]");
      const nota = document.querySelector("[data-pvn-dir-nota]");
      const personal = t.value === "personal" && t.checked;
      if (dir) dir.style.display = personal ? "none" : "";
      if (nota) nota.style.display = personal ? "none" : "";
    }
  });
  document.getElementById("pv-admin").addEventListener("click", async (e) => {
    const t = e.target;
    if (t.closest("[data-pvn-abrir]")) { pvEdit = null; pvNuevo = pvNuevoVacio(); renderPreventaAdmin(); const b = document.getElementById("pvn"); if (b) b.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (t.closest("[data-pvn-cerrar]")) {
      if (pvNuevo && pvNuevo.items.length && !confirm("¿Cerrar sin guardar? Se pierde lo que llevas.")) return;
      pvNuevo = null; renderPreventaAdmin(); return;
    }
    const abrirEd = t.closest("[data-pve-abrir]");
    if (abrirEd) {
      const a = pvData.apartados.find((x) => x.id === abrirEd.dataset.pveAbrir);
      if (!a) return;
      pvNuevo = null;
      pvEdit = { id: a.id, prod: null, buscar: "", items: (a.items || []).map((it) => ({ k: `${it.id}|${it.sku || ""}`, id: it.id, sku: it.sku || "", marca: it.marca || "", nombre: it.nombre, variante: it.variante || "", precio: Number(it.precio) || 0, qty: it.qty })) };
      renderPreventaAdmin();
      const box = document.getElementById("pve"); if (box) box.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (t.closest("[data-pve-cerrar]")) { pvEdit = null; renderPreventaAdmin(); return; }
    if (t.closest("[data-pve-guardar]") && pvEdit) {
      const btn = t.closest("button");
      if (!pvEdit.items.length) { alert("Deja al menos un producto, o mejor cancela el apartado."); return; }
      const r = await pvAct({ accion: "editar_items", id: pvEdit.id, items: pvEdit.items.map((it) => ({ id: it.id, sku: it.sku, qty: it.qty })), avisar: document.querySelector("[data-pve-avisar]").checked }, btn);
      if (r) {
        pvEdit = null;
        renderPreventaAdmin();
        if (r.avisos && r.avisos.length) alert(`Listo, pero ojo:\n- ${r.avisos.join("\n- ")}`);
        if (r.reembolso > 0) alert(`Ya había pagado más: le debes reembolsar ${formatPrice(r.reembolso)}. Quedó apuntado en su apartado.`);
      }
      return;
    }
    const reemb = t.closest("[data-pv-reembolsado]");
    if (reemb) { if (confirm("¿Ya le hiciste su reembolso? Le llega un aviso por correo y WhatsApp.")) await pvAct({ accion: "reembolsado", id: reemb.dataset.pvReembolsado }, reemb); return; }
    const st = pvSel();
    if (!st) return;
    const elegir = t.closest("[data-pvn-elegir]");
    if (elegir) {
      const base = pvData.productos.find((p) => p.id === elegir.dataset.pvnElegir);
      if (!base) return;
      st.prod = { ...base, variantes: [] };
      if (base.numVariantes) {
        elegir.textContent = "Cargando…";
        try {
          const res = await fetch(`/.netlify/functions/admin-preventa?producto=${encodeURIComponent(base.id)}`, { headers: { "x-admin-key": adminKey } });
          const d = await res.json();
          if (!res.ok) throw new Error(d.error || "No se pudo cargar.");
          st.prod = { ...base, ...d.producto, marca: base.marca };
        } catch (err) { alert(err.message); st.prod = null; }
      }
      pvNuevoPintar();
      return;
    }
    if (t.closest("[data-pvn-otro]")) { st.prod = null; pvNuevoPintar(); return; }
    if (t.closest("[data-pvn-poner]")) {
      const p = st.prod;
      const qty = Math.max(1, Math.min(20, parseInt(document.querySelector("[data-pvn-qty]").value, 10) || 1));
      let v = null;
      if ((p.variantes || []).length) { const sel = document.querySelector("[data-pvn-var]").value; v = p.variantes.find((x) => x.id === sel); }
      const precio = Number(v ? v.precio : p.precio) || 0;
      const k = `${p.id}|${v ? v.id : ""}`;
      const ya = st.items.find((it) => it.k === k);
      if (ya) ya.qty += qty;
      else st.items.push({ k, id: p.id, sku: v ? v.id : "", marca: p.marca || "", nombre: p.nombre, variante: v ? v.nombre : "", precio, qty });
      st.prod = null;
      const b = document.querySelector("[data-pvn-buscar]"); if (b) { b.value = ""; st.buscar = ""; }
      pvNuevoPintar();
      return;
    }
    const quitar = t.closest("[data-pvn-quitar]");
    if (quitar) { st.items.splice(Number(quitar.dataset.pvnQuitar), 1); pvNuevoPintar(); return; }
    if (t.closest("[data-pvn-guardar]") && pvNuevo) {
      const btn = t.closest("button");
      const box = document.getElementById("pvn");
      const v = (k) => (box.querySelector(`[data-pvn="${k}"]`) || {}).value || "";
      const email = v("email").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { alert("Pon el correo de la clienta."); return; }
      if (!v("nombre").trim() && !confirm("No pusiste nombre. Si la clienta ya tiene cuenta se usa el de su cuenta; si no, no se puede guardar. ¿Seguir?")) return;
      if (!pvNuevo.items.length) { alert("Agrega al menos un producto."); return; }
      const entrega = (box.querySelector("[data-pvn-entrega]:checked") || {}).value || "envio";
      const direccion = {};
      ["calle", "colonia", "ciudad", "estado", "cp", "referencias"].forEach((k) => { direccion[k] = v(k); });
      const ya = box.querySelector("[data-pvn-ya]").checked;
      const r = await pvAct({
        accion: "crear_apartado", email, nombre: v("nombre"), telefono: v("telefono"), nota: v("nota"), entrega, direccion,
        items: pvNuevo.items.map((it) => ({ id: it.id, sku: it.sku, qty: it.qty })),
        pagoCompleto: box.querySelector("[data-pvn-completo]").checked, yaPagoAnticipo: ya, avisar: box.querySelector("[data-pvn-avisar]").checked,
      }, btn);
      if (r) {
        pvNuevo = null;
        if (r.avisos && r.avisos.length) alert(`Listo, pero ojo:\n- ${r.avisos.join("\n- ")}`);
        if (!r.tieneCuenta) alert("Ojo: esa clienta todavía no tiene cuenta con ese correo. Pídele que se registre en alpacca.mx con ese mismo correo para ver y pagar su apartado.");
        pvFiltro = ya ? "apartado" : "anticipo";
        renderPreventaAdmin();
      }
    }
  });

  const PV_ORDEN = ordenOpciones({
    fecha: (a) => a.createdAt, total: (a) => Number(a.total) || 0,
    piezas: (a) => (a.items || []).reduce((t, it) => t + (Number(it.qty) || 0), 0),
    nombre: (a) => a.name || (a.direccion && a.direccion.nombre) || "",
  });
  ordenRender.pv = () => renderPreventaAdmin();

  function renderPreventaAdmin() {
    pvBadge();
    if (!pvData) return;
    pvNuevoGuardarCampos();
    const aps = pvData.apartados;
    const chips = PV_FILTROS.map(([k, t, fn]) => `<button type="button" class="tab ${pvFiltro === k ? "active" : ""}" data-pv-filtro="${k}">${t} (${aps.filter(fn).length})</button>`).join("");
    if (!pvFiltro) pvFiltro = aps.some(pvPorRevisar) ? "revisar" : "activos";
    const fn = (PV_FILTROS.find(([k]) => k === pvFiltro) || PV_FILTROS[0])[2];
    const lista = ordenarCon("pv", aps.filter(fn), PV_ORDEN, "reciente");
    const llegaTodo = pvFiltro === "apartado" && lista.length > 1
      ? `<p class="meta" style="margin-bottom:6px;">El envío de cada clienta ya viene calculado por peso y código postal; cámbialo en su cuadrito si hace falta y luego avísales a todas juntas:</p><button type="button" class="btn-primary" data-pv-llego-todo style="margin-bottom:8px;">📦 Llegó todo: avisar a las ${lista.length} y cobrar el resto + su envío</button>` : "";
    document.getElementById("pv-admin").innerHTML = `
      <div id="pv-lotes-box"></div>
      ${pvNuevoHTML()}
      <h4 style="margin:4px 0 8px;font-size:16px;">💗 Apartados (${aps.length})</h4>
      <div class="tabs" style="flex-wrap:wrap;">${chips}</div>
      <div style="margin-top:8px;">${ordenSelectHTML("pv", PV_ORDEN, "reciente")}</div>
      <div style="margin-top:12px;">${llegaTodo}${lista.map(pvApartadoHTML).join("") || `<p class="abw-intro">No hay apartados aquí.</p>`}</div>
      <details data-pv-ajustes ${pvAjustesAbierto || pvEditando ? "open" : ""} style="margin-top:22px;">
        <summary style="cursor:pointer;font-weight:600;font-size:16px;padding:8px 0;">⚙️ Productos y ajustes de la preventa (${pvData.productos.length} productos)</summary>
        ${pvConfigHTML(pvData.config)}
        ${pvProductoFormHTML()}
        <h4 style="margin:18px 0 8px;font-size:16px;">🛍️ Productos (${pvData.productos.length})</h4>
        <div style="display:flex;flex-direction:column;gap:8px;">${pvProductosHTML()}</div>
      </details>`;
    pvNuevoRestaurarCampos();
    pvNuevoPintar();
    renderPvLotes();
  }

  /* Productos nuevos para la preventa que Claude deja en
     /preventa-lotes/*.json (ej. una marca completa). Sale una tarjeta con
     un botón para subirlos; los que ya están en el catálogo se saltan. */
  let pvLotes = null;
  let pvLotesMsg = "";
  async function renderPvLotes() {
    const box = document.getElementById("pv-lotes-box");
    if (!box || !pvData) return;
    try {
      if (!pvLotes) {
        const idx = await (await fetch("/preventa-lotes/index.json", { cache: "no-store" })).json();
        pvLotes = await Promise.all(idx.map(async (f) => ({ f, ...(await (await fetch(`/preventa-lotes/${f}`, { cache: "no-store" })).json()) })));
      }
    } catch (err) { return; }
    const ids = new Set(pvData.productos.map((p) => p.id));
    const pendientes = pvLotes.map((l) => ({ ...l, falta: (l.productos || []).filter((p) => !ids.has(p.id)) })).filter((l) => l.falta.length);
    const caja = document.getElementById("pv-lotes-box");
    if (!caja) return;
    if (!pendientes.length) {
      caja.innerHTML = pvLotesMsg ? `<div class="swm-card" style="border:2px solid #17803d;margin-bottom:12px;"><div style="font-size:14px;">${pvLotesMsg}</div></div>` : "";
      return;
    }
    caja.innerHTML = pendientes.map((l) => `<div class="swm-card" style="border:2px solid #c4466e;margin-bottom:12px;">
      <h4><span>🛍️ Productos nuevos para la preventa</span></h4>
      <div class="meta">${escapeHtml(l.nombre || l.f)}</div>
      <ul style="margin:6px 0 8px;padding-left:20px;font-size:14px;">${l.falta.map((p) => `<li>${escapeHtml(p.nombre)} · desde ${formatPrice(p.precio)}${(p.variantes || []).length > 1 ? ` (${p.variantes.length} tamaños)` : ""}</li>`).join("")}</ul>
      <button type="button" class="btn-primary" data-pv-lote="${escapeHtml(l.f)}">📥 Subir ${l.falta.length} producto${l.falta.length === 1 ? "" : "s"} a la preventa</button></div>`).join("");
    caja.querySelectorAll("[data-pv-lote]").forEach((btn) => btn.addEventListener("click", async () => {
      const l = pendientes.find((x) => x.f === btn.dataset.pvLote);
      if (!l) return;
      const r = await pvAct({ accion: "importar", productos: l.falta }, btn);
      if (r) { pvLotesMsg = `✅ Listo: se subieron ${r.importados} productos a la preventa. Ya los ven tus clientas.`; renderPvLotes(); }
    }));
  }

  async function pvOpenFile(key) {
    try {
      const res = await fetch(`/.netlify/functions/admin-preventa?archivo=${encodeURIComponent(key)}`, { headers: { "x-admin-key": adminKey } });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const blob = await res.blob();
      openProofViewer(URL.createObjectURL(blob), blob.type);
    } catch (err) {
      alert("No se pudo abrir el archivo.");
    }
  }

  document.getElementById("pv-admin").addEventListener("click", async (e) => {
    const t = e.target;
    const btn = t.closest("button");
    const filtro = t.closest("[data-pv-filtro]");
    if (filtro) { pvFiltro = filtro.dataset.pvFiltro; renderPreventaAdmin(); return; }
    const grupo = t.closest("[data-pv-grupo]");
    if (grupo) { pvGrupo = grupo.dataset.pvGrupo; pvMostrar = 30; renderPreventaAdmin(); return; }
    if (t.closest("[data-pv-mas]")) { pvMostrar += 30; renderPreventaAdmin(); return; }
    if (t.closest("[data-pv-ver-compra]")) { pvVerCompra = !pvVerCompra; renderPreventaAdmin(); return; }
    if (t.closest("[data-pv-copiar-compra]")) {
      const txt = pvListaCompra().map(pvCompraTexto).join("\n");
      try { await navigator.clipboard.writeText(txt); showToast("Lista copiada ✅"); } catch (err) { prompt("Copia la lista:", txt); }
      return;
    }
    const grupoActivo = t.closest("[data-pv-grupo-activo]");
    if (grupoActivo) {
      const activo = grupoActivo.dataset.pvGrupoActivo === "1";
      if (!confirm(`¿${activo ? "Mostrar" : "Ocultar"} todos los productos de ${pvGrupo} en la tienda?`)) return;
      await pvAct({ accion: "activar_grupo", grupo: pvGrupo, activo }, btn);
      return;
    }
    if (t.closest("[data-pv-guardar-config]")) {
      const box = t.closest("[data-pv-config]");
      const v = (k) => box.querySelector(`[data-c="${k}"]`);
      const cierre = v("cierre").value;
      await pvAct({
        accion: "guardar_config", titulo: v("titulo").value, descripcion: v("descripcion").value, llegada: v("llegada").value,
        cierre: cierre ? new Date(cierre).toISOString() : "", anticipoPct: v("anticipoPct").value, activa: v("activa").checked,
      }, btn);
      return;
    }
    if (t.closest("[data-pv-copiar-link]")) {
      try { await navigator.clipboard.writeText("https://alpacca.mx/?ver=preventa"); showToast("Link copiado ✅"); } catch (err) { prompt("Copia el link:", "https://alpacca.mx/?ver=preventa"); }
      return;
    }
    if (t.closest("[data-pv-guardar-prod]")) {
      const box = t.closest("[data-pv-prod-form]");
      const v = (k) => box.querySelector(`[data-p="${k}"]`).value;
      const prev = pvEditando && pvData.productos.find((x) => x.id === pvEditando);
      const ok = await pvAct({ accion: "guardar_producto", id: pvEditando, nombre: v("nombre"), marca: v("marca"), precio: v("precio"), precioAntes: v("precioAntes"), piezas: v("piezas"), peso: v("peso"), imagen: v("imagen"), descripcion: v("descripcion"), activo: prev ? prev.activo !== false : true }, btn);
      if (ok) { pvEditando = ""; renderPreventaAdmin(); }
      return;
    }
    if (t.closest("[data-pv-cancelar-edicion]")) { pvEditando = ""; renderPreventaAdmin(); return; }
    const editar = t.closest("[data-pv-editar]");
    if (editar) { pvEditando = editar.dataset.pvEditar; renderPreventaAdmin(); document.querySelector("[data-pv-prod-form]").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const ocultar = t.closest("[data-pv-ocultar]");
    if (ocultar) {
      const p = pvData.productos.find((x) => x.id === ocultar.dataset.pvOcultar);
      if (p) await pvAct({ accion: "guardar_producto", ...p, activo: p.activo === false }, btn);
      return;
    }
    const borrar = t.closest("[data-pv-borrar]");
    if (borrar) {
      if (!confirm("¿Borrar este producto de la preventa? Si ya tiene apartados, solo se oculta.")) return;
      const r = await pvAct({ accion: "borrar_producto", id: borrar.dataset.pvBorrar }, btn);
      if (r && r.oculto) showToast("Tenía apartados: lo oculté de la tienda 🙈");
      return;
    }
    const file = t.closest("[data-pv-file]");
    if (file) { galeriaAbrir(file); return; }
    const aprobar = t.closest("[data-pv-aprobar]");
    if (aprobar) {
      const [id, etapa] = aprobar.dataset.pvAprobar.split(":");
      if (!confirm(`¿Confirmas que recibiste el ${etapa}? Le llega un aviso a la clienta.`)) return;
      await pvAct({ accion: "aprobar_pago", id, etapa }, btn);
      return;
    }
    const rechazar = t.closest("[data-pv-rechazar]");
    if (rechazar) {
      const [id, etapa] = rechazar.dataset.pvRechazar.split(":");
      const motivo = prompt("¿Por qué lo rechazas? (se lo mandamos a la clienta)", "No encontramos tu transferencia, revisa el comprobante.");
      if (motivo != null) await pvAct({ accion: "rechazar_pago", id, etapa, motivo }, btn);
      return;
    }
    const deshacer = t.closest("[data-pv-deshacer-llego]");
    if (deshacer) {
      const id = deshacer.dataset.pvDeshacerLlego;
      const a = pvData.apartados.find((x) => x.id === id);
      if (!a || !confirm(`¿Regresar ${a.folio} a "apartado"? Se quita el cobro de la llegada${a.envio ? ` (envío ${formatPrice(a.envio)})` : ""} y queda como si todavía no llegara.`)) return;
      const avisarle = confirm(`¿Le aviso a ${a.name || "la clienta"} por WhatsApp y correo que fue un error y que todavía no paga nada?\n\nAceptar = sí le aviso · Cancelar = no le aviso`);
      const r = await pvAct({ accion: "deshacer_llego", id, avisar: avisarle }, deshacer);
      if (r) showToast(`↩️ ${a.folio} regresó a apartado${avisarle ? " y se le avisó" : ""}.`);
      return;
    }
    const llego = t.closest("[data-pv-llego]");
    if (llego) {
      const id = llego.dataset.pvLlego;
      const input = document.querySelector(`[data-pv-envio="${CSS.escape(id)}"]`);
      const envio = input ? input.value : 0;
      const ap = pvData.apartados.find((x) => x.id === id);
      if (!confirm(`¿Ya llegaron los productos de ${ap ? ap.folio : "este apartado"}? Se le avisa a la clienta por WhatsApp y correo para que pague.`)) return;
      if (input && envio === "" && !confirm("No pusiste envío. ¿Cobrar solo el resto, sin envío?")) return;
      await pvAct({ accion: "llego", id, envio }, btn);
      return;
    }
    if (t.closest("[data-pv-llego-todo]")) {
      const lista = pvData.apartados.filter((a) => a.cuenta && a.status === "apartado");
      const envioDe = (a) => { const i = document.querySelector(`[data-pv-envio="${CSS.escape(a.id)}"]`); return i ? i.value.trim() : "0"; };
      const sinEnvio = lista.filter((a) => a.entrega === "envio" && envioDe(a) === "");
      if (sinEnvio.length) { alert(`Te falta poner el envío de: ${sinEnvio.map((a) => a.folio).join(", ")}`); return; }
      if (!confirm(`¿Avisar a las ${lista.length} clientas que ya llegó y cobrarles el resto + el envío que pusiste a cada una? (Las de entrega personal no pagan envío.)`)) return;
      btn.disabled = true;
      let n = 0;
      for (const a of lista) {
        btn.textContent = `Avisando ${++n} de ${lista.length}...`;
        try {
          const res = await fetch("/.netlify/functions/admin-preventa", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey }, body: JSON.stringify({ accion: "llego", id: a.id, envio: envioDe(a) }) });
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "error");
        } catch (err) { alert(`${a.folio}: ${err.message}`); }
      }
      showToast("Listo ✅ Ya les llegó el aviso");
      await loadPreventaAdmin({ quiet: true });
      return;
    }
    const enviar = t.closest("[data-pv-enviar]");
    if (enviar) {
      const id = enviar.dataset.pvEnviar;
      const guia = document.querySelector(`[data-pv-guia="${CSS.escape(id)}"]`).value.trim();
      const paqueteria = document.querySelector(`[data-pv-paq="${CSS.escape(id)}"]`).value.trim();
      if (!guia && !confirm("No pusiste número de guía. ¿Marcar enviado de todos modos?")) return;
      await pvAct({ accion: "marcar_enviado", id, guia, paqueteria }, btn);
      return;
    }
    const entregado = t.closest("[data-pv-entregado]");
    if (entregado) { await pvAct({ accion: "marcar_entregado", id: entregado.dataset.pvEntregado }, btn); return; }
    const cancelar = t.closest("[data-pv-cancelar]");
    if (cancelar) {
      const motivo = prompt("¿Por qué se cancela? (se lo mandamos a la clienta por correo y WhatsApp; déjalo vacío si no quieres decirle nada). Si ya había pagado, queda apuntado su reembolso pendiente.", "");
      if (motivo == null) return;
      await pvAct({ accion: "cancelar", id: cancelar.dataset.pvCancelar, motivo, avisar: true }, btn);
    }
  });

  let pvBuscarTimer = null;
  // <details> "Productos y ajustes": que no se cierre solo al volver a pintar.
  document.getElementById("pv-admin").addEventListener("toggle", (e) => {
    if (e.target.matches && e.target.matches("[data-pv-ajustes]")) pvAjustesAbierto = e.target.open;
  }, true);
  document.getElementById("pv-orders-banner").addEventListener("click", () => showView("preventa"));
  document.getElementById("pv-admin").addEventListener("input", (e) => {
    const t = e.target;
    if (!t.matches("[data-pv-buscar]")) return;
    clearTimeout(pvBuscarTimer);
    pvBuscarTimer = setTimeout(() => {
      pvBuscar = t.value;
      pvMostrar = 30;
      renderPreventaAdmin();
      const nuevo = document.querySelector("#pv-admin [data-pv-buscar]");
      if (nuevo) { nuevo.focus(); nuevo.setSelectionRange(nuevo.value.length, nuevo.value.length); }
    }, 250);
  });

  const VIEWS = {
    inicio: { el: "home-view", title: "🌸 Inicio", nav: "inicio" },
    compras: { el: "abw-view", title: "🛍️ Compras ABW", nav: "inicio" },
    pedidos: { el: "orders-view", title: "🧾 Pedidos de stock", display: "block" },
    corea: { el: "orders-view", title: "🇰🇷 Pedidos de Corea", display: "block" },
    clientas: { el: "clients-view", title: "👩 Clientas" },
    catalogo: { el: "catalog-view", title: "🏷️ Catálogo" },
    inventario: { el: "inventory-panel", title: "📦 Stock en México" },
    mas: { el: "more-view", title: "☰ Más", display: "grid" },
    restock: { el: "restock-requests-panel", title: "🔔 Avisos de restock", nav: "mas" },
    resenas: { el: "reviews-panel", title: "⭐ Reseñas", nav: "mas" },
    usa: { el: "usa-orders-panel", title: "🛍️ Encargos USA", nav: "mas" },
    swm: { el: "swm-panel", title: "🇺🇸 Dirección americana" },
    ps: { el: "swm-panel", title: "🛍️ Personal shopper" },
    pm: { el: "swm-panel", title: "📦 Por enviar" },
    ajustes: { el: "settings-view", title: "⚙️ Ajustes", nav: "mas" },
    papelera: { el: "trash-view", title: "🗑️ Papelera", nav: "mas" },
    revision: { el: "revision-view", title: "🔄 Revisión ABW", nav: "mas" },
    comprobantes: { el: "comprob-view", title: "🔎 Comprobantes por revisar", nav: "inicio", display: "block" },
    cupones: { el: "coupons-view", title: "🎟️ Cupones", nav: "mas" },
    preventa: { el: "preventa-view", title: PREVENTA_ACTIVA ? "🛍️ Preventa" : "🗄️ Archivo · Sephora Sale", nav: PREVENTA_ACTIVA ? "inventario" : "mas" },
  };
  let currentView = "inicio";

  function showView(view) {
    if (!VIEWS[view]) view = "pedidos";
    if (currentView === "usa" && view !== "usa") {
      closeUsaClientForm();
      closeUsaClientDetailView();
    }
    currentView = view;
    // Dos vistas pueden compartir el mismo panel (Personal shopper usa el de Dirección americana).
    Object.entries(VIEWS).forEach(([key, v]) => {
      if (v.el === VIEWS[view].el && key !== view) return;
      const el = document.getElementById(v.el);
      el.style.display = key === view ? (v.display || "flex") : "none";
    });
    document.getElementById("view-title").textContent = VIEWS[view].title.replace(/^[^\p{L}]+/u, "");
    const ayudaVista = document.querySelector(`#${VIEWS[view].el} details.help`);
    if (ayudaVista) ayudaVista.open = false;
    document.getElementById("help-btn").style.display = ayudaVista ? "inline-flex" : "none";
    const navKey = VIEWS[view].nav || view;
    toolbar.querySelectorAll("[data-view]").forEach((b) => {
      const on = b.dataset.view === navKey;
      b.classList.toggle("active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    // En celular Catálogo e Inventario están dentro de "Más": se marca Más.
    const activo = toolbar.querySelector("[data-view].active");
    if (activo && activo.offsetParent === null && toolbar.offsetParent !== null) {
      activo.classList.remove("active"); activo.removeAttribute("aria-current");
      const mas = toolbar.querySelector('[data-view="mas"]');
      if (mas) { mas.classList.add("active"); mas.setAttribute("aria-current", "page"); }
    }
    if (view === "pedidos" || view === "corea") {
      pedidosTodos = pedidosTodosNext; pedidosTodosNext = false;
      if (typeof applyFilters === "function" && allOrders) applyFilters();
    }
    if (view === "inicio") renderHome();
    if (view === "compras") renderAbw();
    if (view === "clientas") renderClients();
    if (view === "catalogo") renderCatalogList();
    if (view === "ajustes") loadSettings();
    if (view === "papelera") loadTrash();
    if (view === "revision") loadRevision();
    if (view === "cupones") loadCoupons();
    if (view === "preventa") loadPreventaAdmin();
    if (view === "pm" && !pvData) loadPreventaAdmin({ quiet: true });
    if (view === "mas") renderNotifyToggle();
    if (view !== "catalogo" && catalogEditing) closeCatalogEditor();
    if (view === "inventario" && !inventoryLoaded) loadInventory();
    if (view === "restock" && !restockRequestsLoaded) loadRestockRequests();
    if (view === "resenas" && !reviewsLoaded) loadReviews();
    if (view === "usa" && !usaClientsLoaded) loadUsaClients();
    if (view === "swm" || view === "ps" || view === "pm") {
      const modo = view === "ps" ? "ps" : view === "pm" ? "pm" : "";
      if (swmModo !== modo) { swmSearch = ""; swmNuevaCompraOpen = false; }
      swmModo = modo;
      renderSwmAdmin(); loadSwm();
    }
    window.scrollTo({ top: 0 });
  }

  function setLoggedInUI(on) {
    loginBox.style.display = on ? "none" : "block";
    toolbar.style.display = on ? "flex" : "none";
    document.body.classList.toggle("sin-sesion", !on); // sin la barra lateral: la entrada va centrada
    document.getElementById("logout-btn").style.display = on ? "inline-flex" : "none";
    document.getElementById("app-refresh-btn").style.display = on ? "inline-flex" : "none";
    document.getElementById("find-btn").style.display = on ? "inline-flex" : "none";
    if (!on) document.getElementById("help-btn").style.display = "none";
    if (on) { showView("inicio"); startPolling(); loadSwm({ quiet: true }); loadRevision(); loadPreventaAdmin({ quiet: true }); }
    else stopPolling();
    if (!on) Object.values(VIEWS).forEach((v) => { document.getElementById(v.el).style.display = "none"; });
  }

  /* Etiqueta visible arriba de cada campo (antes solo tenían el texto de
     ejemplo, que desaparece en cuanto escribes). Se toma del aria-label;
     los buscadores y casillas se quedan como están. */
  function addVisibleLabels(root) {
    root.querySelectorAll("input[aria-label], textarea[aria-label], select[aria-label]").forEach((el) => {
      if (el.dataset.labeled || el.type === "checkbox" || el.type === "radio" || el.type === "password") return;
      if (/search/.test(el.id || "") || (el.getAttribute("aria-label") || "").startsWith("🔍")) return;
      if (el.closest(".inventory-qty") || el.closest("label")) return;
      el.dataset.labeled = "1";
      const text = el.getAttribute("aria-label").replace(/\s*\*\s*$/, " *");
      const label = document.createElement("label");
      label.className = "fld";
      if (el.style.flex) { label.style.flex = el.style.flex; el.style.flex = ""; }
      if (el.style.width === "100%") label.style.flexBasis = "100%";
      const span = document.createElement("span");
      span.textContent = text;
      el.parentNode.insertBefore(label, el);
      label.appendChild(span);
      label.appendChild(el);
    });
  }

  async function login() {
    const value = document.getElementById("admin-key-input").value.trim();
    if (!value) return;

    const loginBtn = document.getElementById("login-btn");
    const originalLabel = loginBtn.textContent;
    loginBtn.disabled = true;
    loginBtn.textContent = "Verificando...";
    setStatus("");

    const pre = (url) => { const r = fetch(url, { headers: { "x-admin-key": value } }); r.catch(() => {}); return r; };
    const swmPre = pre("/.netlify/functions/admin-swm");
    let ordersRes = null;
    try {
      const res = ordersRes = await fetch("/.netlify/functions/admin-orders", {
        headers: { "x-admin-key": value },
      });
      if (res.status === 401) {
        setStatus("Clave incorrecta.");
        return;
      }
      if (!res.ok) {
        setStatus("No se pudo verificar la clave. Intenta de nuevo.");
        return;
      }
    } catch (err) {
      setStatus("No se pudo conectar con el servidor.");
      return;
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = originalLabel;
    }

    adminKey = value;
    // Los pedidos que se bajaron para revisar la clave son los mismos que se muestran.
    adelantado["/.netlify/functions/admin-orders"] = Promise.resolve(ordersRes);
    adelantado["/.netlify/functions/admin-swm"] = swmPre;
    sessionStorage.setItem(KEY_STORAGE, value);
    setLoggedInUI(true);
    fetchOrders();
    loadSkuMarcaMap();
    loadCardSurchargePct();
    loadRestockRequests();
    loadPvResumen();
  }

  function resetTabs() {
    currentStatus = "";
    currentRange = "all";
    currentBucket = "";
    bucketTabsEl.querySelectorAll(".tab").forEach((b) => {
      const isDefault = b.dataset.bucket === "";
      b.classList.toggle("active", isDefault);
      b.style.background = isDefault ? "#e07a8f" : "";
      b.style.color = isDefault ? "#fff" : "";
    });
    syncTabPressed(bucketTabsEl);
    statusTabsEl.querySelectorAll(".tab").forEach((b) => {
      const isDefault = b.dataset.status === "";
      b.classList.toggle("active", isDefault);
      b.style.background = isDefault ? STATUS_TAB_COLORS[""] : "";
      b.style.color = isDefault ? "#fff" : "";
    });
    timeTabsEl.querySelectorAll(".tab").forEach((b) => {
      const isDefault = b.dataset.range === "all";
      b.classList.toggle("active", isDefault);
      b.style.background = isDefault ? "#e07a8f" : "";
      b.style.color = isDefault ? "#fff" : "";
    });
    syncTabPressed(statusTabsEl);
    syncTabPressed(timeTabsEl);
  }

  function logout() {
    adminKey = "";
    sessionStorage.removeItem(KEY_STORAGE);
    setLoggedInUI(false);
    currentView = "inicio";
    currentBucket = "";
    ordersEl.innerHTML = "";
    emptyEl.style.display = "none";
    historyEl.innerHTML = "";
    historyEmptyEl.style.display = "none";
    historyTitleEl.style.display = "none";
    filtersEl.style.display = "none";
    allOrders = [];
    knownOrders = new Map();
    filteredOrders = [];
    closeCatalogEditor();
    trashLoaded = false;
    trashOrders = [];
    filterSearchEl.value = "";
    filterCountEl.textContent = "";
    document.getElementById("add-stock-form").style.display = "none";
    document.getElementById("inventory-panel").style.display = "none";
    inventoryLoaded = false;
    inventoryProducts = [];
    document.getElementById("restock-requests-panel").style.display = "none";
    restockRequestsLoaded = false;
    document.getElementById("reviews-panel").style.display = "none";
    reviewsLoaded = false;
    document.getElementById("usa-orders-panel").style.display = "none";
    closeUsaClientForm();
    closeUsaClientDetailView();
    usaClientsLoaded = false;
    usaClients = [];
    usaOpenClientId = null;
    resetTabs();
  }

  document.getElementById("proof-viewer-close").addEventListener("click", closeProofViewer);
  document.getElementById("proof-viewer-img").addEventListener("click", (e) => {
    setProofZoom(!e.currentTarget.dataset.zoomed);
  });
  document.getElementById("proof-viewer-overlay").addEventListener("click", (e) => {
    if (e.target.id === "proof-viewer-overlay") closeProofViewer();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.getElementById("proof-viewer-overlay").style.display !== "none") {
      closeProofViewer();
    }
  });

  document.getElementById("login-btn").addEventListener("click", login);
  document.getElementById("admin-key-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") login();
  });
  initProductAutocomplete();
  document.getElementById("refresh-btn").addEventListener("click", fetchOrders);
  toolbar.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => showView(btn.dataset.view));
  });
  // Abrir/cerrar el detalle de un pedido al tocar su resumen.
  [ordersEl, historyEl].forEach((container) => {
    container.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-card-toggle]");
      if (!btn || !container.contains(btn)) return;
      const id = btn.dataset.cardToggle;
      const body = document.getElementById(`card-body-${id}`);
      if (!body) return;
      const open = body.hasAttribute("hidden");
      body.toggleAttribute("hidden", !open);
      btn.setAttribute("aria-expanded", String(open));
      if (container === ordersEl) { if (open) closedPendingCards.delete(id); else closedPendingCards.add(id); }
      else { if (open) openCards.add(id); else openCards.delete(id); }
    });
  });
  // Etiquetas visibles: en lo que ya está en la página y en lo que se pinte después.
  addVisibleLabels(document);
  new MutationObserver((muts) => {
    muts.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) addVisibleLabels(n); }));
  }).observe(document.querySelector(".wrap"), { childList: true, subtree: true });
  document.getElementById("logout-btn").addEventListener("click", logout);
  document.getElementById("mas-salir").addEventListener("click", logout);
  document.getElementById("help-btn").addEventListener("click", () => {
    const d = document.querySelector(`#${VIEWS[currentView].el} details.help`);
    if (d) d.open = !d.open;
  });

  /* 🔍 Buscador general: desde cualquier pantalla encuentra clientas, pedidos,
     compras y paquetes, productos de tu Stock y secciones del admin. */
  const buscaEl = document.getElementById("busca");
  const buscaIn = document.getElementById("busca-in");
  const buscaRes = document.getElementById("busca-res");
  function abrirBusca() {
    buscaEl.hidden = false;
    document.body.style.overflow = "hidden";
    buscaIn.value = "";
    pintarBusca();
    buscaIn.focus();
    if (!swmLoaded) loadSwm({ quiet: true }).then(pintarBusca).catch(() => {});
    if (!inventoryLoaded) loadInventory().then(pintarBusca).catch(() => {});
  }
  function cerrarBusca() { if (buscaEl.hidden) return; buscaEl.hidden = true; document.body.style.overflow = ""; }
  function pintarBusca() {
    if (buscaEl.hidden) return;
    const q = buscaIn.value.trim();
    if (q.length < 2) { buscaRes.innerHTML = `<p class="bu-pista">Escribe un nombre, teléfono, número de pedido, folio, guía o producto.</p>`; return; }
    const nq = normalizeForSearch(q), dq = q.replace(/\D/g, "");
    const fila = (attrs, foto, t, sub, der = "") => `<button type="button" class="sigue" ${attrs}>${foto}<span class="sg-t"><b>${t}</b><span>${sub}</span></span>${der}<span class="sg-f" aria-hidden="true">›</span></button>`;
    const grupo = (t, l, max, fn) => (l.length ? `<h3>${t} <span class="cnt">${l.length}</span></h3>${l.slice(0, max).map(fn).join("")}` : "");
    // Clientas: las de la tienda y las que solo tienen casillero o compras de Personal shopper.
    const gente = new Map();
    buildClients().forEach((c) => gente.set(String(c.phone || "").replace(/\D/g, "").slice(-10) || String(c.email).toLowerCase() || c.key, { nombre: c.name, tel: c.phone, email: c.email, sub: `${c.paid} pedido${c.paid === 1 ? "" : "s"}${c.city ? ` · ${c.city}` : ""}` }));
    const D = swmLoaded ? swmData : { paquetes: [], compras: [], envios: [], casilleros: {} };
    const correos = new Set([...gente.values()].map((c) => String(c.email || "").toLowerCase()).filter(Boolean));
    [...D.compras, ...D.envios, ...D.paquetes].forEach((r) => { const em = String(r.email || "").toLowerCase(); const k = String(r.phone || "").replace(/\D/g, "").slice(-10) || em; if (k && !gente.has(k) && !correos.has(em)) gente.set(k, { nombre: r.name, tel: r.phone, email: r.email, sub: (D.casilleros || {})[r.email] || "Dirección americana" }); });
    const clientas = [...gente.values()].filter((c) => normalizeForSearch(`${c.nombre || ""} ${c.email || ""} ${(D.casilleros || {})[c.email] || ""}`).includes(nq) || (dq.length >= 4 && String(c.tel || "").replace(/\D/g, "").includes(dq)));
    const pedidos = allOrders.filter((o) => matchesSearch(o, q.toLowerCase())).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const sw = [...D.compras.map((r) => ["ps", r, "Compra"]), ...D.envios.map((r) => [envioEsPs(r, swmData) ? "ps" : "swm", r, "Envío"]), ...D.paquetes.map((r) => [r.origen === "compra" ? "ps" : "swm", r, "Paquete"])].filter(([, r]) => swmMatches(r, q)).sort((a, b) => String(b[1].createdAt).localeCompare(String(a[1].createdAt)));
    const prods = inventoryProducts.filter((p) => matchesInventorySearch(p, q)).sort((a, b) => (invNum(b.piezas) > 0) - (invNum(a.piezas) > 0));
    const secc = Object.entries(VIEWS).filter(([k, v]) => !["usa", "mas"].includes(k) && normalizeForSearch(v.title).includes(nq));
    const etapa = (o) => (o.status === "paid" ? (BUCKETS[orderBucket(o)] || "Pagado") : (STATUS_LABELS[o.status] || o.status));
    buscaRes.innerHTML = (grupo("Clientas", clientas, 5, (c) => fila(perfilAttrs({ email: c.email, tel: c.tel, nombre: c.nombre }), avatarHTML(c.nombre || c.email), escapeHtml(c.nombre || c.email || "(sin nombre)"), escapeHtml([c.tel, c.sub].filter(Boolean).join(" · "))))
      + grupo("Pedidos", pedidos, 6, (o) => fila(`data-global-go="${pedidoTipo(o) === "corea" ? "corea" : "pedidos"}" data-global-q="#${orderNumber(o)}"`, miniHTML(itemImagen((o.items || [])[0] || {})), escapeHtml(o.cuentaNombre || (o.customer || {}).name || "(sin nombre)"), `#${orderNumber(o)} · ${escapeHtml(formatFecha(o.createdAt).replace(/,.*$/, ""))} · ${etapa(o)}`, `<span class="sg-d">${precioLimpio(o.grandTotal)}</span>`))
      + grupo("Compras y paquetes", sw, 6, ([go, r, t]) => fila(`data-global-go="${go}" data-global-q="${escapeHtml(r.folio || "")}"`, avatarHTML(r.name || r.email), escapeHtml(r.name || r.email || "Sin dueña"), `${t} ${escapeHtml(r.folio || "")}${r.tienda ? ` · ${escapeHtml(r.tienda)}` : ""} · ${escapeHtml(formatFecha(r.createdAt).replace(/,.*$/, ""))}`))
      + grupo("Tu Stock", prods, 6, (p) => { const v = INV_VARIANT_RE.exec(p.nombre || ""); return fila(`data-busca-sku="${escapeHtml(p.sku)}"`, miniHTML(p.imagen), escapeHtml(v ? v[2].replace(/^#/, "") : sinMarca(p.nombre, p.marca)), escapeHtml([v ? sinMarca(v[1], p.marca) : "", p.marca].filter(Boolean).join(" · ")), `<span class="sg-d${invNum(p.piezas) <= 0 ? " tarde" : ""}">${invNum(p.piezas) > 0 ? `${invNum(p.piezas)} pz` : "Agotado"}</span>`); })
      + grupo("Ir a", secc, 4, ([k, v]) => fila(`data-goto-vista="${k}"`, `<span class="mini">${v.title.split(" ")[0]}</span>`, escapeHtml(v.title.replace(/^[^\p{L}]+/u, "")), "Abrir sección")))
      || `<p class="bu-pista">No encontré nada con “${escapeHtml(q)}”.</p>`;
  }
  document.getElementById("find-btn").addEventListener("click", abrirBusca);
  document.getElementById("busca-x").addEventListener("click", cerrarBusca);
  buscaEl.addEventListener("click", (e) => {
    if (e.target === buscaEl) return cerrarBusca();
    const sku = e.target.closest("[data-busca-sku]"), vista = e.target.closest("[data-goto-vista]");
    if (sku) {
      const p = inventoryProducts.find((x) => x.sku === sku.dataset.buscaSku);
      showView("inventario");
      if (p) { inventorySearchTerm = p.sku; document.getElementById("inventory-search").value = p.sku; renderInventoryList(); }
      window.scrollTo(0, 0);
    } else if (vista) { showView(vista.dataset.gotoVista); window.scrollTo(0, 0); }
    // Los demás resultados los abre el manejador general; aquí solo se cierra el buscador.
    if (e.target.closest(".sigue")) setTimeout(cerrarBusca, 0);
  });
  let buscaT = null;
  buscaIn.addEventListener("input", () => { clearTimeout(buscaT); buscaT = setTimeout(pintarBusca, 120); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cerrarBusca();
    // Atajo de computadora: "/" abre el buscador (si no estás escribiendo).
    else if (e.key === "/" && adminKey && buscaEl.hidden && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")) { e.preventDefault(); abrirBusca(); }
  });
  document.getElementById("export-btn").addEventListener("click", exportCSV);
  document.getElementById("add-stock-toggle").addEventListener("click", toggleAddStockForm);
  document.getElementById("stock-add-submit").addEventListener("click", submitAddStockProduct);
  document.getElementById("stock-multi-tono-toggle").addEventListener("change", toggleMultiTono);
  document.getElementById("stock-precio").addEventListener("input", autoFillPrecioTarjeta);
  document.getElementById("stock-precio-tarjeta").addEventListener("input", () => { tarjetaManuallyEdited = true; });
  document.getElementById("stock-tono-add-row").addEventListener("click", addTonoRow);
  document.getElementById("inventory-search").addEventListener("input", (e) => {
    inventorySearchTerm = e.target.value;
    renderInventoryList();
  });
  document.getElementById("usa-client-new-toggle").addEventListener("click", openUsaClientForm);
  document.getElementById("usa-client-cancel").addEventListener("click", closeUsaClientForm);
  document.getElementById("usa-client-submit").addEventListener("click", submitUsaClientForm);
  document.getElementById("usa-client-search").addEventListener("input", (e) => {
    usaClientSearchTerm = e.target.value;
    renderUsaClientsList();
  });
  document.getElementById("usa-client-back").addEventListener("click", closeUsaClientDetailView);
  document.getElementById("usa-client-edit-cancel").addEventListener("click", closeUsaClientMetaForm);
  document.getElementById("usa-client-edit-submit").addEventListener("click", submitUsaClientMetaForm);
  document.getElementById("usa-pedido-new-toggle").addEventListener("click", () => openUsaPedidoForm(null));
  document.getElementById("usa-pedido-cancel").addEventListener("click", closeUsaPedidoForm);
  document.getElementById("usa-pedido-submit").addEventListener("click", submitUsaPedidoForm);
  document.getElementById("usa-pedidos-status-tabs").querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      usaPedidoStatusFilter = btn.dataset.usaStatus;
      document.getElementById("usa-pedidos-status-tabs").querySelectorAll(".tab").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      syncTabPressed(document.getElementById("usa-pedidos-status-tabs"));
      renderUsaPedidosList();
    });
  });
  filterSearchEl.addEventListener("input", applyFilters);
  bucketTabsEl.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.bucket === "por_enviar") { showView("pm"); return; }
      if (btn.dataset.bucket === "guia_lista") { pmFiltro = "guia"; showView("pm"); return; }
      currentBucket = btn.dataset.bucket;
      syncFilterTabs();
      applyFilters();
    });
  });
  wireStageControls(ordersEl);
  wireStageControls(historyEl);
  // Accesos rápidos de Inicio: abren la pantalla con el formulario listo.
  document.getElementById("home-accesos").addEventListener("click", (e) => {
    const b = e.target.closest("[data-acceso]");
    if (!b) return;
    const [vista, boton, abierto] = {
      stock: ["inventario", "#add-stock-toggle", () => document.getElementById("add-stock-form").style.display !== "none"],
      factura: ["ps", '[data-swm-nc-toggle][data-ps-tipo="tienda"]', () => swmNuevaCompraOpen && psNuevaTipo === "tienda"],
      cotizar: ["ps", '[data-swm-nc-toggle][data-ps-tipo="linea"]', () => swmNuevaCompraOpen && psNuevaTipo === "linea"],
      paquete: ["swm", "[data-swm-sinreg-toggle]", () => swmSinRegistroOpen],
    }[b.dataset.acceso];
    showView(vista);
    window.scrollTo(0, 0);
    let vueltas = 0;
    const t = setInterval(() => {
      const el = document.querySelector(boton);
      if (el && el.offsetParent) { clearInterval(t); if (!abierto()) el.click(); }
      else if (++vueltas > 40 || currentView !== vista) clearInterval(t);
    }, 150);
  });
  document.getElementById("home-todo").addEventListener("click", (e) => {
    const c = e.target.closest("[data-home-go]");
    if (!c) return;
    const go = c.dataset.homeGo;
    if (go === "abw") showView("compras");
    else if (go === "ps-revisar") { psTab = "revisar"; swmSearch = ""; showView("ps"); }
    else if (go === "comprobantes") abrirComprobantes();
    else if (go === "restock" || go === "swm" || go === "ps" || go === "pm" || go === "preventa") showView(go);
    else goToOrders(go);
  });
  document.getElementById("abw-filtro").addEventListener("click", (e) => {
    const b = e.target.closest("[data-abw-filtro]");
    if (!b) return;
    abwFiltro = b.dataset.abwFiltro;
    renderAbw();
  });
  document.getElementById("abw-orders").addEventListener("change", (e) => {
    const cb = e.target.closest("[data-abw-order]");
    if (!cb) return;
    if (cb.checked) abwExcluded.delete(cb.dataset.abwOrder); else abwExcluded.add(cb.dataset.abwOrder);
    renderAbw();
  });
  document.getElementById("abw-copy-list").addEventListener("click", (e) => copyText(abwListText(), e.currentTarget));
  document.getElementById("abw-copy-prompt").addEventListener("click", (e) => copyText(abwPromptText(), e.currentTarget));
  document.getElementById("abw-mark-done").addEventListener("click", async (e) => {
    const ids = abwOrders().filter((o) => !abwExcluded.has(o.id)).map((o) => o.id);
    if (!ids.length) return;
    if (!window.confirm(`¿Marcar ${ids.length} pedido${ids.length === 1 ? "" : "s"} como pedidos a ABW?`)) return;
    const btn = e.currentTarget;
    btn.disabled = true;
    const num = document.getElementById("abw-order-number").value.trim();
    const ok = await updateStage(ids, "pedido_abw", num || undefined);
    btn.disabled = false;
    if (ok) {
      document.getElementById("abw-order-number").value = "";
      renderAbw();
    }
  });

  ["more-view", "inventory-panel"].forEach((id) => document.getElementById(id).addEventListener("click", (e) => {
    const b = e.target.closest("[data-goto]");
    if (b) showView(b.dataset.goto);
  }));
  document.getElementById("notify-toggle").addEventListener("click", toggleNotify);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && unseenCount) {
      unseenCount = 0;
      document.title = baseTitle;
    }
    if (!document.hidden && adminKey) pollOrders();
  });
  document.getElementById("clients-search").addEventListener("input", renderClients);
  document.getElementById("clients-sort").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sort]");
    if (!b) return;
    clientsSort = b.dataset.sort;
    e.currentTarget.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === b));
    syncTabPressed(e.currentTarget);
    renderClients();
  });
  document.getElementById("clients-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-client-orders]");
    if (!b) return;
    goToOrders("");
    filterSearchEl.value = b.dataset.clientOrders;
    applyFilters();
  });
  document.getElementById("catalog-search").addEventListener("input", renderCatalogList);
  document.getElementById("catalog-filter").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cf]");
    if (!b) return;
    catalogFilter = b.dataset.cf;
    e.currentTarget.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === b));
    syncTabPressed(e.currentTarget);
    renderCatalogList();
  });
  document.getElementById("catalog-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat-sku]");
    if (b) openCatalogEditor(b.dataset.catSku);
  });
  const catalogEditorEl = document.getElementById("catalog-editor");
  catalogEditorEl.addEventListener("click", (e) => {
    if (e.target === catalogEditorEl || e.target.closest("[data-cat-close]")) { closeCatalogEditor(); return; }
    const d = e.target.closest("[data-disp]");
    if (d) {
      const sw = document.getElementById("cat-disp");
      sw.dataset.value = d.dataset.disp;
      sw.querySelectorAll("button").forEach((x) => { x.className = x === d ? ({ SI: "on-si", PREORDEN: "on-pre" }[d.dataset.disp] || "on-no") : ""; });
      return;
    }
    if (e.target.closest("#cat-save")) saveCatalogEditor();
  });
  catalogEditorEl.addEventListener("input", (e) => {
    if (e.target.matches('[data-cat-field="Precio USD"]')) updateCatalogEstimate();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && catalogEditing) closeCatalogEditor();
  });
  document.getElementById("settings-save").addEventListener("click", saveSettings);
  document.getElementById("trash-list").addEventListener("click", (e) => {
    const r = e.target.closest("[data-trash-restore]");
    if (r) { restoreFromTrash(r.dataset.trashRestore); return; }
    const p = e.target.closest("[data-trash-purge]");
    if (p) purgeFromTrash(p.dataset.trashPurge);
  });

  statusTabsEl.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentStatus = btn.dataset.status;
      statusTabsEl.querySelectorAll(".tab").forEach((b) => {
        b.classList.remove("active");
        b.style.background = "";
        b.style.color = "";
      });
      btn.classList.add("active");
      btn.style.background = STATUS_TAB_COLORS[btn.dataset.status] || "#e07a8f";
      btn.style.color = "#fff";
      syncTabPressed(statusTabsEl);
      applyFilters();
    });
  });

  timeTabsEl.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentRange = btn.dataset.range;
      timeTabsEl.querySelectorAll(".tab").forEach((b) => {
        b.classList.remove("active");
        b.style.background = "";
        b.style.color = "";
      });
      btn.classList.add("active");
      btn.style.background = "#e07a8f";
      btn.style.color = "#fff";
      syncTabPressed(timeTabsEl);
      applyFilters();
    });
  });

  /* Clave de solo lectura para Muse (OPS_READ_KEY): se genera aquí, en el
     celular de Mae, para que nunca pase por el chat. */
  document.getElementById("ops-key-gen").addEventListener("click", () => {
    const bytes = new Uint8Array(30);
    crypto.getRandomValues(bytes);
    const clave = "ops_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    document.getElementById("ops-key-val").value = clave;
    document.getElementById("ops-key-box").style.display = "block";
  });
  document.getElementById("ops-key-copy").addEventListener("click", async () => {
    const el = document.getElementById("ops-key-val");
    try { await navigator.clipboard.writeText(el.value); showToast("Clave copiada 📋"); }
    catch (e) { el.select(); document.execCommand("copy"); showToast("Clave copiada 📋"); }
  });

  /* Actualizar el admin sin cerrar la app: botón 🔄 o jalar hacia abajo
     estando hasta arriba. Recarga la página y regresa a la misma sección. */
  const VISTA_KEY = "alpacca_admin_vista";
  function refrescarAdmin() {
    try { sessionStorage.setItem(VISTA_KEY, currentView); } catch (e) {}
    window.location.reload();
  }
  document.getElementById("app-refresh-btn").addEventListener("click", refrescarAdmin);
  (() => {
    const ptr = document.getElementById("ptr");
    let y0 = null; let listo = false;
    document.addEventListener("touchstart", (e) => {
      y0 = (window.scrollY <= 0 && adminKey && e.touches.length === 1) ? e.touches[0].clientY : null; listo = false;
    }, { passive: true });
    document.addEventListener("touchmove", (e) => {
      if (y0 === null) return;
      if (window.scrollY > 0) { y0 = null; ptr.classList.remove("show"); return; }
      listo = e.touches[0].clientY - y0 > 110;
      ptr.classList.toggle("show", listo);
    }, { passive: true });
    document.addEventListener("touchend", () => {
      if (y0 !== null && listo) { ptr.textContent = "🔄 Actualizando…"; refrescarAdmin(); }
      y0 = null; listo = false; if (ptr.textContent.indexOf("Actualizando") < 0) ptr.classList.remove("show");
    });
  
  /* ---- Rediseño paso 3: contadores en circulito y "Más filtros" ---- */
  (function () {
    const decorar = (box) => {
      box.querySelectorAll("button").forEach((b) => {
        if (b.querySelector(".cnt")) return;
        const m = /^([\s\S]*?)\s*\((\d+)\)\s*$/.exec(b.textContent.replace(/^[^\p{L}]+/u, ""));
        if (!m) return;
        b.innerHTML = `${escapeHtml(m[1])}<span class="cnt">${m[2]}</span>`;
      });
    };
    document.querySelectorAll("#status-tabs .tab, #bucket-tabs .tab").forEach((b) => { b.textContent = b.textContent.replace(/^[^\p{L}]+/u, ""); });
    const sw = document.getElementById("swm-filters");
    if (sw) {
      // Las pastillas van juntas en una fila que se desliza; el buscador, el
      // orden y los botones quedan debajo, siempre a la vista.
      const acomodar = () => {
        decorar(sw);
        const sueltas = [...sw.children].filter((b) => b.matches("button[data-pm-filtro], button[data-swm-tab], button[data-ps-tab]"));
        if (sueltas.length) {
          const fila = document.createElement("div");
          fila.className = "pills";
          sw.insertBefore(fila, sueltas[0]);
          sueltas.forEach((b) => fila.appendChild(b));
          const on = fila.querySelector(".on");
          if (on) fila.scrollLeft = Math.max(0, on.offsetLeft - fila.offsetLeft - 40);
        }
      };
      new MutationObserver(acomodar).observe(sw, { childList: true });
      // Etapas de Personal shopper: la elegida siempre a la vista.
      const lista = document.getElementById("swm-list");
      new MutationObserver(() => {
        const on = lista.querySelector(".pills > .on");
        if (on) on.parentElement.scrollLeft = Math.max(0, on.offsetLeft - on.parentElement.offsetLeft - 40);
      }).observe(lista, { childList: true });
      acomodar();
    }
    const f = document.getElementById("filters");
    const tg = document.getElementById("filters-toggle");
    if (f && tg) {
      const activos = () => {
        const t = f.querySelector("#time-tabs .tab.active"), b = f.querySelector("#bucket-tabs .tab.active"), o = document.getElementById("order-sort");
        return (t && t.dataset.range !== "all") || (b && b.dataset.bucket !== "") || (o && o.value !== "reciente");
      };
      const pintar = () => {
        const open = f.classList.contains("open");
        tg.setAttribute("aria-expanded", String(open));
        tg.innerHTML = `${open ? "▴ Menos filtros" : "⚙️ Más filtros"}${!open && activos() ? '<span class="dot"></span>' : ""}`;
      };
      tg.addEventListener("click", () => { f.classList.toggle("open"); pintar(); });
      f.addEventListener("click", () => setTimeout(pintar, 0));
      pintar();
    }
  })();
})();

  const savedKey = sessionStorage.getItem(KEY_STORAGE);
  // Mientras escribes tu clave se "despierta" al servidor (sin clave responde
  // vacío): lo más tardado de la primera carga es que arranque.
  if (!savedKey) ["admin-orders", "admin-swm", "admin-list-stock"].forEach((f) => fetch(`/.netlify/functions/${f}`).catch(() => {}));
  if (savedKey) {
    adminKey = savedKey;
    setLoggedInUI(true);
    try { const v = sessionStorage.getItem(VISTA_KEY); sessionStorage.removeItem(VISTA_KEY); if (v && v !== "inicio" && VIEWS[v]) showView(v); } catch (e) {}
    fetchOrders();
    loadSkuMarcaMap();
    loadCardSurchargePct();
    loadRestockRequests();
    loadPvResumen();
  }
