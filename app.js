"use strict";

/* ======================================================================
   CONFIG — edita estos valores con los datos de tu negocio
   ====================================================================== */
const CONFIG = {
  // Pon en "false" para quitar el botón "MXN $ / USD $" de la barra de
  // arriba -- los precios se muestran siempre en pesos (que es como se
  // cobra de verdad) sin que el cliente pueda cambiar a dólares de
  // referencia. Vuelve a ponerlo en "true" para reactivarlo.
  CURRENCY_TOGGLE_ENABLED: false,

  // Google Sheets: Archivo > Compartir > Publicar en la Web > elige la
  // hoja > formato "Valores separados por comas (.csv)" > Publicar.
  // Pega aquí el link que te da Google.
  // Versión ligera del mismo catálogo (ver netlify/functions/catalog-light.js).
  CATALOG_LIGHT_URL: "/catalogo.csv",
  GOOGLE_SHEET_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=114583060&single=true&output=csv",

  // Opcional: URL CSV publicada de una pestaña "Config" con dos columnas
  // (Clave | Valor) para el tipo de cambio USD→MXN y tu comisión. Ver
  // README para el formato exacto.
  SHIPPING_CONFIG_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=442348645&single=true&output=csv",

  // Opcional: URL CSV publicada de una pestaña con la tabla de tarifas de
  // envío Corea → EE.UU. por peso (columnas: Peso Total de la Unidad |
  // Costo (USD), más una fila "Cada 1 kg adicional" al final). Ver README.
  // Si se deja el placeholder, el envío Corea-EE.UU. no aparece.
  SHIPPING_KOREA_RATES_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=680436823&single=true&output=csv",

  // Opcional: URL CSV publicada de una pestaña con la tabla de envío
  // nacional (Estafeta Terrestre) por zona de código postal y peso
  // (columnas: Estado | CP Destino | Peso (kg) | Costo Estafeta
  // Terrestre (MXN)). Ver README. Si se deja el placeholder, el envío
  // nacional simplemente no aparece en la cotización.
  SHIPPING_NACIONAL_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=291380963&single=true&output=csv",

  // Opcional: URL CSV publicada de una pestaña "Stock" con los productos
  // que tienes listos para entrega inmediata (columnas: SKU | Piezas
  // Disponibles | Precio MXN). El SKU debe coincidir exactamente con la
  // columna SKU de tu catálogo principal. El precio de esta pestaña
  // reemplaza al precio normal del producto (para que puedas fijar tu
  // propio precio de venta inmediata), y a esos productos no se les
  // cobra el envío Corea→México (ya están en México), solo el nacional.
  // Si un SKU también existe en tu catálogo principal, se crea una
  // TARJETA APARTE para la entrega inmediata -- el producto normal se
  // sigue mostrando igual (encargado desde Corea) en Best Seller, marcas,
  // categorías, búsqueda y el catálogo completo; la versión en stock solo
  // aparece en la sección "✅ En stock". Si se deja el placeholder, no
  // aparece esa sección.
  STOCK_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=2144351337&single=true&output=csv",

  // Número de WhatsApp con código de país, solo dígitos, sin "+" ni espacios.
  // Ejemplo México: 5215512345678 (52 + 1 + 10 dígitos)
  WHATSAPP_NUMBER: "5216571920559",

  BUSINESS_NAME: "Mae",

  // Mensaje de la barra superior.
  SHIPPING_MESSAGE: "📦 Stock en México sin mínimo de compra ✨",
  // Mensajes que van rotando en la barra superior (cada pocos segundos).
  // Con "href", el mensaje se puede tocar (se abre en otra pestaña).
  TOP_BAR_MESSAGES: [
    { text: "📦 Stock en México sin mínimo de compra ✨" },
    { text: "💬 Únete a nuestro grupo de WhatsApp 👉", href: "https://chat.whatsapp.com/Jx4rYqxZvES93A4y4zvfXu" },
  ],

  // Pedido mínimo para poder enviar la cotización, en pesos mexicanos (monto fijo).
  MIN_ORDER_MXN: 6000,

  // El precio para pagar con tarjeta (Mercado Pago) se lee directo de la
  // columna opcional "Precio Tarjeta" de tu Google Sheet (ver README
  // sección 4) -- son dos precios fijos y ya anunciados de antemano, en
  // vez de un cargo que el sitio calcule y le sume al cliente en el
  // momento de pagar. Si no agregas esa columna, se cobra igual que por
  // transferencia.

  // Íconos de redes sociales en la barra superior. Pon "" en href para ocultar uno.
  SOCIAL_LINKS: [
    { name: "Instagram", href: "https://www.instagram.com/alpaccamx", icon: "instagram" },
    { name: "TikTok", href: "https://www.tiktok.com/@alpaccamx", icon: "tiktok" },
    { name: "Facebook", href: "https://www.facebook.com/alpacca.alpacca.2025", icon: "facebook" },
  ],

  // Slides del banner principal (tarjetas verticales, como StyleKorean).
  // "imageCard" es la imagen vertical 4:5 de 972 × 1215 px. Agrega o quita
  // objetos para más o menos tarjetas.
  // Cada banner lleva a sus productos (ctaHref). Las imágenes de los que
  // se quitaron siguen en assets/hero por si quieres regresarlos.
  HERO_SLIDES: [
    {
      imageCard: "assets/hero/hero-grupo-whatsapp-card.webp",
      imageAlt: "Únete al grupo de WhatsApp de Alpacca: preventas, ofertas y novedades primero.",
      ctaHref: "https://chat.whatsapp.com/Jx4rYqxZvES93A4y4zvfXu",
    },
    {
      imageCard: "assets/hero/hero-kit-emprende-card.webp",
      imageAlt: "Kit Emprende: arma tu negocio de belleza -- skincare y maquillaje coreano para surtir tu negocio, 3 presupuestos desde $6,000.",
      ctaHref: "?ver=kits",
    },
    {
      imageCard: "assets/hero/hero-anua-100-serum-card.webp",
      imageAlt: "Anua 100+ PDRN: el sérum No.1 de Corea -- rutina con sérum, crema y discos iluminadores para una piel más firme e hidratada.",
      ctaHref: "?q=anua+pdrn",
    },
    {
      imageCard: "assets/hero/hero-medicube-card.webp",
      imageAlt: "Medicube -- Trata. Cuida. Transforma. Limpiador en gel PDRN, sérum TXA Niacinamide 15 y sérum Deep Vita C.",
      ctaHref: "?marca=Medicube",
    },
    {
      imageCard: "assets/hero/hero-anua-txa-card.webp",
      imageAlt: "Anua TXA: kit para una piel más luminosa y radiante -- mascarilla, sérum, tónico y almohadillas.",
      ctaHref: "?q=anua+txa",
    },
    {
      imageCard: "assets/hero/hero-nida-skincare-card.webp",
      imageAlt: "El mejor skincare coreano: cremas, sérums y contorno de ojos NIDA.",
      ctaHref: "?marca=NIDA",
    },
    {
      imageCard: "assets/hero/hero-cuida-tu-piel-card.webp",
      imageAlt: "Cuida tu piel en cualquier momento y lugar: base Clio, sérum y crema solar Goodal, labial Ink Velvet.",
      ctaHref: "?marca=CLIO",
    },
    {
      imageCard: "assets/hero/hero-girl-dinner-card.webp",
      imageAlt: "Girl Dinner: contorno de ojos Dr.Melaxin, sérum Medicube EGF Peptide y mist Anua servidos en un plato de corazón.",
      ctaHref: "?marca=Dr.Melaxin",
    },
    {
      imageCard: "assets/hero/hero-regalo-labios-card.webp",
      imageAlt: "Un regalo para ti, para consentirte: tinta Rom&nd Glasting Color, esencia de labios Torriden Solid In y tinta Amuse.",
      ctaHref: "?marca=rom%26nd",
    },
    {
      imageCard: "assets/hero/hero-medicube-toner-card.webp",
      imageAlt: "Elige tu tónico Medicube: luminosidad, calma o ilumina. ¿Cuál es para ti?",
      ctaHref: "?q=medicube+toner",
    },
    {
      imageCard: "assets/hero/hero-pdrn-card.webp",
      imageAlt: "PDRN: estimula la regeneración celular, repara la piel y mejora la elasticidad -- crema, sérum, mascarilla y esencia.",
      ctaHref: "?q=pdrn",
    },
    {
      imageCard: "assets/hero/hero-torriden-cellmazing-card.webp",
      imageAlt: "Torriden Cellmazing: rutina reafirmante con crema, contorno de ojos, ampolleta y mascarilla de gel.",
      ctaHref: "?q=torriden+cellmazing",
    },
  ],


  // Emojis para las etiquetas de la columna opcional "TipoPiel" del Sheet.
  // Si una etiqueta no aparece aquí, se usa el emoji por defecto.
  SKIN_TYPE_EMOJI: {
    Grasa: "✨", Seca: "💧", Mixta: "🌗", Sensible: "🌸", Normal: "🙂",
  },
  SKIN_TYPE_DEFAULT_EMOJI: "🏷️",

  // Quiz de piel (ver renderSkinTypeSection). Cada pregunta guarda su
  // respuesta en "key": "tipo" suma puntos a un tipo de piel (Seca, Normal,
  // Grasa, Mixta -- deben coincidir con la columna "TipoPiel"), "sensible"
  // es sí/no, "concerns" deja elegir hasta "max" (claves de SKIN_CONCERNS)
  // y "uso" separa pieza individual/stock (para mí) de cajas (revender).
  SKIN_QUIZ: [
    {
      key: "tipo",
      question: "Lávate la cara y no te pongas nada. Una hora después, ¿cómo la sientes?",
      options: [
        { icon: "🏜️", label: "Tirante o áspera, como que le falta crema", points: { Seca: 2 } },
        { icon: "😊", label: "Cómoda, ni grasosa ni tirante", points: { Normal: 2 } },
        { icon: "🌗", label: "Con brillo en frente, nariz y mentón; mejillas normales", points: { Mixta: 2 } },
        { icon: "✨", label: "Con brillo en toda la cara", points: { Grasa: 2 } },
      ],
    },
    {
      key: "tipo",
      question: "A media tarde, ¿cómo está tu cara?",
      options: [
        { icon: "🍂", label: "Sin brillo, y a veces con resequedad o pellejitos", points: { Seca: 1 } },
        { icon: "🙂", label: "Casi igual que en la mañana", points: { Normal: 1 } },
        { icon: "💡", label: "Brilla la zona T (frente, nariz y mentón)", points: { Mixta: 1 } },
        { icon: "💦", label: "Brilla toda, el maquillaje se me corre", points: { Grasa: 1 } },
      ],
    },
    {
      key: "sensible",
      question: "¿Tu piel se pone roja, arde o pica con productos nuevos, el sol o el clima?",
      options: [
        { icon: "🔥", label: "Sí, seguido", value: true },
        { icon: "🌤️", label: "A veces, con algunos productos", value: true },
        { icon: "🌿", label: "Casi nunca", value: false },
      ],
    },
    {
      key: "concerns",
      question: "¿Qué te gustaría mejorar?",
      max: 2,
      options: [
        { icon: "🔴", label: "Acné y granitos", value: "acne" },
        { icon: "✨", label: "Manchas y tono disparejo", value: "manchas" },
        { icon: "🔍", label: "Poros y brillo", value: "poros" },
        { icon: "🌿", label: "Líneas y firmeza", value: "madura" },
        { icon: "💧", label: "Resequedad y falta de luz", value: "hidratacion" },
        { icon: "🙂", label: "Nada en especial", value: "" },
      ],
    },
    {
      key: "uso",
      question: "¿Para qué es tu compra?",
      options: [
        { icon: "💗", label: "Para mí: piezas sueltas", value: "mi" },
        { icon: "📦", label: "Para revender: cajas con precio por pieza", value: "revender" },
      ],
    },
  ],

  // Pasos de la rutina que arma el quiz. Un producto entra a un paso si
  // su nombre (en minúsculas y sin acentos) cumple "match" y no cumple
  // "skip"; se revisan en este orden y se queda en el primero que cumpla
  // (un "sun cream" es protector antes que crema; un "cleansing oil" es
  // aceite antes que limpiador). "orden" es como se le muestra la rutina
  // y "extra" son pasos que no son diarios (se numeran con +).
  SKIN_ROUTINE: [
    { key: "sol", orden: 7, label: "Protector solar", emoji: "☀️", when: "Solo de día, al final", match: /\bsun\b|sunscreen|sun (cream|stick|milk|serum|essence|gel|block|fluid|lotion)|\bspf\b|protector solar|uv /, skip: /after sun|body|hair|colores|cushion|glow veil/ },
    { key: "aceite", orden: 1, label: "Aceite limpiador", emoji: "🫒", when: "De noche, antes del limpiador: quita bloqueador y maquillaje", match: /cleansing (oil|balm|butter|sherbet)|oil cleans|balm cleans|aceite limpiador|balsamo limpiador/, skip: /body|hair|lip|eye|foam/ },
    { key: "ojos", orden: 5, label: "Contorno de ojos", emoji: "👁️", when: "Con toquecitos del dedo anular, antes de la crema", match: /eye (cream|serum|essence|gel|balm|stick|concentrate|ampoule|contour)|under eye|contorno de ojos|eye(-| )?care/, skip: /liner|shadow|brow|mascara|lash|remover|makeup|palette|glitter|pencil|primer|concealer|lip ?(&|and) ?eye|patch|mask/ },
    { key: "mascarilla", orden: 8, extra: true, label: "Mascarilla", emoji: "🎭", when: "1 o 2 veces por semana, después del tónico", match: /\bmask\b|mascarilla|sleeping pack|wash off pack|clay pack|peeling/, skip: /body|hair|lip|eye|foot|hand|nose|cleans|patch/ },
    { key: "limpiador", orden: 2, label: "Limpiador", emoji: "🫧", when: "Mañana y noche", match: /cleans|cleanser|foam|face wash|facial wash|limpiador|micellar|cleansing/, skip: /body|hair|hand|lip|eye|mascara|brush|puff|pad/ },
    { key: "tonico", orden: 3, label: "Tónico", emoji: "💦", when: "Después de limpiar", match: /toner|tonico|skin softener|refresher/, skip: /body|hair|cleans|cotton/ },
    { key: "serum", orden: 4, label: "Sérum", emoji: "💧", when: "Unas gotas antes de la crema", match: /serum|ampoule|ampolla|essence|esencia|booster|concentrate|\bshot\b/, skip: /body|hair|eye|lip|toner|cleans|mask|pad|patch|sheet|cream|spot|\bpack\b|age-r|device|\bcase\b|scalp|muestra|sample/ },
    { key: "crema", orden: 6, label: "Crema", emoji: "🧴", when: "Para sellar la hidratación", match: /cream|crema|moisturi[sz]|gel cream|emulsion|lotion|soothing gel/, skip: /body|hand|foot|hair|lip|eye|sun|cleans|bb |cc |cushion|mask|pad|patch|spot/ },
  ],

  // Frases cortas del resultado del quiz, por tipo de piel y preocupación.
  SKIN_TIPS: {
    Seca: "Tu piel produce poca grasa: busca texturas cremosas y no te saltes la crema ni de día.",
    Normal: "Tu piel está en equilibrio: una rutina sencilla e hidratante es suficiente para mantenerla así.",
    Mixta: "Tienes grasa en la zona T y mejillas más secas: usa texturas ligeras y en gel que hidraten sin engrasar.",
    Grasa: "Tu piel produce mucha grasa: limpia bien sin resecar y usa cremas ligeras; saltarte la crema hace que produzca más grasa.",
    sensible: "Como es sensible, elige ingredientes calmantes (centella, cica, aloe) y prueba cada producto nuevo en una zona chica primero.",
    acne: "Para el acné ayudan el ácido salicílico (BHA), el árbol de té y la centella; no exprimas los granitos.",
    manchas: "Para manchas: vitamina C o niacinamida y, sobre todo, protector solar todos los días.",
    poros: "Para poros y brillo: limpieza doble en la noche y niacinamida o BHA.",
    madura: "Para líneas y firmeza: péptidos, colágeno o retinol (de noche) y protector solar diario.",
    hidratacion: "Para resequedad y piel apagada: ácido hialurónico, ceramidas y mucina de caracol.",
  },

  // Tiles de "preocupación de piel" (acceso rápido, aparte del quiz de
  // arriba). Cada una hace match contra la columna "TipoPiel" de tu
  // Sheet buscando cualquiera de sus "keywords" como texto dentro de la
  // etiqueta (sin importar mayúsculas/acentos) -- así aprovechan las
  // etiquetas más descriptivas que ya tienes ahí (ej. "Piel con acné",
  // "Piel opaca / con manchas", "Piel madura"), no solo el tipo base
  // (Grasa/Seca/Mixta/Sensible/Normal). Si un producto no tiene ninguna
  // etiqueta así de específica, simplemente no aparece en ninguna.
  SKIN_CONCERNS: [
    { key: "acne", label: "Acné", emoji: "🔴", keywords: ["acne"] },
    { key: "manchas", label: "Manchas y opacidad", emoji: "✨", keywords: ["opaca", "mancha"] },
    { key: "madura", label: "Piel madura", emoji: "🌿", keywords: ["madura", "linea de expresion", "antienvejec"] },
    { key: "poros", label: "Poros dilatados", emoji: "🔍", keywords: ["poro"] },
    { key: "hidratacion", label: "Hidratación profunda", emoji: "💧", keywords: ["deshidratada"] },
  ],

  // Oferta por tiempo limitado -- banner oscuro con cuenta regresiva y
  // una fila de productos en oferta, arriba de "Best Seller". Se oculta
  // sola si "enabled" es false, si ya pasó "endsAt", o si ninguno de los
  // "productIds" existe ahorita en el catálogo. "productIds" son los SKU
  // tal como vienen en tu Sheet (columna SKU). Para activar una oferta,
  // dime qué productos y hasta cuándo, y yo actualizo esto -- igual que
  // con las imágenes del carrusel.
  TIME_DEAL: {
    enabled: false,
    title: "",
    subtitle: "",
    endsAt: "", // ej. "2026-10-05T23:59:59-06:00"
    productIds: [],
  },

  // Franja promocional ancha, entre las colecciones y las marcas.
  PROMO_BANNER: {
    title: "Skincare asiático que tus clientes van a querer",
    subtitle: "Productos coreanos seleccionados para tu negocio.",
    ctaText: "Explorar catálogo",
    ctaHref: "#catalog-section",
  },

  // Marcas que se muestran primero en "Marcas en el catálogo" (en este
  // orden), antes de darle a "Y más". Deben coincidir con el nombre tal
  // cual aparece en la columna "Marca" del catálogo (sin distinguir
  // mayúsculas/minúsculas) -- si una no existe todavía en el catálogo,
  // simplemente no aparece.
  FEATURED_BRANDS: ["Anua", "Dr. Althea", "Centellian24", "Medicube", "Skin1004", "mixsoon", "Tocobo"],

  // Beneficios (franja de 4 íconos antes del footer).
  BENEFITS: [
    { icon: "truck", title: "Envíos", text: "A todo México" },
    { icon: "chat", title: "Atención por WhatsApp", text: "Resolvemos tus dudas" },
    { icon: "lock", title: "Paga como prefieras", text: "Tarjeta o transferencia con descuento" },
    { icon: "badgeCheck", title: "Catálogo verificado", text: "Disponibilidad real" },
  ],

  // ------------------------------------------------------------------
  // Cosmético Americano — colección aparte con su propio catálogo, carrito y
  // reglas de compra (precios en pesos, MOQ por color/tono, pedido mínimo
  // propio). No comparte carrito ni pedido mínimo con el resto del sitio.
  // ------------------------------------------------------------------
  AMERICANO: {
    // Pon en "false" para apagar por completo la colección (la pestaña
    // del menú deja de aparecer y la sección no se puede abrir) sin
    // borrar nada de tu Google Sheet -- en cuanto lo vuelvas a poner en
    // "true" todo tu catálogo de Cosmético Americano regresa tal cual
    // estaba.
    ENABLED: false,

    // Google Sheet publicado como CSV (mismo procedimiento que el catálogo
    // principal, ver README) con columnas: Nombre, Marca, Precio USD,
    // PrecioOriginal USD, Precio, PrecioOriginal, MOQ (mínimo de unidades
    // por color/tono), Imagen, Descripcion, Disponible, Presentacion
    // (opcional), SKU (opcional). Igual que el catálogo principal, las
    // columnas Precio/PrecioOriginal ya vienen en pesos (fórmula en el
    // Sheet que convierte Precio USD con el tipo de cambio de Config y le
    // suma SU PROPIA comisión — no la misma que la del catálogo coreano).
    SHEET_CSV_URL:
      "https://docs.google.com/spreadsheets/d/e/2PACX-1vQKHS0v5DGhx8RjW3XOcBxJL4RzNtVof_psSTBs6fZrScYofhRU5nTcEYYBS3u0V-EzMJXR2L5SZcyE/pub?gid=1986930023&single=true&output=csv",

    // Número de WhatsApp para pedidos de esta colección (puede ser el
    // mismo que CONFIG.WHATSAPP_NUMBER o uno distinto).
    WHATSAPP_NUMBER: "5216571920559",

    BUSINESS_NAME: "Mae",

    TITLE: "Cosmético Americano",
    SUBTITLE: "Envío se cotiza aparte.",

    // Pedido mínimo para poder enviar el pedido, en pesos (monto fijo,
    // igual que CONFIG.MIN_ORDER_MXN del catálogo principal). Ajústalo
    // cuando cambies el tipo de cambio o tu comisión en el Sheet.
    MIN_ORDER_MXN: 18000,
  },

};

/* ======================================================================
   Movimiento reducido -- si la clienta pidió "reducir movimiento" en su
   celular o computadora, el banner no avanza solo, los desplazamientos
   son instantáneos y los paneles aparecen sin deslizarse (ver input.css).
   ====================================================================== */
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function scrollBehavior() {
  return prefersReducedMotion.matches ? "auto" : "smooth";
}

/* ======================================================================
   Íconos SVG usados en la barra superior / contacto
   ====================================================================== */
const ICONS = {
  facebook: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-4 h-4" fill="currentColor"><path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06C2 17.08 5.66 21.23 10.44 22v-7.03H7.9v-2.91h2.54V9.85c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.91h-2.34V22C18.34 21.23 22 17.08 22 12.06z"/></svg>`,
  instagram: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>`,
  tiktok: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-4 h-4" fill="currentColor"><path d="M16.5 2h-3v13.5a2.5 2.5 0 1 1-2.5-2.5c.17 0 .34.02.5.05V9.9a5.5 5.5 0 1 0 5 5.48V8.2a7.4 7.4 0 0 0 4.5 1.5V6.7A4.5 4.5 0 0 1 16.5 2z"/></svg>`,
  whatsapp: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-4 h-4" fill="currentColor"><path d="M12.04 2c-5.5 0-9.96 4.46-9.96 9.96 0 1.76.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.5 0 9.96-4.46 9.96-9.96S17.54 2 12.04 2zm0 18.2h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.22 8.22 0 0 1-1.26-4.38c0-4.55 3.7-8.24 8.26-8.24 2.2 0 4.27.86 5.83 2.42a8.19 8.19 0 0 1 2.41 5.83c0 4.55-3.71 8.23-8.25 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.4-.12-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.71-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.15.16-.25.25-.42.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43-.14-.01-.31-.01-.48-.01-.17 0-.43.06-.66.31-.23.25-.86.85-.86 2.06 0 1.22.88 2.4 1 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.06.41 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.28z"/></svg>`,
};

/* ======================================================================
   Íconos de línea para las franjas de "beneficios" / "por qué Alpacca"
   -- mismo estilo (trazo, sin relleno) para que todos combinen entre sí,
   en vez de mezclar emojis sueltos que se ven distinto en cada equipo.
   ====================================================================== */
const BENEFIT_ICONS = {
  globe: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.5 4 5.5 4 9s-1.5 6.5-4 9c-2.5-2.5-4-5.5-4-9s1.5-6.5 4-9z"/></svg>`,
  shield: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="m9 12 2 2 4-4"/></svg>`,
  chat: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  bag: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>`,
  box: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8 12 3 3 8l9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg>`,
  truck: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h11v8H3z"/><path d="M14 10h4l3 3v2h-7z"/><circle cx="7" cy="18" r="1.5"/><circle cx="17" cy="18" r="1.5"/></svg>`,
  lock: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
  badgeCheck: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 2.4 2.4L18 4l.6 3.6L22 9l-1.6 3.4L22 15l-3.4.6L18 20l-3.6-.6L12 22l-2.4-2.6L6 20l-.6-3.6L2 15l1.6-2.6L2 9l3.4-.6L6 4l3.6.4z"/><path d="m9 12 2 2 4-4"/></svg>`,
};

/* Círculo rosa con un ícono de línea adentro -- el mismo tratamiento
   visual en toda la página para que los "beneficios"/"por qué Alpacca"
   se vean como un solo sistema, no como íconos sueltos. */
function benefitIconHTML(name, sizeClass = "w-10 h-10") {
  const svg = (BENEFIT_ICONS[name] || "").replace("<svg ", '<svg class="w-1/2 h-1/2" ');
  return `<span class="inline-flex items-center justify-center ${sizeClass} rounded-full bg-rose/10 text-rose" aria-hidden="true">${svg}</span>`;
}

/* ======================================================================
   Catálogo de ejemplo — se usa mientras no conectes tu Google Sheet,
   o si la hoja no pudo cargarse (sin conexión, URL incorrecta, etc.)
   ====================================================================== */
function placeholderImg(label, bg) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
    <rect width="100%" height="100%" fill="${bg}"/>
    <text x="50%" y="50%" font-family="sans-serif" font-size="22" fill="#3d3a42"
      text-anchor="middle" dominant-baseline="middle">${label}</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

const DEMO_PRODUCTS = [
  { id: "d1", nombre: "Espuma Limpiadora de Té Verde", categoria: "Skincare", marca: "Haruharu", precio: 320, peso: 0.18, presentacion: "Pieza individual", imagen: placeholderImg("Limpiadora", "#e9c3be"), descripcion: "Limpieza suave diaria.", disponible: true, destacado: ["Nuevo", "Best Seller"], tipoPiel: ["Normal", "Mixta"] },
  { id: "d1b", nombre: "Espuma Limpiadora de Té Verde", categoria: "Skincare", marca: "Haruharu", precio: 3450, peso: 2.2, presentacion: "Caja con 12 piezas", imagen: placeholderImg("Limpiadora", "#e9c3be"), descripcion: "Limpieza suave diaria.", disponible: true, destacado: [], tipoPiel: ["Normal", "Mixta"] },
  { id: "d2", nombre: "Sérum de Niacinamida 10%", categoria: "Skincare", marca: "Round Lab", precio: 450, peso: 0.09, presentacion: "Pieza individual", imagen: placeholderImg("Sérum", "#f3d9d0"), descripcion: "Ilumina y empareja el tono.", disponible: true, destacado: ["Nuevo", "Best Seller"], tipoPiel: ["Grasa", "Mixta"] },
  { id: "d3", nombre: "Crema Hidratante Cica", categoria: "Skincare", marca: "Dr.Althea", precio: 520, peso: 0.15, imagen: placeholderImg("Crema", "#e9c3be"), descripcion: "Calma e hidrata piel sensible.", disponible: true, destacado: ["Best Seller"], tipoPiel: ["Sensible", "Seca"] },
  { id: "d4", nombre: "Protector Solar SPF50 PA++++", categoria: "Skincare", marca: "Beauty of Joseon", precio: 380, peso: 0.06, imagen: placeholderImg("Sunscreen", "#f3d9d0"), descripcion: "Ligero, sin dejar residuo blanco.", disponible: false, destacado: [], tipoPiel: ["Normal"] },
  { id: "d5", nombre: "Base Cushion Glow - 3 Colors (#21 Light Beige)", categoria: "Maquillaje", marca: "Missha", precio: 480, peso: 0.12, presentacion: "Pieza individual", imagen: placeholderImg("Cushion", "#fbe6c8"), descripcion: "Cobertura media, acabado luminoso.", disponible: true, destacado: ["Nuevo", "Best Seller"], tipoPiel: [] },
  { id: "d5b", nombre: "Base Cushion Glow - 3 Colors (#23 Natural Beige)", categoria: "Maquillaje", marca: "Missha", precio: 480, peso: 0.12, presentacion: "Pieza individual", imagen: placeholderImg("Cushion", "#fbe6c8"), descripcion: "Cobertura media, acabado luminoso.", disponible: true, destacado: [], tipoPiel: [] },
  { id: "d5c", nombre: "Base Cushion Glow - 3 Colors (#27 Sand Beige)", categoria: "Maquillaje", marca: "Missha", precio: 480, peso: 0.12, presentacion: "Pieza individual", imagen: placeholderImg("Cushion", "#fbe6c8"), descripcion: "Cobertura media, acabado luminoso.", disponible: true, destacado: [], tipoPiel: [] },
  { id: "d6", nombre: "Labial Tinta Frutal", categoria: "Maquillaje", marca: "Rom&nd", precio: 260, peso: 0.03, imagen: placeholderImg("Labial", "#fbe6c8"), descripcion: "Larga duración, tono jugoso.", disponible: true, destacado: ["Best Seller"], tipoPiel: [] },
  { id: "d7", nombre: "Mascarilla Capilar Reparadora", categoria: "Cuidado Capilar", marca: "Mise en Scene", precio: 300, peso: 0.2, imagen: placeholderImg("Cabello", "#d9e2df"), descripcion: "Repara puntas abiertas.", disponible: true, destacado: ["Best Seller"], tipoPiel: [] },
  { id: "d8", nombre: "Mascarilla de Tela Hidratante (5pz)", categoria: "Skincare", marca: "Mediheal", precio: 210, peso: 0.11, imagen: placeholderImg("Mascarilla", "#e9c3be"), descripcion: "Hidratación profunda 20 min.", disponible: true, destacado: ["Recomendado"], tipoPiel: ["Seca", "Sensible"] },
  { id: "d9", nombre: "Mild Acidic pH Sheet Mask - 6 Types (Aqua Fit)", categoria: "Skincare", marca: "Abib", precio: 31, peso: 0.036, presentacion: "Pieza individual", imagen: placeholderImg("Sheet Mask", "#d9e2df"), descripcion: "Mascarilla en lámina de pH ligeramente ácido que equilibra e hidrata la piel.", disponible: true, destacado: ["Nuevo"], tipoPiel: ["Normal", "Seca", "Sensible", "Mixta"] },
  { id: "d9b", nombre: "Mild Acidic pH Sheet Mask - 6 Types (Glutathiosome Fit)", categoria: "Skincare", marca: "Abib", precio: 31, peso: 0.036, presentacion: "Pieza individual", imagen: placeholderImg("Sheet Mask", "#d9e2df"), descripcion: "Con glutatión encapsulado que ilumina el tono.", disponible: true, destacado: [], tipoPiel: ["Normal", "Mixta", "Sensible"] },
  { id: "d9c", nombre: "Mild Acidic pH Sheet Mask - 6 Types (Heartleaf Fit)", categoria: "Skincare", marca: "Abib", precio: 31, peso: 0.036, presentacion: "Pieza individual", imagen: placeholderImg("Sheet Mask", "#d9e2df"), descripcion: "Con Houttuynia cordata que calma la piel sensible.", disponible: true, destacado: [], tipoPiel: ["Sensible", "Seca", "Normal"] },
  { id: "d9d", nombre: "Mild Acidic pH Sheet Mask - 6 Types (Aqua Fit)", categoria: "Skincare", marca: "Abib", precio: 207, peso: 0.36, presentacion: "Caja con 10 piezas", imagen: placeholderImg("Sheet Mask", "#d9e2df"), descripcion: "Mascarilla en lámina de pH ligeramente ácido que equilibra e hidrata la piel.", disponible: true, destacado: [], tipoPiel: ["Normal", "Seca", "Sensible", "Mixta"] },
  { id: "d9e", nombre: "Mild Acidic pH Sheet Mask - 6 Types (Honey Fit)", categoria: "Skincare", marca: "Abib", precio: 207, peso: 0.36, presentacion: "Caja con 10 piezas", imagen: placeholderImg("Sheet Mask", "#d9e2df"), descripcion: "Con miel, propóleo y jalea real que nutre la piel seca.", disponible: true, destacado: [], tipoPiel: ["Seca", "Normal", "Sensible"] },
  { id: "d10", nombre: "Mild Acidic pH Sheet Mask Set - 6 Types (Aqua Fit)", categoria: "Skincare", marca: "Abib", precio: 244, peso: 0.398, presentacion: "Pieza individual", imagen: placeholderImg("Sheet Mask Set", "#f3d9d0"), descripcion: "Mascarilla en lámina de pH ligeramente ácido que equilibra e hidrata la piel.", disponible: true, destacado: [], tipoPiel: ["Normal", "Seca", "Sensible", "Mixta"] },
  { id: "d10b", nombre: "Mild Acidic pH Sheet Mask Set - 6 Types (Jericho Rose Fit)", categoria: "Skincare", marca: "Abib", precio: 244, peso: 0.398, presentacion: "Pieza individual", imagen: placeholderImg("Sheet Mask Set", "#f3d9d0"), descripcion: "Con Rosa de Jericó que reafirma e hidrata sin irritar.", disponible: true, destacado: [], tipoPiel: ["Normal", "Seca", "Mixta"] },
];

/* ======================================================================
   Estado
   ====================================================================== */
let products = [];
// true en cuanto llega el catálogo principal (o el de ejemplo). El stock
// puede llegar antes y agregar sus propias tarjetas a "products", así que
// "products.length" no basta para saber si ya se puede pintar la página.
let catalogLoaded = false;
const CART_KEY = "alpacca_cart_v1";
let cart = loadCart();

let americanoProducts = [];
const AMERICANO_CART_KEY = "alpacca_americano_cart_v1";
let americanoCart = loadAmericanoCart();

/* ======================================================================
   Utilidades
   ====================================================================== */
// Moneda en la que se muestran los precios (el cobro real, en checkout,
// siempre es en pesos -- este toggle es solo de referencia visual para
// clientes que piensan en dólares). Se guarda en localStorage para que se
// recuerde entre visitas. El USD se calcula dividiendo el Precio en pesos
// (ya con el margen de Mae incluido) entre el "Tipo de cambio" real de la
// pestaña Config -- así el dólar mostrado respeta el mismo margen que el
// peso, en vez de mostrar directo la columna "Precio USD" del catálogo
// (que es SU COSTO mayorista, no un precio de venta).
let displayCurrency =
  CONFIG.CURRENCY_TOGGLE_ENABLED && localStorage.getItem("displayCurrency") === "USD" ? "USD" : "MXN";

function formatPrice(n) {
  const mxn = n || 0;
  // "$155" en vez de "$155.00": los centavos salen solo si los hay.
  const sinCeros = (t) => t.replace(/\.00$/, "");
  if (displayCurrency === "USD" && shippingSettings.exchangeRate > 0) {
    return sinCeros(new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
      mxn / shippingSettings.exchangeRate
    ));
  }
  return sinCeros(new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(mxn));
}

/* Muestra/oculta el botón MXN↔USD (solo tiene sentido una vez que se
   cargó el "Tipo de cambio" de Config) y refleja la moneda activa en su
   texto. */
function updateCurrencyToggleButton() {
  const btn = document.getElementById("currency-toggle");
  if (!btn) return;
  const available = CONFIG.CURRENCY_TOGGLE_ENABLED && shippingSettings.exchangeRate > 0;
  btn.classList.toggle("hidden", !available);
  btn.textContent = displayCurrency === "USD" ? "USD $" : "MXN $";
  btn.setAttribute("aria-label", `${btn.textContent}, cambiar moneda`);
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || {};
  } catch {
    return {};
  }
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  if (Object.keys(cart).length) vaciarPreventaPorOtroCarrito("cart-switch-notice", "Skincare Coreano");
}

/* La preventa no se mezcla con los otros carritos: al agregar algo de
   Stock/Corea o de Cosmético Americano se vacía lo de la preventa (y
   preventa.js hace lo contrario). */
function vaciarPreventaPorOtroCarrito(noticeId, nombre) {
  if (typeof pvVaciarBolsa !== "function" || !pvVaciarBolsa()) return;
  setTimeout(renderCart); // quita la sección de preventa del carrito
  const notice = document.getElementById(noticeId);
  if (!notice) return;
  notice.textContent = `Se vaciaron tus productos de Sephora Sale al agregar un producto de ${nombre} (se aparta por separado).`;
  notice.classList.remove("hidden");
}

function loadAmericanoCart() {
  try {
    return JSON.parse(localStorage.getItem(AMERICANO_CART_KEY)) || {};
  } catch {
    return {};
  }
}

function saveAmericanoCart() {
  localStorage.setItem(AMERICANO_CART_KEY, JSON.stringify(americanoCart));
  if (Object.keys(americanoCart).length) vaciarPreventaPorOtroCarrito("americano-cart-switch-notice", "Cosmético Americano");
}

/* ======================================================================
   Favoritos -- guardados por dispositivo (localStorage), no requiere
   cuenta. Solo se guarda el id del producto; los datos (precio,
   disponibilidad, etc.) siempre se leen frescos del catálogo actual al
   pintar la sección, así nunca se muestra un precio viejo.
   ====================================================================== */
const WISHLIST_KEY = "alpacca_wishlist";

function loadWishlist() {
  try {
    const arr = JSON.parse(localStorage.getItem(WISHLIST_KEY));
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

let wishlist = loadWishlist();

function saveWishlist() {
  localStorage.setItem(WISHLIST_KEY, JSON.stringify([...wishlist]));
}

function isWishlisted(id) {
  return wishlist.has(id);
}

/* Agrega/quita el producto y regresa el nuevo estado (true = ya quedó
   guardado). */
function toggleWishlist(id) {
  const active = !wishlist.has(id);
  if (active) wishlist.add(id);
  else wishlist.delete(id);
  saveWishlist();
  updateWishlistCountBadge();
  return active;
}

function updateWishlistCountBadge() {
  const el = document.getElementById("wishlist-count");
  if (!el) return;
  el.textContent = wishlist.size;
  el.classList.toggle("hidden", wishlist.size === 0);
  document.getElementById("wishlist-toggle").setAttribute(
    "aria-label",
    `Mis favoritos, ${wishlist.size} ${wishlist.size === 1 ? "guardado" : "guardados"}`
  );
}

function wishlistButtonHTML(id) {
  const active = isWishlisted(id);
  return `
    <button type="button" data-wishlist="${escapeAttr(id)}" aria-label="${active ? "Quitar de favoritos" : "Guardar en favoritos"}"
      class="tap absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow transition ${active ? "text-rose" : "text-ink/75 hover:text-rose"}">
      <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="${active ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
    </button>`;
}

/* Un solo listener delegado (en vez de "wire" en cada grid) para que
   funcione en CUALQUIER tarjeta de producto sin importar en qué sección
   se pintó -- catálogo, búsqueda, marca, stock, favoritos, etc. */
/* Teléfonos: mientras escribe se agrupan los dígitos (55 1234 5678 o
   656 123 4567) y, si no son 10, el aviso dice exactamente qué falta.
   Los servidores ya guardan solo los dígitos, así que los espacios no
   afectan búsquedas ni avisos. Si el autocompletado pone la lada de país
   (+52, +1) se quita sola. */
/* País del teléfono del pedido (🇲🇽 / 🇺🇸): se recuerda en este navegador
   para no tener que elegirlo cada vez. Si el autocompletado pega un +1,
   se cambia solo a Estados Unidos. */
const PHONE_COUNTRY_KEY = "alpacca_phone_country";
const guardaPais = (v) => { try { localStorage.setItem(PHONE_COUNTRY_KEY, v); } catch (err) { /* sin storage */ } };
document.addEventListener("DOMContentLoaded", () => {
  let recordado = "";
  try { recordado = localStorage.getItem(PHONE_COUNTRY_KEY) || ""; } catch (err) { /* sin storage */ }
  ["customer-phone", "signup-phone", "settings-phone"].forEach((id) => {
    const sel = document.getElementById(`${id}-country`);
    const inp = document.getElementById(id);
    if (!sel) return;
    if (recordado === "US" && id !== "settings-phone") sel.value = "US";
    sel.addEventListener("change", () => guardaPais(sel.value));
    if (inp) inp.addEventListener("input", () => {
      const d = String(inp.value || "").replace(/\D/g, "");
      if (/^\s*\+1/.test(inp.value) || (d.length === 11 && d.startsWith("1"))) { sel.value = "US"; guardaPais("US"); }
    });
  });
});
const PHONE_INPUTS = ["customer-phone", "signup-phone", "settings-phone", "restock-phone", "americano-customer-phone"];
function phone10(v) {
  const d = String(v || "").replace(/\D/g, "");
  // Quita la lada de país que mete el autocompletado (+52, 52 1, +1).
  if (d.length === 13 && d.startsWith("521")) return d.slice(3);
  if (d.length === 12 && d.startsWith("52")) return d.slice(2);
  if (d.length === 11 && d.startsWith("1")) return d.slice(1);
  return d;
}
function formatPhoneMX(v) {
  const d = phone10(v);
  if (d.length > 10) return d;
  const a = /^(55|56|33|81)/.test(d) ? 2 : 3;
  if (d.length <= a) return d;
  if (d.length <= 6) return `${d.slice(0, a)} ${d.slice(a)}`;
  return `${d.slice(0, a)} ${d.slice(a, 6)} ${d.slice(6)}`;
}
function phoneProblem(v) {
  const n = phone10(v).length;
  if (!n) return "";
  return n === 10 ? "" : `Escribe tu número a 10 dígitos, sin +52 (ej. 663 104 9876). Llevas ${n}.`;
}
function initPhoneMasks() {
  for (const id of PHONE_INPUTS) {
    const el = document.getElementById(id);
    if (!el) continue;
    const check = () => el.setCustomValidity(phoneProblem(el.value));
    el.addEventListener("input", () => {
      // Solo se reacomoda si escribe al final, para no brincarle el cursor.
      if (el.selectionStart === el.value.length) el.value = formatPhoneMX(el.value);
      check();
    });
    el.addEventListener("blur", () => { el.value = formatPhoneMX(el.value); check(); });
    // Al prellenarse desde la cuenta o vaciarse al cerrar, se revisa de nuevo.
    el.addEventListener("focus", check);
    check();
  }
  const cp = document.getElementById("customer-cp");
  if (cp) cp.addEventListener("input", () => {
    const d = cp.value.replace(/\D/g, "").slice(0, 5);
    if (d !== cp.value) cp.value = d;
    cp.setCustomValidity(d && d.length !== 5 ? `El código postal lleva 5 dígitos (llevas ${d.length}).` : "");
  });
}

function initWishlist() {
  updateWishlistCountBadge();
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-wishlist]");
    if (!btn) return;
    e.preventDefault();
    const id = btn.dataset.wishlist;
    const active = toggleWishlist(id);
    btn.classList.toggle("text-rose", active);
    btn.classList.toggle("text-ink/75", !active);
    btn.classList.toggle("hover:text-rose", !active);
    btn.setAttribute("aria-label", active ? "Quitar de favoritos" : "Guardar en favoritos");
    btn.querySelector("svg").setAttribute("fill", active ? "currentColor" : "none");
    // Si la sección de favoritos está abierta, se vuelve a pintar de una
    // vez -- si no, quitar uno desde ahí lo dejaría ahí hasta refrescar.
    const section = document.getElementById("wishlist-section");
    if (section && !section.classList.contains("hidden")) openWishlistSection();
  });

  document.getElementById("wishlist-toggle").addEventListener("click", openWishlistSection);
  document.getElementById("wishlist-clear").addEventListener("click", () => showHomeView("home"));
}

function openWishlistSection() {
  document.getElementById("search-input").value = "";

  const items = groupVariants(products.filter((p) => wishlist.has(p.id)));
  const grid = document.getElementById("wishlist-grid");
  const empty = document.getElementById("wishlist-empty");
  if (!items.length) {
    grid.innerHTML = "";
    empty.classList.remove("hidden");
  } else {
    empty.classList.add("hidden");
    grid.innerHTML = items.map((p) => productCardHTML(p)).join("");
    wireAddButtons(grid);
    wireVariantSelectors(grid);
  }

  showHomeView("wishlist");
  if (!routeRestoring) document.getElementById("wishlist-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}

/* ======================================================================
   Avísame cuando vuelva (restock) -- modal chiquito que se abre desde
   cualquier botón "🔔 Avísame" (productos agotados). Solo guarda la
   solicitud (netlify/functions/restock-notify-request.js); no hay aviso
   automático, Mae la ve en /admin.html y le escribe a mano.
   ====================================================================== */
let restockContext = null;

function openRestockModal({ sku, productName, marca }) {
  restockContext = { sku, productName, marca };
  document.getElementById("restock-product-name").textContent = productName;
  document.getElementById("restock-phone").value = "";
  document.getElementById("restock-name").value = "";
  document.getElementById("restock-error").classList.add("hidden");
  document.getElementById("restock-success").classList.add("hidden");
  document.getElementById("restock-fields").classList.remove("hidden");
  const overlay = document.getElementById("restock-overlay");
  overlay.classList.remove("opacity-0", "pointer-events-none");
}

function closeRestockModal() {
  document.getElementById("restock-overlay").classList.add("opacity-0", "pointer-events-none");
}

async function handleRestockSubmit(e) {
  e.preventDefault();
  const phone = document.getElementById("restock-phone").value.trim();
  const name = document.getElementById("restock-name").value.trim();
  const errorEl = document.getElementById("restock-error");
  const btn = document.getElementById("restock-submit");
  errorEl.classList.add("hidden");
  btn.disabled = true;
  try {
    const res = await fetch("/.netlify/functions/restock-notify-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...restockContext, phone, name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo guardar tu solicitud.");
    document.getElementById("restock-fields").classList.add("hidden");
    document.getElementById("restock-success").classList.remove("hidden");
  } catch (err) {
    errorEl.textContent = friendlyError(err, "No pudimos guardar tu aviso. Intenta de nuevo en un momento.");
    errorEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
  }
}

function initRestock() {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-restock]");
    if (!btn) return;
    e.preventDefault();
    openRestockModal({
      sku: btn.dataset.restockSku,
      productName: btn.dataset.restockName,
      marca: btn.dataset.restockMarca,
    });
  });
  document.getElementById("restock-close").addEventListener("click", closeRestockModal);
  document.getElementById("restock-overlay").addEventListener("click", (e) => {
    if (e.target.id === "restock-overlay") closeRestockModal();
  });
  document.getElementById("restock-form").addEventListener("submit", handleRestockSubmit);
}

/* Pop-up con la infografía de tiempos de entrega, junto a "Catálogo
   completo" -- mismo patrón de ventana accesible que "Avísame cuando
   vuelva" (ver DIALOGS arriba), pero sin formulario, solo la imagen. */
function wireShippingTimesModal() {
  const openBtn = document.getElementById("shipping-times-open");
  const overlay = document.getElementById("shipping-times-overlay");
  const closeBtn = document.getElementById("shipping-times-close");
  if (!openBtn || !overlay || !closeBtn) return;
  const close = () => overlay.classList.add("opacity-0", "pointer-events-none");
  openBtn.addEventListener("click", () => overlay.classList.remove("opacity-0", "pointer-events-none"));
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => {
    if (e.target.id === "shipping-times-overlay") close();
  });
}

/* ======================================================================
   Calificaciones de producto -- solo clientas con cuenta que ya tienen
   un pedido PAGADO con ese SKU pueden calificar (lo valida el servidor,
   ver customer-submit-review.js). Guardar de nuevo actualiza tu propia
   reseña en vez de crear otra.
   ====================================================================== */
const STAR_PATH = "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";

function starIconHTML(filled, sizeClass = "w-3.5 h-3.5") {
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="${sizeClass} ${filled ? "text-amber-400" : "text-ink/20"}" viewBox="0 0 24 24" fill="currentColor"><path d="${STAR_PATH}"/></svg>`;
}

/* Mapa sku -> { avg, count }, para las estrellas de las tarjetas de
   producto -- se carga una vez al inicio (product-reviews.js sin
   parámetro "sku" regresa el resumen de TODOS los productos con alguna
   reseña). */
let reviewSummaries = new Map();
let recentReviews = [];

/* "Lo que dicen nuestras clientas" en la portada: reseñas recientes de 4
   o 5 estrellas con comentario. Se oculta si todavía no hay. */
function renderHomeReviews() {
  const section = document.getElementById("home-reviews");
  if (!section) return;
  const items = recentReviews
    .map((r) => ({ r, p: products.find((x) => x.id === r.sku) || products.find((x) => x.stockSku === r.sku) }))
    .filter((x) => x.p);
  // Con una o dos se ve vacío: sale cuando ya hay al menos tres.
  section.classList.toggle("hidden", items.length < 3);
  if (items.length < 3) return;
  document.getElementById("home-reviews-row").innerHTML = items
    .map(({ r, p }) => `<figure class="snap-start shrink-0 w-[80%] sm:w-[calc((100%_-_1.5rem)/3)] rounded-2xl border border-ink/10 bg-white p-4 flex flex-col gap-3">
      <div class="flex items-center gap-0.5" aria-label="${r.rating} de 5 estrellas">${[1, 2, 3, 4, 5].map((n) => starIconHTML(n <= r.rating, "w-4 h-4")).join("")}</div>
      <blockquote class="text-sm text-ink/85 leading-relaxed line-clamp-5">${escapeHtml(r.comment)}</blockquote>
      <figcaption class="mt-auto flex items-center gap-3">
        <button type="button" data-open-product="${escapeAttr(p.id)}" class="shrink-0 w-12 h-12 rounded-md bg-pill overflow-hidden"><img src="${escapeAttr(p.imagen || "")}" alt="" class="w-full h-full object-contain" loading="lazy" /></button>
        <span class="min-w-0 text-xs"><b class="block text-ink">${escapeHtml(r.customerName)}</b>
          <button type="button" data-open-product="${escapeAttr(p.id)}" class="block text-left text-ink/70 hover:underline truncate max-w-full">${escapeHtml(p.marca)} ${escapeHtml(splitBaseName(p).base)}</button></span>
      </figcaption></figure>`)
    .join("");
}

async function loadReviewSummaries() {
  try {
    const res = await fetch("/.netlify/functions/product-reviews", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    reviewSummaries = new Map(Object.entries(data.summaries || {}));
    recentReviews = Array.isArray(data.recent) ? data.recent : [];
    renderAll();
  } catch (err) {
    console.warn("No se pudieron cargar las reseñas:", err);
  }
}

/* Línea chiquita de "⭐ 4.8 (12)" para una tarjeta de producto -- vacío
   si todavía no tiene ninguna reseña (no se muestra "0 reseñas"). Usa
   p.stockSku si es un producto de Stock (ver cartItemsForOrder), porque
   es el mismo sku con el que se guardan sus reseñas. */
function productReviewSummaryHTML(p) {
  const sku = p.stockSku || p.id;
  const summary = reviewSummaries.get(sku);
  if (!summary || !summary.count) return "";
  return `
    <button type="button" data-view-reviews="${escapeAttr(sku)}" data-view-reviews-name="${escapeAttr(p.nombre)}"
      class="flex items-center gap-1 text-xs text-ink/75 hover:text-ink mt-0.5">
      ${starIconHTML(true, "w-3 h-3")}
      <span class="font-semibold">${summary.avg}</span>
      <span class="text-ink/75">(${summary.count})</span>
    </button>`;
}

async function openReviewsListModal(sku, productName) {
  document.getElementById("reviews-list-title").textContent = `⭐ Reseñas de ${productName}`;
  document.getElementById("reviews-list-summary").textContent = "Cargando…";
  document.getElementById("reviews-list-items").innerHTML = "";
  document.getElementById("reviews-list-overlay").classList.remove("opacity-0", "pointer-events-none");
  try {
    const res = await fetch(`/.netlify/functions/product-reviews?sku=${encodeURIComponent(sku)}`, { cache: "no-store" });
    const data = await res.json();
    document.getElementById("reviews-list-summary").textContent = data.count
      ? `${data.avg} ⭐ · ${data.count} reseña${data.count === 1 ? "" : "s"}`
      : "Todavía no hay reseñas para este producto.";
    document.getElementById("reviews-list-items").innerHTML = (data.reviews || [])
      .map(
        (r) => `
        <div class="border-t border-ink/10 pt-3">
          <div class="flex items-center gap-0.5">${[1, 2, 3, 4, 5].map((n) => starIconHTML(n <= r.rating, "w-3.5 h-3.5")).join("")}</div>
          <p class="text-xs font-semibold text-ink mt-1">${escapeHtml(r.customerName || "Clienta Alpacca")}</p>
          ${r.comment ? `<p class="text-sm text-ink/75 mt-0.5">${escapeHtml(r.comment)}</p>` : ""}
        </div>`
      )
      .join("");
  } catch (err) {
    document.getElementById("reviews-list-summary").textContent = "No se pudieron cargar las reseñas.";
  }
}

function closeReviewsListModal() {
  document.getElementById("reviews-list-overlay").classList.add("opacity-0", "pointer-events-none");
}

let reviewContext = null;
let reviewRating = 0;

function renderReviewStarsPicker() {
  const wrap = document.getElementById("review-stars");
  wrap.innerHTML = [1, 2, 3, 4, 5]
    .map(
      (n) => `
      <button type="button" data-star="${n}" aria-label="${n} estrella${n === 1 ? "" : "s"}" class="p-0.5">
        ${starIconHTML(n <= reviewRating, "w-6 h-6")}
      </button>`
    )
    .join("");
  wrap.querySelectorAll("[data-star]").forEach((btn) => {
    btn.addEventListener("click", () => {
      reviewRating = Number(btn.dataset.star);
      renderReviewStarsPicker();
      // Se vuelve a pintar el grupo, así que el foco regresa a la estrella elegida.
      const again = document.querySelector(`#review-stars [data-star="${reviewRating}"]`);
      if (again) again.focus();
    });
  });
}

function openReviewModal({ sku, productName }) {
  reviewContext = { sku, productName };
  reviewRating = 0;
  document.getElementById("review-product-name").textContent = productName;
  document.getElementById("review-comment").value = "";
  document.getElementById("review-error").classList.add("hidden");
  document.getElementById("review-success").classList.add("hidden");
  document.getElementById("review-fields").classList.remove("hidden");
  renderReviewStarsPicker();
  document.getElementById("review-overlay").classList.remove("opacity-0", "pointer-events-none");
}

function closeReviewModal() {
  document.getElementById("review-overlay").classList.add("opacity-0", "pointer-events-none");
}

async function handleReviewSubmit(e) {
  e.preventDefault();
  const errorEl = document.getElementById("review-error");
  const btn = document.getElementById("review-submit");
  errorEl.classList.add("hidden");
  if (!reviewRating) {
    errorEl.textContent = "Selecciona cuántas estrellas le das.";
    errorEl.classList.remove("hidden");
    return;
  }
  const comment = document.getElementById("review-comment").value.trim();
  const token = getCustomerToken();
  btn.disabled = true;
  try {
    const res = await fetch("/.netlify/functions/customer-submit-review", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ sku: reviewContext.sku, rating: reviewRating, comment }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo guardar tu calificación.");
    document.getElementById("review-fields").classList.add("hidden");
    document.getElementById("review-success").classList.remove("hidden");
    loadReviewSummaries();
  } catch (err) {
    errorEl.textContent = friendlyError(err, "No pudimos guardar tu calificación. Intenta de nuevo en un momento.");
    errorEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
  }
}

function initReviews() {
  document.addEventListener("click", (e) => {
    const viewBtn = e.target.closest("[data-view-reviews]");
    if (viewBtn) {
      e.preventDefault();
      openReviewsListModal(viewBtn.dataset.viewReviews, viewBtn.dataset.viewReviewsName);
      return;
    }
    const reviewBtn = e.target.closest("[data-review]");
    if (reviewBtn) {
      e.preventDefault();
      openReviewModal({ sku: reviewBtn.dataset.review, productName: reviewBtn.dataset.reviewName });
    }
  });
  document.getElementById("review-close").addEventListener("click", closeReviewModal);
  document.getElementById("review-overlay").addEventListener("click", (e) => {
    if (e.target.id === "review-overlay") closeReviewModal();
  });
  document.getElementById("review-form").addEventListener("submit", handleReviewSubmit);
  document.getElementById("reviews-list-close").addEventListener("click", closeReviewsListModal);
  document.getElementById("reviews-list-overlay").addEventListener("click", (e) => {
    if (e.target.id === "reviews-list-overlay") closeReviewsListModal();
  });
}

/* El carrito guarda en localStorage una copia completa de cada producto
   (precio, precio con tarjeta, peso...) tal como estaba cuando se agregó,
   y el carrito no se vacía solo -- puede quedarse ahí días. Si Mae
   corrige un precio en su Google Sheet mientras tanto, sin este refresco
   la clienta seguiría viendo y pagando el precio viejo, porque nada
   comparaba lo guardado contra el catálogo recién cargado. Se llama cada
   vez que se vuelve a cargar el catálogo/stock, y quita del carrito lo
   que ya no exista (producto eliminado o agotado). */
/* ¿Ya bajaron de verdad las dos listas (catálogo y Stock)? Solo entonces se
   puede decir que un producto del carrito "ya no existe". Antes se quitaba en
   cuanto llegaba la primera: en iPhone el Stock llega antes que el catálogo y
   a la clienta se le vaciaba el carrito al volver a abrir la tienda. */
let catalogoReal = false;

function syncCartWithProducts() {
  let changed = false;
  const listasCompletas = catalogoReal && stockLoadState === "ok";
  Object.keys(cart).forEach((id) => {
    const fresh = products.find((p) => p.id === id);
    if (!fresh) {
      if (!listasCompletas) return;
      delete cart[id];
      changed = true;
      return;
    }
    if (cart[id].product !== fresh) {
      cart[id].product = fresh;
      changed = true;
    }
  });
  if (changed) saveCart();
}

function syncAmericanoCartWithProducts() {
  let changed = false;
  Object.keys(americanoCart).forEach((id) => {
    const fresh = americanoProducts.find((p) => p.id === id);
    if (!fresh) {
      delete americanoCart[id];
      changed = true;
      return;
    }
    if (americanoCart[id].product !== fresh) {
      americanoCart[id].product = fresh;
      changed = true;
    }
  });
  if (changed) saveAmericanoCart();
}

/* Convierte cualquier error en un mensaje para la clienta: sin inglés
   del navegador ("Failed to fetch"), sin códigos internos
   ("mp_request_failed") y sin avisos de configuración pensados para la
   dueña. Los mensajes del servidor que ya están escritos para la
   clienta ("El teléfono debe tener 10 dígitos.") se muestran tal cual. */
function friendlyError(err, fallback) {
  const msg = err && err.message ? String(err.message) : "";
  const offline =
    (typeof navigator !== "undefined" && navigator.onLine === false) ||
    (err instanceof TypeError && /fetch|network|load failed/i.test(msg));
  if (offline) return "No hay conexión a internet. Revísala e intenta de nuevo.";
  const technical =
    !msg ||
    err instanceof SyntaxError ||
    /^[a-z0-9_]+$/.test(msg) ||
    /JSON|CONFIG|CUSTOMER_JWT|source debe|configurad|HTTP \d|Unexpected token/i.test(msg);
  return technical ? fallback : msg;
}

/* Errores del carrito: se muestran dentro del carrito, junto a los
   botones de pago (antes caían en el aviso de la página, detrás del
   carrito abierto, y la clienta nunca los veía). */
function showCartError(id, message) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = message;
  el.classList.remove("hidden");
  el.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
}

function clearCartError(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("hidden");
}

function setStatus(text) {
  const banner = document.getElementById("status-banner");
  const el = document.getElementById("status-text");
  el.textContent = text;
  banner.classList.remove("hidden");
  announce(text);
}

function hideStatus() {
  document.getElementById("status-banner").classList.add("hidden");
}

/* ======================================================================
   Parser de CSV (soporta comillas, comas y saltos de línea dentro de celdas)
   ====================================================================== */
function parseCSV(text) {
  const rows = [];
  const n = text.length;
  let row = [], i = 0;
  while (i < n) {
    // Una celda: tramos sueltos y tramos entre comillas, hasta la coma o el salto.
    let field = "";
    for (;;) {
      if (i < n && text.charCodeAt(i) === 34) {
        // Entre comillas; "" es una comilla.
        i++;
        for (;;) {
          const q = text.indexOf('"', i);
          if (q < 0) { field += text.slice(i); i = n; break; }
          field += text.slice(i, q);
          i = q + 1;
          if (text.charCodeAt(i) === 34) { field += '"'; i++; } else break;
        }
        continue;
      }
      let j = i;
      while (j < n) {
        const c = text.charCodeAt(j);
        if (c === 44 || c === 10 || c === 34) break;
        j++;
      }
      if (j > i) {
        const t = text.slice(i, j);
        field += t.indexOf("\r") >= 0 ? t.replace(/\r/g, "") : t;
      }
      i = j;
      if (i < n && text.charCodeAt(i) === 34) continue;
      break;
    }
    row.push(field);
    if (i >= n) break;
    if (text.charCodeAt(i) === 44) {
      i++;
      if (i >= n) row.push(""); // termina en coma: última celda vacía
    } else {
      i++;
      rows.push(row);
      row = [];
    }
  }
  if (row.length) rows.push(row);
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

/* Además del match exacto, prueba el encabezado sin su explicación entre
   paréntesis al final (ej. "Precio Tarjeta MXN (opcional)" -> "precio
   tarjeta mxn"). Así funcionan tal cual los encabezados de las plantillas
   que se entregan, sin que el usuario tenga que dejarlos exactamente
   igual a los alias internos. */
function findCol(headers, aliases) {
  const exact = headers.findIndex((h) => aliases.includes(h));
  if (exact >= 0) return exact;
  const stripParens = (h) => h.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return headers.findIndex((h) => aliases.includes(stripParens(h)));
}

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
  const iCategoria = findCol(headers, ["categoria", "categoría", "category"]);
  const iMarca = findCol(headers, ["marca", "brand"]);
  const iPrecio = findCol(headers, ["precio", "price"]);
  const iPrecioTarjeta = findCol(headers, ["precio tarjeta", "preciotarjeta", "precio con tarjeta", "card price"]);
  const iImagen = findCol(headers, ["imagen", "image", "foto", "imagen url"]);
  const iDescripcion = findCol(headers, ["descripcion", "descripción", "description"]);
  const iSku = findCol(headers, ["sku", "codigo", "código"]);
  const iDisponible = findCol(headers, ["disponible", "stock", "available"]);
  const iDestacado = findCol(headers, ["destacado", "coleccion", "colección", "tag", "tags", "etiqueta", "etiquetas"]);
  const iTipoPiel = findCol(headers, ["tipopiel", "tipo de piel", "piel", "skintype"]);
  const iPeso = findCol(headers, ["peso", "peso (kg)", "peso kg", "weight", "pesokg"]);
  const iPresentacion = findCol(headers, ["presentacion", "presentación", "empaque", "variante", "unidad"]);
  const iCapacidad = findCol(headers, ["capacidad", "contenido", "tamaño", "tamano", "capacity"]);
  const iPais = findCol(headers, ["país", "pais", "country"]);
  const iPreDias = findCol(headers, ["dias preorden", "días preorden"]);

  return rows
    .slice(1)
    .map((r, n) => {
      const get = (i) => (i >= 0 && r[i] != null ? r[i].trim() : "");
      const disponibleRaw = get(iDisponible).toLowerCase();
      // "PREORDEN": ABW lo surte con unos días de espera (columna "Dias
      // Preorden": "7-14", "30"…; vacía = 21); se puede pedir, con aviso.
      const preorden = disponibleRaw === "preorden";
      // "OCULTO": ya no existe en ABW; no se muestra en la tienda.
      if (disponibleRaw === "oculto") return null;
      const disponible =
        disponibleRaw === ""
          ? true
          : preorden || ["si", "sí", "yes", "true", "1", "disponible"].includes(disponibleRaw);
      const precioRaw = normalizeMoneyCell(get(iPrecio));
      const precioTarjetaRaw = normalizeMoneyCell(get(iPrecioTarjeta));
      const pesoRaw = get(iPeso).replace(/[^0-9.,]/g, "").replace(",", ".");
      const splitTags = (value) => value.split(",").map((s) => s.trim()).filter(Boolean);
      const precio = parseFloat(precioRaw) || 0;
      const precioTarjeta = parseFloat(precioTarjetaRaw) || precio;
      return {
        id: get(iSku) || `row${n}`,
        nombre: get(iNombre) || "Producto sin nombre",
        categoria: normalizeCategoria(get(iCategoria)) || "General",
        marca: get(iMarca),
        precio,
        precioTarjeta,
        peso: parseFloat(pesoRaw) || 0,
        presentacion: get(iPresentacion),
        capacidad: get(iCapacidad),
        imagen: get(iImagen),
        descripcion: get(iDescripcion),
        disponible,
        preorden,
        preordenDias: get(iPreDias).replace(/[^0-9-]/g, ""),
        destacado: splitTags(get(iDestacado)),
        tipoPiel: splitTags(get(iTipoPiel)),
        pais: get(iPais),
      };
    })
    .filter((p) => p && p.nombre && p.nombre !== "Producto sin nombre");
}

/* ======================================================================
   Cosmético Americano — parser de su propio Sheet. Igual que el catálogo
   principal, lee el precio final YA EN PESOS desde las columnas
   Precio / PrecioOriginal (la conversión de Precio USD con el tipo de
   cambio y la comisión propia de esta colección se hace con una fórmula
   dentro del Sheet, ver README). MOQ es por fila — cada fila es un
   color/tono/versión con su propio mínimo de unidades.
   ====================================================================== */
function csvToAmericanoProducts(text) {
  const rows = parseCSV(text);
  if (!rows.length) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());

  const iNombre = findCol(headers, ["nombre", "producto", "name"]);
  const iMarca = findCol(headers, ["marca", "brand"]);
  const iPrecio = findCol(headers, ["precio", "precio mxn", "price"]);
  const iPrecioOriginal = findCol(headers, ["preciooriginal", "precio original", "precio sephora mxn", "precio tienda mxn", "original price"]);
  const iMoq = findCol(headers, ["moq", "minimo", "mínimo", "cantidad minima", "cantidad mínima"]);
  const iImagen = findCol(headers, ["imagen", "image", "foto", "imagen url"]);
  const iDescripcion = findCol(headers, ["descripcion", "descripción", "description"]);
  const iSku = findCol(headers, ["sku", "codigo", "código"]);
  const iDisponible = findCol(headers, ["disponible", "stock", "available"]);
  const iPresentacion = findCol(headers, ["presentacion", "presentación", "empaque", "variante", "unidad"]);

  return rows
    .slice(1)
    .map((r, n) => {
      const get = (i) => (i >= 0 && r[i] != null ? r[i].trim() : "");
      const disponibleRaw = get(iDisponible).toLowerCase();
      const disponible =
        disponibleRaw === ""
          ? true
          : ["si", "sí", "yes", "true", "1", "disponible"].includes(disponibleRaw);
      const precioRaw = normalizeMoneyCell(get(iPrecio));
      const precioOriginalRaw = get(iPrecioOriginal).replace(/[^0-9.,]/g, "").replace(",", ".");
      const moqRaw = get(iMoq).replace(/[^0-9.,]/g, "").replace(",", ".");
      const moq = Math.max(1, Math.round(parseFloat(moqRaw)) || 1);
      return {
        id: get(iSku) || `americano${n}`,
        nombre: get(iNombre) || "Producto sin nombre",
        marca: get(iMarca),
        precio: parseFloat(precioRaw) || 0,
        precioOriginal: parseFloat(precioOriginalRaw) || 0,
        moq,
        presentacion: get(iPresentacion),
        imagen: get(iImagen),
        descripcion: get(iDescripcion),
        disponible,
      };
    })
    .filter((p) => p.nombre && p.nombre !== "Producto sin nombre");
}

/* ======================================================================
   Tarifas de envío (opcionales) — Corea→EE.UU. por tabla de peso,
   y envío nacional en México (Estafeta Terrestre) por zona de código
   postal + peso, leídas desde pestañas CSV separadas del Google Sheet.
   Ver README.
   ====================================================================== */
function normalizeKey(s) {
  return (s || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

const BANK_DETAILS_DEFAULTS = { bankName: "", bankHolder: "", bankClabe: "", bankAccount: "", bankNote: "" };
let shippingSettings = { exchangeRate: 0, transferDiscountPct: 0, ...BANK_DETAILS_DEFAULTS };
let shippingKoreaRates = { tiers: [], extraPerKgUSD: 0, extraPerKgTarjetaUSD: null };
let shippingNacionalRates = [];
let stockData = new Map(); // SKU -> { piezas, precioMXN }
let soldStock = new Map(); // SKU -> piezas ya vendidas y pagadas (se resta de stockData)

const SHIPPING_SETTING_ALIASES = {
  exchangeRate: ["tipodecambio", "tipocambio", "exchangerate", "dolar", "usdmxn"],
  // Mismo % que "Descuento por transferencia (%)" usa Productos para
  // calcular "Precio Tarjeta" -- aquí se usa para que el envío también
  // tenga su precio de referencia con tarjeta (ver README sección 4).
  transferDiscountPct: ["descuentoportransferencia", "descuentotransferencia", "descuentoportransferenciaporciento"],
};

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
  // Opcional: costo con tarjeta (Mercado Pago) por fila. Si se deja vacío
  // o no se agrega la columna, se calcula con el % de "Descuento por
  // transferencia" de Config (ver shippingEstimate).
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

/* Redondea SIEMPRE hacia arriba al múltiplo de "step" más cercano (igual
   que CEILING en Google Sheets), para que el precio con tarjeta calculado
   en automático (cuando no llenaste la columna "Costo Tarjeta") nunca
   quede por debajo de lo que realmente cuesta cubrir la comisión. */
function ceilTo(value, step) {
  return Math.ceil(value / step) * step;
}

/* Precio con tarjeta cuando el Sheet no lo trae: precio + el % de comisión (igual que en el servidor). */
function tarjetaAuto(precio) {
  return ceilTo((precio || 0) * (1 + (shippingSettings.transferDiscountPct || 0) / 100), 1);
}

function nacionalShippingMXN(cp, pesoKg, useTarjeta = false) {
  const cpNum = parseInt((cp || "").trim(), 10);
  if (isNaN(cpNum) || pesoKg <= 0 || !shippingNacionalRates.length) return null;

  const zonesInRange = shippingNacionalRates.filter((r) => cpNum >= r.cpMin && cpNum <= r.cpMax);
  if (!zonesInRange.length) return null;

  // Si el CP cae en más de una zona (rangos que se traslapan en tu tabla),
  // se prefiere la zona con el rango más angosto (más específico).
  const narrowestSpan = Math.min(...zonesInRange.map((r) => r.cpMax - r.cpMin));
  const zoneRows = zonesInRange.filter((r) => r.cpMax - r.cpMin === narrowestSpan);

  const sorted = zoneRows.slice().sort((a, b) => a.pesoKg - b.pesoKg);
  const tier = sorted.find((r) => pesoKg <= r.pesoKg);
  const pct = shippingSettings.transferDiscountPct || 0;
  if (!tier) {
    // Más pesado que el último renglón de la tabla (15 kg): se sigue hasta 30 kg con lo
    // que sube el último kilo de la tabla por cada kilo extra (igual que en el servidor).
    const last = sorted[sorted.length - 1];
    const prev = sorted[sorted.length - 2];
    if (!last || pesoKg > 30) return null;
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

function csvToKoreaShippingTiers(text) {
  const rows = parseCSV(text);
  if (!rows.length) return { tiers: [], extraPerKgUSD: 0, extraPerKgTarjetaUSD: null };
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const iPeso = findCol(headers, ["peso total de la unidad", "peso hasta", "peso hasta (kg)", "peso (kg)", "peso"]);
  const iCosto = findCol(headers, ["costo (usd)", "costo usd", "costo"]);
  // Opcional: costo con tarjeta (Mercado Pago) por fila (incluye la fila
  // de "cada 1 kg adicional"). Si se deja vacío o no se agrega la
  // columna, se calcula con el % de "Descuento por transferencia" de
  // Config (ver shippingEstimate).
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

function koreaShippingUSD(pesoKg, useTarjeta = false) {
  const { tiers, extraPerKgUSD, extraPerKgTarjetaUSD } = shippingKoreaRates;
  if (!tiers.length || pesoKg <= 0) return 0;
  const pct = shippingSettings.transferDiscountPct || 0;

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

/* Envío Corea→México por paquetes: cada caja ("Caja con N piezas") viaja
   en su propio envío, y todas las piezas individuales juntas en otro.
   Recibe los productos que SÍ vienen de Corea ({ peso, qty, presentacion })
   y regresa la lista de pesos, uno por envío (piezas sueltas primero). */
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

/* Suma la tarifa de cada envío desde Corea (cada uno con su propio tramo
   de la tabla de tarifas). */
function koreaParcelsUSD(parcels, useTarjeta = false) {
  return parcels.reduce((sum, kg) => sum + koreaShippingUSD(kg, useTarjeta), 0);
}

/* korea: lista de pesos de los envíos desde Corea (ver
   koreaParcelWeights; los productos "en stock" ya están en México y no
   pagan este tramo). Un número se toma como un solo envío. Si no se
   pasa, se asume un solo envío con pesoKg (compatibilidad). El envío
   nacional se sigue cotizando una sola vez con el peso total. */
/* Pedido compartido con envío fijo por kg (ver koreaFlatMXN en
   netlify/functions/lib/pricing.js; deben dar lo mismo). */
function koreaPorKgCompartido() {
  return typeof cartCoupon !== "undefined" && cartCoupon && cartCoupon.terms.sinMinimo ? Number(cartCoupon.terms.envioKg) || 0 : 0;
}
/* Se cobra el kilo completo: 0.49 kg -> 1 kg. */
const koreaKgCompletos = (parcels) => Math.ceil(parcels.reduce((s, x) => s + x, 0) - 1e-9);
function koreaFlatMXN(parcels, porKgMXN, useTarjeta = false) {
  const kg = koreaKgCompletos(parcels);
  const pct = shippingSettings.transferDiscountPct || 0;
  const rate = useTarjeta ? ceilTo(porKgMXN * (1 + pct / 100), 1) : porKgMXN;
  return Math.ceil(kg * rate - 1e-9);
}

function shippingEstimate(pesoKg, cp, korea = pesoKg) {
  if (pesoKg <= 0) return null;
  const parcels = (Array.isArray(korea) ? korea : [korea]).filter((kg) => kg > 0);
  const porKg = koreaPorKgCompartido();
  const flat = porKg > 0;
  const hasKorea = parcels.length > 0 && (flat || (shippingKoreaRates.tiers.length > 0 && shippingSettings.exchangeRate > 0));
  const nacionalMXN = nacionalShippingMXN(cp, pesoKg);
  const hasNacional = nacionalMXN !== null;
  if (!hasKorea && !hasNacional) return null;

  const coreaUSD = hasKorea && !flat ? koreaParcelsUSD(parcels) : 0;
  const coreaMXN = !hasKorea ? 0 : flat ? koreaFlatMXN(parcels, porKg) : Math.ceil(coreaUSD * (shippingSettings.exchangeRate || 0) - 1e-9);
  const totalMXN = coreaMXN + (nacionalMXN || 0);

  // Precio de envío de referencia al pagar con tarjeta (Mercado Pago):
  // usa la columna "Costo Tarjeta" de tus tablas de tarifas si la
  // agregaste (ver README sección 1.1), y si no, cae al mismo % de
  // "Descuento por transferencia" que usan los productos -- el envío
  // también se cobra a través de la terminal, así que le aplica la misma
  // diferencia entre ambos métodos de pago.
  const nacionalMXNTarjeta = hasNacional ? nacionalShippingMXN(cp, pesoKg, true) || 0 : 0;
  const coreaUSDTarjeta = hasKorea && !flat ? koreaParcelsUSD(parcels, true) : 0;
  const coreaMXNTarjeta = !hasKorea ? 0 : flat ? koreaFlatMXN(parcels, porKg, true) : Math.ceil(coreaUSDTarjeta * (shippingSettings.exchangeRate || 0) - 1e-9);
  const totalMXNTarjeta = coreaMXNTarjeta + nacionalMXNTarjeta;

  return {
    hasKorea, hasNacional, coreaUSD,
    coreaMXN, nacionalMXN: nacionalMXN || 0, totalMXN,
    coreaMXNTarjeta, nacionalMXNTarjeta, totalMXNTarjeta,
    coreaEnvios: hasKorea ? (flat ? 1 : parcels.length) : 0,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* Descarga el texto de una URL con reintentos -- Google a veces regresa
   "400 Bad Request" cuando varias pestañas PUBLICADAS del mismo Google
   Sheet se piden casi al mismo tiempo, que es justo lo que hace esta
   página al cargar (catálogo, stock, tarifas de envío, config, Cosmético
   Americano -- todas del mismo archivo). Sin este reintento, cualquiera
   de esas hojas se podía quedar sin datos toda la visita aunque los
   datos y los permisos estuvieran perfectamente bien. */
async function fetchTextWithRetry(url, { retries = 2, delayMs = 700 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(delayMs * (attempt + 1));
    }
  }
  throw lastErr;
}

async function loadShippingSettings() {
  const isPlaceholder = !CONFIG.SHIPPING_CONFIG_CSV_URL || CONFIG.SHIPPING_CONFIG_CSV_URL.includes("PEGA_AQUI");
  if (isPlaceholder) return;
  try {
    const text = await fetchTextWithRetry(CONFIG.SHIPPING_CONFIG_CSV_URL);
    // Object.assign en vez de reasignar "shippingSettings" completo -- así
    // no se pisan los datos bancarios si loadBankDetails() (que llega por
    // otro camino, ver más abajo) ya había resuelto primero.
    Object.assign(shippingSettings, csvToShippingSettings(text));
    // El precio con tarjeta de los productos sin precio de tarjeta en el Sheet depende de este %:
    // si el stock ya se aplicó antes de que llegara, se vuelve a aplicar.
    if (typeof stockData !== "undefined" && stockData && stockData.size && products.length) {
      applyStockData();
      syncCartWithProducts();
      renderAll();
    }
    updateCurrencyToggleButton();
    if (typeof psCalcTc === "function") psCalcTc();
    renderFaqMinOrder();
    renderCart();
    renderBrands();
  } catch (err) {
    console.warn("No se pudo cargar la configuración de envíos:", err);
  }
}

/* Datos de depósito/transferencia -- a diferencia del resto de la
   configuración, estos YA NO se leen del CSV público de "Config" (ver
   README sección 4): se piden a una función de Netlify que los lee de
   una pestaña privada con la cuenta de servicio, para que tu CLABE/
   cuenta no queden como un link abierto que cualquiera puede ver sin
   pasar por tu carrito. Si no configuraste esa función, simplemente no
   se muestra el bloque de transferencia, igual que antes cuando no
   llenabas esas filas. */
async function loadBankDetails() {
  try {
    const res = await fetch("/.netlify/functions/bank-details", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    Object.assign(shippingSettings, BANK_DETAILS_DEFAULTS, data);
    renderCart();
  } catch (err) {
    console.warn("No se pudieron cargar los datos de depósito:", err);
  }
}

async function loadShippingKoreaRates() {
  const isPlaceholder = !CONFIG.SHIPPING_KOREA_RATES_CSV_URL || CONFIG.SHIPPING_KOREA_RATES_CSV_URL.includes("PEGA_AQUI");
  if (isPlaceholder) return;
  try {
    const text = await fetchTextWithRetry(CONFIG.SHIPPING_KOREA_RATES_CSV_URL);
    shippingKoreaRates = csvToKoreaShippingTiers(text);
    renderCart();
  } catch (err) {
    console.warn("No se pudo cargar la tabla de tarifas Corea-EE.UU.:", err);
  }
}

async function loadShippingNacionalRates() {
  const isPlaceholder = !CONFIG.SHIPPING_NACIONAL_CSV_URL || CONFIG.SHIPPING_NACIONAL_CSV_URL.includes("PEGA_AQUI");
  if (isPlaceholder) return;
  try {
    const text = await fetchTextWithRetry(CONFIG.SHIPPING_NACIONAL_CSV_URL);
    shippingNacionalRates = csvToNacionalRates(text);
    renderCart();
  } catch (err) {
    console.warn("No se pudo cargar la tabla de envío nacional:", err);
  }
}

/* ======================================================================
   Stock (entrega inmediata) — cruza por SKU con el catálogo principal.
   Los productos con Piezas Disponibles > 0 se marcan p.enStock = true,
   toman el precio de esta pestaña (no el calculado del catálogo) y no
   pagan envío Corea→México, solo el nacional.
   ====================================================================== */
function csvToStockData(text) {
  const rows = parseCSV(text);
  const map = new Map();
  if (!rows.length) return map;
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const iSku = findCol(headers, ["sku", "codigo", "código"]);
  const iPiezas = findCol(headers, ["piezas disponibles", "piezas", "cantidad", "stock"]);
  const iPrecio = findCol(headers, ["precio mxn", "precio", "price"]);
  // Opcional: precio para pagar con tarjeta vía Mercado Pago. Si se deja
  // vacío, se cobra lo mismo que por transferencia (Precio MXN).
  const iPrecioTarjeta = findCol(headers, ["precio tarjeta mxn", "precio tarjeta", "preciotarjeta"]);
  // Columnas opcionales -- solo se necesitan para productos que NO existen
  // todavía en el catálogo principal (para crearlos desde cero aquí mismo).
  const iNombre = findCol(headers, ["nombre", "producto", "name"]);
  const iMarca = findCol(headers, ["marca", "brand"]);
  const iImagen = findCol(headers, ["imagen", "image", "foto", "imagen url"]);
  const iDescripcion = findCol(headers, ["descripcion", "descripción", "description"]);
  const iCategoria = findCol(headers, ["categoria", "categoría", "category"]);
  const iPeso = findCol(headers, ["peso", "peso (kg)", "peso kg", "weight", "pesokg"]);
  const iPais = findCol(headers, ["país", "pais", "país (opcional)", "pais (opcional)", "country"]);
  // Foto de la tarjeta cuando hay varios tonos (antes de elegir uno).
  const iImagenGeneral = findCol(headers, ["imagen general", "foto general"]);
  // Precio de antes: si es mayor que el precio, sale tachado junto al rebajado.
  const iPrecioAntes = findCol(headers, ["precio antes", "precio anterior", "precio antes mxn"]);
  // Fotos extra de la tarjeta (ej. la foto real con la talla): URLs separadas por "|".
  const iImagenesExtra = findCol(headers, ["fotos extra", "imagenes extra", "imágenes extra"]);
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
        precioAntesMXN: parseFloat(normalizeMoneyCell(get(iPrecioAntes))) || 0,
        nombre: get(iNombre),
        marca: get(iMarca),
        imagen: fotoLocal(get(iImagen)),
        imagenGeneral: get(iImagenGeneral),
        imagenesExtra: get(iImagenesExtra).split("|").map((u) => u.trim()).filter(Boolean),
        descripcion: get(iDescripcion),
        categoria: normalizeCategoria(get(iCategoria)),
        pais: get(iPais),
        pesoKg,
      });
    }
  });
  return map;
}

/* Sufijo del id que se le da a la tarjeta de "entrega inmediata" cuando el
   SKU YA existe en el catálogo principal. No se reusa el mismo producto
   (como se hacía antes) porque eso hacía que, en cuanto tenía stock,
   apareciera con el sello "En stock" en TODOS lados (Best Seller, marcas,
   categorías, catálogo completo...) en vez de seguir mostrándose ahí como
   el producto normal que se puede encargar. Con la tarjeta aparte, el
   producto original se queda intacto y solo la copia con este sufijo se
   filtra para que aparezca únicamente en la sección "En stock" (ver los
   `!p.enStock` en renderBestSellers, showBrandProducts, etc.). */
const STOCK_CLONE_ID_SUFFIX = "__stock";

function applyStockData() {
  // Índice por SKU: antes se recorrían los 25,000 productos varias veces por
  // cada producto de Stock. Como .find(), se queda con el primero de cada id.
  const delCatalogo = new Map(), deStock = new Map(), porId = new Map();
  const indexar = (p) => {
    const m = p.enStock ? deStock : delCatalogo;
    if (!m.has(p.id)) m.set(p.id, p);
    if (!porId.has(p.id)) porId.set(p.id, p);
  };
  products.forEach(indexar);
  const agregar = (p) => { products.push(p); indexar(p); };
  stockData.forEach((entry, sku) => {
    const vendidas = soldStock.get(sku) || 0;
    const stockPiezas = Math.max(0, entry.piezas - vendidas);

    // Solo cuenta como "del catálogo" lo que NO es de Stock: en la segunda
    // vuelta de applyStockData() el producto solo-stock que se creó en la
    // primera ya está en `products` con este mismo id, y tomarlo como
    // original le creaba una copia "__stock" (cada tono salía dos veces).
    const original = delCatalogo.get(sku);
    if (original) {
      const stockId = `${sku}${STOCK_CLONE_ID_SUFFIX}`;
      let clone = porId.get(stockId);
      if (!clone) {
        // "stockSku" guarda el SKU real (sin el sufijo) para que el pedido
        // se registre y se descuente del stock con la clave correcta.
        clone = { ...original, id: stockId, stockSku: sku, destacado: [], enStock: true };
        agregar(clone);
      } else {
        // Aunque el clone ya existiera de una vuelta anterior de
        // applyStockData() en esta misma sesión, sus datos "de catálogo"
        // (imagen, nombre, marca, descripción, etc.) se refrescan siempre
        // desde el original -- si no, corregir por ejemplo una foto en
        // "Productos Corea" no se reflejaba en "En stock" hasta recargar
        // la página desde cero.
        Object.assign(clone, original, { id: stockId, stockSku: sku, destacado: [] });
      }
      clone.enStock = true;
      clone.stockPiezas = stockPiezas;
      // En stock manda tu inventario, no si ABW lo tiene agotado o en
      // preorden: ya está en México, se manda de inmediato.
      clone.disponible = true;
      clone.preorden = false;
      clone.preordenDias = "";
      // Si en la hoja de Stock le pusiste otro nombre, foto o descripción
      // (por ejemplo "1 mascarilla" en vez del set del catálogo), mandan esos.
      if (entry.nombre && entry.nombre !== original.nombre) {
        clone.nombre = entry.nombre;
        clone.capacidad = "";
      }
      if (entry.imagen) clone.imagen = entry.imagen;
      clone.imagenGeneral = entry.imagenGeneral || "";
      clone.imagenesExtra = entry.imagenesExtra || [];
      if (entry.descripcion) clone.descripcion = entry.descripcion;
      clone.precio = entry.precioMXN || original.precio;
      clone.precioTarjeta = entry.precioTarjetaMXN || tarjetaAuto(clone.precio);
      clone.precioAntes = entry.precioAntesMXN || 0;
      if (entry.pesoKg) clone.peso = entry.pesoKg;
      return;
    }

    // SKU que no existe en el catálogo principal: es un producto que solo
    // vendes en stock. Si ya se había creado en una carga anterior, se
    // actualiza in place (mismo motivo que arriba: para que un cambio en
    // las columnas opcionales del Sheet se refleje sin recargar desde
    // cero); si no, se crea desde cero.
    const existingStockOnly = deStock.get(sku);
    if (existingStockOnly) {
      existingStockOnly.stockPiezas = stockPiezas;
      existingStockOnly.precio = entry.precioMXN || existingStockOnly.precio;
      existingStockOnly.precioTarjeta = entry.precioTarjetaMXN || tarjetaAuto(existingStockOnly.precio);
      existingStockOnly.precioAntes = entry.precioAntesMXN || 0;
      if (entry.nombre) existingStockOnly.nombre = entry.nombre;
      if (entry.categoria) existingStockOnly.categoria = entry.categoria;
      if (entry.marca) existingStockOnly.marca = entry.marca;
      if (entry.imagen) existingStockOnly.imagen = entry.imagen;
      existingStockOnly.imagenGeneral = entry.imagenGeneral || "";
      existingStockOnly.imagenesExtra = entry.imagenesExtra || [];
      if (entry.descripcion) existingStockOnly.descripcion = entry.descripcion;
      if (entry.pesoKg) existingStockOnly.peso = entry.pesoKg;
      if (entry.pais) existingStockOnly.pais = entry.pais;
      return;
    }

    if (!entry.nombre) return; // sin nombre no se puede mostrar el producto
    agregar({
      id: sku,
      nombre: entry.nombre,
      categoria: entry.categoria || "General",
      marca: entry.marca || "",
      precio: entry.precioMXN,
      precioTarjeta: entry.precioTarjetaMXN || tarjetaAuto(entry.precioMXN),
      precioAntes: entry.precioAntesMXN || 0,
      peso: entry.pesoKg,
      presentacion: "",
      imagen: entry.imagen,
      imagenGeneral: entry.imagenGeneral || "",
      imagenesExtra: entry.imagenesExtra || [],
      descripcion: entry.descripcion,
      disponible: true,
      destacado: [],
      tipoPiel: [],
      pais: entry.pais,
      enStock: true,
      stockPiezas,
    });
  });
}

/* Precio para mostrar: si el producto trae "precio antes" mayor (rebaja
   de stock), el nuevo va en rojo y el de antes tachado al lado. */
const sinCentavos = (n) => formatPrice(n); // formatPrice ya no pone ".00"
function precioConAntesHTML(p, antesCls = "text-xs") {
  const antes = Number(p && p.precioAntes) || 0;
  if (!(antes > (Number(p.precio) || 0))) return escapeHtml(sinCentavos(p.precio));
  return `<span class="text-red-700">${escapeHtml(sinCentavos(p.precio))}</span> <span class="${antesCls} font-medium text-ink/60 line-through">${escapeHtml(sinCentavos(antes))}</span>`;
}

/* Fotos del Stock que en la hoja son un link de fuera: aquí se usa una copia
   nuestra, cuadrada y sin franjas (y que no se cae si el otro sitio la quita). */
const FOTOS_LOCALES = {
  "https://d1flfk77wl2xk4.cloudfront.net/Assets/biodance-collagen-peptide-jelly-serum-mist-50ml/42/722/XXL_p0224172242.jpg": "./assets/products/stock/local-xxl-p0224172242.webp",
  "https://d1flfk77wl2xk4.cloudfront.net/Assets/celimax-noni-ampoule-calming-radiance-30ml/92/848/XXL_p0122984892.jpg": "./assets/products/stock/local-xxl-p0122984892.webp",
  "https://i.ebayimg.com/images/g/zAEAAOSwqqpnSx7j/s-l1200.jpg": "./assets/products/stock/local-gisou-honey-infused-lip-oil.webp",
  "https://raw.githubusercontent.com/alpaccamx/Alpaccamx/fotos/assets/uploads/bbw-mist-a-thousand-wishes-granted-v2.webp": "./assets/products/stock/local-bbw-mist-a-thousand-wishes-granted-v2.webp",
  "https://raw.githubusercontent.com/alpaccamx/Alpaccamx/fotos/assets/uploads/bbw-mist-champagne-toast.webp": "./assets/products/stock/local-bbw-mist-champagne-toast.webp",
  "https://raw.githubusercontent.com/alpaccamx/Alpaccamx/fotos/assets/uploads/bbw-mist-gingham-gorgeous.webp": "./assets/products/stock/local-bbw-mist-gingham-gorgeous.webp",
  "https://raw.githubusercontent.com/alpaccamx/Alpaccamx/fotos/assets/uploads/bbw-mist-in-the-stars.webp": "./assets/products/stock/local-bbw-mist-in-the-stars.webp",
  "https://raw.githubusercontent.com/alpaccamx/Alpaccamx/fotos/assets/uploads/bbw-mist-japanese-cherry-blossom.webp": "./assets/products/stock/local-bbw-mist-japanese-cherry-blossom.webp",
  "https://raw.githubusercontent.com/alpaccamx/Alpaccamx/fotos/assets/uploads/bbw-mist-strawberry-pound-cake.webp": "./assets/products/stock/local-bbw-mist-strawberry-pound-cake.webp",
  "https://raw.githubusercontent.com/alpaccamx/Alpaccamx/fotos/assets/uploads/bbw-mist-very-violet.webp": "./assets/products/stock/local-bbw-mist-very-violet.webp",
  "https://raw.githubusercontent.com/alpaccamx/Alpaccamx/fotos/assets/uploads/bbw-mist-warm-vanilla-sugar.webp": "./assets/products/stock/local-bbw-mist-warm-vanilla-sugar.webp"
};
const fotoLocal = (u) => FOTOS_LOCALES[u] || u;

/* Trae cuántas piezas de cada SKU en stock ya se vendieron (pagos ya
   confirmados por Mercado Pago o marcados manualmente en /admin.html),
   para restarlas de las "Piezas Disponibles" y no sobrevender. */
async function loadSoldStock() {
  try {
    const res = await fetch("/.netlify/functions/stock-sold", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    soldStock = new Map(Object.entries(data.sold || {}));
  } catch (err) {
    console.warn("No se pudo cargar el stock ya vendido:", err);
  }
}

/* Estado de la carga del stock: mientras baja la tabla (o si falla), la
   sección "Stock en México" no debe decir "no hay productos" -- eso
   confundía a las clientas cuando solo estaba cargando. */
let stockLoadState = "loading"; // "loading" | "ok" | "error"
let stockLoadRetried = false;

async function loadStockData() {
  const isPlaceholder = !CONFIG.STOCK_CSV_URL || CONFIG.STOCK_CSV_URL.includes("PEGA_AQUI");
  if (isPlaceholder) { stockLoadState = "ok"; return; }
  try {
    const vendidas = loadSoldStock(); // a la vez que la hoja, no después
    // Primero desde alpacca.mx (más rápido y confiable en celular); si
    // fallara, directo de Google Sheets.
    let text;
    try {
      text = await fetchTextWithRetry("/stock.csv", { retries: 1 });
      if (!/sku/i.test(text.split("\n")[0] || "")) throw new Error("stock.csv inválido");
    } catch (localErr) {
      text = await fetchTextWithRetry(CONFIG.STOCK_CSV_URL);
    }
    await vendidas;
    stockData = csvToStockData(text);
    stockLoadState = "ok";
    applyStockData();
    syncCartWithProducts();
    renderAll();
    refreshCurrentView();
    retryProductLink();
    adelantarBusqueda();
    repintarConStock();
  } catch (err) {
    console.warn("No se pudo cargar la tabla de stock:", err);
    // Un reintento automático; si también falla, la sección lo dice.
    if (!stockLoadRetried) {
      stockLoadRetried = true;
      setTimeout(loadStockData, 3000);
    } else {
      stockLoadState = "error";
      renderStockRail();
      refreshCurrentView();
    }
  }
}

/* ======================================================================
   Carga de productos
   ====================================================================== */
/* El catálogo son ~9,000 filas (~2 MB de CSV) que se piden con
   "cache: no-store" para siempre traer el stock más fresco -- eso
   significa que CADA visita descarga el CSV completo de nuevo, y
   mientras tanto la página se ve vacía (nada se pinta hasta que termina
   de bajar Y parsear). Para que no se sienta tan lento, se guarda la
   última copia del CSV en el navegador: si ya existe, se pinta de
   inmediato con esa copia (puede tener unos minutos de atraso) mientras
   se descarga la versión fresca en segundo plano, y se vuelve a pintar
   en cuanto llega. Solo la primerísima visita (sin nada en caché
   todavía) se queda esperando al fetch, como antes. */
/* La copia ya pesa casi 5 MB: no cabe en localStorage (en iPhone el límite es
   más o menos la mitad), así que se guarda en Cache Storage, que no tiene ese
   límite. Si el navegador no lo permite (modo privado), no pasa nada: se
   espera la descarga normal. */
const PRODUCTS_CSV_CACHE_KEY = "alpacca_products_csv_cache_v2";
const PRODUCTS_CACHE_NAME = "alpacca-datos-v1";
const PRODUCTS_CACHE_URL = "/copia-catalogo.csv";

async function loadCachedProductsCsv() {
  try {
    if (!("caches" in window)) return "";
    const r = await (await caches.open(PRODUCTS_CACHE_NAME)).match(PRODUCTS_CACHE_URL);
    return r ? await r.text() : "";
  } catch {
    return "";
  }
}

function saveCachedProductsCsv(text) {
  try {
    // Las copias viejas ocupaban casi todo el espacio (y podían estorbarle al carrito).
    localStorage.removeItem("alpacca_products_csv_cache_v1");
    localStorage.removeItem(PRODUCTS_CSV_CACHE_KEY);
  } catch { /* sin almacenamiento */ }
  if (!("caches" in window)) return;
  caches.open(PRODUCTS_CACHE_NAME)
    .then((c) => c.put(PRODUCTS_CACHE_URL, new Response(text, { headers: { "Content-Type": "text/csv; charset=utf-8" } })))
    .catch(() => { /* lleno o bloqueado: solo no queda copia */ });
}
async function loadProducts() {
  const isPlaceholder = !CONFIG.GOOGLE_SHEET_CSV_URL || CONFIG.GOOGLE_SHEET_CSV_URL.includes("PEGA_AQUI");

  if (isPlaceholder) {
    products = DEMO_PRODUCTS;
    setStatus("Mostrando catálogo de ejemplo. Conecta tu Google Sheet: edita CONFIG.GOOGLE_SHEET_CSV_URL en app.js.");
    applyStockData();
    syncCartWithProducts();
    catalogLoaded = true;
    renderAll();
    refreshCurrentView();
    return;
  }

  const cachedCsv = await loadCachedProductsCsv();
  if (cachedCsv) {
    try {
      const cachedParsed = csvToProducts(cachedCsv);
      if (cachedParsed.length) {
        products = cachedParsed;
        catalogoReal = true;
        applyStockData();
        syncCartWithProducts();
        catalogLoaded = true;
        alternarSiExiste("search-faltan", "hidden", true);
        renderAll();
        refreshCurrentView();
        applyInitialRoute();
      }
    } catch (err) {
      // Copia guardada corrupta -- se ignora, sigue con el fetch normal.
    }
  }

  try {
    // Primero la versión ligera servida desde alpacca.mx (sin descripción
    // ni costos, en la CDN); si fallara, directo del Google Sheet.
    let text, parsed;
    try {
      text = await fetchTextWithRetry(CONFIG.CATALOG_LIGHT_URL, { retries: 1 });
      // Igual a la copia que ya se pintó: no hay nada que volver a hacer.
      if (cachedCsv && text === cachedCsv && catalogoReal) { hideStatus(); return; }
      parsed = csvToProducts(text);
      if (!parsed.length) throw new Error("catálogo ligero vacío");
    } catch (lightErr) {
      text = await fetchTextWithRetry(CONFIG.GOOGLE_SHEET_CSV_URL);
      parsed = csvToProducts(text);
    }
    if (!parsed.length) throw new Error("CSV vacío o encabezados no reconocidos");
    products = parsed;
    catalogoReal = true;
    saveCachedProductsCsv(text);
    hideStatus();
  } catch (err) {
    console.warn("No se pudo cargar el catálogo:", err);
    // Si ya había una copia guardada, se deja lo que ya se pintó (es el
    // catálogo real, aunque sea de hace rato). Si no, NUNCA se muestran
    // productos de ejemplo: se avisa y se vuelve a intentar solo.
    if (!cachedCsv && !products.length) {
      products = [];
      setStatus("No pudimos cargar el catálogo. Revisa tu conexión; lo volvemos a intentar en unos segundos.");
      if (productsRetries < 4) {
        productsRetries++;
        setTimeout(loadProducts, 6000 * productsRetries);
      }
    }
  }
  applyStockData();
  syncCartWithProducts();
  catalogLoaded = true;
  alternarSiExiste("search-faltan", "hidden", true);
  renderAll();
  refreshCurrentView();
  if (products.length) applyInitialRoute();
  quitarRutaCargando();
}
let productsRetries = 0;

/* ======================================================================
   Carga de productos — Cosmético Americano (Sheet aparte, opcional). Si no se
   configuró CONFIG.AMERICANO.SHEET_CSV_URL, la sección completa se oculta.
   ====================================================================== */
async function loadAmericanoProducts() {
  if (!CONFIG.AMERICANO.ENABLED) return;
  const url = CONFIG.AMERICANO.SHEET_CSV_URL;
  const isPlaceholder = !url || url.includes("PEGA_AQUI");
  if (isPlaceholder) return;

  try {
    const text = await fetchTextWithRetry(url);
    americanoProducts = csvToAmericanoProducts(text);
  } catch (err) {
    console.warn("No se pudo cargar el catálogo de Cosmético Americano:", err);
    americanoProducts = [];
  }
  syncAmericanoCartWithProducts();
  renderAmericanoSection();
  renderAmericanoCart();
  renderMobileMenu();
}

/* ======================================================================
   Barra superior: redes sociales + mensaje de envíos
   ====================================================================== */
/* Mensajes de la barra superior: van rotando con un deslizado suave (sin
   animación si la persona pidió movimiento reducido). */
let topBarTimer = null;
function renderTopBarMessages() {
  const el = document.getElementById("shipping-message");
  const msgs = (CONFIG.TOP_BAR_MESSAGES || []).filter((m) => m && m.text);
  if (!msgs.length) msgs.push({ text: CONFIG.SHIPPING_MESSAGE || "" });
  const html = (m) => (m.href
    ? `<a href="${escapeAttr(m.href)}" target="_blank" rel="noopener" class="underline decoration-dotted underline-offset-2 hover:text-ink">${escapeHtml(m.text)}</a>`
    : escapeHtml(m.text));
  let i = 0;
  el.innerHTML = html(msgs[0]);
  clearInterval(topBarTimer);
  if (msgs.length < 2) return;
  el.style.transition = "opacity .35s ease, transform .35s ease";
  topBarTimer = setInterval(() => {
    i = (i + 1) % msgs.length;
    if (prefersReducedMotion.matches) { el.innerHTML = html(msgs[i]); return; }
    el.style.opacity = "0";
    el.style.transform = "translateY(-60%)";
    setTimeout(() => {
      el.innerHTML = html(msgs[i]);
      el.style.transition = "none";
      el.style.transform = "translateY(60%)";
      void el.offsetHeight;
      el.style.transition = "opacity .35s ease, transform .35s ease";
      el.style.opacity = "1";
      el.style.transform = "translateY(0)";
    }, 350);
  }, 4500);
}

function renderTopBar() {
  renderTopBarMessages();

  const links = (CONFIG.SOCIAL_LINKS || []).filter((s) => s.href);
  const linksHTML = links
    .map(
      (s) => `<a href="${escapeAttr(s.href)}" target="_blank" rel="noopener" aria-label="${escapeAttr(s.name)}"
        class="hover:text-ink transition">${ICONS[s.icon] || ""}</a>`
    )
    .join("");

  document.getElementById("social-links").innerHTML = linksHTML;
  document.getElementById("footer-social").innerHTML = linksHTML;
}

/* ======================================================================
   Banner principal (hero con varios slides)
   ====================================================================== */
let heroIndex = 0;
let heroTimer = null;
// El banner avanza solo cada 6 s, salvo que: la clienta lo pausó con el
// botón, tiene el mouse o el foco del teclado encima, no está en
// pantalla, o la pestaña está oculta. Si pidió menos movimiento en su
// sistema, arranca en pausa (puede darle "play" si quiere).
const heroHold = { user: prefersReducedMotion.matches, hover: false, focus: false, offscreen: false };

/* Banner estilo StyleKorean: tarjetas verticales 4:5 redondeadas lado a
   lado. La del centro es la principal: un poco más abajo, más grande y
   con sombra; las de los lados más chicas y tenues (ver .hero-card en
   input.css). Al deslizar, la que queda al centro toma ese lugar. */
function heroSlides() {
  return (CONFIG.HERO_SLIDES || []).filter((s) => s.imageCard);
}

function heroSlideHTML(slide, i, clone) {
  const href = slide.ctaHref || "";
  const tag = href ? "a" : "div";
  // Links de fuera (ej. el grupo de WhatsApp) abren aparte, sin sacarla de la tienda.
  const fuera = /^https?:\/\//.test(href) ? ' target="_blank" rel="noopener"' : "";
  return `<${tag} ${href ? `href="${escapeAttr(href)}"${fuera}` : ""} data-hero-card ${clone ? 'aria-hidden="true" inert' : ""}
    class="hero-card snap-center shrink-0 aspect-[4/5] rounded-2xl overflow-hidden bg-pill block">
    <img src="${escapeAttr(slide.imageCard)}" alt="${clone ? "" : escapeAttr(slide.imageAlt || "")}" ${i === 0 && !clone ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}
      class="w-full h-full object-cover" />
  </${tag}>`;
}

function heroCards() {
  return [...document.querySelectorAll("#hero-slides [data-hero-card]")];
}

/* Para que la tarjeta principal siempre tenga una a cada lado, la fila
   lleva 3 copias de los slides (las de los extremos son solo de
   adorno: inert y ocultas a lectores de pantalla). heroPos es la
   posición en esa fila; al terminar de moverse a una copia, se salta sin
   animación a la tarjeta igual de en medio. heroIndex = heroPos % n. */
let heroPos = 0;
let heroScrollingTo = null;

function heroCenterLeft(stage, card) {
  return card.offsetLeft + card.offsetWidth / 2 - stage.clientWidth / 2;
}

function markHeroCenter(pos) {
  heroCards().forEach((c, i) => c.classList.toggle("is-center", i === pos));
}

function scrollHeroTo(pos, smooth) {
  const stage = document.getElementById("hero-slides");
  const card = heroCards()[pos];
  if (!card) return;
  heroPos = pos;
  heroIndex = pos % heroSlides().length;
  heroScrollingTo = smooth ? pos : null;
  stage.scrollTo({ left: heroCenterLeft(stage, card), behavior: smooth ? scrollBehavior() : "auto" });
  markHeroCenter(pos);
  renderHeroDots();
}

/* Si quedó en una copia, salta a la misma tarjeta de en medio sin que se
   note (se apagan las transiciones un instante). */
function normalizeHeroPos() {
  const n = heroSlides().length;
  if (heroPos >= n && heroPos < 2 * n) return;
  const stage = document.getElementById("hero-slides");
  stage.classList.add("hero-no-anim");
  scrollHeroTo(n + (heroPos % n), false);
  void stage.offsetWidth;
  stage.classList.remove("hero-no-anim");
}

function renderHeroSlide() {
  if (!document.getElementById("hero-slides")) return;
  const slides = heroSlides();
  if (!slides.length) {
    document.getElementById("top").classList.add("hidden");
    return;
  }
  const stage = document.getElementById("hero-slides");
  const loop = slides.length > 1;
  stage.innerHTML = loop
    ? [...slides.map((s, i) => heroSlideHTML(s, i, true)), ...slides.map((s, i) => heroSlideHTML(s, i, false)), ...slides.map((s, i) => heroSlideHTML(s, i, true))].join("")
    : heroSlideHTML(slides[0], 0, false);
  // Arranca con el primer slide al centro (es el que se precarga en
  // index.html); gracias a las copias, igual tiene una tarjeta a cada lado.
  const start = 0;
  stage.classList.add("hero-no-anim");
  scrollHeroTo(loop ? slides.length + start : 0, false);
  void stage.offsetWidth;
  stage.classList.remove("hero-no-anim");
}

/* Contador "1 | 6" como el de StyleKorean. */
function renderHeroDots() {
  const slides = heroSlides();
  const counter = document.getElementById("hero-dots");
  const controls = document.getElementById("hero-controls");
  if (controls) controls.classList.toggle("hidden", slides.length < 2);
  counter.innerHTML = `<span class="font-bold">${heroIndex + 1}</span><span class="mx-1.5 opacity-40">|</span><span class="opacity-70">${slides.length}</span>`;
}

function stepHero(delta) {
  if (heroSlides().length < 2) return;
  normalizeHeroPos();
  scrollHeroTo(heroPos + delta, true);
}

function heroShouldRun() {
  const slides = heroSlides();
  return slides.length > 1 && !document.hidden && !Object.values(heroHold).some(Boolean);
}

function restartHeroTimer() {
  if (!document.getElementById("hero-slides")) return;
  clearInterval(heroTimer);
  heroTimer = null;
  updateHeroPauseButton();
  if (!heroShouldRun()) return;
  heroTimer = setInterval(() => stepHero(1), 5000);
}

const HERO_PAUSE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>`;
const HERO_PLAY_ICON = `<svg xmlns="http://www.w3.org/2000/svg" class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>`;

function updateHeroPauseButton() {
  const btn = document.getElementById("hero-pause");
  if (!btn) return;
  const multiple = heroSlides().length > 1;
  btn.classList.toggle("hidden", !multiple);
  btn.classList.toggle("flex", multiple);
  const paused = heroHold.user;
  // Solo se redibuja el ícono si cambió: si se reemplazara a media
  // pulsación (el foco que entra al banner llama a esta función), el
  // navegador perdía el clic del botón.
  if (btn.dataset.state === String(paused)) return;
  btn.dataset.state = String(paused);
  btn.setAttribute("aria-label", paused ? "Reanudar el banner" : "Pausar el banner");
  btn.querySelector("span").innerHTML = paused ? HERO_PLAY_ICON : HERO_PAUSE_ICON;
}

function wireHeroControls() {
  if (!document.getElementById("hero-slides")) return;
  const hero = document.getElementById("top");
  const stage = document.getElementById("hero-slides");
  document.getElementById("hero-prev").addEventListener("click", () => {
    stepHero(-1);
    restartHeroTimer();
  });
  document.getElementById("hero-next").addEventListener("click", () => {
    stepHero(1);
    restartHeroTimer();
  });
  // Al deslizar con el dedo, la tarjeta que queda más cerca del centro
  // se vuelve la principal (se resalta en vivo; el contador al final).
  let scrollIdle = null;
  const nearestToCenter = () => {
    const mid = stage.scrollLeft + stage.clientWidth / 2;
    let nearest = 0;
    heroCards().forEach((c, i, cards) => {
      const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      const best = cards[nearest];
      if (d < Math.abs(best.offsetLeft + best.offsetWidth / 2 - mid)) nearest = i;
    });
    return nearest;
  };
  stage.addEventListener("scroll", () => {
    if (heroScrollingTo === null) markHeroCenter(nearestToCenter());
    clearTimeout(scrollIdle);
    scrollIdle = setTimeout(() => {
      heroScrollingTo = null;
      const nearest = nearestToCenter();
      if (nearest !== heroPos) {
        heroPos = nearest;
        heroIndex = nearest % heroSlides().length;
        markHeroCenter(nearest);
        renderHeroDots();
      }
      normalizeHeroPos();
    }, 150);
  }, { passive: true });
  // Al cambiar el tamaño de la ventana, se vuelve a centrar.
  window.addEventListener("resize", () => scrollHeroTo(heroPos, false));
  document.getElementById("hero-pause").addEventListener("click", () => {
    heroHold.user = !heroHold.user;
    restartHeroTimer();
  });
  // Se decide con el elemento sobre el que está el mouse (en vez de
  // entrar/salir del banner), así nunca se queda "pausado por hover"
  // aunque cambie algo debajo del cursor.
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const over = hero.contains(e.target);
    if (over === heroHold.hover) return;
    heroHold.hover = over;
    restartHeroTimer();
  });
  document.documentElement.addEventListener("pointerleave", () => {
    if (!heroHold.hover) return;
    heroHold.hover = false;
    restartHeroTimer();
  });
  // Solo el foco del teclado pausa (si pausara también al hacer clic en
  // un punto, el banner se quedaba detenido sin que se notara por qué).
  hero.addEventListener("focusin", (e) => {
    heroHold.focus = e.target.matches(":focus-visible");
    restartHeroTimer();
  });
  hero.addEventListener("focusout", (e) => {
    if (hero.contains(e.relatedTarget)) return;
    heroHold.focus = false;
    restartHeroTimer();
  });
  document.addEventListener("visibilitychange", restartHeroTimer);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      heroHold.offscreen = !entry.isIntersecting;
      restartHeroTimer();
    }).observe(hero);
  }
}

/* ======================================================================
   Ítems del menú ☰ (en celular y en escritorio; los accesos principales
   también están en los íconos redondos del inicio).
   "Marcas" es un caso especial: en vez de enlazar directo a la sección,
   trae la lista de marcas para mostrarse como menú desplegable.
   ====================================================================== */
const CATEGORY_MENU_OPTIONS = ["Skincare", "Suplementos"];

/* Cada renglón: ícono, título y una línea corta de qué es. `group` es el
   encabezado bajo el que sale; el orden de aquí es el orden en el menú. */
function getMenuItems() {
  const items = [];
  const add = (group, item) => items.push({ group, type: "link", ...item });

  // Siempre visible (aunque la hoja de Stock todavía no termine de cargar):
  // la sección muestra sus productos en cuanto llegan.
  add("Comprar", { icon: "📦", label: "Stock en México", sub: "Sin mínimo de compra", href: "#stock-section" });
  add("Comprar", { icon: "🇰🇷", label: "Skincare de Corea", sub: "Desde nuestra bodega en Corea", href: "#catalog-section" });
  if (americanoProducts.length) {
    add("Comprar", { icon: "💄", label: CONFIG.AMERICANO.TITLE || "Cosmético Americano", href: "#americano-section" });
  }
  const preventa = typeof preventaMenuItem === "function" && preventaMenuItem();
  if (preventa) add("Comprar", preventa);
  add("Comprar", { icon: "🎁", label: "Kits para emprender", href: "#kits-section" });

  add("Compras en Estados Unidos", { icon: "🇺🇸", label: "Dirección americana", sub: "Compra tú y te lo traemos", href: "#swm-section" });
  add("Compras en Estados Unidos", { icon: "🛍️", label: "Personal shopper", sub: "Mae compra por ti", href: "#ps-section" });
  add("Compras en Estados Unidos", { icon: "🧮", label: "Calculadora", sub: "Cuánto te sale en pesos", href: "#ps-calc" });

  const brandsSection = document.getElementById("brands-section");
  if (brandsSection && !brandsSection.classList.contains("hidden")) {
    const brands = [...new Set(products.map((p) => p.marca).filter(Boolean))].sort();
    add("Explorar", { type: "brands", icon: "🏷️", label: "Marcas", options: brands });
  }
  const availableCategories = CATEGORY_MENU_OPTIONS.filter((cat) =>
    products.some((p) => p.categoria === cat)
  );
  if (availableCategories.length) {
    add("Explorar", { type: "categories", icon: "🧴", label: "Categorías", options: availableCategories });
  }
  const countries = getCountryOptions();
  if (countries.length >= 2) {
    add("Explorar", { type: "country", icon: "🌎", label: "País", options: countries });
  }
  if (!document.getElementById("skintype-section").classList.contains("hidden")) {
    add("Explorar", { icon: "✨", label: "Test de piel", sub: "Arma tu rutina", href: "#skintype-section" });
  }

  // Los videos tutoriales (ver HOWTO_VIDEOS): valor = clave del video.
  add("Ayuda", { type: "tutorials", icon: "▶️", label: "Tutoriales", options: [
    ["corea", "Cómo comprar en nuestra bodega en Corea"],
    ["direccion", "Cómo usar tu dirección americana"],
    ["compra", "Que Mae compre por mí"],
    ["envivo", "Compras en vivo en tiendas de EE.UU."],
    ["stock", "Cómo pedir lo que ya está en México (stock)"],
  ] });
  add("Ayuda", { type: "account", icon: "👤", label: getCustomerToken() ? "Mis pedidos" : "Mi cuenta" });
  const wa = whatsappHref(`Hola ${CONFIG.BUSINESS_NAME}! Tengo una pregunta.`);
  if (wa) add("Ayuda", { type: "external", icon: "💬", label: "Escríbele a Mae", sub: "Por WhatsApp", href: wa });

  return items;
}

function menuItemHTML(item) {
  const base = "flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-blush/30 transition";
  const cuerpo = `<span aria-hidden="true" class="w-10 h-10 shrink-0 rounded-full bg-blush/50 flex items-center justify-center text-lg">${item.icon || "🛍️"}</span>
      <span class="flex-1 min-w-0"><span class="block font-semibold text-[15px] text-ink leading-tight">${escapeHtml(item.label)}</span>${item.sub ? `<span class="block text-xs text-ink/60 mt-0.5">${escapeHtml(item.sub)}</span>` : ""}</span>`;
  const flecha = (d) => `<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 shrink-0 text-ink/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  if (item.type === "brands" || item.type === "categories" || item.type === "country" || item.type === "tutorials") {
    const key = item.type;
    const optionAttr =
      item.type === "brands" ? "data-menu-brand" : item.type === "categories" ? "data-menu-category" : item.type === "tutorials" ? "data-howto-video" : "data-menu-country";
    const dropdownOptions = item.options
      .map((o) => (Array.isArray(o) ? o : [o, o]))
      .map(
        ([v, label]) =>
          `<button type="button" ${optionAttr}="${escapeAttr(v)}"
            class="block w-full text-left pl-[4.5rem] pr-5 py-2 coarse:py-3 text-sm text-ink/75 hover:bg-blush/40 hover:text-ink transition">${escapeHtml(label)}</button>`
      )
      .join("");
    return `<div data-${key}-dropdown>
      <button type="button" data-${key}-toggle aria-expanded="false" class="${base}">${cuerpo}${flecha("M6 9l6 6 6-6")}</button>
      <div data-${key}-panel class="menu-panel hidden bg-blush/10">${dropdownOptions}</div>
    </div>`;
  }
  if (item.type === "account") return `<button type="button" data-menu-account class="${base}">${cuerpo}${flecha("M9 6l6 6-6 6")}</button>`;
  if (item.type === "external") return `<a href="${escapeAttr(item.href)}" target="_blank" rel="noopener" data-menu-link class="${base}">${cuerpo}${flecha("M9 6l6 6-6 6")}</a>`;
  return `<a href="${escapeAttr(item.href)}" data-menu-link class="${base}">${cuerpo}${flecha("M9 6l6 6-6 6")}</a>`;
}

function wireMenuItems(container, onNavigate) {
  container.querySelectorAll("[data-menu-link]").forEach((link) => {
    link.addEventListener("click", () => {
      if (onNavigate) onNavigate();
    });
  });

  const cuenta = container.querySelector("[data-menu-account]");
  if (cuenta) cuenta.addEventListener("click", () => {
    if (onNavigate) onNavigate();
    openAccountPanelDefault();
  });

  container.querySelectorAll("[data-brands-dropdown], [data-categories-dropdown], [data-country-dropdown], [data-tutorials-dropdown]").forEach((wrap) => {
    const toggle = wrap.querySelector("[data-brands-toggle], [data-categories-toggle], [data-country-toggle], [data-tutorials-toggle]");
    const panel = wrap.querySelector("[data-brands-panel], [data-categories-panel], [data-country-panel], [data-tutorials-panel]");
    // El panel fixed se saca al <body> para que no quede atrapado por el
    // "contenedor" que crea el backdrop-blur del header en elementos fixed
    // (si no, "top"/"left" quedan relativos al header en vez de la ventana).
    if (panel.classList.contains("fixed")) {
      document.body.appendChild(panel);
      panel.__trigger = wrap;
    }
    toggle.addEventListener("click", (e) => {
      e.stopPropagation();
      if (panel.classList.contains("fixed")) {
        const rect = toggle.getBoundingClientRect();
        panel.style.top = `${rect.bottom + 2}px`;
        panel.style.left = `${rect.left}px`;
      }
      panel.classList.toggle("hidden");
      toggle.setAttribute("aria-expanded", String(!panel.classList.contains("hidden")));
    });
    panel.__toggle = toggle;
    panel.querySelectorAll("[data-menu-brand]").forEach((btn) => {
      btn.addEventListener("click", () => {
        panel.classList.add("hidden");
        if (onNavigate) onNavigate();
        showBrandProducts(btn.dataset.menuBrand);
      });
    });
    panel.querySelectorAll("[data-menu-category]").forEach((btn) => {
      btn.addEventListener("click", () => {
        panel.classList.add("hidden");
        if (onNavigate) onNavigate();
        showCategoryProducts(btn.dataset.menuCategory);
      });
    });
    panel.querySelectorAll("[data-menu-country]").forEach((btn) => {
      btn.addEventListener("click", () => {
        panel.classList.add("hidden");
        if (onNavigate) onNavigate();
        showCountryProducts(btn.dataset.menuCountry);
      });
    });
    // Tutoriales: el video lo abre el listener global de [data-howto-video].
    panel.querySelectorAll("[data-howto-video]").forEach((btn) => {
      btn.addEventListener("click", () => {
        panel.classList.add("hidden");
        if (onNavigate) onNavigate();
      });
    });
  });
}

document.addEventListener("click", (e) => {
  document.querySelectorAll("[data-brands-panel], [data-categories-panel], [data-country-panel], [data-tutorials-panel]").forEach((panel) => {
    const owner = panel.__trigger || panel.parentElement;
    if (!panel.contains(e.target) && !owner.contains(e.target)) {
      panel.classList.add("hidden");
      if (panel.__toggle) panel.__toggle.setAttribute("aria-expanded", "false");
    }
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  document.querySelectorAll("[data-brands-panel], [data-categories-panel], [data-country-panel], [data-tutorials-panel]").forEach((panel) => {
    if (panel.classList.contains("hidden")) return;
    panel.classList.add("hidden");
    if (panel.__toggle) {
      panel.__toggle.setAttribute("aria-expanded", "false");
      panel.__toggle.focus();
    }
  });
});

/* ======================================================================
   Menú móvil (☰)
   ====================================================================== */
function renderMobileMenu() {
  const nav = document.getElementById("mobile-menu-items");
  const items = getMenuItems();
  const grupos = [...new Set(items.map((item) => item.group))];
  nav.innerHTML = grupos.map((g) => `<div class="py-2 border-b border-ink/10 last:border-b-0">
      <p class="px-5 pt-2 pb-1 text-xs font-semibold text-ink/55">${escapeHtml(g)}</p>
      ${items.filter((item) => item.group === g).map((item) => menuItemHTML(item)).join("")}
    </div>`).join("");
  wireMenuItems(nav, closeMobileMenu);
}

function openMobileMenu() {
  document.getElementById("mobile-menu").classList.remove("-translate-x-full");
  document.getElementById("menu-overlay").classList.remove("opacity-0", "pointer-events-none");
}

function closeMobileMenu() {
  document.getElementById("mobile-menu").classList.add("-translate-x-full");
  document.getElementById("menu-overlay").classList.add("opacity-0", "pointer-events-none");
}

/* ======================================================================
   Tarjeta de producto — reutilizada por Best Seller y tipo de piel.
   ====================================================================== */
/* Badge "Entrega inmediata · N piezas" / "Agotado" para productos que
   vienen de la pestaña Stock (p.enStock). Se separa en su propia función
   porque, cuando el producto tiene varios tonos (hasVariants), el stock
   es distinto para cada tono -- no se puede mostrar hasta que el
   cliente elija uno (ver wireVariantSelectors). */
function stockBadgeHTML(p) {
  if (!p.enStock) return "";
  return p.stockPiezas > 0
    ? `<span class="inline-flex items-center gap-1.5 w-fit text-xs font-medium text-green-700"><span aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-green-600"></span>${p.stockPiezas} ${p.stockPiezas === 1 ? "pieza disponible" : "piezas disponibles"}</span>`
    : `<span class="inline-block w-fit text-xs font-medium text-sale">Agotado</span>`;
}

/* Las cajas se distinguen a primera vista de la pieza individual:
   etiqueta morada rellena con 📦 y marco lila en la foto (ver
   productCardHTML); la pieza individual va en gris discreto. */
function isCajaPresentacion(p) {
  return /^caja/i.test(p.presentacion || "");
}

function presentacionTagHTML(p) {
  if (!p.presentacion) return "";
  return isCajaPresentacion(p)
    ? `<span class="inline-flex items-center gap-1 w-fit text-xs font-semibold px-2 py-0.5 rounded bg-lilac-band text-cream">📦 ${escapeHtml(p.presentacion)}</span>`
    : `<span class="inline-block w-fit text-xs font-medium px-2 py-0.5 rounded bg-ink/[0.06] text-ink/75">${escapeHtml(p.presentacion)}</span>`;
}

function productCardHTML(p, { rank } = {}) {
  const img = p.imagen || placeholderImg(p.categoria || "Alpacca", "#e9c3be");
  const hasVariants = p.variants && p.variants.length > 1;
  // Solo se ofrece "Avísame" cuando de verdad está agotado -- no cuando
  // el botón está deshabilitado nada más porque falta elegir un tono
  // (hasVariants), que es una razón distinta.
  const outOfStock = !hasVariants && (!p.disponible || (p.enStock && p.stockPiezas <= 0));
  // Tarjeta blanca: foto, marca, nombre (2 renglones), un dato y, abajo, el
  // precio con su botón redondo. Con varios tonos, "Elegir" abre la ficha,
  // donde se eligen por foto. Los data-* son los que usan el carrito
  // (pintarEnCarrito), pieza/caja y "Avísame" -- no quitarlos.
  const presKeyAttr = p.presKey && (presClusters.get(p.presKey) || []).length > 1 ? ` data-pres-card="${escapeAttr(p.presKey)}"` : "";
  const abre = escapeAttr(hasVariants ? p.variants[0].product.id : p.id);
  const dato = hasVariants ? `${p.variants.length} versiones` : p.capacidad || "";
  const etiqueta = (presClusters.get(p.presKey) || []).length > 1 || /^pieza individual$/i.test(p.presentacion || "") ? "" : presentacionTagHTML({ presentacion: String(p.presentacion || "").replace(/^(caja con \d+) piezas$/i, "$1") });
  return `
    <div class="tarjeta group flex flex-col h-full"${presKeyAttr}${rank ? ` data-rank="${rank}"` : ""}>
      <div data-open-product="${abre}" class="foto-tarjeta cursor-pointer aspect-square ${isCajaPresentacion(p) ? "bg-lilac/15" : "bg-pill"} overflow-hidden relative">
        ${rank ? `<span class="absolute top-0 left-0 z-10 pl-3 pt-2 text-ink text-xl font-extrabold leading-none tabular-nums">${rank}</span>` : ""}
        <img data-card-img src="${escapeAttr(img)}" alt="${escapeAttr(p.nombre)}" loading="lazy"
          class="w-full h-full object-contain group-hover:scale-[1.04] transition duration-300" />
        ${cardGalleryHTML(p, hasVariants)}
        <div data-card-badge class="absolute left-2 ${rank ? "bottom-2" : "top-2"}">${cardBadgeHTML(p)}</div>
        ${wishlistButtonHTML(p.id)}
      </div>
      <div class="px-0.5 pt-3 pb-1 flex flex-col flex-1">
        <span class="text-[11px] font-medium text-ink/60 leading-tight truncate">${escapeHtml(p.marca || p.categoria)}</span>
        <h3 class="mt-0.5 min-h-[2.5rem]" title="${escapeAttr(p.nombre)}"><button type="button" data-open-product="${abre}" class="line-clamp-2 text-left text-sm font-semibold text-ink leading-5 hover:underline underline-offset-2">${escapeHtml(nombreSinMarca(p.nombre, p.marca))}</button></h3>
        <div class="mt-1 min-h-[1rem] flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-4 text-ink/60">${dato ? `<span>${escapeHtml(dato)}</span>` : ""}<span data-card-stock-badge class="empty:hidden">${hasVariants ? "" : stockBadgeHTML(p).replace(/piezas? disponibles?/, (t) => (/^pieza /.test(t) ? "disponible" : "disponibles"))}</span>${etiqueta}</div>
        ${productReviewSummaryHTML(p)}
        ${presChipsHTML(p)}
        <div data-card-pie class="mt-auto pt-2 flex flex-wrap items-center justify-between gap-x-1 gap-y-1.5">
          <div class="leading-tight tabular-nums">
            <span data-card-price class="font-bold text-lg text-ink block">${precioConAntesHTML(p)}</span>
            <span data-card-unit>${boxUnitPriceHTML(p)}</span>
            <span data-card-tarjeta></span>
          </div>
          ${
            outOfStock
              ? `<button type="button" data-restock="${escapeAttr(p.id)}" aria-label="Avísame cuando vuelva ${escapeHtml(p.nombre)}" title="Avísame cuando vuelva" data-restock-name="${escapeAttr((p.marca ? p.marca + " -- " : "") + p.nombre)}" data-restock-sku="${escapeAttr(p.sku || p.id)}" data-restock-marca="${escapeAttr(p.marca || "")}"
                  class="tap ml-auto h-9 px-3 inline-flex items-center rounded-full border border-rose/60 text-rose-ink text-xs font-semibold hover:bg-rose/10 transition">Avísame</button>`
              : hasVariants
              ? `<button type="button" data-open-product="${abre}" aria-label="Elegir la versión de ${escapeHtml(p.nombre)}" class="tap ml-auto h-9 px-4 inline-flex items-center rounded-full bg-blush text-rose-ink text-[13px] font-bold hover:bg-rose-deep hover:text-cream transition">Elegir</button>`
              : `<button type="button" data-add="${escapeAttr(p.id)}" aria-label="${p.preorden ? "Preordenar" : "Agregar"} ${escapeHtml(p.nombre)} al carrito" title="${p.preorden ? "Preordenar" : "Agregar al carrito"}"
                  class="tap ml-auto w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-full bg-blush text-rose-ink hover:bg-rose-deep hover:text-cream active:scale-90 transition">
                  <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                </button>`
          }
        </div>
      </div>
    </div>`;
}

/* Fotos extra de un producto (ej. la foto real con la talla): flechitas en la
   tarjeta y miniaturas en la ficha. La columna "Fotos extra" del Stock. */
function galeriaFotos(p, principal) {
  const extra = (p && Array.isArray(p.imagenesExtra) ? p.imagenesExtra : []).filter(Boolean);
  return extra.length ? [principal || p.imagen || "", ...extra].filter(Boolean) : [];
}
function cardGalleryHTML(p, hasVariants) {
  if (hasVariants) return "";
  const fotos = galeriaFotos(p, p.imagen);
  if (fotos.length < 2) return "";
  const btn = "absolute z-10 w-8 h-8 rounded-full bg-white/90 text-ink text-lg leading-none flex items-center justify-center shadow";
  return `<span data-card-gal-box data-fotos="${escapeAttr(JSON.stringify(fotos))}" data-i="0">
      <button type="button" data-card-gal="-1" aria-label="Foto anterior" class="${btn}" style="top:50%;transform:translateY(-50%);left:6px">‹</button>
      <button type="button" data-card-gal="1" aria-label="Foto siguiente" class="${btn}" style="top:50%;transform:translateY(-50%);right:6px">›</button>
      <span data-card-gal-dots class="absolute z-10 flex gap-1" style="bottom:6px;left:50%;transform:translateX(-50%)">${fotos.map((_, i) => `<i class="block w-1.5 h-1.5 rounded-full ${i === 0 ? "bg-ink" : "bg-ink/30"}"></i>`).join("")}</span>
    </span>`;
}
function sheetThumbsHTML(p, principal) {
  const fotos = galeriaFotos(p, p.imagen);
  if (fotos.length < 2) return "";
  return `<div class="flex gap-2 mt-2 overflow-x-auto">${fotos.map((u, i) => `<button type="button" data-sheet-thumb="${escapeAttr(u)}" aria-label="Foto ${i + 1}" class="shrink-0 w-14 h-14 rounded-md bg-pill overflow-hidden border-2 ${u === principal ? "border-ink" : "border-transparent"}"><img src="${escapeAttr(u)}" alt="" loading="lazy" class="w-full h-full object-contain" /></button>`).join("")}</div>`;
}
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-card-gal]");
  if (g) {
    e.preventDefault(); e.stopPropagation();
    const box = g.closest("[data-card-gal-box]");
    const holder = box && box.parentElement;
    const img = holder && holder.querySelector("[data-card-img]");
    if (!box || !img) return;
    let fotos = [];
    try { fotos = JSON.parse(box.dataset.fotos || "[]"); } catch (err) { fotos = []; }
    if (fotos.length < 2) return;
    const i = (Number(box.dataset.i || 0) + Number(g.dataset.cardGal) + fotos.length) % fotos.length;
    box.dataset.i = String(i);
    img.src = fotos[i];
    box.querySelectorAll("[data-card-gal-dots] i").forEach((d, k) => { d.className = `block w-1.5 h-1.5 rounded-full ${k === i ? "bg-ink" : "bg-ink/30"}`; });
    return;
  }
  const t = e.target.closest("[data-sheet-thumb]");
  if (t) {
    const main = document.querySelector("[data-sheet-main-img]");
    if (main) main.src = t.dataset.sheetThumb;
    t.parentElement.querySelectorAll("[data-sheet-thumb]").forEach((b) => b.classList.toggle("border-ink", b === t));
    t.parentElement.querySelectorAll("[data-sheet-thumb]").forEach((b) => b.classList.toggle("border-transparent", b !== t));
  }
});

function agotadoBadgeHTML() {
  return `<span class="bg-ink/85 text-cream text-xs font-semibold px-2 py-0.5 rounded-sm">Agotado</span>`;
}

/* Preorden: ABW tarda unos días en tenerlo en la bodega de Corea (21 si el
   Sheet no dice otra cosa en "Dias Preorden"; "7-14" se muestra "7 a 14"). */
const PREORDEN_DIAS = "21";
function preordenDiasTxt(p) {
  return ((p && p.preordenDias) || PREORDEN_DIAS).replace("-", " a ");
}
function preordenAviso(p) {
  return `Preorden: tarda unos ${preordenDiasTxt(p)} días en llegar a la bodega de Corea, y después sigue el envío a México.`;
}
function preordenBadgeHTML(p) {
  return `<span class="bg-[#fff1d6] text-[#8a5a00] border border-[#e8c67a] text-[11px] font-semibold px-2 py-0.5 rounded-sm">Preorden · ${preordenDiasTxt(p)} días</span>`;
}
function cardBadgeHTML(p) {
  return !p.disponible ? agotadoBadgeHTML() : p.preorden ? preordenBadgeHTML(p) : "";
}

/* Agrupa variantes de tono/color o tipo/aroma del mismo producto en una
   sola tarjeta con selector, para que el catálogo no se vea saturado del
   mismo producto repetido por cada tono. Cada presentación (Pieza
   individual, Caja con 20 piezas, Caja con 160 piezas, etc.) se trata
   como un producto distinto e independiente: NUNCA se agrupan entre sí,
   cada una se muestra en su propia tarjeta (con su propio selector de
   tono si aplica). Cubre dos casos:
     - "... (#13 Neutral Ivory)"       → tono/color con código numérico
     - "... - 6 Types (Aqua Fit)"      → variante de tipo/aroma, señalada
                                          por "- N Types/Colors/..." antes
                                          del paréntesis final, para no
                                          agrupar paréntesis sueltos como
                                          "(5pz)" en productos sin variantes */
const SHADE_VARIANT_RE = /^(.*)\s\((#[^)]*)\)$/;
const TYPE_VARIANT_RE = /^(.*-\s*\d+\s+[A-Za-zÀ-ÿ]+)\s\(([^)]+)\)$/;

/* Los body mists de Bath & Body Works y de Victoria's Secret en Stock no se juntan en un selector:
   cada aroma va en su propia tarjeta (con su foto) para que llamen más la
   atención. El nombre se acorta a "Body Mist · Champagne Toast" (la marca ya
   sale arriba de la tarjeta). */
const sinAgrupar = (p) => p.enStock && /(bath\s*&\s*body|victoria['\u2019]?s\s*secret)/i.test(p.marca || "");
/* El nombre sin la marca (que ya sale aparte, arriba): "Body Mist Bath &
   Body Works" -> "Body Mist". Si al quitarla no queda casi nada, se deja. */
function nombreSinMarca(nombre, marca) {
  const n = String(nombre || "");
  const m = String(marca || "").trim();
  if (m.length < 3) return n;
  const i = n.toLowerCase().indexOf(m.toLowerCase());
  if (i < 0) return n;
  const letra = /[\p{L}\p{N}]/u;
  if (letra.test(n[i - 1] || "") || letra.test(n[i + m.length] || "")) return n;
  // Solo si va al principio o al final: en medio ("and by mixsoon Bean…",
  // "Ladies Kaminomoto EX") es parte del nombre de la línea.
  const antes = n.slice(0, i).trim();
  const despues = n.slice(i + m.length).trim();
  const alInicio = !antes && !/^(x|by|&)\s/i.test(despues);
  const alFinal = antes && !/\b(x|by|de|&)$/i.test(antes) && (!despues || /^[(·:,-]/.test(despues));
  if (!alInicio && !alFinal) return n;
  const limpio = `${n.slice(0, i)} ${n.slice(i + m.length)}`.replace(/\s+/g, " ").replace(/^[\s·:,-]+|[\s·:,-]+$/g, "").replace(/\(\s*\)/g, "").trim();
  return limpio.length >= 4 ? limpio.charAt(0).toUpperCase() + limpio.slice(1) : n;
}
const tonoLimpio = (t) => String(t || "").replace(/^#\s*/, "");

function nombreSuelto(p) {
  const m = SHADE_VARIANT_RE.exec(p.nombre || "");
  if (!m) return p;
  const base = m[1].replace(/\s*(bath\s*&\s*body\s*works|victoria['\u2019]?s\s*secret)\s*/i, " ").trim();
  return { ...p, nombre: `${base} · ${m[2].replace(/^#\s*/, "")}` };
}

function groupVariants(list) {
  const parsed = list.map((p) => {
    if (sinAgrupar(p)) return { p: nombreSuelto(p), baseName: nombreSuelto(p).nombre, shadeLabel: null };
    const m = SHADE_VARIANT_RE.exec(p.nombre || "") || TYPE_VARIANT_RE.exec(p.nombre || "");
    const baseName = m ? m[1] : p.nombre || "";
    const shadeLabel = m ? m[2] : null;
    return { p, baseName, shadeLabel };
  });

  const order = [];
  const groups = new Map();
  for (const { p, baseName, shadeLabel } of parsed) {
    // Lo que solo está en Stock no trae presentación; cuenta como pieza
    // individual para juntarse con sus tonos que sí vienen del catálogo.
    const key = `${p.marca}||${baseName}||${p.presentacion || (p.enStock ? "Pieza individual" : "")}`;

    let entry = groups.get(key);
    const isNewFamily = !entry;
    if (isNewFamily) {
      entry = { ...p, nombre: baseName, variants: [] };
      groups.set(key, entry);
      order.push(entry);
    }
    // Solo se agrupa en un selector si hay más de un tono dentro de la
    // misma presentación exacta; un producto con un solo tono se muestra
    // tal cual, sin lista.
    if (shadeLabel) {
      // Si el primero de la familia llegó sin tono (se guardó tal cual) y
      // ahora aparece otro con tono, se convierte en familia con selector
      // incluyendo al primero; si no, "variants" no existe y truena.
      if (!entry.variants) {
        const plain = entry;
        entry = { ...plain, nombre: baseName, variants: [{ label: plain.nombre || baseName, product: plain }] };
        order[order.indexOf(plain)] = entry;
        groups.set(key, entry);
      }
      entry.variants.push({ label: shadeLabel, product: p });
    } else if (isNewFamily) {
      order[order.length - 1] = p;
      groups.set(key, p);
    }
  }
  // Si de una familia solo quedó un tono, se muestra ese producto tal cual,
  // con su tono en el nombre ("... (M204 Rose Mousse)"), en vez del nombre
  // base sin tono.
  // Sin el "- 40 Colores" del nombre base, que ya no aplica.
  return order.map((entry) => {
    // "- 23 Colores" solo si de verdad están todos; si hay menos (como en
    // Stock), se quita para no confundir.
    const total = entry.variants && /\s*-\s*(\d+)\s+[A-Za-zÀ-ÿ]+$/.exec(entry.nombre || "");
    if (total && entry.variants.length > 1 && entry.variants.length < Number(total[1])) {
      entry.nombre = entry.nombre.slice(0, total.index);
    }
    // Varios tonos: la tarjeta muestra la foto general (la de todos los
    // tonos juntos) si alguno la tiene; al elegir un tono cambia a la suya.
    if (entry.variants && entry.variants.length > 1) {
      const general = entry.variants.map((v) => v.product.imagenGeneral).find(Boolean);
      if (general) entry.imagen = general;
    }
    if (!(entry.variants && entry.variants.length === 1)) return entry;
    const v = entry.variants[0];
    if (!v.label || v.label === v.product.nombre) return v.product;
    return { ...v.product, nombre: `${entry.nombre.replace(/\s*-\s*\d+\s+[A-Za-zÀ-ÿ]+$/, "")} (${v.label})` };
  });
}

function wireVariantSelectors(container) {
  container.querySelectorAll("[data-variant-select]").forEach((select) => {
    select.addEventListener("change", () => {
      const variant = products.find((p) => p.id === select.value);
      const card = select.closest(".group");
      if (!card) return;

      const addBtn = card.querySelector("[data-add]");
      if (!variant) {
        addBtn.dataset.add = "";
        addBtn.disabled = true;
        return;
      }
      addBtn.dataset.add = variant.id;
      addBtn.disabled = !variant.disponible;

      const priceEl = card.querySelector("[data-card-price]");
      if (priceEl) priceEl.innerHTML = precioConAntesHTML(variant);

      const unitEl = card.querySelector("[data-card-unit]");
      if (unitEl) unitEl.innerHTML = boxUnitPriceHTML(variant);

      const tarjetaEl = card.querySelector("[data-card-tarjeta]");
      if (tarjetaEl) tarjetaEl.innerHTML = "";

      const badgeEl = card.querySelector("[data-card-badge]");
      if (badgeEl) badgeEl.innerHTML = cardBadgeHTML(variant);

      const stockBadgeEl = card.querySelector("[data-card-stock-badge]");
      if (stockBadgeEl) stockBadgeEl.innerHTML = stockBadgeHTML(variant);

      const imgEl = card.querySelector("[data-card-img]");
      if (imgEl && variant.imagen) imgEl.src = variant.imagen;
    });
  });
}

/* Debajo del precio (que es el de transferencia): cuánto cuesta con
   tarjeta, en una sola línea discreta como en StyleKorean. */
function cardPriceNoteHTML(p) {
  if (!(p.precioTarjeta && p.precioTarjeta > p.precio + 0.5)) return "";
  return `<span class="block text-xs text-ink/60 mt-0.5">Con tarjeta: ${formatPrice(p.precioTarjeta)}</span>`;
}

/* Para presentaciones "Caja con N piezas", muestra el costo por pieza
   individual para que el cliente no tenga que dividir el total. */
function boxUnitPriceHTML(p) {
  const match = /Caja con (\d+) piezas/i.exec(p.presentacion || "");
  if (!match) return "";
  const qty = Number(match[1]);
  if (!qty) return "";
  return `<span class="block text-xs text-ink/60 mt-0.5">${formatPrice(p.precio / qty)} c/u</span>`;
}

function wireAddButtons(container) {
  container.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => addToCart(btn.dataset.add));
  });
}

/* ======================================================================
   Pieza y caja en una sola tarjeta. Antes la pieza individual y cada
   caja del mismo producto salían como tarjetas separadas, una junto a
   otra (la fila parecía repetida). Ahora es una tarjeta con botones
   "Pieza / Caja 40" que cambian precio, foto y botón de agregar.
   ====================================================================== */
const presClusters = new Map(); // clave -> [tarjetas de cada presentación]
let presIndex = null;
let presIndexFor = null;
let presIndexLen = 0;

function presOrder(p) {
  if (!isCajaPresentacion(p)) return 0;
  const m = /(\d+)/.exec(p.presentacion || "");
  return m ? Number(m[1]) : 99999;
}

function presClusterKey(p) {
  return `${p.enStock ? "s" : "k"}||${p.marca || ""}||${normalizeForSearch(p.nombre).trim()}`;
}

function presLabels(list) {
  const base = list.map((p) => {
    if (!isCajaPresentacion(p)) return "Pieza";
    const m = /(\d+)/.exec(p.presentacion || "");
    return m ? `Caja ${m[1]}` : p.presentacion;
  });
  // Si dos se llaman igual (ej. dos tamaños de pieza), se agrega el tamaño.
  return base.map((l, i) => (base.indexOf(l) !== base.lastIndexOf(l) && list[i].capacidad ? `${l} ${list[i].capacidad}` : l));
}

/* Todas las presentaciones de cada producto del catálogo, para que una
   fila (ej. Best Seller) muestre "Pieza / Caja" aunque solo la pieza esté
   marcada como Best Seller. Se arma una vez por cada carga del catálogo. */
function presentationIndex() {
  if (presIndex && presIndexFor === products && presIndexLen === products.length) return presIndex;
  presIndex = new Map();
  presIndexFor = products;
  presIndexLen = products.length;
  [...groupVariants(products.filter((p) => p.enStock)), ...groupVariants(products.filter((p) => !p.enStock))].forEach((e) => {
    const k = presClusterKey(e);
    if (!presIndex.has(k)) presIndex.set(k, []);
    presIndex.get(k).push(e);
  });
  presIndex.forEach((list) => list.sort((a, b) => presOrder(a) - presOrder(b)));
  return presIndex;
}

/* expand=false: solo junta lo que ya viene en la lista (para respetar
   filtros como "Solo cajas"). expand=true: busca las demás presentaciones
   en todo el catálogo. */
function clusterPresentations(items, { expand = false } = {}) {
  const order = [];
  const groups = new Map();
  for (const it of items) {
    const k = presClusterKey(it);
    if (!groups.has(k)) {
      groups.set(k, []);
      order.push(k);
    }
    groups.get(k).push(it);
  }
  const index = expand ? presentationIndex() : null;
  return order.map((k) => {
    const own = groups.get(k);
    let list = own;
    if (index && index.has(k)) {
      list = index.get(k).slice();
      own.forEach((it) => { if (!list.some((x) => x.id === it.id)) list.push(it); });
      list.sort((a, b) => presOrder(a) - presOrder(b));
    } else {
      list = own.slice().sort((a, b) => presOrder(a) - presOrder(b));
    }
    if (list.length < 2) return own[0];
    const tagged = list.map((x) => ({ ...x, presKey: k }));
    presClusters.set(k, tagged);
    // Se abre con la pieza individual (el precio más bajo, para que no se
    // vea caro). Si la pieza no está disponible, con la primera caja que sí
    // lo esté; si nada está disponible, con la pieza.
    return tagged.find((x) => !isCajaPresentacion(x) && entryAvailable(x))
      || tagged.find((x) => entryAvailable(x))
      || tagged.find((x) => !isCajaPresentacion(x))
      || tagged.find((x) => x.id === own[0].id) || tagged[0];
  });
}

function presChipsHTML(p) {
  const list = p.presKey ? presClusters.get(p.presKey) : null;
  if (!list || list.length < 2) return "";
  const labels = presLabels(list);
  return `<div class="flex flex-wrap gap-1 mt-1.5" role="group" aria-label="Presentación">${list
    .map((e, i) => {
      const on = e.id === p.id;
      return `<button type="button" data-pres-swap="${i}" aria-pressed="${on}"
        class="tap h-7 px-2.5 rounded-full text-xs font-semibold border transition ${on ? "border-ink/60 bg-white text-ink" : "border-ink/15 text-ink/60 hover:border-rose-deep"}">${escapeHtml(labels[i])}</button>`;
    })
    .join("")}</div>`;
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-pres-swap]");
  if (!b) return;
  const card = b.closest("[data-pres-card]");
  const list = card && presClusters.get(card.dataset.presCard);
  const entry = list && list[Number(b.dataset.presSwap)];
  if (!entry) return;
  const tmp = document.createElement("div");
  tmp.innerHTML = productCardHTML(entry, card.dataset.rank ? { rank: Number(card.dataset.rank) } : {}).trim();
  const fresh = tmp.firstElementChild;
  wireAddButtons(fresh);
  wireVariantSelectors(fresh);
  card.replaceWith(fresh);
  const again = fresh.querySelector(`[data-pres-swap="${b.dataset.presSwap}"]`);
  if (again) again.focus({ preventScroll: true });
});

/* ======================================================================
   Ficha de producto: se abre al tocar la foto o el nombre de cualquier
   tarjeta. Foto grande, descripción, tipo de piel, pieza vs caja, tonos,
   reseñas, agregar y compartir. Su dirección es alpacca.mx/?p=SKU (la
   misma que se comparte por WhatsApp; ver netlify/functions/product-page.js).
   ====================================================================== */
const productInfoCache = new Map();
let sheetProductId = null;

function splitBaseName(p) {
  const m = SHADE_VARIANT_RE.exec(p.nombre || "") || TYPE_VARIANT_RE.exec(p.nombre || "");
  return { base: m ? m[1] : p.nombre || "", shade: m ? m[2] : null };
}

function productFamily(p) {
  const { base, shade } = splitBaseName(p);
  const same = products.filter((x) => x.marca === p.marca && Boolean(x.enStock) === Boolean(p.enStock) && splitBaseName(x).base === base);
  const variants = same.filter((x) => (x.presentacion || "") === (p.presentacion || ""));
  const byPres = new Map();
  same.forEach((x) => {
    const k = x.presentacion || "";
    if (!byPres.has(k)) byPres.set(k, []);
    byPres.get(k).push(x);
  });
  const presentations = [...byPres.values()]
    .map((list) => list.find((x) => splitBaseName(x).shade === shade) || list.find((x) => x.disponible) || list[0])
    .sort((a, b) => presOrder(a) - presOrder(b));
  return { base, shade, variants: variants.length > 1 ? variants : [], presentations: presentations.length > 1 ? presentations : [] };
}

async function loadProductInfo(p) {
  const sku = p.stockSku || p.id;
  if (productInfoCache.has(sku) || p.descripcion) return;
  productInfoCache.set(sku, null);
  let info = {};
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`/.netlify/functions/product-page?sku=${encodeURIComponent(sku)}&format=json`);
      if (res.status === 404) break;
      if (res.ok) { info = await res.json(); break; }
    } catch (err) { /* se reintenta una vez */ }
    await sleep(1200);
  }
  productInfoCache.set(sku, info);
  if (sheetProductId === p.id) renderProductSheet(p);
}

function productShareUrl(p) {
  return `https://alpacca.mx/?p=${encodeURIComponent(p.stockSku || p.id)}`;
}

// Piezas elegidas en la ficha; regresa a 1 al cambiar de producto.
let sheetQty = 1;
function pintarTotalFicha() {
  const p = products.find((x) => x.id === sheetProductId);
  const el = document.querySelector("#product-body [data-sheet-total]");
  if (p && el) el.textContent = sheetQty > 1 ? ` · ${formatPrice(p.precio * sheetQty)}` : "";
}
function cambiarPiezasFicha(n) {
  const p = products.find((x) => x.id === sheetProductId);
  if (!p) return;
  const tope = p.enStock ? Math.max(1, p.stockPiezas) : 9999;
  const pedidas = Math.max(1, Math.floor(Number(n) || 1));
  sheetQty = Math.min(tope, pedidas);
  if (pedidas > tope) avisoLimite(p);
  const input = document.querySelector("#product-body [data-sheet-qty]");
  if (input) input.value = sheetQty;
  pintarTotalFicha();
}

/* Los tonos se eligen por su foto. Los agotados también se pueden abrir: ahí
   sale "Avísame cuando vuelva". */
function sheetVariantsHTML(fam, p) {
  if (!fam.variants.length) return "";
  const hay = (v) => v.disponible && !(v.enStock && v.stockPiezas <= 0);
  const lista = [...fam.variants].sort((a, b) => Number(hay(b)) - Number(hay(a)));
  return `<div class="min-w-0">
      <p class="text-sm font-semibold text-ink mb-2">Elige tu versión <span class="font-normal text-ink/60">(${lista.length})</span></p>
      <div data-sheet-tonos role="group" aria-label="Versiones" class="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:max-h-64 sm:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">${lista.map((v) => {
        const on = v.id === p.id;
        const nombre = tonoLimpio(splitBaseName(v).shade || v.nombre);
        return `<button type="button" data-sheet-goto="${escapeAttr(v.id)}" aria-pressed="${on}" title="${escapeAttr(nombre)}" class="shrink-0 w-[4.75rem] flex flex-col items-center justify-start text-center">
          <span class="block w-[4.75rem] h-[4.75rem] rounded-2xl overflow-hidden bg-pill border-2 transition ${on ? "border-rose-deep" : "border-transparent"} ${hay(v) ? "" : "opacity-40"}"><img src="${escapeAttr(v.imagen || placeholderImg(v.categoria || "Alpacca", "#e9c3be"))}" alt="" loading="lazy" class="w-full h-full object-contain" /></span>
          <span class="block mt-1 text-[11px] leading-tight line-clamp-2 ${on ? "font-semibold text-rose-ink" : "text-ink/75"}">${escapeHtml(nombre)}</span>
          ${hay(v) ? (v.preorden && !v.enStock ? `<span class="block text-[11px] text-ink/55">Preorden</span>` : "") : `<span class="block text-[11px] text-ink/55">Agotado</span>`}
        </button>`;
      }).join("")}</div></div>`;
}

/* "También te puede gustar": lo que se puede pedir ya, primero de la misma
   categoría y marca. Desde Stock solo se sugiere Stock (no pide mínimo). */
function sheetParecidosHTML(p, fam) {
  const vistos = new Set([`${p.marca}||${fam.base}`]);
  const puntos = (x) => (x.categoria === p.categoria ? 2 : 0) + (x.marca === p.marca ? 1 : 0);
  const lista = products
    .filter((x) => Boolean(x.enStock) === Boolean(p.enStock) && x.disponible && !(x.enStock && x.stockPiezas <= 0) && !x.preorden && !isCajaPresentacion(x) && x.imagen && puntos(x) > 0)
    .sort((a, b) => puntos(b) - puntos(a) || (b.stockPiezas || 0) - (a.stockPiezas || 0))
    .filter((x) => {
      const k = `${x.marca}||${splitBaseName(x).base}`;
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    })
    .slice(0, 8);
  if (lista.length < 3) return "";
  return `<div class="mt-6 border-t border-ink/10 pt-5">
      <p class="titulo titulo-chico text-rose-titulo mb-3">También te puede gustar</p>
      <div class="flex gap-3 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">${lista.map((x) => `
        <button type="button" data-sheet-goto="${escapeAttr(x.id)}" class="shrink-0 w-32 flex flex-col items-start justify-start text-left">
          <span class="block w-32 h-32 rounded-2xl overflow-hidden bg-pill"><img src="${escapeAttr(x.imagen)}" alt="" loading="lazy" class="w-full h-full object-contain" /></span>
          <span class="block w-full mt-1.5 text-xs text-ink/60 truncate">${escapeHtml(x.marca || "")}</span>
          <span class="block text-sm font-semibold text-ink leading-snug line-clamp-2">${escapeHtml(nombreSinMarca(splitBaseName(x).base, x.marca))}</span>
          <span class="block text-sm font-bold tabular-nums mt-0.5">${precioConAntesHTML(x)}</span>
        </button>`).join("")}</div>
    </div>`;
}

function renderProductSheet(p) {
  const fam = productFamily(p);
  const sku = p.stockSku || p.id;
  const info = productInfoCache.get(sku);
  const desc = p.descripcion || (info && info.descripcion) || "";
  const tipo = p.tipoPiel && p.tipoPiel.length
    ? p.tipoPiel
    : info && info.tipoPiel ? info.tipoPiel.split(",").map((t) => t.trim()).filter(Boolean) : [];
  const out = !p.disponible || (p.enStock && p.stockPiezas <= 0);
  const summary = reviewSummaries.get(sku);
  const url = productShareUrl(p);
  const img = p.imagen || placeholderImg(p.categoria || "Alpacca", "#e9c3be");
  const presLabelsList = fam.presentations.length ? presLabels(fam.presentations) : [];
  // "- 10 Colores" sobra: los tonos salen abajo con su número.
  const base = nombreSinMarca(fam.base, p.marca);
  const titulo = fam.variants.length ? base.replace(/\s*-\s*\d+\s+(colores|tonos|tipos|tallas|versiones|opciones)$/i, "") : base;
  const tono = tonoLimpio(fam.shade);
  document.getElementById("product-crumb").textContent = [p.categoria, p.marca].filter(Boolean).join(" · ");
  document.getElementById("product-body").innerHTML = `
    <div class="grid sm:grid-cols-2 sm:gap-8">
      <div class="min-w-0">
      <div class="relative -mx-4 -mt-4 h-[42vh] max-h-[26rem] sm:mx-0 sm:mt-0 sm:h-auto sm:max-h-none sm:aspect-square overflow-hidden sm:rounded-3xl ${isCajaPresentacion(p) ? "bg-lilac/15" : "bg-pill"}">
        <img data-sheet-main-img src="${escapeAttr(img)}" alt="${escapeAttr(p.nombre)}" class="w-full h-full object-contain p-2 pb-7 sm:p-4" />
        <div class="absolute top-3 left-3">${cardBadgeHTML(p)}</div>
        <div class="absolute bottom-8 sm:bottom-4 right-4 flex items-center gap-2 [&_[data-wishlist]]:!static [&_[data-wishlist]]:!w-11 [&_[data-wishlist]]:!h-11">
          <button type="button" data-sheet-copy="${escapeAttr(url)}" class="h-11 px-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 text-[13px] font-semibold text-rose-ink shadow backdrop-blur hover:bg-white transition"><svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg><span>Compartir</span></button>
          ${wishlistButtonHTML(p.id)}
        </div>
      </div>
      ${sheetThumbsHTML(p, img)}
      </div>
      <div class="relative -mx-4 -mt-5 rounded-t-3xl bg-white px-4 pt-5 sm:m-0 sm:p-0 flex flex-col gap-5 min-w-0">
        <div>
          ${p.marca ? `<button type="button" data-sheet-brand="${escapeAttr(p.marca)}" class="text-sm font-semibold text-ink/60 hover:text-ink hover:underline underline-offset-2">${escapeHtml(p.marca)}</button>` : ""}
          <h2 id="product-title" class="font-display text-2xl sm:text-3xl font-bold text-ink leading-tight mt-0.5 [text-wrap:balance]">${escapeHtml(titulo)}${tono ? ` <span class="block text-lg font-semibold text-rose-ink mt-0.5">${escapeHtml(tono)}</span>` : ""}</h2>
          ${p.capacidad ? `<p class="text-sm text-ink/70 mt-1">${escapeHtml(p.capacidad)}</p>` : ""}
          ${summary && summary.count ? `<button type="button" data-view-reviews="${escapeAttr(sku)}" data-view-reviews-name="${escapeAttr(p.nombre)}" class="mt-1.5 inline-flex items-center gap-1 text-sm text-ink/80 hover:text-ink">${starIconHTML(true, "w-4 h-4")}<b>${summary.avg}</b> · ${summary.count} reseña${summary.count === 1 ? "" : "s"}</button>` : ""}
        </div>
        <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 tabular-nums leading-tight">
          <div>
            <p class="text-[2rem] leading-none font-bold text-ink">${precioConAntesHTML(p, "text-lg")}</p>
            ${boxUnitPriceHTML(p).replace("text-xs", "text-sm")}
          </div>
          <p class="text-sm text-ink/70">Por transferencia${p.precioTarjeta && p.precioTarjeta > p.precio + 0.5 ? `<br>Con tarjeta ${sinCentavos(p.precioTarjeta)}` : ""}</p>
        </div>
        <p class="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-ink/85 ${p.enStock ? "bg-[#eaf6f0]" : "bg-nube"}"><span class="text-2xl leading-none" aria-hidden="true">${p.enStock ? "🇲🇽" : "🇰🇷"}</span><span>${p.enStock
          ? `<b class="block text-ink">Ya está en México</b>Sin pedido mínimo · ${p.stockPiezas > 0 ? `${p.stockPiezas} ${p.stockPiezas === 1 ? "disponible" : "disponibles"}` : "agotado"}`
          : `<b class="block text-ink">Se pide a Corea</b>Pedido mínimo de ${sinCentavos(CONFIG.MIN_ORDER_MXN || 0)}`}</span></p>
        ${fam.presentations.length ? `<div>
          <p class="text-sm font-semibold text-ink mb-2">Presentación</p>
          <div class="grid grid-cols-2 gap-2">${fam.presentations.map((x, i) => {
            const on = x.id === p.id;
            const unit = /Caja con (\d+)/i.exec(x.presentacion || "");
            return `<button type="button" data-sheet-goto="${escapeAttr(x.id)}" aria-pressed="${on}"
              class="text-left rounded-2xl border-2 px-3 py-2.5 transition ${on ? "border-rose-deep bg-blush/30" : "border-ink/15 hover:border-ink/40"}">
              <span class="block text-sm font-semibold text-ink">${escapeHtml(presLabelsList[i])}</span>
              <span class="block text-sm tabular-nums text-ink">${sinCentavos(x.precio)}</span>
              ${unit ? `<span class="block text-xs text-ink/70 tabular-nums">${formatPrice(x.precio / Number(unit[1]))} c/u</span>` : ""}
            </button>`;
          }).join("")}</div></div>` : p.presentacion ? `<div>${presentacionTagHTML(p)}</div>` : ""}
        ${sheetVariantsHTML(fam, p)}
        ${p.preorden && !p.enStock ? `<p class="rounded-xl bg-[#fff6e5] border border-[#e8c67a] px-3 py-2 text-sm text-[#6b4700]">⏳ <b>${preordenAviso(p).replace(/^Preorden:/, "Preorden:</b>")}</p>` : ""}
        <div data-sheet-actions class="flex flex-col gap-2">
          ${out
            ? `<button type="button" data-restock="${escapeAttr(p.id)}" data-restock-name="${escapeAttr((p.marca ? p.marca + " -- " : "") + p.nombre)}" data-restock-sku="${escapeAttr(p.sku || p.id)}" data-restock-marca="${escapeAttr(p.marca || "")}"
                class="h-12 rounded-full border border-rose/60 text-rose-ink font-semibold hover:bg-rose/10 transition">🔔 Avísame cuando vuelva</button>`
            : `<div class="flex gap-2">
                <div role="group" aria-label="Cuántas piezas" class="h-12 shrink-0 flex items-center rounded-full border border-ink/20 bg-white text-ink">
                  <button type="button" data-sheet-n="-1" aria-label="Una menos" class="w-11 h-full text-xl leading-none">−</button>
                  <input data-sheet-qty type="number" inputmode="numeric" min="1" ${p.enStock ? `max="${p.stockPiezas}"` : ""} value="${sheetQty}" aria-label="Piezas" class="w-10 bg-transparent text-center text-base font-bold tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                  <button type="button" data-sheet-n="1" aria-label="Una más" class="w-11 h-full text-xl leading-none">+</button>
                </div>
                <button type="button" data-sheet-add="${escapeAttr(p.id)}" class="h-12 flex-1 min-w-0 rounded-full bg-rose-deep px-3 text-cream font-semibold hover:bg-rose-ink transition">${p.preorden && !p.enStock ? "Preordenar" : "Agregar"}<span data-sheet-total></span></button>
              </div>
              ${cart[p.id] ? `<p class="text-xs font-semibold text-green-700">✓ Ya llevas ${cart[p.id].qty} en tu carrito</p>` : ""}`}
        </div>
        <div class="border-t border-ink/10 pt-5 flex flex-col gap-3 text-sm">
          ${desc
            ? `<p class="font-semibold text-ink -mb-1">Descripción</p><p class="text-ink/85 leading-relaxed max-w-prose whitespace-pre-line">${escapeHtml(desc)}</p>`
            : info === undefined || info === null
              ? `<p class="text-ink/60">Cargando descripción…</p>`
              : ""}
          ${tipo.length ? `<div><p class="text-xs font-semibold text-ink/75 mb-1.5">Ideal para piel</p><div class="flex flex-wrap gap-1.5">${tipo.map((t) => `<span class="rounded-full bg-lilac/15 text-lilac-ink text-xs font-semibold px-2.5 py-1">${escapeHtml(t)}</span>`).join("")}</div></div>` : ""}
          <p class="text-xs text-ink/60">${escapeHtml(productCountry(p))} · SKU ${escapeHtml(sku)}</p>
          ${p.marca ? `<button type="button" data-sheet-brand="${escapeAttr(p.marca)}" class="self-start text-sm font-semibold text-rose-ink underline underline-offset-2">Ver todo de ${escapeHtml(p.marca)} →</button>` : ""}
        </div>
      </div>
    </div>
    ${sheetParecidosHTML(p, fam)}
    <div data-sheet-stickybar aria-hidden="true" class="sm:hidden sticky bottom-0 z-10 -mx-4 -mb-4 mt-4 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-cream/95 backdrop-blur border-t border-ink/10 flex items-center gap-3 transition duration-200 translate-y-full opacity-0 pointer-events-none">
      <div class="min-w-0 flex-1 leading-tight tabular-nums">
        <p class="text-lg font-bold text-ink">${precioConAntesHTML(p, "text-sm")}</p>
        <p class="text-xs text-ink/70 truncate">${escapeHtml(tono ? `${titulo} · ${tono}` : titulo)}</p>
      </div>
      ${out
        ? `<button type="button" tabindex="-1" data-restock="${escapeAttr(p.id)}" data-restock-name="${escapeAttr((p.marca ? p.marca + " -- " : "") + p.nombre)}" data-restock-sku="${escapeAttr(p.sku || p.id)}" data-restock-marca="${escapeAttr(p.marca || "")}"
            class="h-12 shrink-0 rounded-full border border-rose/60 px-5 text-rose-ink font-semibold">🔔 Avísame</button>`
        : `<button type="button" tabindex="-1" data-sheet-add="${escapeAttr(p.id)}" class="h-12 shrink-0 rounded-full bg-rose-deep px-6 text-cream font-semibold hover:bg-rose-ink transition">${p.preorden && !p.enStock ? "Preordenar" : "Agregar al carrito"}</button>`}
    </div>`;
  // El tono elegido a la vista, aunque la fila de tonos sea larga.
  const fila = document.querySelector("#product-body [data-sheet-tonos]");
  const elegido = fila && fila.querySelector('[aria-pressed="true"]');
  if (elegido) fila.scrollTop = elegido.offsetTop - fila.offsetTop - 60;
  if (elegido) fila.scrollLeft = elegido.offsetLeft - fila.offsetLeft - fila.clientWidth / 2 + elegido.clientWidth / 2;
  pintarTotalFicha();
  watchSheetStickyBar();
  loadProductInfo(p);
}

/* En celular, al bajar a leer la descripción el botón de "Agregar al
   carrito" se queda arriba; esta barra aparece abajo, al alcance del
   pulgar, solo mientras el botón original no se ve. */
let sheetStickyObserver = null;
function watchSheetStickyBar() {
  if (sheetStickyObserver) sheetStickyObserver.disconnect();
  const body = document.getElementById("product-body");
  const actions = body.querySelector("[data-sheet-actions]");
  const bar = body.querySelector("[data-sheet-stickybar]");
  if (!actions || !bar || typeof IntersectionObserver === "undefined") return;
  sheetStickyObserver = new IntersectionObserver(([entry]) => {
    const show = !entry.isIntersecting;
    bar.classList.toggle("translate-y-full", !show);
    bar.classList.toggle("opacity-0", !show);
    bar.classList.toggle("pointer-events-none", !show);
    bar.setAttribute("aria-hidden", show ? "false" : "true");
    bar.querySelectorAll("button").forEach((b) => b.setAttribute("tabindex", show ? "0" : "-1"));
  }, { root: body.parentElement, threshold: 0 });
  sheetStickyObserver.observe(actions);
}

function openProductSheet(id, { fromRoute = false } = {}) {
  const p = products.find((x) => x.id === id) || products.find((x) => x.stockSku === id && x.enStock) || products.find((x) => x.id === `${id}${STOCK_CLONE_ID_SUFFIX}`);
  if (!p) return false;
  const wasOpen = sheetProductId != null;
  if (sheetProductId !== p.id) sheetQty = 1;
  sheetProductId = p.id;
  renderProductSheet(p);
  document.getElementById("product-body").parentElement.scrollTop = 0;
  const overlay = document.getElementById("product-overlay");
  overlay.classList.remove("opacity-0", "pointer-events-none");
  document.title = `${p.marca ? `${p.marca} ` : ""}${p.nombre} — Alpacca`;
  // Para que "Compartir" de Safari mande el link del producto y no el de la portada.
  const canon = document.querySelector('link[rel="canonical"]');
  if (canon) canon.href = productShareUrl(p);
  if (!fromRoute) {
    try {
      const search = `?p=${encodeURIComponent(p.stockSku || p.id)}`;
      if (wasOpen) history.replaceState({ ...(history.state || {}), sheet: true }, "", search);
      else {
        history.replaceState({ ...(history.state || {}), scrollY: window.scrollY }, "");
        history.pushState({ sheet: true }, "", search);
      }
    } catch (err) { /* sin historial, la ficha igual funciona */ }
  }
  return true;
}

function hideProductSheet() {
  sheetProductId = null;
  document.getElementById("product-overlay").classList.add("opacity-0", "pointer-events-none");
  const params = new URLSearchParams(currentRouteKey);
  setRouteMeta(Object.fromEntries(params.entries()));
}

/* Cerrar con la ×, Escape o tocando afuera: si la ficha se abrió desde la
   tienda, se regresa en el historial (así "atrás" y la × hacen lo mismo);
   si se entró directo con el link, se deja la dirección de la vista. */
function closeProductSheet() {
  if (sheetProductId == null) return;
  if (history.state && history.state.sheet) {
    history.back();
    return;
  }
  hideProductSheet();
  try {
    history.replaceState({}, "", `${location.pathname}${currentRouteKey ? `?${currentRouteKey}` : ""}`);
  } catch (err) { /* nada */ }
}

function applyProductRoute(params) {
  const id = params.get("p");
  if (id && products.length) {
    if (!openProductSheet(id, { fromRoute: true })) hideProductSheet();
  } else if (sheetProductId != null) {
    hideProductSheet();
  }
}

/* Los productos de "Stock en México" que no están en el catálogo (SKU
   STOCK-...) llegan con la tabla de stock, que carga DESPUÉS del
   catálogo. Si alguien entró con el link de uno de ellos (?p=STOCK-...),
   la primera vez no se encontró; en cuanto llega el stock se vuelve a
   intentar abrir su ficha. */
function retryProductLink() {
  const id = new URLSearchParams(location.search).get("p");
  if (id && sheetProductId == null && products.length) openProductSheet(id, { fromRoute: true });
}

function initProductSheet() {
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-card-gal]")) return;
    const opener = e.target.closest("[data-open-product]");
    if (!opener || opener.closest("#product-overlay")) return;
    // Si la tarjeta tiene tonos y ya eligieron uno, se abre ese.
    const card = opener.closest(".group");
    const chosen = card && card.querySelector("[data-add]") && card.querySelector("[data-add]").dataset.add;
    e.preventDefault();
    openProductSheet(chosen || opener.dataset.openProduct);
  });
  const overlay = document.getElementById("product-overlay");
  document.getElementById("product-close").addEventListener("click", closeProductSheet);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) { closeProductSheet(); return; }
    const go = e.target.closest("[data-sheet-goto]");
    if (go) { openProductSheet(go.dataset.sheetGoto); return; }
    const add = e.target.closest("[data-sheet-add]");
    if (add) {
      const id = add.dataset.sheetAdd;
      const n = sheetQty;
      closeProductSheet();
      addToCart(id, n);
      return;
    }
    const mas = e.target.closest("[data-sheet-n]");
    if (mas) { cambiarPiezasFicha(sheetQty + Number(mas.dataset.sheetN)); return; }
    const brand = e.target.closest("[data-sheet-brand]");
    if (brand) {
      const marca = brand.dataset.sheetBrand;
      hideProductSheet();
      showBrandProducts(marca);
      return;
    }
    const copy = e.target.closest("[data-sheet-copy]");
    if (copy) {
      const done = () => { const t = copy.querySelector("span"); t.textContent = "¡Link copiado!"; setTimeout(() => { t.textContent = "Compartir"; }, 1600); };
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        navigator.share({ url: copy.dataset.sheetCopy, title: document.title }).catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(copy.dataset.sheetCopy).then(done).catch(() => {});
      }
    }
  });
  overlay.addEventListener("change", (e) => {
    if (e.target.matches("[data-sheet-qty]")) cambiarPiezasFicha(e.target.value);
  });
  overlay.addEventListener("input", (e) => {
    if (e.target.matches("[data-sheet-qty]") && Number(e.target.value) >= 1) {
      const p = products.find((x) => x.id === sheetProductId);
      sheetQty = Math.min(p && p.enStock ? p.stockPiezas : 9999, Math.floor(Number(e.target.value)));
      pintarTotalFicha();
    }
  });
}

/* ======================================================================
   Sugerencias mientras escribes en el buscador: marcas y productos, con
   foto y precio. Enter sigue mostrando todos los resultados.
   ====================================================================== */
let suggestTimer = null;
let suggestActive = -1;

/* Español -> palabras de los nombres (casi todos en inglés, de ABW). Si
   la búsqueda trae una de estas frases, basta con que el producto tenga
   CUALQUIERA de sus equivalentes. Van sin acentos (ver normalizeForSearch)
   y de la más larga a la más corta dentro de cada grupo no importa: se
   buscan primero las frases más largas de todas. */
const SEARCH_SYNONYMS = [
  [["protector solar", "bloqueador solar", "bloqueador", "filtro solar", "solar", "sol"], ["sun", "sunscreen", "sunblock", "suncream", "suncare", "sunstick", "spf", "uv", "protector solar"]],
  [["crema para ojos", "crema de ojos", "contorno de ojos", "contorno ojos", "ojeras"], ["eye cream", "eye serum", "eye patch", "eye essence", "eye gel", "eye balm", "eye stick", "eye mask", "eye care", "contorno de ojos"]],
  [["mascara de pestanas", "rimel", "pestanas"], ["mascara", "colorcara", "lash", "eyelash"]],
  [["mascarilla facial", "mascarillas", "mascarilla", "mascaras faciales", "mascara facial"], ["mask", "pack", "mascarilla"]],
  [["manchas", "mancha", "hiperpigmentacion", "melasma", "aclarante", "aclarar", "despigmentante", "luminosidad", "iluminar la piel", "tono disparejo"],
    ["spot", "bright", "whiten", "tone up", "tone-up", "niacinamide", "glutathione", "tranexamic", "vita c", "vitamin c", "melano", "pigment"]],
  [["acne", "granos", "barros", "espinillas", "imperfecciones"], ["acne", "trouble", "blemish", "pimple", "salicylic", "tea tree", "bha", "a-clear", "ac "]],
  [["puntos negros", "poros"], ["pore", "blackhead", "nose", "sebum"]],
  [["antiarrugas", "anti arrugas", "arrugas", "antiedad", "anti edad", "envejecimiento", "firmeza", "flacidez"],
    ["wrinkle", "aging", "retinol", "retinal", "peptide", "collagen", "firm", "lift", "bakuchiol", "adenosine", "elastic"]],
  [["piel seca", "resequedad", "hidratante", "hidratacion", "humectante"], ["moist", "hydra", "hyaluron", "aqua", "water", "ceramide", "hidratante"]],
  [["piel grasa", "control de grasa", "grasa", "brillo graso"], ["oil control", "sebum", "pore", "matte", "oil-free", "oil free"]],
  [["piel sensible", "sensible", "irritacion", "rojeces", "calmante"], ["sensitive", "calm", "cica", "centella", "sooth", "madeca", "mugwort"]],
  [["agua micelar", "aceite limpiador", "balsamo limpiador", "desmaquillante"], ["micellar", "cleansing oil", "cleansing balm", "cleansing water", "remover", "clean balm", "desmaquillante"]],
  [["limpiador facial", "jabon facial", "limpiador", "espuma limpiadora", "espuma"], ["cleans", "foam", "wash", "limpiador"]],
  [["tonico", "tonicos", "locion facial"], ["toner", "tonico", "softener"]],
  [["serum", "suero", "ampolleta", "ampula", "ampolla"], ["serum", "ampoule", "ampule", "concentrate", "shot"]],
  [["esencia"], ["essence", "esencia"]],
  [["exfoliante", "exfoliacion", "peeling"], ["peel", "exfoli", "scrub", "gommage", "aha", "bha"]],
  [["crema facial", "cremas", "crema"], ["cream", "crema", "moistur"]],
  [["balsamo labial", "balsamo de labios", "cuidado de labios"], ["lip balm", "lip mask", "lip care", "lip oil", "lip treatment"]],
  [["brillo labial", "brillo de labios"], ["gloss", "lip oil"]],
  [["labiales", "labial", "pintalabios", "lapiz labial", "tintas", "tinta"], ["lip", "tint", "rouge", "lipstick", "velvet"]],
  [["base de maquillaje", "base liquida", "base"], ["foundation", "cushion", "bb cream", "b.b", "cc cream", "skin tint", "base y cushion"]],
  [["corrector", "correctores"], ["conceal", "corrector"]],
  [["rubor", "rubores", "chapitas", "colorete"], ["blush", "cheek"]],
  [["iluminador", "iluminadores"], ["highlight", "glow"]],
  [["polvo", "polvos", "polvo compacto", "polvo suelto"], ["powder", "pact"]],
  [["sombras", "sombra", "paleta", "paletas"], ["shadow", "palette", "eyes"]],
  [["delineador", "delineadores"], ["liner"]],
  [["cejas", "ceja"], ["eyebrow", "cejas", "brow pencil", "brow gel", "brow mascara", "brow tint", "brow cara", "brow powder", "brow kit", "skinny brow", "brow pen"]],
  [["esmalte", "unas"], ["nail"]],
  [["parches", "parche"], ["patch"]],
  [["shampoo", "champu"], ["shampoo"]],
  [["acondicionador"], ["conditioner", "treatment", "rinse"]],
  [["tinte para cabello", "tinte de cabello", "tinte"], ["hair color", "hair colour", "dye", "bleach"]],
  [["cabello", "pelo", "capilar"], ["hair", "scalp", "shampoo"]],
  [["cuerpo", "corporal"], ["body", "corporal"]],
  [["manos"], ["hand"]],
  [["pies"], ["foot", "feet", "heel"]],
  [["dientes", "pasta de dientes", "dental"], ["tooth", "dental"]],
  [["acido hialuronico", "hialuronico"], ["hyaluron"]],
  [["vitamina c"], ["vita c", "vitamin c", "vitamin-c", "vita-c"]],
  [["niacinamida"], ["niacinamide"]],
  [["colageno"], ["collagen"]],
  [["baba de caracol", "caracol"], ["snail"]],
  [["te verde"], ["green tea"]],
  [["arroz"], ["rice"]],
  [["aceite"], ["oil"]],
  [["rojo", "roja", "rojos"], ["red", "rojo", "cherry", "scarlet"]],
  [["rosa", "rosado", "rosita"], ["pink", "rose", "rosy"]],
  [["nude", "beige", "natural"], ["nude", "beige", "natural"]],
  [["coral"], ["coral"]],
  [["durazno", "melocoton"], ["peach"]],
  [["naranja"], ["orange"]],
  [["morado", "lila", "ciruela", "vino"], ["purple", "plum", "mauve", "lilac", "wine", "berry"]],
  [["cafe", "marron", "chocolate"], ["brown", "choco", "mocha", "coffee"]],
  [["negro", "negra"], ["black"]],
  [["kit", "kits", "set", "sets", "regalo", "estuche", "combo", "paquete"], ["set", "kit", "gift", "trial", "bundle", "collection"]],
  [["vainilla"], ["vanilla", "vainilla"]],
  [["fresa", "fresas", "frutilla"], ["strawberry", "fresa"]],
  [["cereza", "cerezas"], ["cherry", "cereza"]],
  [["sandia"], ["watermelon", "sandia"]],
  [["mandarina"], ["tangerine", "mandarin"]],
  [["coco"], ["coconut", "coco"]],
  [["canela"], ["cinnamon", "canela"]],
  [["frambuesa"], ["raspberry", "frambuesa"]],
  [["manzana"], ["apple", "manzana"]],
  [["champana", "champagne"], ["champagne"]],
  [["limon"], ["lemon", "limon"]],
  [["lavanda"], ["lavender", "lavanda"]],
  [["body splash", "splash", "bruma corporal", "brumas", "bruma", "body mist"], ["body mist", "mini mist", "fragrance mist", "mist"]],
  [["perfumes", "perfume", "fragancia", "fragancias", "colonia"], ["perfume", "parfum", "cologne", "fragrance", "body mist", "mini mist"]],
  [["bolsas", "bolsa", "bolso", "tote"], ["tote", "bolsa"]],
  [["pijamas", "pijama"], ["pijama"]],
  [["velas", "vela"], ["vela", "velas", "candle"]],
  // Nombres populares que no vienen en el nombre del producto.
  [["fresh that lasts", "fresh that last", "fresh that"], ["pistachio deodorant"]],
];
// Palabras que no ayudan a encontrar ("crema PARA ojos").
const SEARCH_STOPWORDS = new Set(["para", "de", "del", "la", "el", "los", "las", "con", "y", "en", "un", "una", "mi", "piel"]);
const SEARCH_PHRASES = SEARCH_SYNONYMS.flatMap(([keys, alts]) => { const g = Object.assign([...new Set([...alts, ...keys.slice(0, 1)])], { dic: true }); return keys.map((k) => ({ k, alts: g.includes(k) ? g : Object.assign([...g, k], { dic: true }) })); }).sort((a, b) => b.k.length - a.k.length);

/* Texto donde se busca: marca, nombre, categoría, tipo de producto (en
   español, ver productType) y tipo de piel. Se guarda en el producto. */
function searchHaystack(p) {
  if (!p._hay) p._hay = normalizeForSearch(`${p.marca} ${p.nombre} ${p.categoria} ${productType(p)} ${(p.tipoPiel || []).join(" ")}`);
  return p._hay;
}

/* Convierte la búsqueda en "conceptos": cada frase en español del
   diccionario se vuelve un grupo de equivalentes; lo demás se busca tal
   cual (y sin la "s" final si viene en plural). */
function searchConcepts(q) {
  let rest = ` ${normalizeForSearch(q).replace(/[^a-z0-9&+.-]+/g, " ").trim()} `;
  const concepts = [];
  for (const { k, alts } of SEARCH_PHRASES) {
    if (rest.includes(` ${k} `)) {
      concepts.push(alts);
      rest = rest.replace(` ${k} `, " ");
    }
  }
  rest.split(/\s+/).filter((w) => w && !SEARCH_STOPWORDS.has(w)).forEach((w) => {
    const alts = [w];
    if (w.length > 4 && w.endsWith("es")) alts.push(w.slice(0, -2));
    if (w.length > 3 && w.endsWith("s")) alts.push(w.slice(0, -1));
    concepts.push(alts);
  });
  return concepts;
}

/* "sheet mask" / mascarilla de hoja: primero las que se llaman así y
   luego las demás mascarillas de hoja (de papel, tela o gel en hoja)
   aunque su nombre no lo diga -- se reconocen por la capacidad ("x 10
   sheets", "1 hoja", "27ml x 5") o por nombres típicos ("Mask Pack",
   "Essence Mask", "Hydrogel"). No cuentan las de dormir, wash-off,
   arcilla, peel-off, labios, ojos, nariz, pies, manos ni cabello. */
const SHEET_QUERY = /^(sheet ?masks?|mask ?sheets?|sheets?|mascarillas? (de |en )?(hoja|hojas|papel|tela)|hoja de mascarilla|mascarillas? hoja)$/;
const SHEET_MASK = /\bmasks?\b|masque|mascarilla|\bpacks?\b/;
const SHEET_BODY = /\blip|eye|nose|foot|feet|\bhand|hair|scalp|neck|\bchin\b|patch|\bpads?\b|steam|mask fit|brush|cleanser|cushion|foundation/;
const SHEET_NOT = /sleep|overnight|wash[ -]?off|clay|mud|peel[ -]?off|model+ing|rubber|powder|bubble|foam|stick|cream mask|cream pack|balm|scrub|capsule|film|wrapping|zombie|carbonated|jelly pack|pore pack|soap/;
const SHEET_TYPICAL = /mask ?pack|essence mask|ampoule mask|ampule mask|serum mask|facial mask|face mask|real .*mask|mask set|gel mask|hydrogel|tencel|cellulose|cotton mask|\d[ -]?step|daily mask|energy mask|care mask|relief mask|soothing mask|moisture mask|calming mask|hydrating mask|brightening mask|glow mask|essential mask/;
// 2 = se llama "sheet mask", 1 = es de hoja aunque no lo diga, 0 = no.
function sheetMaskLevel(p) {
  if (p._sheet !== undefined) return p._sheet;
  const n = normalizeForSearch(p.nombre || "");
  const c = normalizeForSearch(p.capacidad || "");
  let v = 0;
  if (SHEET_MASK.test(n) && !SHEET_BODY.test(n)) {
    if (/sheet/.test(n)) v = 2;
    else if (/sheet|hoja|mascarilla/.test(c)) v = 1;
    else if (SHEET_NOT.test(n)) v = 0;
    else if (/\bmasks?\b/.test(n) && /\d\s*(ml|g)\s*x\s*\d|^\d+\s*(ea|pcs?|piezas?)$/.test(c)) v = 1;
    else if (SHEET_TYPICAL.test(n)) v = 1;
  }
  p._sheet = v;
  return v;
}
function isSheetQuery(q) {
  return SHEET_QUERY.test(normalizeForSearch(q).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim());
}

/* Las equivalencias cortas del diccionario se buscan como palabra y no como
   pedazo: "uv" no es "mauve", "nail" no es "snail". Lo que escribió la
   clienta sí se busca en cualquier parte. */
const ALT_RE = new Map();
function altEnTexto(hay, alt, dic) {
  const a = alt.trim();
  if (!dic || a.length > 4) return hay.includes(alt);
  let re = ALT_RE.get(a);
  if (!re) {
    const lit = a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    re = new RegExp(`(^|[^a-z0-9])${lit}${a.length <= 3 ? "s?(?![a-z])" : ""}`);
    ALT_RE.set(a, re);
  }
  return re.test(hay);
}
const conceptoEnTexto = (hay, alts) => alts.some((a) => altEnTexto(hay, a, alts.dic));

function searchMatches(q) {
  if (isSheetQuery(q)) return products.filter((p) => sheetMaskLevel(p) > 0);
  const concepts = searchConcepts(q);
  if (!concepts.length) return [];
  return products.filter((p) => {
    const hay = searchHaystack(p);
    return concepts.every((alts) => conceptoEnTexto(hay, alts));
  });
}

/* Si no hubo nada, se intenta con faltas de ortografía comunes (una letra
   de más, de menos o cambiada): "anau" encuentra "anua". */
function editDistanceWithin(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  const d = [];
  for (let i = 0; i <= a.length; i++) d[i] = [i];
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // Dos letras volteadas ("anau" -> "anua") cuentan como un solo error.
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1);
      d[i][j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return false;
  }
  return d[a.length][b.length] <= max;
}

function fuzzyMatches(q) {
  const words = normalizeForSearch(q).trim().split(/\s+/).filter((w) => w.length >= 3);
  if (!words.length) return [];
  const tokenCache = new Map();
  return products.filter((p) => {
    let toks = tokenCache.get(p.id);
    if (!toks) {
      toks = normalizeForSearch(`${p.marca} ${p.nombre} ${p.categoria}`).split(/[^a-z0-9]+/).filter(Boolean);
      tokenCache.set(p.id, toks);
    }
    return words.every((w) => {
      const max = w.length >= 7 ? 2 : w.length >= 4 ? 1 : 0;
      return toks.some((t) => t.includes(w) || (max && editDistanceWithin(w, t.slice(0, w.length + max), max)));
    });
  });
}

function renderSuggestions() {
  const input = document.getElementById("search-input");
  const box = document.getElementById("search-suggest");
  const q = input.value.trim();
  if (!q && document.activeElement === input) { renderIdeasBusqueda(); return; }
  if (q.length < 2 || !products.length) { hideSuggestions(); return; }
  const nq = normalizeForSearch(q);
  let matches = searchMatches(q);
  let fuzzy = false;
  // Preventa (null = todavía no carga; al cargar se repintan las sugerencias).
  const enPreventa = (typeof pvBuscarEnTienda === "function" && pvBuscarEnTienda(q)) || [];
  if (!matches.length && !enPreventa.length) { matches = fuzzyMatches(q); fuzzy = matches.length > 0; }
  matches = rankByRelevance(matches, q);
  const brandCounts = new Map();
  products.forEach((p) => { if (p.marca && normalizeForSearch(p.marca).includes(nq.split(/\s+/)[0])) brandCounts.set(p.marca, (brandCounts.get(p.marca) || 0) + 1); });
  const brands = [...brandCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  // Un renglón por producto, con el precio de la pieza: si la caja salía antes
  // en la lista, se veía "$8,815" en algo que cuesta $366.
  const grupos = new Map();
  for (const p of matches) {
    const k = presClusterKey({ ...p, nombre: splitBaseName(p).base });
    const g = grupos.get(k);
    if (g) g.push(p); else grupos.set(k, [p]);
  }
  const items = [...grupos.values()].slice(0, enPreventa.length ? 3 : 6)
    .map((g) => g.reduce((m, p) => (!!p.disponible !== !!m.disponible ? (p.disponible ? p : m) : p.precio > 0 && p.precio < m.precio ? p : m)));
  const rows = [];
  brands.forEach(([marca, n]) => rows.push({ type: "brand", marca, html: `<span class="w-10 h-10 shrink-0 rounded-full bg-blush/40 flex items-center justify-center text-xs font-bold text-rose-ink">${escapeHtml(marca.slice(0, 2).toUpperCase())}</span><span class="min-w-0"><span class="block text-sm font-semibold text-ink">${escapeHtml(marca)}</span><span class="block text-xs text-ink/70">Marca · ${n} productos</span></span>` }));
  items.forEach((p) => rows.push({ type: "product", id: p.id, html: `<img src="${escapeAttr(p.imagen || "")}" alt="" class="w-10 h-10 shrink-0 rounded-md object-contain bg-pill" loading="lazy" /><span class="min-w-0 flex-1"><span class="block text-xs font-bold text-ink truncate">${escapeHtml(p.marca)}</span><span class="block text-sm text-ink/85 truncate">${escapeHtml(nombreSinMarca(splitBaseName(p).base, p.marca))}</span></span><span class="text-sm font-semibold tabular-nums text-ink shrink-0 text-right">${formatPrice(p.precio)}${isCajaPresentacion(p) ? `<span class="block text-[11px] font-medium text-ink/70">${escapeHtml(presLabels([p])[0])}</span>` : ""}</span>` }));
  enPreventa.slice(0, matches.length ? 3 : 5).forEach((p) => rows.push({ type: "preventa", id: p.id, html: `<img src="${escapeAttr(p.imagen || "")}" alt="" class="w-10 h-10 shrink-0 rounded-md object-contain bg-pill" loading="lazy" /><span class="min-w-0 flex-1"><span class="block text-xs font-bold text-ink truncate">${escapeHtml(p.marca || "")} <span class="ml-1 rounded-full bg-blush/50 px-1.5 py-0.5 text-[10px] font-bold text-rose-ink">Sephora Sale</span></span><span class="block text-sm text-ink/85 truncate">${escapeHtml(p.nombre)}</span></span><span class="text-sm font-semibold tabular-nums text-ink shrink-0">${formatPrice(p.precio)}</span>` }));
  if (enPreventa.length) rows.push({ type: "preventa-all", id: "", html: `<span class="w-10 h-10 shrink-0 rounded-full bg-blush/40 flex items-center justify-center text-lg">🛍️</span><span class="min-w-0"><span class="block text-sm font-semibold text-rose-ink">Ver ${enPreventa.length} en Sephora Sale</span><span class="block text-xs text-ink/70">Aparta con el 50%</span></span>` });
  if (!rows.length) {
    box.innerHTML = `<p class="px-4 py-3 text-sm text-ink/70">Sin resultados para "${escapeHtml(q)}".</p>`;
  } else {
    box.innerHTML = (fuzzy ? `<p class="px-4 pt-2 pb-1 text-xs text-ink/60">Quizá quisiste decir…</p>` : "") +
      rows.map((r, i) => `<button type="button" role="option" id="sg-${i}" aria-selected="false" data-sg="${i}" data-sg-type="${r.type}" data-sg-val="${escapeAttr(r.type === "brand" ? r.marca : r.id)}"
        class="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-ink/5 aria-selected:bg-ink/5">${r.html}</button>`).join("") +
      (matches.length || !enPreventa.length ? `<button type="button" role="option" id="sg-${rows.length}" aria-selected="false" data-sg="${rows.length}" data-sg-type="all"
        class="w-full px-4 py-2.5 text-left text-sm font-semibold text-rose-ink hover:bg-ink/5 aria-selected:bg-ink/5 border-t border-ink/10">Ver todos los resultados (${(matches.length + enPreventa.length).toLocaleString("es-MX")})</button>` : "");
  }
  suggestActive = -1;
  box.classList.remove("hidden");
  input.setAttribute("aria-expanded", "true");
}

/* Con el buscador vacío: lo último que buscó (solo en su celular) e ideas. */
const BUSQUEDAS_KEY = "alpacca_busquedas";
const IDEAS_BUSQUEDA = ["Body mist", "Velas", "Labiales", "Protector solar", "Medicube", "Anua", "Mascarillas", "Set de regalo"];
function busquedasRecientes() {
  try {
    const l = JSON.parse(localStorage.getItem(BUSQUEDAS_KEY) || "[]");
    return Array.isArray(l) ? l.filter((x) => typeof x === "string").slice(0, 5) : [];
  } catch (err) { return []; }
}
function guardarBusqueda(q) {
  const t = q.trim().slice(0, 40);
  if (t.length < 3) return;
  try {
    const l = busquedasRecientes().filter((x) => normalizeForSearch(x) !== normalizeForSearch(t));
    localStorage.setItem(BUSQUEDAS_KEY, JSON.stringify([t, ...l].slice(0, 5)));
  } catch (err) { /* sin localStorage */ }
}
function renderIdeasBusqueda() {
  const box = document.getElementById("search-suggest");
  const chip = (t) => `<button type="button" data-idea="${escapeAttr(t)}" class="tap h-9 px-4 rounded-full border border-ink/15 bg-white text-[13px] font-medium text-ink/85 hover:border-rose-deep">${escapeHtml(t)}</button>`;
  const rec = busquedasRecientes();
  box.innerHTML = `<div class="px-4 py-3 space-y-3">
      ${rec.length ? `<div><p class="mb-2 flex items-center justify-between text-xs font-semibold text-ink/60">Lo último que buscaste <button type="button" data-idea-borrar class="tap font-medium underline">Borrar</button></p><div class="flex flex-wrap gap-2">${rec.map(chip).join("")}</div></div>` : ""}
      <div><p class="mb-2 text-xs font-semibold text-ink/60">Ideas para buscar</p><div class="flex flex-wrap gap-2">${IDEAS_BUSQUEDA.map(chip).join("")}</div></div>
    </div>`;
  suggestActive = -1;
  box.classList.remove("hidden");
  document.getElementById("search-input").setAttribute("aria-expanded", "true");
}

function hideSuggestions() {
  // Si escribió y dio Enter rápido, las sugerencias pendientes ya no salen
  // encima de los resultados.
  clearTimeout(suggestTimer);
  const box = document.getElementById("search-suggest");
  box.classList.add("hidden");
  box.innerHTML = "";
  suggestActive = -1;
  const input = document.getElementById("search-input");
  input.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
}

function chooseSuggestion(btn) {
  const input = document.getElementById("search-input");
  const type = btn.dataset.sgType;
  hideSuggestions();
  if (type === "brand") { input.value = ""; showBrandProducts(btn.dataset.sgVal); }
  else if (type === "product") openProductSheet(btn.dataset.sgVal);
  else if (type === "preventa" && typeof pvAbrirPicker === "function") pvAbrirPicker(btn.dataset.sgVal);
  else if (type === "preventa-all" && typeof pvVerBusqueda === "function") pvVerBusqueda(input.value);
  else {
    renderSearchResults(input.value);
    document.getElementById("search-results-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }
  input.blur();
}

function initSearchSuggest() {
  const input = document.getElementById("search-input");
  const box = document.getElementById("search-suggest");
  input.addEventListener("input", () => {
    clearTimeout(suggestTimer);
    suggestTimer = setTimeout(renderSuggestions, 120);
  });
  input.addEventListener("focus", () => { if (input.value.trim().length !== 1) renderSuggestions(); });
  input.addEventListener("keydown", (e) => {
    const opts = [...box.querySelectorAll("[data-sg]")];
    if (box.classList.contains("hidden") || !opts.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      suggestActive = (suggestActive + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
      opts.forEach((o, i) => o.setAttribute("aria-selected", String(i === suggestActive)));
      input.setAttribute("aria-activedescendant", opts[suggestActive].id);
      opts[suggestActive].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && suggestActive >= 0) {
      e.preventDefault();
      chooseSuggestion(opts[suggestActive]);
    } else if (e.key === "Escape") {
      hideSuggestions();
    }
  });
  // mousedown para que el clic gane antes de que el input pierda el foco.
  box.addEventListener("mousedown", (e) => e.preventDefault());
  box.addEventListener("click", (e) => {
    const idea = e.target.closest("[data-idea]");
    if (idea) {
      input.value = idea.dataset.idea;
      hideSuggestions();
      input.blur();
      renderSearchResults(input.value);
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    if (e.target.closest("[data-idea-borrar]")) {
      try { localStorage.removeItem(BUSQUEDAS_KEY); } catch (err) { /* sin localStorage */ }
      renderIdeasBusqueda();
      return;
    }
    const btn = e.target.closest("[data-sg]");
    if (btn) chooseSuggestion(btn);
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#search-form")) hideSuggestions();
  });
}

/* ======================================================================
   Cosmético Americano — tarjeta de producto propia (precio en pesos, precio
   original tachado si aplica, y MOQ por color/tono en vez de la etiqueta
   de presentación normal).
   ====================================================================== */
/* "Mínimo 5 piezas" -- corto para que quepa en una línea en tarjetas
   angostas (antes "Mínimo de compra: 5" se partía en dos). */
function moqLabel(moq) {
  const n = Number(moq) || 1;
  return `Mínimo ${n} ${n === 1 ? "pieza" : "piezas"}`;
}

function americanoProductCardHTML(p) {
  const img = p.imagen || "./assets/americano-coming-soon.jpg";
  const hasVariants = p.variants && p.variants.length > 1;
  const hasDiscount = p.precioOriginal > p.precio;
  return `
    <div class="group rounded-2xl bg-white/60 border border-ink/10 overflow-hidden flex flex-col h-full transition duration-200 hover:shadow-lg hover:border-rose/30">
      <div class="aspect-square bg-blush/20 overflow-hidden relative">
        <img data-card-img src="${escapeAttr(img)}" alt="${escapeAttr(p.nombre)}" loading="lazy"
          class="w-full h-full object-contain group-hover:scale-105 transition duration-200" />
        <div data-card-badge class="absolute top-2 left-2">${!p.disponible ? agotadoBadgeHTML() : ""}</div>
      </div>
      <div class="p-3 flex flex-col flex-1">
        <span class="inline-block w-fit whitespace-nowrap text-xs font-semibold px-2 py-0.5 rounded-full mb-1 bg-ink/10 text-ink/75" data-card-moq>${moqLabel(p.moq)}</span>
        <span class="text-xs uppercase tracking-wider text-ink/75">${escapeHtml(p.marca)}</span>
        <h3 class="font-semibold ${productNameSizeClass(p.nombre)} text-ink leading-snug mt-0.5" title="${escapeAttr(p.nombre)}">${escapeHtml(p.nombre)}</h3>
        ${
          hasVariants
            ? `<select data-variant-select aria-label="Elige la versión de ${escapeHtml(p.nombre)}"
                class="mt-1 w-full truncate text-xs border border-ink/15 rounded-md pl-1.5 pr-5 py-1 bg-white/70 text-ink/80 focus:outline-none focus:ring-2 focus:ring-lilac">
                <option value="" selected disabled>Selecciona una versión</option>
                ${p.variants
                  .map((v) => `<option value="${escapeAttr(v.product.id)}">${escapeHtml(v.label)}</option>`)
                  .join("")}
              </select>`
            : ""
        }
        <div class="mt-auto pt-3">
          <div class="leading-tight tabular-nums">
            <span data-card-price class="font-display font-semibold text-lg text-ink block">${formatPrice(p.precio)}</span>
            ${hasDiscount ? `<span data-card-original class="flex flex-wrap items-baseline gap-x-1 text-xs mt-0.5"><span class="text-ink/75 whitespace-nowrap">Precio Sephora</span><span class="text-red-700 line-through">${formatPrice(p.precioOriginal)}</span></span>` : `<span data-card-original class="hidden"></span>`}
          </div>
          <button data-americano-add="${hasVariants ? "" : escapeAttr(p.id)}" ${!p.disponible || hasVariants ? "disabled" : ""}
            class="tap mt-2 w-full rounded-full bg-ink text-cream text-sm font-semibold px-3 py-2 hover:bg-ink/90 transition disabled:opacity-30 disabled:cursor-not-allowed">
            Agregar
          </button>
        </div>
      </div>
    </div>`;
}

function wireAmericanoAddButtons(container) {
  container.querySelectorAll("[data-americano-add]").forEach((btn) => {
    btn.addEventListener("click", () => addToAmericanoCart(btn.dataset.americanoAdd));
  });
}

function wireAmericanoVariantSelectors(container) {
  container.querySelectorAll("[data-variant-select]").forEach((select) => {
    select.addEventListener("change", () => {
      const variant = americanoProducts.find((p) => p.id === select.value);
      const card = select.closest(".group");
      if (!card) return;

      const addBtn = card.querySelector("[data-americano-add]");
      if (!variant) {
        addBtn.dataset.americanoAdd = "";
        addBtn.disabled = true;
        return;
      }
      addBtn.dataset.americanoAdd = variant.id;
      addBtn.disabled = !variant.disponible;

      const priceEl = card.querySelector("[data-card-price]");
      if (priceEl) priceEl.textContent = formatPrice(variant.precio);

      const originalEl = card.querySelector("[data-card-original]");
      if (originalEl) {
        const hasDiscount = variant.precioOriginal > variant.precio;
        originalEl.className = hasDiscount ? "flex flex-wrap items-baseline gap-x-1 text-xs mt-0.5" : "hidden";
        originalEl.innerHTML = hasDiscount
          ? `<span class="text-ink/75 whitespace-nowrap">Precio Sephora</span><span class="text-red-700 line-through">${formatPrice(variant.precioOriginal)}</span>`
          : "";
      }

      const moqEl = card.querySelector("[data-card-moq]");
      if (moqEl) moqEl.textContent = moqLabel(variant.moq);

      const badgeEl = card.querySelector("[data-card-badge]");
      if (badgeEl) badgeEl.innerHTML = variant.disponible ? "" : agotadoBadgeHTML();

      const imgEl = card.querySelector("[data-card-img]");
      if (imgEl && variant.imagen) imgEl.src = variant.imagen;
    });
  });
}

function renderAmericanoSection() {
  // La visibilidad de #americano-section la controla showHomeView (está
  // oculta por defecto, igual que Catálogo/Marcas/Categorías/País -- solo
  // se muestra cuando alguien le da clic en el menú). Esta función solo
  // rellena su contenido, para que ya esté listo en cuanto se abra.
  if (!americanoProducts.length) return;

  document.getElementById("americano-section-title").textContent = CONFIG.AMERICANO.TITLE || "Cosmético Americano";
  document.getElementById("americano-section-subtitle").textContent = CONFIG.AMERICANO.SUBTITLE || "";
  document.getElementById("americano-min-order-note").textContent =
    `Pedido mínimo: ${formatPrice(CONFIG.AMERICANO.MIN_ORDER_MXN)} · Mínimo de orden de compra por color/tono`;

  const items = groupVariants(americanoProducts);
  const grid = document.getElementById("americano-grid");
  const empty = document.getElementById("americano-empty");
  if (!items.length) {
    grid.innerHTML = "";
    empty.classList.remove("hidden");
  } else {
    empty.classList.add("hidden");
    grid.innerHTML = items.map((p) => americanoProductCardHTML(p)).join("");
    wireAmericanoAddButtons(grid);
    wireAmericanoVariantSelectors(grid);
  }
}

/* ======================================================================
   Best Seller — top 6 numerado. Usa los productos cuya columna
   "Destacado" incluye la etiqueta "Best Seller" (hasta 6, en el orden
   del Google Sheet). Si no hay ninguno, la sección se oculta.
   ====================================================================== */
/* ======================================================================
   Oferta por tiempo limitado -- ver CONFIG.TIME_DEAL arriba.
   ====================================================================== */
let timeDealTimer = null;

function renderTimeDeal() {
  clearInterval(timeDealTimer);
  timeDealTimer = null;

  const section = document.getElementById("time-deal-section");
  const deal = CONFIG.TIME_DEAL || {};
  const endsAt = deal.endsAt ? new Date(deal.endsAt) : null;
  const items = groupVariants(products.filter((p) => !p.enStock && (deal.productIds || []).includes(p.id)));

  if (!deal.enabled || !endsAt || Number.isNaN(endsAt.getTime()) || endsAt <= new Date() || !items.length) {
    section.classList.add("hidden");
    return;
  }

  document.getElementById("time-deal-title").textContent = deal.title || "Oferta por tiempo limitado";
  document.getElementById("time-deal-subtitle").textContent = deal.subtitle || "";
  mountProductRow(document.getElementById("time-deal-row"), items);

  // "D-2 11:15:31" en rosa junto al título, como en StyleKorean.
  const updateCountdown = () => {
    const diffMs = endsAt - new Date();
    if (diffMs <= 0) {
      section.classList.add("hidden");
      clearInterval(timeDealTimer);
      return;
    }
    const totalSeconds = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const pad = (n) => String(n).padStart(2, "0");
    const clock = `${pad(Math.floor((totalSeconds % 86400) / 3600))}:${pad(Math.floor((totalSeconds % 3600) / 60))}:${pad(totalSeconds % 60)}`;
    document.getElementById("time-deal-countdown").textContent = days > 0 ? `D-${days} ${clock}` : clock;
  };

  updateCountdown();
  timeDealTimer = setInterval(updateCountdown, 1000);
  section.classList.remove("hidden");
}

/* ======================================================================
   Filas de productos que se deslizan (estilo StyleKorean). Cada fila va
   dentro de un [data-row-wrap] con flechas [data-row-prev]/[data-row-next]
   (solo en escritorio) y pestañas tipo pastilla arriba.
   ====================================================================== */
const ROW_CARD_CLASS = "snap-start shrink-0 w-[44%] sm:w-[30%] lg:w-[calc((100%_-_5rem)/6)]";

function mountProductRow(container, items, { ranked = false } = {}) {
  items = clusterPresentations(items, { expand: true });
  container.innerHTML = items
    .map((p, i) => `<div class="${ROW_CARD_CLASS}">${productCardHTML(p, ranked ? { rank: i + 1 } : {})}</div>`)
    .join("");
  container.scrollLeft = 0;
  wireAddButtons(container);
  wireVariantSelectors(container);
}

function tabPillsHTML(tabs, activeKey, attr) {
  return tabs
    .map((t) => {
      const active = t.key === activeKey;
      return `<button type="button" ${attr}="${escapeAttr(t.key)}" aria-pressed="${active}"
        class="tap inline-flex items-center h-9 px-4 rounded-full text-[13px] font-medium whitespace-nowrap transition ${
          active ? "bg-blush text-rose-ink font-semibold" : "bg-pill text-ink/80 hover:bg-nube"
        }">${escapeHtml(t.label)}</button>`;
    })
    .join("");
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-row-prev], [data-row-next]");
  if (!btn) return;
  const row = btn.closest("[data-row-wrap]").querySelector("[data-row]");
  const dir = btn.hasAttribute("data-row-next") ? 1 : -1;
  row.scrollBy({ left: dir * row.clientWidth * 0.85, behavior: scrollBehavior() });
});

/* ======================================================================
   "Listo para enviar": Stock en México en la portada, con pestañas por
   marca. Sale en cuanto llega la hoja de Stock, sin esperar al catálogo.
   ====================================================================== */
/* Justo después de publicar, un link puede traer por unos minutos la página
   anterior (sin estas partes nuevas) con este programa ya actualizado: si no
   existe el elemento, no se truena la tienda, solo no se usa. */
function alternarSiExiste(id, clase, poner) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle(clase, poner);
  return el;
}
let stockRailTab = "all";
let stockRailFirma = "";

function renderStockRail() {
  const section = document.getElementById("stock-rail-section");
  if (!section) return;
  const hay = products.filter((p) => p.enStock && p.disponible && p.stockPiezas > 0);
  if (!hay.length) {
    // Mientras carga se queda el esqueleto; si no hay stock o falló, se quita.
    if (stockLoadState !== "loading") section.classList.add("hidden");
    return;
  }
  section.classList.remove("hidden");
  // Las reseñas, los ajustes y el catálogo vuelven a pintar todo: si aquí nada
  // cambió no se toca, para no regresar la fila al principio mientras la ven.
  const firma = `${stockRailTab}|${reviewSummaries.size}|${hay.map((p) => `${p.id}:${p.stockPiezas}:${p.precio}:${p.imagen}`).join(",")}`;
  if (firma === stockRailFirma) return;
  stockRailFirma = firma;

  const todos = groupVariants(hay);
  const porMarca = new Map();
  todos.forEach((p) => {
    const k = countryBrandKey(p.marca) || "otras";
    if (!porMarca.has(k)) porMarca.set(k, { key: k, label: p.marca || "Otras", items: [] });
    porMarca.get(k).items.push(p);
  });
  const piezas = (p) => (p.variants ? p.variants.reduce((t, v) => t + (v.product.stockPiezas || 0), 0) : p.stockPiezas || 0);
  const marcas = [...porMarca.values()].sort((a, b) => b.items.length - a.items.length);
  marcas.forEach((m) => m.items.sort((a, b) => piezas(b) - piezas(a)));
  // "Todo": uno de cada marca por turno, para que no salgan puros mist seguidos.
  const mezcla = [];
  for (let i = 0; mezcla.length < 20 && marcas.some((m) => m.items[i]); i++) marcas.forEach((m) => { if (m.items[i] && mezcla.length < 20) mezcla.push(m.items[i]); });

  const tabs = [{ key: "all", label: "Todo" }, ...marcas.filter((m) => m.items.length >= 3 && m.key !== "otras").slice(0, 7)];
  if (!tabs.some((t) => t.key === stockRailTab)) stockRailTab = "all";
  const tabsEl = document.getElementById("stock-rail-tabs");
  tabsEl.innerHTML = tabPillsHTML(tabs, stockRailTab, "data-sr-tab");
  tabsEl.classList.toggle("hidden", tabs.length < 3);
  tabsEl.onclick = (e) => {
    const btn = e.target.closest("[data-sr-tab]");
    if (!btn) return;
    stockRailTab = btn.dataset.srTab;
    renderStockRail();
  };
  const items = stockRailTab === "all" ? mezcla : porMarca.get(stockRailTab).items.slice(0, 20);
  mountProductRow(document.getElementById("stock-rail-row"), items);
  const mas = document.getElementById("stock-rail-more");
  mas.textContent = `Ver los ${todos.length}`;
  mas.onclick = () => openStockSection();
  // En celular el enlace de arriba queda bajo el botón de WhatsApp: ahí va
  // como botón al final de la fila.
  const masAbajo = document.getElementById("stock-rail-more-abajo");
  if (masAbajo) {
    masAbajo.textContent = `Ver los ${todos.length} productos en México`;
    masAbajo.onclick = () => openStockSection();
  }
}

/* ======================================================================
   Best Seller -- productos cuya columna "Destacado" incluye "Best
   Seller" (en el orden del Google Sheet), numerados, en una fila con
   pestañas por categoría. Si no hay ninguno, la sección se oculta.
   ====================================================================== */
let bestSellerTab = "all";

function renderBestSellers() {
  const section = document.getElementById("featured-section");
  const all = groupVariants(products.filter((p) => !p.enStock && (p.destacado || []).includes("Best Seller")));

  if (!all.length) {
    section.classList.add("hidden");
    return;
  }
  section.classList.remove("hidden");

  const cats = [...new Set(all.map((p) => p.categoria).filter(Boolean))];
  const tabs = cats.length >= 2 ? [{ key: "all", label: "Todo" }, ...cats.map((c) => ({ key: c, label: c }))] : [];
  if (!tabs.some((t) => t.key === bestSellerTab)) bestSellerTab = "all";

  const tabsEl = document.getElementById("featured-tabs");
  tabsEl.innerHTML = tabPillsHTML(tabs, bestSellerTab, "data-bs-tab");
  tabsEl.classList.toggle("hidden", !tabs.length);
  tabsEl.onclick = (e) => {
    const btn = e.target.closest("[data-bs-tab]");
    if (!btn) return;
    bestSellerTab = btn.dataset.bsTab;
    renderBestSellers();
  };

  const items = bestSellerTab === "all" ? all : all.filter((p) => p.categoria === bestSellerTab);
  mountProductRow(document.getElementById("featured-top"), items.slice(0, 20), { ranked: true });
}

/* ======================================================================
   Íconos redondos de accesos rápidos (debajo del banner), como los de
   StyleKorean. Cada uno lleva la foto de un producto de esa sección.
   ====================================================================== */
/* Íconos ilustrados (assets/icons/, 240×240 sobre fondo rosa clarito). Las
   categorías se buscan sin acentos ni mayúsculas; si una no tiene ícono,
   se usa la foto de uno de sus productos. */
const QUICK_ICON_DIR = "./assets/icons/";
/* Categorías con distinto nombre en el Sheet que son la misma: se
   juntan en una sola (así no salen dos círculos ni dos filtros iguales).
   La llave va sin acentos ni mayúsculas. */
const CATEGORY_ALIASES = {
  "cuidado del cabello": "Cuidado Capilar",
  "cuidado capilar": "Cuidado Capilar",
};

function normalizeCategoria(cat) {
  const clean = (cat || "").trim();
  return CATEGORY_ALIASES[normalizeForSearch(clean)] || clean;
}

function renderQuickIcons() {
  const el = document.getElementById("quick-icons");
  if (!el) return;
  const icon = (name) => `${QUICK_ICON_DIR}${name}.webp`;
  // En celular, solo lo que no está ya en la barra de abajo (Stock, EE.UU.).
  const icons = [
    { key: "howto", label: "Cómo comprar", img: icon("como-comprar") },
    { key: "stock", label: "Stock en México", img: icon("stock"), pc: true },
    { key: "catalog", label: "Catálogo de Corea", img: icon("catalogo") },
    { key: "usa", label: "Compras en EE.UU.", img: icon("envio"), pc: true },
    { key: "best", label: "Lo más vendido", img: icon("best") },
    { key: "brands", label: "Ver por marca", img: icon("marcas") },
  ];

  el.innerHTML = icons
    .map(
      (ic) => `<button type="button" data-quick="${escapeAttr(ic.key)}"
        class="group ${ic.pc ? "hidden sm:flex" : "flex"} sm:w-28 flex-col items-center gap-2 text-center">
        <span class="w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-full bg-nube overflow-hidden flex items-center justify-center group-hover:ring-2 ring-mejilla transition">
          <img src="${escapeAttr(ic.img)}" alt="" decoding="async" class="w-full h-full object-cover" />
        </span>
        <span class="max-w-[5.25rem] text-[13px] sm:text-sm font-semibold text-ink leading-tight">${escapeHtml(ic.label)}</span>
      </button>`
    )
    .join("");

  el.onclick = (e) => {
    const btn = e.target.closest("[data-quick]");
    if (!btn) return;
    const key = btn.dataset.quick;
    // Best Seller y Marcas viven en el inicio: si está abierta otra vista
    // (catálogo, una categoría, etc.) primero se regresa al inicio, si no
    // la sección está oculta y el botón no hace nada.
    const goHomeTo = (id) => {
      if (currentHomeView !== "home") showHomeView("home");
      document.getElementById(id).scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    };
    if (key === "howto") openHowToVideo();
    else if (key === "best") goHomeTo("featured-section");
    else if (key === "stock") openStockSection();
    else if (key === "catalog") openFullCatalog();
    else if (key === "usa") openSwmSection();
    else if (key === "brands") goHomeTo("brands-section");
  };
}

/* Video "Cómo comprar" (1 min) encima de la página. Lo abren el ícono de
   accesos rápidos, las preguntas frecuentes, el carrito vacío
   ([data-howto-video]) y su link propio alpacca.mx/?ver=como-comprar.
   El video solo se descarga cuando se abre. */
const HOWTO_VIDEOS = {
  corea: { src: "./assets/video/como-comprar-corea.mp4", poster: "./assets/video/como-comprar-corea.webp", label: "Video: cómo comprar en Alpacca" },
  direccion: { src: "./assets/video/direccion-americana.mp4", poster: "./assets/video/direccion-americana.webp", label: "Video: cómo usar tu dirección americana" },
  compra: { src: "./assets/video/compra-por-mi.mp4", poster: "./assets/video/compra-por-mi.webp", label: "Video: que Mae compre por ti" },
  envivo: { src: "./assets/video/compras-en-vivo.mp4", poster: "./assets/video/compras-en-vivo.webp", label: "Video: compras en vivo en tiendas de EE.UU." },
  stock: { src: "./assets/video/como-comprar-stock.mp4", poster: "./assets/video/como-comprar-stock.webp", label: "Video: cómo pedir lo que ya está en México" },
};
function openHowToVideo(kind = "corea") {
  const v = HOWTO_VIDEOS[kind] || HOWTO_VIDEOS.corea;
  if (document.getElementById("howto-video")) return;
  const back = document.activeElement;
  const box = document.createElement("div");
  box.id = "howto-video";
  box.className = "fixed inset-0 z-[80] bg-black/85 flex items-center justify-center p-4";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", v.label);
  box.innerHTML = `<div class="relative h-full max-h-[90vh] aspect-[9/16] max-w-full">
      <video src="${v.src}" poster="${v.poster}" controls autoplay playsinline preload="metadata" class="w-full h-full rounded-2xl bg-black object-contain"></video>
    </div>
    <button type="button" data-howto-close class="absolute top-4 right-4 rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-ink">Cerrar ✕</button>`;
  const cerrar = () => {
    box.querySelector("video").pause();
    box.remove();
    document.removeEventListener("keydown", esc);
    document.body.classList.remove("overflow-hidden");
    // Si llegó con el link del video, la barra regresa al inicio.
    // (el de compras en vivo se queda en Personal shopper → Compras físicas).
    const ver = new URLSearchParams(location.search).get("ver");
    if (ver === "como-comprar") {
      try { history.replaceState(history.state, "", location.pathname); } catch (err) { /* nada */ }
    } else if (ver === "como-comprar-stock") {
      try { history.replaceState(history.state, "", `${location.pathname}?ver=stock`); } catch (err) { /* nada */ }
    } else if (ver === "personal-shopper-en-usa") {
      try { history.replaceState(history.state, "", `${location.pathname}?ver=personal-shopper&tipo=en-tienda`); } catch (err) { /* nada */ }
    }
    if (back && back.focus) back.focus();
  };
  const esc = (e) => { if (e.key === "Escape") cerrar(); };
  box.addEventListener("click", (e) => { if (e.target === box || e.target.closest("[data-howto-close]")) cerrar(); });
  document.addEventListener("keydown", esc);
  document.body.classList.add("overflow-hidden");
  document.body.appendChild(box);
  box.querySelector("[data-howto-close]").focus();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-howto-video]");
  if (b) { e.preventDefault(); openHowToVideo(b.dataset.howtoVideo || "corea"); }
});

/* ======================================================================
   Quiz de piel. Preguntas en CONFIG.SKIN_QUIZ: tipo de piel (2 preguntas
   con puntos), si es sensible, qué quiere mejorar (hasta 2) y si compra
   para ella o para revender. El resultado arma una rutina por pasos
   (CONFIG.SKIN_ROUTINE) eligiendo los productos que mejor le quedan: que
   sirvan para su tipo de piel, para lo que quiere mejorar y, si es para
   ella, primero lo que hay en Stock en México. Se guarda en localStorage
   (SKIN_QUIZ_KEY guarda solo el texto corto, que usa "Mi cuenta").
   ====================================================================== */
const SKIN_QUIZ_KEY = "alpacca_skin_quiz_result_v1";
const SKIN_PROFILE_KEY = "alpacca_skin_profile_v2";
let quizIndex = 0;
let quizAnswers = [];
let quizRoutine = []; // [{ step, items }] del último resultado mostrado

/* Test de tipo de piel con su propio link: alpacca.mx/?ver=tipo-de-piel */
function openSkinQuiz({ restore = false } = {}) {
  showHomeView("piel");
  if (!restore) window.scrollTo({ top: 0, behavior: "auto" });
}

function renderSkinTypeSection() {
  const section = document.getElementById("skintype-section");
  const hasSkinData = products.some((p) => (p.tipoPiel || []).length > 0);
  const hasQuiz = (CONFIG.SKIN_QUIZ || []).length > 0;

  if (!hasSkinData || !hasQuiz) {
    section.classList.add("hidden");
    return;
  }
  section.classList.remove("hidden");

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SKIN_PROFILE_KEY) || "null"); } catch (err) { saved = null; }
  if (saved && saved.tipo) {
    showQuizResult(saved);
  } else if (!quizIndex) { // si ya va contestando, no se le regresa al principio
    resetSkinQuiz();
  }
  plegarQuiz();
}

/* En la portada el test es solo una tarjeta con su botón; las preguntas
   salen al tocarlo, y siempre en su propia vista (?ver=…). */
let quizAbierto = false;
function plegarQuiz() {
  const btn = document.getElementById("quiz-empezar");
  const quiz = document.getElementById("skin-quiz");
  if (!btn || !quiz) return;
  const conResultado = !document.getElementById("skin-quiz-result-head").classList.contains("hidden");
  const plegado = !quizAbierto && !conResultado && quizIndex === 0 && currentHomeView !== "piel";
  btn.classList.toggle("hidden", !plegado);
  if (!conResultado) quiz.classList.toggle("hidden", plegado);
}

function resetSkinQuiz() {
  try {
    localStorage.removeItem(SKIN_QUIZ_KEY);
    localStorage.removeItem(SKIN_PROFILE_KEY);
  } catch (err) { /* sin localStorage */ }
  quizIndex = 0;
  quizAnswers = [];
  renderQuizQuestion();
}

function renderQuizQuestion() {
  document.getElementById("skin-quiz").classList.remove("hidden");
  document.getElementById("skin-quiz-result").classList.add("hidden");
  document.getElementById("skin-quiz-result-head").classList.add("hidden");

  const questions = CONFIG.SKIN_QUIZ;
  const q = questions[quizIndex];
  const multi = q.key === "concerns";

  const pct = Math.round(((quizIndex + 1) / questions.length) * 100);
  document.getElementById("quiz-progress").style.width = `${pct}%`;
  document.getElementById("quiz-step-label").textContent = `Pregunta ${quizIndex + 1} de ${questions.length}`;
  document.getElementById("quiz-step-pct").textContent = multi ? `Elige hasta ${q.max || 2}` : "";

  const questionEl = document.getElementById("quiz-question");
  questionEl.textContent = q.question;
  if (quizIndex > 0) questionEl.focus();

  const picked = multi ? new Set(quizAnswers[quizIndex] || []) : null;
  const optionsWrap = document.getElementById("quiz-options");
  // Cada opción es una tarjeta con su ícono; en la de elegir varias se marca con ✓.
  const optionHTML = (opt, i) => {
    const on = multi && picked.has(opt.value);
    return `<button type="button" data-opt="${i}" ${multi ? `aria-pressed="${on}"` : ""} class="group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-[15px] font-semibold text-ink transition hover:-translate-y-0.5 active:translate-y-0 ${
      on ? "bg-blush/50 ring-2 ring-rose-deep shadow-md" : "bg-white ring-1 ring-ink/10 shadow-[0_2px_10px_-2px_rgba(196,70,110,0.15)] hover:ring-rose hover:shadow-md"
    }">
      <span aria-hidden="true" class="flex w-11 h-11 shrink-0 items-center justify-center rounded-xl text-2xl ${on ? "bg-white" : "bg-gradient-to-br from-blush/70 to-lilac/30"}">${escapeHtml(opt.icon || "•")}</span>
      <span class="flex-1 leading-snug">${escapeHtml(opt.label)}</span>
      <span aria-hidden="true" class="flex w-7 h-7 shrink-0 items-center justify-center rounded-full text-sm ${on ? "bg-rose-deep text-cream" : "text-ink/30 group-hover:text-rose-ink"}">${on ? "✓" : multi ? "+" : "›"}</span>
    </button>`;
  };
  optionsWrap.innerHTML = q.options.map(optionHTML).join("")
    + (multi ? `<button type="button" data-quiz-next class="mt-2 h-12 rounded-full bg-rose-deep text-cream font-semibold shadow-md hover:bg-rose-ink transition">Continuar →</button>` : "");

  const next = () => {
    if (quizIndex < questions.length - 1) {
      quizIndex += 1;
      renderQuizQuestion();
    } else {
      const profile = computeQuizResult(quizAnswers);
      try {
        localStorage.setItem(SKIN_PROFILE_KEY, JSON.stringify(profile));
        localStorage.setItem(SKIN_QUIZ_KEY, skinProfileLabel(profile));
      } catch (err) { /* sin localStorage */ }
      showQuizResult(profile);
      document.getElementById("skintype-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    }
  };

  optionsWrap.querySelectorAll("[data-opt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const opt = q.options[Number(btn.dataset.opt)];
      if (!multi) {
        quizAnswers[quizIndex] = opt;
        next();
        return;
      }
      // "Nada en especial" quita lo demás; elegir otra cosa lo quita a él.
      if (!opt.value) picked.clear();
      else picked.delete("");
      if (picked.has(opt.value)) picked.delete(opt.value);
      else if (!opt.value || picked.size < (q.max || 2)) picked.add(opt.value);
      quizAnswers[quizIndex] = [...picked];
      renderQuizQuestion();
    });
  });
  const nextBtn = optionsWrap.querySelector("[data-quiz-next]");
  if (nextBtn) nextBtn.addEventListener("click", () => {
    if (!quizAnswers[quizIndex]) quizAnswers[quizIndex] = [];
    next();
  });

  const backBtn = document.getElementById("quiz-back");
  if (quizIndex > 0) {
    backBtn.classList.remove("hidden");
    backBtn.onclick = () => {
      quizIndex -= 1;
      renderQuizQuestion();
    };
  } else {
    backBtn.classList.add("hidden");
  }
}

function computeQuizResult(answers) {
  const points = {};
  const profile = { tipo: "", sensible: false, concerns: [], uso: "mi" };
  let firstTipo = "";
  CONFIG.SKIN_QUIZ.forEach((q, i) => {
    const a = answers[i];
    if (a == null) return;
    if (q.key === "tipo") {
      Object.entries(a.points || {}).forEach(([t, n]) => {
        points[t] = (points[t] || 0) + n;
        if (!firstTipo) firstTipo = t;
      });
    } else if (q.key === "sensible") profile.sensible = Boolean(a.value);
    else if (q.key === "concerns") profile.concerns = (a || []).filter(Boolean).slice(0, q.max || 2);
    else if (q.key === "uso") profile.uso = a.value || "mi";
  });
  // Empate: gana la primera pregunta (la más confiable).
  const max = Math.max(0, ...Object.values(points));
  profile.tipo = (points[firstTipo] === max ? firstTipo : Object.keys(points).find((t) => points[t] === max)) || "Normal";
  return profile;
}

function skinProfileLabel(profile) {
  return `${profile.tipo}${profile.sensible ? " y sensible" : ""}`;
}

/* Qué tanto le queda un producto a esa piel; null si no sirve. */
const SKIN_CONCERN_WORDS = {
  acne: /acne|trouble|blemish|\bbha\b|salicyl|tea tree|teatree|spot|clear|a-solution|ac collection/,
  manchas: /vitamin c|vita c|vit c|niacin|glutathione|bright|whiten|tone up|tone-up|dark spot|glow|rice|galactomyces|arbutin|tranexamic/,
  poros: /pore|\bbha\b|clay|charcoal|sebum|oil control|matt/,
  madura: /retin|peptide|collagen|firming|wrinkle|lift|anti-?aging|\bage\b|pdrn|bakuchiol|adenosine|elastic/,
  hidratacion: /hyaluron|hyalu|ceramide|aqua|hydra|moist|water|snail|squalane|panthenol|barrier/,
};
const SKIN_CALMING_WORDS = /cica|centella|madeca|heartleaf|houttuynia|calming|soothing|sensitive|panthenol|aloe|mugwort|artemisia|chamomile|derma|mild/;
const SKIN_HARSH_WORDS = /\baha\b|\bbha\b|\bpha\b|peel|retinol|retinal|vitamin c|exfoliat|scrub/;
const SKIN_TYPE_WORDS = {
  Grasa: /oil control|sebum|matt|fresh|light|gel|water|aqua/,
  Mixta: /balanc|fresh|light|gel|water|aqua/,
  Seca: /rich|nourish|ceramide|barrier|intens|deep|butter|oil/,
  Normal: /hydra|moist|daily/,
};

function skinProductScore(p, profile) {
  const tags = (p.tipoPiel || []).map((t) => normalizeForSearch(t));
  const name = normalizeForSearch(p.nombre);
  const tipo = normalizeForSearch(profile.tipo);
  let score = 0;
  const fitsType = tags.some((t) => t.includes(tipo));
  const forAll = !tags.length || tags.some((t) => t.includes("todo tipo"));
  if (fitsType) score += 3;
  else if (forAll) score += 1;
  else return null;
  if (SKIN_TYPE_WORDS[profile.tipo] && SKIN_TYPE_WORDS[profile.tipo].test(name)) score += 1;
  if (profile.sensible) {
    if (tags.some((t) => t.includes("sensible")) || SKIN_CALMING_WORDS.test(name)) score += 2;
    if (SKIN_HARSH_WORDS.test(name)) score -= 3;
  }
  (profile.concerns || []).forEach((c) => {
    const concern = (CONFIG.SKIN_CONCERNS || []).find((x) => x.key === c);
    if (concern && tags.some((t) => concern.keywords.some((k) => t.includes(k)))) score += 3;
    if (SKIN_CONCERN_WORDS[c] && SKIN_CONCERN_WORDS[c].test(name)) score += 3;
  });
  if ((p.destacado || []).includes("Best Seller")) score += 2;
  const reviews = reviewSummaries.get(p.stockSku || p.id);
  if (reviews && reviews.count) score += Math.min(2, reviews.count / 3);
  if (/\bmini\b|sachet|sample|trial|\bset\b|\bkit\b|duo|refill/.test(name)) score -= 3;
  if (profile.uso === "mi" && p.enStock && p.stockPiezas > 0) score += 6;
  // Para revender, mejor cajas que no cuesten una fortuna de golpe.
  if (profile.uso === "revender") score -= Math.min(3, (p.precio || 0) / 4000);
  return score;
}

function skinRoutineFor(profile) {
  const steps = CONFIG.SKIN_ROUTINE || [];
  const buckets = new Map(steps.map((st) => [st.key, []]));
  products.forEach((p) => {
    if (!p.disponible || normalizeForSearch(p.categoria) !== "skincare") return;
    if (profile.uso === "revender") {
      if (p.enStock || !isCajaPresentacion(p)) return;
    } else if (p.enStock) {
      if (!(p.stockPiezas > 0)) return;
    } else if (p.presentacion && p.presentacion !== "Pieza individual") {
      return;
    }
    const name = normalizeForSearch(p.nombre);
    const step = steps.find((st) => st.match.test(name) && !(st.skip && st.skip.test(name)));
    if (!step) return;
    const score = skinProductScore(p, profile);
    if (score == null) return;
    buckets.get(step.key).push({ p, score });
  });
  return steps.map((step) => {
    const seen = new Set();
    const brands = new Map();
    const items = [];
    buckets.get(step.key)
      .sort((a, b) => b.score - a.score || a.p.precio - b.p.precio)
      .some(({ p }) => {
        const fam = `${p.marca}|${splitBaseName(p).base}`.toLowerCase();
        if (seen.has(fam) || (brands.get(p.marca) || 0) >= 1) return false;
        seen.add(fam);
        brands.set(p.marca, (brands.get(p.marca) || 0) + 1);
        items.push(p);
        return items.length >= 3;
      });
    return { step, items };
  }).filter((r) => r.items.length).sort((a, b) => (a.step.orden || 0) - (b.step.orden || 0));
}

function showQuizResult(profile) {
  document.getElementById("skin-quiz").classList.add("hidden");
  document.getElementById("skin-quiz-result").classList.remove("hidden");
  document.getElementById("skin-quiz-result-head").classList.remove("hidden");

  const concernLabels = (profile.concerns || [])
    .map((c) => ((CONFIG.SKIN_CONCERNS || []).find((x) => x.key === c) || {}).label)
    .filter(Boolean);
  document.getElementById("quiz-result-emoji").textContent = CONFIG.SKIN_TYPE_EMOJI[profile.tipo] || CONFIG.SKIN_TYPE_DEFAULT_EMOJI;
  document.getElementById("quiz-result-label").textContent =
    `${profile.tipo}${profile.sensible ? " y sensible" : ""}`;
  document.getElementById("quiz-result-focus").textContent = concernLabels.length
    ? `Enfocada en: ${concernLabels.join(", ").toLowerCase()}`
    : "";
  const tips = CONFIG.SKIN_TIPS || {};
  document.getElementById("quiz-result-tips").innerHTML = [
    tips[profile.tipo],
    profile.sensible ? tips.sensible : "",
    ...(profile.concerns || []).map((c) => tips[c]),
  ].filter(Boolean).map((t) => `<li class="flex gap-2 rounded-xl bg-blush/25 px-3 py-2"><span aria-hidden="true">💡</span><span>${escapeHtml(t)}</span></li>`).join("");

  quizRoutine = skinRoutineFor(profile);
  const wrap = document.getElementById("skin-routine");
  const empty = document.getElementById("skintype-empty");
  document.getElementById("quiz-result-note").textContent = profile.uso === "revender"
    ? "Te mostramos cajas con precio por pieza para tu negocio."
    : products.some((p) => p.enStock && p.stockPiezas > 0)
      ? "Primero te mostramos lo que tenemos en Stock en México (entrega inmediata, sin mínimo). Lo demás se pide a Corea."
      : "";

  if (!quizRoutine.length) {
    wrap.innerHTML = "";
    empty.classList.remove("hidden");
    document.getElementById("skin-routine-actions").classList.add("hidden");
    return;
  }
  empty.classList.add("hidden");
  document.getElementById("skin-routine-actions").classList.remove("hidden");
  wrap.innerHTML = quizRoutine
    .map(({ step, items }, i) => `<div>
        <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1 mb-3">
          <span class="inline-flex items-center justify-center w-7 h-7 rounded-full ${step.extra ? "bg-blush text-rose-ink" : "bg-ink text-cream"} text-sm font-bold shrink-0">${step.extra ? "+" : i + 1}</span>
          <h4 class="font-display text-lg text-ink">${step.emoji} ${escapeHtml(step.label)}</h4>
          <span class="text-xs text-ink/60">${escapeHtml(step.when || "")}</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
          ${items.map((p, k) => `<div class="${k === 2 ? "hidden sm:block" : ""}">${productCardHTML(p)}</div>`).join("")}
        </div>
      </div>`)
    .join("");
  wireAddButtons(wrap);
  wireVariantSelectors(wrap);
}

/* Agrega el primer producto de cada paso (uno de cada uno). */
function addSkinRoutineToCart() {
  const ids = quizRoutine.map((r) => r.items[0] && r.items[0].id).filter(Boolean);
  if (!ids.length) return;
  const before = Object.keys(cart).length;
  ids.forEach((id) => {
    const product = products.find((p) => p.id === id);
    if (!product || !product.disponible) return;
    const qty = cart[id] ? cart[id].qty : 0;
    if (product.enStock && qty + 1 > product.stockPiezas) return;
    if (cart[id]) cart[id].qty += 1;
    else cart[id] = { product, qty: 1 };
  });
  if (Object.keys(americanoCart).length) {
    americanoCart = {};
    saveAmericanoCart();
    renderAmericanoCart();
  }
  saveCart();
  renderCart();
  avisoAgregado("Rutina agregada a tu carrito");
  const added = Object.keys(cart).length - before;
  announce(`Agregaste tu rutina al carrito (${ids.length} productos${added < ids.length ? ", algunos ya estaban" : ""}).`);
}

function skinRoutineWhatsAppUrl() {
  let profile = null;
  try { profile = JSON.parse(localStorage.getItem(SKIN_PROFILE_KEY) || "null"); } catch (err) { profile = null; }
  const lines = [`Mi rutina de Alpacca${profile ? ` (piel ${skinProfileLabel(profile).toLowerCase()})` : ""}:`];
  quizRoutine.forEach(({ step, items }, i) => {
    const p = items[0];
    lines.push(`${step.extra ? "Extra" : i + 1}. ${step.label}: ${p.marca ? `${p.marca} ` : ""}${p.nombre} – ${formatPrice(p.precio)}`, `   ${productShareUrl(p)}`);
  });
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}

/* ======================================================================
   Franja promocional ancha
   ====================================================================== */
function renderPromoBanner() {
  const promo = CONFIG.PROMO_BANNER;
  if (!promo || !document.getElementById("promo-title")) return;
  document.getElementById("promo-title").textContent = promo.title || "";
  document.getElementById("promo-subtitle").textContent = promo.subtitle || "";
  const cta = document.getElementById("promo-cta");
  if (promo.ctaText) {
    cta.textContent = promo.ctaText;
    cta.href = promo.ctaHref || "#";
    cta.classList.remove("hidden");
  } else {
    cta.classList.add("hidden");
  }
}

/* ======================================================================
   Marcas — derivadas de la columna Marca del catálogo.
   ====================================================================== */
const BRANDS_PREVIEW_COUNT_DEFAULT = 5;

let brandTab = null;

function renderBrands(showAll = false) {
  const section = document.getElementById("brands-section");
  const allBrands = [...new Set(products.filter((p) => !p.enStock).map((p) => p.marca).filter(Boolean))].sort();
  if (!allBrands.length) {
    section.classList.add("hidden");
    return;
  }
  section.classList.remove("hidden");

  // Las marcas de CONFIG.FEATURED_BRANDS salen primero (en ese orden),
  // y el resto del catálogo llena lo que falte en orden alfabético.
  const byLowerName = new Map(allBrands.map((b) => [b.toLowerCase(), b]));
  const featuredLower = (CONFIG.FEATURED_BRANDS || []).map((b) => b.toLowerCase());
  const featured = featuredLower.map((f) => byLowerName.get(f)).filter(Boolean);
  const rest = allBrands.filter((b) => !featuredLower.includes(b.toLowerCase()));
  const brands = [...featured, ...rest];
  const previewCount = featured.length || BRANDS_PREVIEW_COUNT_DEFAULT;
  if (!brandTab || !brands.includes(brandTab)) brandTab = brands[0];

  const hasMore = !showAll && brands.length > previewCount;
  const visibleBrands = hasMore ? brands.slice(0, previewCount) : brands;
  if (!visibleBrands.includes(brandTab)) visibleBrands.push(brandTab);

  const tabsEl = document.getElementById("brands-grid");
  tabsEl.innerHTML =
    tabPillsHTML(visibleBrands.map((b) => ({ key: b, label: b })), brandTab, "data-brand-tab") +
    (hasMore
      ? `<button type="button" id="brands-show-more"
          class="tap inline-flex items-center h-9 px-4 rounded-full border border-ink/15 text-[13px] font-medium whitespace-nowrap text-ink/80 hover:border-ink/40 transition">Todas las marcas +</button>`
      : "");
  tabsEl.onclick = (e) => {
    if (e.target.closest("#brands-show-more")) {
      renderBrands(true);
      return;
    }
    const btn = e.target.closest("[data-brand-tab]");
    if (!btn) return;
    brandTab = btn.dataset.brandTab;
    renderBrands(showAll || !hasMore);
  };

  const items = groupVariants(products.filter((p) => !p.enStock && p.marca === brandTab));
  mountProductRow(document.getElementById("brands-row"), items.slice(0, 20));
  const more = document.getElementById("brands-more");
  more.textContent = `Ver todo ${brandTab}`;
  more.onclick = () => showBrandProducts(brandTab);
}

function showBrandProducts(marca, { restore = false } = {}) {
  document.getElementById("brand-products-title").textContent = `Productos de ${marca}`;
  let list = products.filter((p) => !p.enStock && p.marca === marca);
  // Marcas que solo existen en Stock en México (Juicy Couture, e.l.f....): sin esto,
  // "Ver todo de <marca>" desde la ficha de un producto de Stock abría una página vacía.
  if (!list.length) {
    const key = countryBrandKey(marca);
    list = products.filter((p) => p.enStock && p.disponible && !(p.stockPiezas <= 0) && countryBrandKey(p.marca) === key);
  }
  mountListing("brands", list, { restore, id: marca });
  showHomeView("brands", { marca });
  if (!restore) document.getElementById("brand-products-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}

/* ======================================================================
   País de origen -- el menú "País" agrupa por el país de la MARCA, no por
   dónde se fabricó cada producto (Shiseido sale en Japón aunque un
   producto se haga en Francia). El país de la marca es el que más se
   repite en la columna "País" de sus productos; las de abajo se fijan a
   mano porque su columna no lo refleja (o no tienen productos con país).
   La ficha de cada producto sí sigue mostrando su propio país.
   ====================================================================== */
const COUNTRY_BRAND_OVERRIDES = {
  Japón: ["Shiseido", "SK-II", "Ishizawa-Lab"],
  // Marcas que Mae compra en tiendas de Estados Unidos (Stock en México).
  "Estados Unidos": ["Bath & Body Works", "Juicy Couture", "True Religion", "e.l.f.", "elf", "rhode", "Victoria's Secret", "Victoria Secret", "DAISE", "Gisou", "Patrick Ta", "Huda Beauty", "Rare Beauty", "Target", "Real Techniques", "Good Molecules", "Starface", "BYOMA", "Unlockt Brands", "Pixi", "Morphe", "Dermasil", "Summer Fridays", "Sol de Janeiro", "Fenty Beauty", "Hourglass", "NARS", "KIKO Milano", "YSL Beauty", "NYX", "ONE/SIZE"],
};
// Compara marcas sin importar mayúsculas, espacios ni apóstrofes ("Patrick TA", "Victoria’s Secret").
const countryBrandKey = (m) => String(m || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const COUNTRY_ORDER = ["Corea del Sur", "Japón"];

let brandCountryCache = null; // Map marca -> país, se recalcula si cambia el catálogo
let brandCountryCacheSize = -1;
// Las fijadas a mano, ya con su llave; y lo que se resolvió de cada marca (se
// pregunta por cada uno de los 25,000 productos, así que no se recalcula).
const COUNTRY_BRAND_FIJAS = new Map();
Object.entries(COUNTRY_BRAND_OVERRIDES).forEach(([country, brands]) => brands.forEach((b) => {
  const k = countryBrandKey(b);
  if (!COUNTRY_BRAND_FIJAS.has(k)) COUNTRY_BRAND_FIJAS.set(k, country);
}));
const marcaFijaCache = new Map();
function marcaFija(marca) {
  if (!marcaFijaCache.has(marca)) marcaFijaCache.set(marca, COUNTRY_BRAND_FIJAS.get(countryBrandKey(marca)) || "");
  return marcaFijaCache.get(marca);
}

function brandCountry(marca) {
  const fija = marcaFija(marca);
  if (fija) return fija;
  if (!brandCountryCache || brandCountryCacheSize !== products.length) {
    const counts = new Map();
    products.forEach((p) => {
      if (!p.marca || !p.pais) return;
      const c = counts.get(p.marca) || new Map();
      c.set(p.pais, (c.get(p.pais) || 0) + 1);
      counts.set(p.marca, c);
    });
    brandCountryCache = new Map();
    counts.forEach((c, m) => {
      brandCountryCache.set(m, [...c.entries()].sort((a, b) => b[1] - a[1])[0][0]);
    });
    brandCountryCacheSize = products.length;
  }
  return brandCountryCache.get(marca) || "Corea del Sur";
}

// Dónde se hizo el producto (ficha del producto).
function productCountry(p) {
  return (p && p.pais) || brandCountry(p && p.marca);
}

// País de la marca (menú y listado "País").
function productBrandCountry(p) {
  return p && p.marca ? brandCountry(p.marca) : productCountry(p);
}

function getCountryOptions() {
  const present = new Set(products.filter((p) => !p.enStock).map((p) => productBrandCountry(p)).filter(Boolean));
  const ordered = COUNTRY_ORDER.filter((c) => present.has(c));
  const rest = [...present].filter((c) => !COUNTRY_ORDER.includes(c)).sort();
  return [...ordered, ...rest];
}

function showCountryProducts(pais, { restore = false } = {}) {
  document.getElementById("country-products-title").textContent = `Marcas de ${pais}`;
  mountListing("country", products.filter((p) => !p.enStock && productBrandCountry(p) === pais), { restore, id: pais });
  showHomeView("country", { pais });
  if (!restore) document.getElementById("country-products-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}

function showCategoryProducts(categoria, { restore = false } = {}) {
  document.getElementById("category-products-title").textContent = `Categoría: ${categoria}`;
  mountListing("categories", products.filter((p) => !p.enStock && p.categoria === categoria), { restore, id: categoria });
  showHomeView("categories", { categoria });
  if (!restore) document.getElementById("category-products-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}

/* ======================================================================
   Tiles de "preocupación de piel" -- ver CONFIG.SKIN_CONCERNS arriba.
   ====================================================================== */
const normalizadas = new Map(); // etiqueta o palabra clave -> sin acentos ni mayúsculas
function normalizada(t) {
  let v = normalizadas.get(t);
  if (v == null) { v = normalizeForSearch(t); normalizadas.set(t, v); }
  return v;
}
function productMatchesConcern(p, concern) {
  return (p.tipoPiel || []).some((tag) => {
    const normalizedTag = normalizada(tag);
    return concern.keywords.some((kw) => normalizedTag.includes(normalizada(kw)));
  });
}

let concernTab = null;

function renderConcernTiles() {
  const section = document.getElementById("concerns-section");
  const concerns = CONFIG.SKIN_CONCERNS || [];
  const withItems = concerns
    .filter((c) => products.some((p) => !p.enStock && productMatchesConcern(p, c)));

  if (!withItems.length) {
    section.classList.add("hidden");
    return;
  }
  section.classList.remove("hidden");
  if (!withItems.some((c) => c.key === concernTab)) concernTab = withItems[0].key;
  const current = withItems.find((c) => c.key === concernTab);

  const tabsEl = document.getElementById("concerns-grid");
  tabsEl.innerHTML = tabPillsHTML(
    withItems.map((c) => ({ key: c.key, label: `${c.emoji} ${c.label}` })),
    concernTab,
    "data-concern-tab"
  );
  tabsEl.onclick = (e) => {
    const btn = e.target.closest("[data-concern-tab]");
    if (!btn) return;
    concernTab = btn.dataset.concernTab;
    renderConcernTiles();
  };

  const items = groupVariants(products.filter((p) => !p.enStock && productMatchesConcern(p, current)));
  mountProductRow(document.getElementById("concerns-row"), items.slice(0, 20));
  const more = document.getElementById("concerns-more");
  more.onclick = () => showConcernProducts(concernTab);
}

function showConcernProducts(key, { restore = false } = {}) {
  const concern = (CONFIG.SKIN_CONCERNS || []).find((c) => c.key === key);
  if (!concern) return;
  document.getElementById("concern-products-title").textContent = `${concern.emoji} ${concern.label}`;
  mountListing("concerns", products.filter((p) => !p.enStock && productMatchesConcern(p, concern)), { restore, id: key });
  showHomeView("concerns", { preocupacion: key });
  if (!restore) document.getElementById("concern-products-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}

/* ======================================================================
   Búsqueda — cada palabra debe estar en la marca, el nombre o la
   categoría (en cualquier orden). Solo busca al enviar
   (Enter o el botón de lupa), no en cada tecla.
   ====================================================================== */
function normalizeForSearch(s) {
  return (s || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/* Solo una de estas vistas está visible a la vez: el home normal, los
   resultados de búsqueda, el catálogo completo, o los productos de una
   marca. Header, barra de categorías y footer siempre se quedan visibles. */
/* Qué vista está abierta ahorita -- para poder refrescarla en su lugar
   (sin scroll ni resetear el buscador) cuando llegan datos nuevos, ver
   refreshCurrentView() más abajo. */
let currentHomeView = "home";

const DEFAULT_VIEW_ROUTES = {
  home: {},
  catalog: { ver: "catalogo" },
  stock: { ver: "stock" },
  preventa: { ver: "preventa" },
  wishlist: { ver: "favoritos" },
  americano: { ver: "americano" },
  swm: { ver: "direccion-americana" },
  ps: { ver: "personal-shopper" },
  kits: { ver: "kits" },
  piel: { ver: "tipo-de-piel" },
};

function showHomeView(view, route) {
  currentHomeView = view;
  alternarSiExiste("ruta-cargando", "hidden", true);
  const r = route || DEFAULT_VIEW_ROUTES[view];
  if (r) {
    pushRoute(r);
    setRouteMeta(r);
  }
  // El test de piel vive dentro del inicio: en su vista ("piel") se muestra
  // solo esa sección y se esconde lo demás del inicio.
  const homepage = document.getElementById("homepage-sections");
  homepage.classList.toggle("hidden", view !== "home" && view !== "piel");
  [...homepage.children].forEach((el) => el.classList.toggle("!hidden", view === "piel" && el.id !== "skintype-section"));
  document.getElementById("skintype-section").classList.toggle("!pt-5", view === "piel");
  document.getElementById("search-results-section").classList.toggle("hidden", view !== "search");
  document.getElementById("catalog-section").classList.toggle("hidden", view !== "catalog");
  document.getElementById("stock-section").classList.toggle("hidden", view !== "stock");
  document.getElementById("preventa-section").classList.toggle("hidden", view !== "preventa");
  document.getElementById("wishlist-section").classList.toggle("hidden", view !== "wishlist");
  document.getElementById("brand-products-section").classList.toggle("hidden", view !== "brands");
  document.getElementById("category-products-section").classList.toggle("hidden", view !== "categories");
  document.getElementById("country-products-section").classList.toggle("hidden", view !== "country");
  document.getElementById("concern-products-section").classList.toggle("hidden", view !== "concerns");
  document.getElementById("americano-section").classList.toggle("hidden", view !== "americano");
  document.getElementById("swm-section").classList.toggle("hidden", view !== "swm");
  document.getElementById("ps-section").classList.toggle("hidden", view !== "ps");
  document.getElementById("kits-section").classList.toggle("hidden", view !== "kits");
  plegarQuiz();
  marcarBarraAbajo(view);
  // En celular tapaba los campos de estas páginas, que ya traen su botón de WhatsApp.
  alternarSiExiste("whatsapp-float", "max-sm:hidden", view === "ps" || view === "swm");
}

/* Barra de abajo (celular): Inicio, Stock, EE.UU., Mi cuenta y Carrito. */
function marcarBarraAbajo(view) {
  const de = { home: "inicio", piel: "inicio", stock: "stock", swm: "usa", ps: "usa" }[view] || "";
  document.querySelectorAll("#barra-abajo [data-barra]").forEach((b) => {
    const on = b.dataset.barra === de;
    b.classList.toggle("text-rose-deep", on);
    b.classList.toggle("text-ink/60", !on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
}

/* Si quedó abierta (o Safari regresó) una copia vieja de la página, se recarga
   sola para que no se mezcle el diseño de antes con el de ahora. No se recarga
   si está escribiendo o tiene algo abierto; el carrito está guardado. */
function vigilarVersion() {
  const version = (html) => (/app\.js\?v=([\w-]+)/.exec(html) || [])[1] || "";
  const tag = document.querySelector('script[src*="app.js?v="]');
  const mia = version(tag ? tag.getAttribute("src") : "");
  if (!mia) return;
  const ocupada = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")
    || [...document.querySelectorAll('[role="dialog"]')].some((d) => !d.inert && d.getClientRects().length && getComputedStyle(d).pointerEvents !== "none" && !/translate-x-full/.test(d.className));
  const revisar = async () => {
    try {
      const res = await fetch("/index.html", { cache: "no-store" });
      const nueva = res.ok ? version(await res.text()) : "";
      if (!nueva || nueva === mia || ocupada()) return;
      if (sessionStorage.getItem("alpacca_recargada") === nueva) return; // una sola vez por versión
      sessionStorage.setItem("alpacca_recargada", nueva);
      location.reload();
    } catch (err) { /* sin conexión: se queda como está */ }
  };
  const nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  if (!nav || !nav.transferSize || nav.type === "back_forward") setTimeout(revisar, 1500); // salió de la memoria del navegador
  window.addEventListener("pageshow", (e) => { if (e.persisted) revisar(); });
  let seFue = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) seFue = Date.now();
    else if (seFue && Date.now() - seFue > 10 * 60 * 1000) revisar();
  });
}

function initBarraAbajo() {
  const barra = document.getElementById("barra-abajo");
  if (!barra) return;
  marcarBarraAbajo(currentHomeView);
  barra.addEventListener("click", (e) => {
    const b = e.target.closest("[data-barra]");
    if (!b) return;
    if (b.dataset.barra === "cuenta") openAccountPanelDefault();
    else if (b.dataset.barra === "carrito") document.getElementById("cart-toggle").click();
    else if (b.dataset.barra === currentHomeView || (b.dataset.barra === "inicio" && currentHomeView === "home")) {
      // Ya está ahí: un toque más la regresa arriba.
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    }
  });

  const verStock = document.getElementById("cart-empty-stock");
  if (verStock) verStock.addEventListener("click", closeCart);
}

function renderSearchResults(query, { restore = false } = {}) {
  const q = normalizeForSearch(query).trim();

  if (!q) {
    showHomeView("home");
    return;
  }

  // Cada palabra se busca por separado en marca + nombre + categoría
  // juntos, así "shiseido oil" encuentra los aceites de Shiseido aunque
  // la marca y el nombre estén en columnas distintas.
  // Los de Stock en México (entrega inmediata) salen primero; se agrupan
  // aparte de los de Corea para no mezclar sus tonos en un mismo selector.
  let matches = searchMatches(q);
  let fuzzy = false;
  // También busca en la preventa (null = todavía no carga; se repinta solo).
  const enPreventa = typeof pvBuscarEnTienda === "function" ? pvBuscarEnTienda(query) : [];
  if (typeof renderSearchPreventa === "function") renderSearchPreventa(enPreventa || [], query);
  if (!matches.length && !(enPreventa && enPreventa.length)) {
    matches = fuzzyMatches(q);
    fuzzy = matches.length > 0;
  }
  document.getElementById("search-results-title").textContent = fuzzy
    ? `No encontramos "${query.trim()}"; estos se parecen`
    : `Resultados para "${query.trim()}"`;
  hideSuggestions();
  const count = mountListing("search", matches, { restore, id: q });
  if (count && !restore && !fuzzy) guardarBusqueda(query);
  // Sin resultados: que no sea un callejón sin salida.
  if (alternarSiExiste("search-results-ayuda", "hidden", count > 0 || stockLoadState === "loading" || !!(enPreventa && enPreventa.length))) document.getElementById("search-results-mae").href = whatsappHref(`Hola Mae 💕 busco "${query.trim()}" y no lo encontré en la página. ¿Me ayudas a conseguirlo?`) || "#";
  // Si solo hay resultados en la preventa, no se muestran los filtros ni
  // el "no encontramos" del catálogo normal.
  const soloPreventa = !count && !!(enPreventa && enPreventa.length);
  [...document.getElementById("search-results-section").children].forEach((el) => {
    if (!el.contains(document.getElementById("search-results-title")) && el.id !== "search-preventa") el.classList.toggle("!hidden", soloPreventa);
  });
  showHomeView("search", { q: query.trim() });

  announce(
    count
      ? `${count} ${count === 1 ? "producto" : "productos"} para "${query.trim()}"`
      : `Sin resultados para "${query.trim()}"`
  );
}

/* ======================================================================
   Catálogo completo -- todos los productos del Sheet, sin filtrar.
   ====================================================================== */
function renderCatalogGrid(restore = true) {
  mountListing("catalog", products.filter((p) => !p.enStock), { restore, id: "all" });
}

function openFullCatalog({ restore = false } = {}) {
  document.getElementById("search-input").value = "";
  renderCatalogGrid(restore);
  showHomeView("catalog");
  if (!restore) document.getElementById("catalog-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}

/* ======================================================================
   En stock -- solo los productos marcados como entrega inmediata. Esta es
   la sección que más rápido se espera ver (es la promesa de "entrega
   inmediata"), pero sus tarjetas dependen de que el catálogo principal
   ya haya cargado (ver applyStockData) -- si alguien la abre antes de
   que termine, refreshCurrentView() la vuelve a pintar en cuanto llegan
   más datos, sin que tenga que salir y volver a entrar.
   ====================================================================== */
/* Marca (alfabético, sin distinguir mayúsculas/acentos) y, dentro de la
   misma marca, nombre -- los productos sin marca capturada se van hasta
   el final en vez de mezclarse al principio. */
function compareByMarcaThenNombre(a, b) {
  const marcaA = a.marca || "";
  const marcaB = b.marca || "";
  if (!marcaA && marcaB) return 1;
  if (marcaA && !marcaB) return -1;
  const marcaCompare = marcaA.localeCompare(marcaB, "es", { sensitivity: "base" });
  if (marcaCompare !== 0) return marcaCompare;
  // La colección Fruit Fusion de Bath & Body Works va junta (antes quedaba
  // regada entre los demás mist por orden alfabético).
  const fa = FRUIT_FUSION_RE.test(a.nombre || "") ? 0 : 1;
  const fb = FRUIT_FUSION_RE.test(b.nombre || "") ? 0 : 1;
  if (fa !== fb) return fa - fb;
  return (a.nombre || "").localeCompare(b.nombre || "", "es", { sensitivity: "base" });
}
const FRUIT_FUSION_RE = /^body mist\b[^()]*?(?:#|·\s*)(berry bliss|cherry crush|watermelon whirl|tangerine twirl|plum please)\s*$|body mist.*\(#(berry bliss|cherry crush|watermelon whirl|tangerine twirl|plum please)\)/i;

// Link para mandarle a una clienta solo una parte del Stock, ej.
// ?ver=stock&filtro=skincare (cualquier categoría del Stock). El Stock puede
// llegar después de abrir la vista, así que se aplica en cuanto haya de esa.
let stockFiltroLink = "";
function renderStockGrid(restore = true) {
  // Lo agotado no se muestra en Stock en México (regresa solo cuando Mae le
  // vuelve a poner piezas en su hoja de Stock).
  mountListing("stock", products.filter((p) => p.enStock && p.disponible && !(p.stockPiezas <= 0)), { restore, id: "stock" });
  const st = listingState.stock;
  const cat = stockFiltroLink && st.raw.map((p) => p.categoria).find((c) => c && normalizeForSearch(c) === stockFiltroLink);
  if (!cat) return;
  stockFiltroLink = "";
  st.filters.categoria = cat;
  renderListing("stock");
}

function openStockSection({ restore = false } = {}) {
  document.getElementById("search-input").value = "";
  renderStockGrid(restore);
  showHomeView("stock");
  if (typeof renderPreventaBanner === "function") renderPreventaBanner();
  if (!restore) document.getElementById("stock-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}

/* Se llama cada vez que llegan datos nuevos (catálogo, stock) para
   refrescar EN SU LUGAR la vista que esté abierta ahorita -- sin esto,
   si alguien abre "En stock" o "Catálogo completo" antes de que termine
   de cargar todo, se queda pegada con lo poco que había en ese momento
   (o vacía) para siempre, aunque los datos completos ya hayan llegado. */
function refreshCurrentView() {
  if (currentHomeView === "stock") renderStockGrid();
  else if (currentHomeView === "catalog") renderCatalogGrid();
}

/* ======================================================================
   Listados con filtros, orden y "Ver más" (catálogo, búsqueda, marca,
   categoría, país, preocupación y Stock en México). Antes se pintaban
   TODOS los productos de golpe -- el catálogo completo eran ~7,000
   tarjetas y en celular tardaba o se trababa. Ahora se pintan de 24 en
   24 y se cargan más al bajar.
   ====================================================================== */
const LISTING_PAGE = 24;
const LISTINGS = {
  search: { grid: "search-results-grid", empty: "search-results-empty", filters: ["categoria", "tipo", "marca", "pres", "precio", "disp"] },
  catalog: { grid: "catalog-grid", empty: "catalog-empty", filters: ["categoria", "tipo", "marca", "pres", "precio", "disp"] },
  stock: { grid: "stock-grid", empty: "stock-empty", filters: ["categoria", "tipo", "marca", "precio"], defaultSort: "marca", marcasArriba: true, tiposArriba: true },
  brands: { grid: "brand-products-grid", empty: "brand-products-empty", filters: ["categoria", "tipo", "pres", "precio", "disp"] },
  categories: { grid: "category-products-grid", empty: "category-products-empty", filters: ["tipo", "marca", "pres", "precio", "disp"] },
  country: { grid: "country-products-grid", empty: "country-products-empty", filters: ["categoria", "tipo", "marca", "pres", "precio", "disp"] },
  concerns: { grid: "concern-products-grid", empty: "concern-products-empty", filters: ["categoria", "tipo", "marca", "pres", "precio", "disp"] },
};
const PRICE_RANGES = [
  { key: "0-300", label: "Hasta $300", min: 0, max: 300 },
  { key: "300-600", label: "$300 a $600", min: 300, max: 600 },
  { key: "600-1500", label: "$600 a $1,500", min: 600, max: 1500 },
  { key: "1500-", label: "Más de $1,500", min: 1500, max: Infinity },
];
/* Tipo de producto (sérum, protector solar, labial...) para el filtro de
   los listados. El Sheet no tiene esa columna, así que se saca del nombre
   (casi todos vienen en inglés de ABW). El orden importa: va de lo más
   específico a lo más general, y gana la primera regla que coincide --
   "Eye Cream" es contorno de ojos y no crema, "Cushion Set" es base y no
   kit. El tono entre paréntesis no cuenta. */
const PRODUCT_TYPES = [
  ["Body mist", /body mist|mini mist|fragrance mist|splash/i],
  ["Bolsas", /\btote\b|\bbolsa\b(?!\))/i],
  ["Ropa y pijamas", /pijama|top deportivo|cobija/i],
  ["Velas", /\bvelas?\b/i],
  ["Sprays antibacteriales", /\bsprays?\b.*antibacterial|antibacterial.*\bsprays?\b/i],
  ["Geles antibacteriales", /antibacterial|pocketbac/i],
  ["Crema y loción corporal", /^loción|crema corporal|loción corporal/i],
  ["Protector solar", /\bsun|\bspf\b|\buv\b|sunscreen|bloqueador|protector solar|solar\b/i],
  ["Parches", /\bpatch|parche/i],
  ["Shampoo", /shampoo|champú/i],
  ["Aceite y sérum capilar", /hair (oil|serum|essence|ampoule|mist|tonic|perfume|milk|water|fragrance)|cabello/i],
  ["Tinte para cabello", /hair (colou?r|dye)|retouch|hair (cushion|cover|puff)|\btinte\b|bleach|decolor/i],
  ["Acondicionador y tratamiento", /conditioner|rinse|hair (mask|pack|treatment|clinic)|acondicionador|treatment.*hair|scalp|hair/i],
  ["Contorno de ojos", /\beye (film|roller|solution|tightener|cream|serum|essence|gel|balm|stick|mask|patch)|eye ?zone|contorno de ojos/i],
  ["Bálsamo y cuidado de labios", /\blip (balm|mask|care|scrub|oil|treatment|sleeping|essence|serum|plumper)|bálsamo labial|lip ?balm/i],
  ["Cejas", /brow(?!n)|ceja/i],
  ["Máscara de pestañas", /mascara|colorcara|rímel|pestañas|lash/i],
  ["Delineador", /liner|delineador/i],
  ["Sombras", /shadow|\beyes\b|eye (blend|stick|glitter|pigment|topper)|palette|paleta|single (matte|shimmer|glitter)|sombra|eye palette|glitter|eye ?(color|colour)|\beyes?\b.*palette/i],
  ["Labiales y tintas", /ink (airy )?velvet|velvet tint|color stick|\blip|tint\b|tinta|labial|gloss|rouge|lipstick|lacquer/i],
  ["Rubor", /blush|cheek|rubor/i],
  ["Iluminador y contorno", /highlight|iluminador|contour|shading|bronz|sculpt/i],
  ["Corrector", /conceal|corrector/i],
  ["Base y cushion", /foundation|cushion|\bbb\b|\bcc (cream|cushion)|base de maquillaje|skin tint|\bbase\b/i],
  ["Primer y fijador", /primer|fixer|setting spray|fixing|makeup fix|prebase|fijador/i],
  ["Polvos", /powder|pact|polvo/i],
  ["Uñas", /nail|uñas|esmalte/i],
  ["Brochas y accesorios", /brush|puff|sponge|brocha|esponja|cotton|pad holder|tweezer|curler|mirror|pouch|headband|diadema|cuticle|razor|rastrillo/i],
  ["Peinado", /wax|styling|hair (spray|gel|foam|mousse|cream|lotion)|curl/i],
  ["Cuidado de manos y pies", /\bhand|\bfoot|\bfeet|manos|pies|heel/i],
  ["Jabón y gel de baño", /body (wash|cleanser|scrub|soap)|shower|bath|soap|jabón|gel de baño/i],
  ["Crema y loción corporal", /antiperspirant|\bdeo\b|body|corporal|deodor|desodorante/i],
  ["Cuidado dental", /tooth|dental|mouth|oral/i],
  ["Desmaquillante", /cleaning balm|cleansing (oil|balm|water|milk|tissue|sheet)|remover|makeup clean|desmaquillante|micellar|clean(sing)? balm/i],
  ["Limpiador facial", /cleans|foam|face wash|facial wash|limpiador|wash\b|whip/i],
  ["Exfoliante", /peel|exfoli|scrub|gommage|aha|bha/i],
  ["Pads", /\bpads?\b|toner pad/i],
  ["Mascarillas", /mask|masque|mascarilla|sleeping pack|\bpack\b/i],
  ["Tónico y bruma", /toner|tónico|tonico|\bskin\b(?! ?care)|mist|bruma|lotion water|softener|refresher/i],
  ["Esencia", /essence|esencia|first ?treatment|booster/i],
  ["Sérum y ampolleta", /shot\b|needle|serum|sérum|ampoule|ampolleta|ampule|concentrate|drop|oil\b/i],
  ["Crema facial", /cream|crema|moisturi|gel|emulsion|lotion|balm|bálsamo|hidratante|sleeping|milk/i],
  ["Kits y sets", /\b(kit|set|trial|duo|trio|collection|gift|routine)\b|\bjuego\b/i],
];
function productType(p) {
  if (p.tipo) return p.tipo;
  if (p.categoria === "Suplementos") return (p.tipo = "Suplementos");
  // Sin la marca: "Body Mist Bath & Body Works" no es un jabón por decir "Bath".
  const n = (p.marca ? (p.nombre || "").replace(p.marca, " ") : p.nombre || "").replace(/\(.*?\)/g, " ").trim();
  const hit = PRODUCT_TYPES.find(([, re]) => re.test(n));
  p.tipo = hit ? hit[0] : "Otros";
  return p.tipo;
}
const TYPE_ORDER = [...new Set([...PRODUCT_TYPES.map(([t]) => t), "Suplementos", "Otros"])];

const SORTS = [
  { key: "", label: "Recomendados" },
  { key: "precio-asc", label: "Precio: menor a mayor" },
  { key: "precio-desc", label: "Precio: mayor a menor" },
  { key: "nombre", label: "Nombre (A-Z)" },
  { key: "marca", label: "Marca (A-Z)" },
];
const listingState = {};

function emptyListingFilters() {
  return { categoria: "", tipo: "", marca: "", pres: "", precio: "", disp: false };
}

/* Al abrir un listado los agotados vienen ocultos ("Solo disponibles"
   marcado); se pueden ver desmarcándolo. */
function defaultListingFilters(key) {
  return { ...emptyListingFilters(), disp: LISTINGS[key].filters.includes("disp") };
}

function entryAvailable(p) {
  return p.variants ? p.variants.some((v) => v.product.disponible) : p.disponible;
}

/* Prepara (o reutiliza, si se regresa con "atrás") el listado y lo pinta.
   Regresa cuántos productos hay sin filtros, para el aviso de búsqueda. */
function mountListing(key, raw, { restore = false, id = "" } = {}) {
  const prev = listingState[key];
  const keep = restore && prev && prev.id === id;
  listingState[key] = {
    id,
    raw,
    filters: keep ? prev.filters : defaultListingFilters(key),
    sort: keep ? prev.sort : LISTINGS[key].defaultSort || "",
    shown: keep ? prev.shown : LISTING_PAGE,
  };
  renderListing(key);
  return listingItems(key, { ignoreFilters: true }).length;
}

function listingItems(key, { ignoreFilters = false, keepFiltersExceptDisp = false } = {}) {
  const st = listingState[key];
  const f = ignoreFilters ? emptyListingFilters() : keepFiltersExceptDisp ? { ...st.filters, disp: false } : st.filters;
  const range = PRICE_RANGES.find((r) => r.key === f.precio);
  const raw = st.raw.filter((p) => {
    if (f.categoria && p.categoria !== f.categoria) return false;
    if (f.tipo && productType(p) !== f.tipo) return false;
    if (f.marca && p.marca !== f.marca) return false;
    if (f.pres === "pieza" && isCajaPresentacion(p)) return false;
    if (f.pres === "caja" && !isCajaPresentacion(p)) return false;
    if (range && !(p.precio >= range.min && p.precio < range.max)) return false;
    return true;
  });
  // Los de Stock en México salen primero y se agrupan aparte, para no
  // mezclar sus tonos con los de Corea en un mismo selector.
  let items = [...groupVariants(raw.filter((p) => p.enStock)), ...groupVariants(raw.filter((p) => !p.enStock))];
  if (f.disp) items = items.filter(entryAvailable);
  items = clusterPresentations(items);
  const byName = (a, b) => (a.nombre || "").localeCompare(b.nombre || "", "es", { sensitivity: "base" });
  if (st.sort === "precio-asc") items.sort((a, b) => a.precio - b.precio);
  else if (st.sort === "precio-desc") items.sort((a, b) => b.precio - a.precio);
  else if (st.sort === "nombre") items.sort(byName);
  else if (st.sort === "marca") items.sort(compareByMarcaThenNombre);
  else if (key === "search" && st.id) items = rankByRelevance(items, st.id);
  return items;
}

/* Orden de "recomendados" en la búsqueda: primero lo que más se parece a
   lo que escribió (nombre igual, luego que empieza igual, luego que lo
   contiene, luego que trae todas las palabras), y a igual parecido el
   nombre más corto ("Reedle Shot 100" antes que "Black Truffle Reedle
   Shot 100"). Lo de Stock en México sube un poco. */
const SEARCH_ACCESSORY_RE = /\b(pad|pads|puff|puffs|case|refill|muestra|sample|mini|brush|pouch|bag|spatula|holder)\b/;
function searchRelevance(p, nq, words, concepts = []) {
  const name = normalizeForSearch(nombreSinMarca(splitBaseName(p).base, p.marca)).replace(/[^a-z0-9&+.-]+/g, " ").trim();
  const marca = normalizeForSearch(p.marca || "").replace(/[^a-z0-9&+.-]+/g, " ").trim();
  // Buscó solo la marca ("tirtir"): se respeta el orden normal de la tienda.
  if (marca && nq === marca) return 50;
  const full = `${marca} ${name}`.trim();
  const pad = (t) => ` ${t} `;
  let score = 0;
  if (name === nq || full === nq) score = 100;
  else if (pad(name).includes(pad(nq)) || pad(full).includes(pad(nq))) {
    score = 60;
    if (name.startsWith(nq + " ") || full.startsWith(nq + " ")) score += 10;
    if (name.endsWith(" " + nq)) score += 10; // "Mask Fit Red Cushion" sí es un cushion
  } else if (words.every((w) => pad(full).includes(pad(w)))) {
    score = 45;
    if (words.some((w) => name.endsWith(" " + w) || name === w)) score += 5; // "... Toner" es un tónico
  } else if (words.every((w) => full.includes(w))) score = 35;
  // Búsqueda en español ("protector solar"): el equivalente está en el
  // nombre o es ese tipo de producto, y no nada más en el tono o la categoría.
  if (!score && concepts.length) {
    const sinTono = `${marca} ${normalizeForSearch(splitBaseName(p).base)}`;
    const porTipo = concepts.every((alts) => conceptoEnTexto(normalizeForSearch(productType(p)), alts));
    const porNombre = concepts.every((alts) => conceptoEnTexto(sinTono, alts));
    if (porTipo && porNombre) score = p.enStock ? 40 : 35; // seguro es eso: lo de México primero
    else if (porNombre) score = 30;
    else if (porTipo) score = 28;
  }
  // La palabra solo sale en la opción entre paréntesis ("AGE-R (1 Set
  // (English Version))"): no es lo que busca, va después.
  const core = `${marca} ${normalizeForSearch(splitBaseName(p).base).replace(/\(.*$/, "").replace(/[^a-z0-9&+.-]+/g, " ")}`.trim();
  if (score && words.some((w) => pad(full).includes(pad(w)) && !pad(core).includes(pad(w)))) score -= 15;
  // Accesorios y muestras al final, salvo que eso sea lo que busca.
  const acc = name.match(SEARCH_ACCESSORY_RE);
  if (acc && !pad(nq).includes(pad(acc[1]))) score -= 8;
  // Lo que ya está en México va antes que lo de Corea si de verdad trae lo
  // que escribió; un nombre idéntico de Corea (100) sigue primero.
  if (p.enStock && score >= 60 && score < 100) score = Math.min(score + 12, 99);
  // "gel" y "Geles antibacteriales" es lo mismo en plural: si es lo primero
  // que dice el nombre y lo tenemos en México, va arriba.
  if (p.enStock && p.disponible !== false && words.length === 1 && words[0].length >= 3 && score < 85) {
    const primera = name.split(" ")[0];
    const [a, b] = [words[0], primera].sort((x, y) => x.length - y.length);
    if (b === a || b === `${a}s` || b === `${a}es`) score = 85;
  }
  return score - Math.min(name.length, 120) / 200;
}

function rankByRelevance(items, query) {
  const nq = normalizeForSearch(query).replace(/[^a-z0-9&+.-]+/g, " ").trim();
  const words = nq.split(" ").filter((w) => w && !SEARCH_STOPWORDS.has(w));
  const concepts = searchConcepts(query);
  if (isSheetQuery(query)) {
    // Las que se llaman "sheet mask" primero, luego las demás de hoja.
    return items
      .map((it, i) => ({ it, i, s: sheetMaskLevel(it) * 1000 + searchRelevance(it, nq, words, concepts) + (it.enStock ? 0.001 : 0) }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((x) => x.it);
  }
  return items
    .map((it, i) => ({ it, i, s: searchRelevance(it, nq, words, concepts) + (it.enStock ? 0.001 : 0) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.it);
}

function listingSelectHTML(name, label, options, value, cls = "w-full sm:w-auto sm:max-w-[11rem]") {
  return `<select data-lf="${name}" aria-label="${escapeHtml(label)}"
      class="h-10 sm:h-9 ${cls} truncate rounded-full !text-[13px] border ${value ? "border-rose-deep bg-white text-rose-ink" : "border-ink/15 bg-white text-ink"} pl-3 pr-7 text-[13px] focus:outline-none focus:ring-2 focus:ring-rose/30">
      ${options.map((o) => `<option value="${escapeHtml(o.value)}"${o.value === value ? " selected" : ""}>${escapeHtml(o.label)}</option>`).join("")}
    </select>`;
}

const NOMBRE_TIPO_CORTO = {
  "Body mist": "Body mist", "Velas": "Velas", "Crema y loción corporal": "Cremas", "Kits y sets": "Sets",
  "Bálsamo y cuidado de labios": "Labios", "Bolsas": "Bolsas", "Ropa y pijamas": "Ropa", "Geles antibacteriales": "Geles",
  "Sprays antibacteriales": "Sprays antibacteriales", "Labiales y tintas": "Labiales",
};
// Los primeros círculos de Stock, en este orden y con la foto que eligió Mae
// (aunque de geles y sprays solo haya uno o dos lotes).
const TIPOS_SIEMPRE = {
  "Body mist": "/assets/products/stock/circulo-mist-champagne.webp",
  "Geles antibacteriales": "/assets/products/stock/circulo-gel-champagne.webp",
  "Sprays antibacteriales": "/assets/products/stock/circulo-spray-champagne.webp",
};

function listingControlsHTML(key, total) {
  const st = listingState[key];
  const cfg = LISTINGS[key];
  const f = st.filters;
  const uniq = (fn) => [...new Set(st.raw.map(fn).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
  const parts = [];
  if (cfg.filters.includes("categoria")) {
    const cats = uniq((p) => p.categoria);
    if (cats.length > 1) parts.push(listingSelectHTML("categoria", "Categoría", [{ value: "", label: "Categoría" }, ...cats.map((c) => ({ value: c, label: c }))], f.categoria));
  }
  if (cfg.filters.includes("tipo")) {
    // Solo los tipos que hay en este listado (y en la categoría elegida).
    const present = new Set(st.raw.filter((p) => !f.categoria || p.categoria === f.categoria).map(productType));
    const tipos = TYPE_ORDER.filter((t) => present.has(t));
    if (tipos.length > 1) parts.push(listingSelectHTML("tipo", "Tipo de producto", [{ value: "", label: "Tipo de producto" }, ...tipos.map((t) => ({ value: t, label: t }))], f.tipo));
  }
  if (cfg.filters.includes("marca")) {
    const marcas = uniq((p) => p.marca);
    if (marcas.length > 1) parts.push(listingSelectHTML("marca", "Marca", [{ value: "", label: "Marca" }, ...marcas.map((m) => ({ value: m, label: m }))], f.marca));
  }
  if (cfg.filters.includes("pres") && st.raw.some(isCajaPresentacion) && st.raw.some((p) => !isCajaPresentacion(p))) {
    parts.push(listingSelectHTML("pres", "Presentación", [{ value: "", label: "Pieza o caja" }, { value: "pieza", label: "Solo piezas" }, { value: "caja", label: "Solo cajas" }], f.pres));
  }
  if (cfg.filters.includes("precio")) {
    parts.push(listingSelectHTML("precio", "Precio", [{ value: "", label: "Precio" }, ...PRICE_RANGES.map((r) => ({ value: r.key, label: r.label }))], f.precio));
  }
  const orden = listingSelectHTML("sort", "Ordenar por", SORTS.map((o) => ({ value: o.key, label: o.key === (cfg.defaultSort || "") ? `Ordenar: ${o.key === "marca" ? "por marca" : o.label.toLowerCase()}` : o.label })), st.sort, "flex-1 min-w-0 sm:flex-none sm:max-w-[13rem] sm:order-1")
    // En negro solo cuando la clienta cambió el orden.
    .replace(st.sort === (cfg.defaultSort || "") ? "border-rose-deep bg-white text-rose-ink" : "\u0000", "border-ink/15 bg-white text-ink");
  if (cfg.filters.includes("disp")) {
    parts.push(`<label class="tap inline-flex items-center gap-1.5 h-10 sm:h-9 px-3 rounded-full border border-ink/15 bg-white text-[13px] text-ink cursor-pointer">
      <input type="checkbox" data-lf="disp" class="accent-rose-deep w-4 h-4"${f.disp ? " checked" : ""} /> Solo disponibles</label>`);
  }
  const active = f.categoria || f.tipo || f.marca || f.pres || f.precio || f.disp !== defaultListingFilters(key).disp;
  const puestos = [f.categoria, f.tipo, f.marca, f.pres, f.precio].filter(Boolean).length;
  // Marcas a un toque (en Stock), con las que tienen más productos.
  let marcasHTML = "";
  if (cfg.marcasArriba) {
    const cuenta = new Map();
    st.raw.forEach((p) => { if (p.marca) cuenta.set(p.marca, (cuenta.get(p.marca) || 0) + 1); });
    const top = [...cuenta].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([m]) => m);
    if (top.length > 1) marcasHTML = `<div data-lf-marcas class="flex gap-2 overflow-x-auto mb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">${tabPillsHTML([{ key: "", label: "Todo" }, ...top.map((m) => ({ key: m, label: m }))], f.marca, "data-lf-marca")}</div>`;
  }
  // En celular los filtros se abren con un botón, en dos columnas; en
  // computadora van todos en una fila.
  // Tipos de producto con foto (en Stock): un toque filtra, otro lo quita.
  let tiposHTML = "";
  if (cfg.tiposArriba) {
    const porTipo = new Map();
    st.raw.forEach((p) => {
      if (!p.disponible || p.stockPiezas <= 0) return;
      const t = productType(p);
      const cur = porTipo.get(t) || { n: 0, foto: "", piezas: 0 };
      cur.n++;
      if (p.imagen && p.stockPiezas > cur.piezas) { cur.foto = p.imagen; cur.piezas = p.stockPiezas; }
      porTipo.set(t, cur);
    });
    const top = [...porTipo].filter(([t, x]) => !TIPOS_SIEMPRE[t] && x.n >= 4 && x.foto && NOMBRE_TIPO_CORTO[t]).sort((a, b) => b[1].n - a[1].n);
    top.unshift(...Object.entries(TIPOS_SIEMPRE).filter(([t]) => porTipo.has(t)).map(([t, foto]) => [t, { foto }]));
    if (top.length > 2) tiposHTML = `<div data-lf-tipos class="flex gap-3 overflow-x-auto mb-4 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">${top.map(([t, x]) => {
      const on = f.tipo === t;
      return `<button type="button" data-lf-tipo="${escapeAttr(t)}" aria-pressed="${on}" class="shrink-0 w-[4.75rem] sm:w-24 flex flex-col items-center justify-start text-center">
        <span class="block w-[4.25rem] h-[4.25rem] sm:w-20 sm:h-20 rounded-full overflow-hidden bg-pill border-2 transition ${on ? "border-rose-deep" : "border-transparent"}"><img src="${escapeAttr(x.foto)}" alt="" loading="lazy" class="w-full h-full object-cover" /></span>
        <span class="mt-1.5 block text-xs leading-tight ${on ? "font-bold text-rose-ink" : "font-medium text-ink/80"}">${escapeHtml(NOMBRE_TIPO_CORTO[t])}</span></button>`;
    }).join("")}</div>`;
  }
  return `${tiposHTML}${marcasHTML}<div class="flex flex-wrap items-center gap-2">
      <button type="button" data-lf-abrir aria-expanded="${Boolean(st.abiertos)}" class="tap sm:hidden h-10 px-4 inline-flex items-center gap-1.5 rounded-full border text-[13px] font-semibold ${puestos ? "border-rose-deep bg-white text-rose-ink" : "border-ink/15 bg-white text-ink"}"><svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>Filtrar${puestos ? ` (${puestos})` : ""}</button>
      ${orden}
      <div data-lf-panel class="${st.abiertos ? "grid" : "hidden"} w-full grid-cols-2 gap-2 sm:contents">${parts.join("")}
      ${active ? `<button type="button" data-lf-clear class="tap h-10 sm:h-9 px-3 text-[13px] text-ink/75 underline">Quitar filtros</button>` : ""}
      <button type="button" data-lf-download class="tap sm:order-2 h-10 sm:h-9 px-3 rounded-full border border-ink/15 bg-white text-[13px] text-ink hover:bg-ink/5" title="Descarga esta lista (con los filtros que elegiste) para abrirla en Excel">⬇️ Lista de precios</button>
      </div>
    </div>
    <p class="mt-2 text-[13px] text-ink/70 tabular-nums" data-lcount>${total.toLocaleString("es-MX")} ${total === 1 ? "producto" : "productos"} · Precios por transferencia</p>`;
}

function listingContainers(key) {
  const grid = document.getElementById(LISTINGS[key].grid);
  let controls = document.getElementById(`${key}-listing-controls`);
  if (!controls) {
    controls = document.createElement("div");
    controls.id = `${key}-listing-controls`;
    controls.className = "mb-5";
    grid.before(controls);
    controls.addEventListener("change", (e) => {
      const el = e.target.closest("[data-lf]");
      if (!el) return;
      const st = listingState[key];
      if (el.dataset.lf === "sort") st.sort = el.value;
      else if (el.dataset.lf === "disp") st.filters.disp = el.checked;
      else st.filters[el.dataset.lf] = el.value;
      // El tipo elegido puede no existir en la nueva categoría.
      if (el.dataset.lf === "categoria") st.filters.tipo = "";
      st.shown = LISTING_PAGE;
      renderListing(key);
    });
    controls.addEventListener("click", (e) => {
      if (e.target.closest("[data-lf-download]")) {
        downloadPriceList(key);
        return;
      }
      const st = listingState[key];
      if (e.target.closest("[data-lf-abrir]")) {
        st.abiertos = !st.abiertos;
        const panel = controls.querySelector("[data-lf-panel]");
        panel.classList.toggle("hidden", !st.abiertos);
        panel.classList.toggle("grid", st.abiertos);
        e.target.closest("[data-lf-abrir]").setAttribute("aria-expanded", String(st.abiertos));
        return;
      }
      const marca = e.target.closest("[data-lf-marca]");
      const tipo = e.target.closest("[data-lf-tipo]");
      if (marca || tipo) {
        const filas = ["[data-lf-marcas]", "[data-lf-tipos]"];
        const antes = filas.map((q) => (controls.querySelector(q) || {}).scrollLeft || 0);
        if (marca) st.filters.marca = marca.dataset.lfMarca;
        else st.filters.tipo = st.filters.tipo === tipo.dataset.lfTipo ? "" : tipo.dataset.lfTipo;
        // Si esa marca no tiene de ese tipo, manda lo que acaba de tocar.
        if (!listingItems(key).length) st.filters[marca ? "tipo" : "marca"] = "";
        st.shown = LISTING_PAGE;
        renderListing(key);
        filas.forEach((q, i) => { const el = controls.querySelector(q); if (el) el.scrollLeft = antes[i]; });
        return;
      }
      if (!e.target.closest("[data-lf-clear]")) return;
      listingState[key].filters = defaultListingFilters(key);
      listingState[key].shown = LISTING_PAGE;
      renderListing(key);
    });
  }
  let more = document.getElementById(`${key}-listing-more`);
  if (!more) {
    more = document.createElement("div");
    more.id = `${key}-listing-more`;
    more.className = "mt-8 flex flex-col items-center gap-2";
    // Sin esto, al llegar al final el navegador "sigue" al pie de página
    // mientras se agregan tarjetas arriba y carga página tras página solo.
    more.style.overflowAnchor = "none";
    grid.after(more);
    more.addEventListener("click", (e) => {
      if (e.target.closest("[data-lmore]")) appendListingPage(key);
    });
  }
  return { grid, controls, more };
}

/* Lista de precios en CSV (abre en Excel) con lo que se ve en ese
   listado, cada tono y presentación en su propio renglón -- para que las
   revendedoras la compartan con sus clientas. */
function downloadPriceList(key) {
  const st = listingState[key];
  if (!st || !st.items) return;
  const cell = (v) => {
    const t = String(v ?? "");
    return /[",\n\r;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const rows = [["Marca", "Producto", "Presentación", "Capacidad", "Precio transferencia (MXN)", "Precio tarjeta (MXN)", "Precio por pieza (MXN)", "Disponible", "Link"]];
  const seen = new Set();
  st.items.forEach((item) => {
    const entries = (item.presKey && presClusters.get(item.presKey)) || [item];
    entries.forEach((entry) => {
      const prods = entry.variants ? entry.variants.map((v) => v.product) : [entry];
      prods.forEach((p) => {
        if (seen.has(p.id)) return;
        seen.add(p.id);
        const n = /Caja con (\d+)/i.exec(p.presentacion || "");
        rows.push([
          p.marca || "",
          p.nombre || "",
          p.presentacion || "Pieza individual",
          p.capacidad || "",
          (p.precio || 0).toFixed(2),
          (p.precioTarjeta || p.precio || 0).toFixed(2),
          n ? (p.precio / Number(n[1])).toFixed(2) : (p.precio || 0).toFixed(2),
          p.disponible && !(p.enStock && p.stockPiezas <= 0) ? "Sí" : "No",
          productShareUrl(p),
        ]);
      });
    });
  });
  const csv = "\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  const name = normalizeForSearch(st.id === "all" ? "catalogo" : st.id || key).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || key;
  a.href = URL.createObjectURL(blob);
  a.download = `alpacca-precios-${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  announce(`Se descargó la lista de precios con ${rows.length - 1} productos.`);
}

let listingObserver = null;

function renderListing(key) {
  const { grid, controls, more } = listingContainers(key);
  const empty = document.getElementById(LISTINGS[key].empty);
  const items = listingItems(key);
  const st = listingState[key];
  st.items = items;
  controls.innerHTML = st.raw.length ? listingControlsHTML(key, items.length) : "";
  grid.innerHTML = items.slice(0, st.shown).map((p) => productCardHTML(p)).join("");
  wireAddButtons(grid);
  wireVariantSelectors(grid);
  if (empty) {
    empty.classList.toggle("hidden", items.length > 0);
    // Falta que llegue el Stock: todavía no se puede decir que no hay.
    if (key === "search" || key === "brands") {
      if (!empty.dataset.texto) empty.dataset.texto = empty.textContent;
      empty.textContent = !st.raw.length && stockLoadState === "loading" ? "Buscando…" : empty.dataset.texto;
    }
    if (key === "stock" && !items.length && !st.raw.length) {
      empty.textContent = stockLoadState === "loading" ? "Cargando los productos en stock…"
        : stockLoadState === "error" ? "No pudimos cargar el stock en este momento. Recarga la página para intentar de nuevo."
        : "Por el momento no hay productos en stock para entrega inmediata.";
    }
    if (!items.length && st.raw.length) {
      empty.textContent = st.filters.disp && listingItems(key, { keepFiltersExceptDisp: true }).length
        ? "No hay productos disponibles con esos filtros. Desmarca \u201cSolo disponibles\u201d para ver los agotados."
        : "No hay productos con esos filtros.";
    }
  }
  renderListingMore(key);
}

function renderListingMore(key) {
  const { more } = listingContainers(key);
  const st = listingState[key];
  const left = st.items.length - Math.min(st.shown, st.items.length);
  more.innerHTML = left > 0
    ? `<p class="text-[13px] text-ink/70 tabular-nums">Viendo ${Math.min(st.shown, st.items.length).toLocaleString("es-MX")} de ${st.items.length.toLocaleString("es-MX")}</p>
       <button type="button" data-lmore class="tap h-11 px-6 rounded-full border border-ink text-ink text-sm font-semibold hover:bg-ink hover:text-cream transition">Ver más productos</button>`
    : "";
  // Carga sola la siguiente página al acercarse al final (el botón queda
  // por si el navegador no soporta IntersectionObserver).
  const btn = more.querySelector("[data-lmore]");
  if (!btn || !("IntersectionObserver" in window)) return;
  if (!listingObserver) {
    listingObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting && en.target.isConnected && en.target.offsetParent !== null) {
          listingObserver.unobserve(en.target);
          appendListingPage(en.target.dataset.lkey);
        }
      });
    }, { rootMargin: "800px 0px" });
  }
  btn.dataset.lkey = key;
  listingObserver.observe(btn);
}

function appendListingPage(key) {
  const st = listingState[key];
  if (!st || !st.items) return;
  const { grid } = listingContainers(key);
  const from = st.shown;
  st.shown += LISTING_PAGE;
  const tmp = document.createElement("div");
  tmp.innerHTML = st.items.slice(from, st.shown).map((p) => productCardHTML(p)).join("");
  wireAddButtons(tmp);
  wireVariantSelectors(tmp);
  grid.append(...tmp.children);
  renderListingMore(key);
}

/* ======================================================================
   Historial: cada vista (búsqueda, catálogo, marca, categoría...) queda
   en la dirección (ej. alpacca.mx/?ver=catalogo, ?q=anua, ?marca=ANUA),
   así el botón "atrás" del celular regresa a la vista anterior DENTRO
   de la tienda en vez de sacar a la clienta del sitio, y esas
   direcciones se pueden compartir.
   ====================================================================== */
let routeRestoring = false;
let currentRouteKey = "";

function routeKeyFromParams(params) {
  const c = new URLSearchParams(params);
  c.delete("p");
  c.sort();
  return c.toString();
}

function pushRoute(params) {
  const key = routeKeyFromParams(params);
  if (routeRestoring) {
    currentRouteKey = key;
    return;
  }
  const here = new URLSearchParams(location.search);
  if (key === currentRouteKey && !here.get("p")) return;
  try {
    history.replaceState({ ...(history.state || {}), scrollY: window.scrollY }, "");
    const search = new URLSearchParams(params).toString();
    history.pushState({ scrollY: 0 }, "", `${location.pathname}${search ? `?${search}` : ""}`);
  } catch (err) {
    // Algunos navegadores limitan pushState muy seguido; no es grave.
  }
  currentRouteKey = key;
}

/* Título de la pestaña y dirección "oficial" (canonical) de cada vista,
   para Google y para cuando comparten el link. */
const BASE_TITLE = document.title;
function setRouteMeta(r) {
  let title = BASE_TITLE;
  let canonical = "https://alpacca.mx/";
  if (r.marca) { title = `${r.marca} en México — Alpacca`; canonical += `?marca=${encodeURIComponent(r.marca)}`; }
  else if (r.categoria) { title = `${r.categoria} coreano — Alpacca`; canonical += `?categoria=${encodeURIComponent(r.categoria)}`; }
  else if (r.ver === "catalogo") { title = "Catálogo completo — Alpacca"; canonical += "?ver=catalogo"; }
  else if (r.ver === "stock") { title = "Stock en México, entrega inmediata — Alpacca"; canonical += "?ver=stock"; }
  else if (r.ver === "preventa") { title = "Sephora Sale: aparta tus favoritos — Alpacca"; canonical += "?ver=preventa"; }
  else if (r.ver === "shopwithmae" || r.ver === "direccion-americana") { title = "Dirección americana para comprar en EE.UU. y recibir en México · Alpacca"; canonical += "?ver=direccion-americana"; }
  else if (r.ver === "tipo-de-piel") { title = "Test de tipo de piel: arma tu rutina coreana — Alpacca"; canonical += "?ver=tipo-de-piel"; }
  else if (r.ver === "como-comprar") { title = "Cómo comprar en Alpacca (video de 1 minuto)"; canonical += "?ver=como-comprar"; }
  else if (r.ver === "como-comprar-stock") { title = "Cómo pedir lo que ya está en México: Stock en México (video de 1 minuto) · Alpacca"; canonical += "?ver=como-comprar-stock"; }
  else if (r.ver === "personal-shopper") { title = r.tipo === "en-tienda" ? "Personal shopper: compras en vivo en tiendas de EE.UU. · Alpacca" : r.tipo === "en-linea" ? "Personal shopper: yo compro en línea por ti en EE.UU. · Alpacca" : "Personal shopper en EE.UU. · Alpacca"; canonical += "?ver=personal-shopper"; }
  else if (r.ver === "cotizador") { title = "Cotizador: cuánto te sale en pesos tu compra en EE.UU. · Alpacca"; canonical += "?ver=cotizador"; }
  else if (r.ver === "kits") { title = r.tipo === "maquillaje" ? "Kits de maquillaje coreano para emprender · Alpacca" : "Kits de skincare coreano para emprender · Alpacca"; canonical += "?ver=kits"; }
  else if (r.ver === "personal-shopper-en-usa") { title = "Personal shopper en USA: compras en vivo con Mae (video) · Alpacca"; canonical += "?ver=personal-shopper-en-usa"; }
  // Safari y algunos navegadores comparten el link "canónico": sin el
  // ?q= se compartía solo alpacca.mx y no la búsqueda.
  else if (r.q) { title = `Resultados para "${r.q}" — Alpacca`; canonical += `?q=${encodeURIComponent(r.q)}`; }
  document.title = title;
  const link = document.querySelector('link[rel="canonical"]');
  if (link) link.href = canonical;
}

function openRouteView(params, restore) {
  const q = params.get("q");
  let ver = params.get("ver");
  // Links viejos (dirección americana, compras en vivo): se abren igual, pero la barra del
  // navegador queda con el nombre nuevo.
  if (ver === "shopwithmae" || ver === "compras-en-vivo" || ver === "personalshopperenusa") {
    ver = ver === "shopwithmae" ? "direccion-americana" : "personal-shopper-en-usa";
    params.set("ver", ver);
    try { history.replaceState(history.state, "", `${location.pathname}?${params.toString()}`); } catch (err) { /* nada */ }
  }
  if (q) {
    document.getElementById("search-input").value = q;
    renderSearchResults(q, { restore });
  } else if (params.get("marca")) showBrandProducts(params.get("marca"), { restore });
  else if (params.get("categoria")) showCategoryProducts(params.get("categoria"), { restore });
  else if (params.get("pais")) showCountryProducts(params.get("pais"), { restore });
  else if (params.get("preocupacion")) showConcernProducts(params.get("preocupacion"), { restore });
  else if (ver === "catalogo") {
    openFullCatalog({ restore });
    const pres = params.get("pres");
    if (pres && listingState.catalog && listingState.catalog.filters.pres !== pres) {
      listingState.catalog.filters.pres = pres === "caja" || pres === "pieza" ? pres : "";
      renderListing("catalog");
    }
  }
  else if (ver === "stock") {
    if (!restore) stockFiltroLink = normalizeForSearch(params.get("filtro") || "");
    openStockSection({ restore });
  }
  else if (ver === "preventa" && typeof openPreventa === "function") openPreventa({ restore });
  else if (ver === "favoritos") openWishlistSection();
  else if (ver === "tipo-de-piel") openSkinQuiz({ restore });
  else if (ver === "como-comprar") { showHomeView("home", { ver }); openHowToVideo(); }
  else if (ver === "como-comprar-stock") { openStockSection({ restore }); openHowToVideo("stock"); }
  else if (ver === "personal-shopper-en-usa" && typeof openPsSection === "function") { openPsSection("tienda", { restore }); openHowToVideo("envivo"); }
  else if (ver === "cotizador" && typeof openPsCalc === "function") openPsCalc({ restore });
  else if (ver === "personal-shopper" && typeof openPsSection === "function") openPsSection({ "en-linea": "linea", "en-tienda": "tienda" }[params.get("tipo")] || "", { restore });
  else if (ver === "kits" && typeof openKitsSection === "function") openKitsSection(params.get("tipo") === "maquillaje" ? "maquillaje" : "skincare", { restore });
  else if ((ver === "shopwithmae" || ver === "direccion-americana") && typeof openSwmSection === "function") openSwmSection({ restore });
  else if (ver === "americano" && americanoProducts.length) showHomeView("americano");
  else if (ver === "mis-pedidos") { showHomeView("home"); if (!restore) openAccountPanel(); }
  else showHomeView("home");
}

function applyRoute({ restore, scrollY } = {}) {
  const params = new URLSearchParams(location.search);
  const key = routeKeyFromParams(params);
  routeRestoring = true;
  try {
    if (key !== currentRouteKey) openRouteView(params, restore);
    currentRouteKey = key;
    if (typeof applyProductRoute === "function") applyProductRoute(params);
  } finally {
    routeRestoring = false;
  }
  if (scrollY != null) requestAnimationFrame(() => window.scrollTo(0, scrollY));
}

let initialRouteApplied = false;
let rutaAdelantada = false; // ya se enseñó el Stock de esa búsqueda; falta el catálogo
function applyInitialRoute() {
  if (initialRouteApplied) return;
  initialRouteApplied = true;
  const params = new URLSearchParams(location.search);
  if (rutaAdelantada) currentRouteKey = null; // se vuelve a pintar, ahora completa
  if ([...params.keys()].length) applyRoute({ restore: rutaAdelantada });
  quitarRutaCargando();
}

/* Quien abre un link (una búsqueda, Stock, una marca, la dirección americana)
   veía primero la portada y tenía que esperar a que bajara todo el catálogo.
   Lo que no depende del catálogo se abre de una vez; lo demás enseña "Buscando
   …" en lugar de la portada. */
const RUTAS_SIN_CATALOGO = new Set(["direccion-americana", "shopwithmae", "compras-en-vivo", "personalshopperenusa", "personal-shopper-en-usa", "personal-shopper", "cotizador", "como-comprar", "como-comprar-stock", "mis-pedidos", "stock"]);
function adelantarRuta() {
  const params = new URLSearchParams(location.search);
  const ver = params.get("ver");
  if (!params.get("q") && RUTAS_SIN_CATALOGO.has(ver) && !params.get("p")) { applyInitialRoute(); return; }
  const que = params.get("q") ? `Buscando “${params.get("q")}”…`
    : params.get("marca") ? `Abriendo ${params.get("marca")}…`
    : params.get("categoria") ? `Abriendo ${params.get("categoria")}…`
    : params.get("pais") || params.get("preocupacion") || ["catalogo", "kits", "preventa", "favoritos"].includes(ver) ? "Abriendo…" : "";
  if (!que || !alternarSiExiste("ruta-cargando", "hidden", false)) return;
  document.getElementById("ruta-cargando-titulo").textContent = que;
  document.getElementById("homepage-sections").classList.add("hidden");
}
function quitarRutaCargando() {
  const el = document.getElementById("ruta-cargando");
  if (!el || el.classList.contains("hidden")) return;
  el.classList.add("hidden");
  if (currentHomeView === "home") document.getElementById("homepage-sections").classList.remove("hidden");
}
/* Quien ya había visitado la tienda ve el catálogo de su copia guardada antes
   de que llegue el Stock: una búsqueda o una marca se quedaba sin lo que está
   en México (o decía "No encontramos productos"). Al llegar se vuelve a pintar,
   con los mismos filtros y sin mover la pantalla. */
function repintarConStock() {
  if (!initialRouteApplied || !["search", "brands"].includes(currentHomeView)) return;
  routeRestoring = true;
  try { openRouteView(new URLSearchParams(location.search), true); } finally { routeRestoring = false; }
}
// Una búsqueda por link enseña de una vez lo que ya está en México.
function adelantarBusqueda() {
  if (initialRouteApplied || catalogLoaded) return;
  const q = new URLSearchParams(location.search).get("q");
  if (!q || !searchMatches(normalizeForSearch(q).trim()).length) return;
  rutaAdelantada = true;
  routeRestoring = true;
  try { renderSearchResults(q); } finally { routeRestoring = false; }
  document.getElementById("search-input").value = q;
  alternarSiExiste("search-faltan", "hidden", false);
}

/* Links internos tipo "?marca=ANUA" (banners, entradas de la portada):
   se abren dentro de la tienda, sin recargar la página. */
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="?"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  if (!products.length) return;
  e.preventDefault();
  const params = new URLSearchParams(a.getAttribute("href").slice(1));
  openRouteView(params, false);
  // La vista ya agregó su dirección; si traía filtros (ej. &pres=caja) se
  // dejan en la dirección para que "atrás" y compartir los conserven.
  try {
    history.replaceState(history.state, "", `${location.pathname}?${params.toString()}`);
    currentRouteKey = routeKeyFromParams(params);
  } catch (err) { /* nada */ }
});

if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.addEventListener("popstate", (e) => {
  applyRoute({ restore: true, scrollY: e.state && e.state.scrollY != null ? e.state.scrollY : null });
});

/* ======================================================================
   Beneficios
   ====================================================================== */
function renderFaqMinOrder() {
  const faqMinOrder = document.getElementById("faq-min-order");
  if (faqMinOrder && CONFIG.MIN_ORDER_MXN) {
    faqMinOrder.textContent = `Es de ${formatPrice(CONFIG.MIN_ORDER_MXN)} en productos que encargamos desde Corea. Los productos ✅ Stock en México 🇲🇽 no tienen mínimo.`;
  }
}

function renderBenefits() {
  // La franja de 4 íconos se juntó con "¿Por qué elegir Alpacca?".
  const grid = document.getElementById("benefits-grid");
  if (!grid) return;
  const items = CONFIG.BENEFITS || [];
  grid.innerHTML = items
    .map(
      (b) => `<div class="text-center flex flex-col items-center">
        <div class="mb-2">${benefitIconHTML(b.icon)}</div>
        <p class="font-semibold text-sm text-ink">${escapeHtml(b.title)}</p>
        <p class="text-xs text-ink/75 mt-0.5">${escapeHtml(b.text)}</p>
      </div>`
    )
    .join("");
}

function renderAll() {
  // El stock y las reseñas suelen llegar ANTES que el catálogo y también
  // llaman a renderAll(). Sin el catálogo todavía no hay qué pintar:
  // si aquí se quitaba el esqueleto, la página se encogía y luego volvía
  // a crecer al llegar el catálogo (el mayor salto de contenido de la
  // página). Se deja el esqueleto hasta que haya productos.
  if (!catalogLoaded) {
    // Lo que ya está en México sí se enseña: pesa 20 veces menos que el
    // catálogo y es lo que más se vende.
    renderStockRail();
    renderCart();
    return;
  }

  // Ya hay productos reales (o de ejemplo) que pintar -- se acabó la
  // espera, se quita el esqueleto de carga.
  document.getElementById("catalog-loading-skeleton").classList.add("hidden");

  // El orden importa: renderQuickIcons/renderMobileMenu leen qué secciones
  // quedaron visibles, así que corren después de decidir esa visibilidad.
  renderStockRail();
  renderTimeDeal();
  renderBestSellers();
  renderConcernTiles();
  renderSkinTypeSection();
  renderBrands();
  renderHomeReviews();
  renderQuickIcons();
  renderMobileMenu();
  renderCart();
}

/* ======================================================================
   Cosmético Americano — carrito propio (independiente del carrito principal:
   estado, localStorage, mínimo de pedido y mensaje de WhatsApp separados).
   El MOQ es por variante (color/tono): al agregar un producto por primera
   vez se agrega la cantidad mínima completa, y no se puede bajar de ahí
   sin quitar la línea del carrito.
   ====================================================================== */
function addToAmericanoCart(id) {
  const product = americanoProducts.find((p) => p.id === id);
  if (!product || !product.disponible) return;

  const switchNotice = document.getElementById("americano-cart-switch-notice");
  if (Object.keys(cart).length) {
    cart = {};
    saveCart();
    renderCart();
    switchNotice.textContent = "Se vació tu carrito de Skincare Coreano al agregar un producto de Cosmético Americano.";
    switchNotice.classList.remove("hidden");
  } else {
    switchNotice.classList.add("hidden");
  }

  if (americanoCart[id]) americanoCart[id].qty += 1;
  else americanoCart[id] = { product, qty: Math.max(1, product.moq || 1) };
  saveAmericanoCart();
  renderAmericanoCart();
  acknowledgeCartChange("americano-cart-items", id);
  avisoAgregado("Agregado a tu carrito", { americano: true });
  const qty = americanoCart[id].qty;
  const switched = switchNotice.classList.contains("hidden") ? "" : `${switchNotice.textContent} `;
  announce(`${switched}Agregaste ${product.nombre} a tu pedido. Llevas ${qty} ${qty === 1 ? "pieza" : "piezas"}.`);
}

function changeAmericanoQty(id, delta) {
  const item = americanoCart[id];
  if (!item) return;
  const newQty = item.qty + delta;
  const moq = Math.max(1, item.product.moq || 1);
  if (newQty < moq) delete americanoCart[id];
  else item.qty = newQty;
  saveAmericanoCart();
  renderAmericanoCart();
  if (americanoCart[id]) acknowledgeCartChange("americano-cart-items", id);
  announce(
    americanoCart[id]
      ? `${item.product.nombre}: ${item.qty} ${item.qty === 1 ? "pieza" : "piezas"}.`
      : `Quitaste ${item.product.nombre} de tu pedido (el mínimo por tono es ${moq}).`
  );
}

function removeFromAmericanoCart(id) {
  const product = americanoCart[id] && americanoCart[id].product;
  delete americanoCart[id];
  saveAmericanoCart();
  renderAmericanoCart();
  if (product) announce(`Quitaste ${product.nombre} de tu pedido.`);
}

function americanoCartTotal() {
  return Object.values(americanoCart).reduce((sum, it) => sum + it.product.precio * it.qty, 0);
}

function americanoCartCount() {
  return Object.values(americanoCart).reduce((sum, it) => sum + it.qty, 0);
}

/* ======================================================================
   Un solo carrito visible arriba (icono/globito del header): muestra el
   total de la colección que tenga productos. Como agregar de una
   colección vacía la otra (ver addToCart/addToAmericanoCart), como
   mucho una de las dos tiene artículos a la vez.
   ====================================================================== */
function activeCartIsAmericano() {
  return Object.keys(americanoCart).length > 0;
}

function updateHeaderCartBadge() {
  const useAmericano = activeCartIsAmericano();
  // Lo de la preventa también cuenta en el carrito (se aparta aparte).
  const pvB = typeof pvBolsaCarrito === "function" ? pvBolsaCarrito() : { piezas: 0, total: 0 };
  const count = (useAmericano ? americanoCartCount() : cartCount()) + pvB.piezas;
  const totalText = formatPrice((useAmericano ? americanoCartTotal() : cartTotal()) + pvB.total);
  const globo = document.getElementById("cart-count");
  globo.textContent = count;
  globo.classList.toggle("!hidden", !count);
  const globoAbajo = document.getElementById("barra-carrito-n");
  if (globoAbajo) {
    globoAbajo.textContent = count;
    globoAbajo.classList.toggle("!hidden", !count);
  }
  document.getElementById("cart-total-header").textContent = totalText;
  document.getElementById("cart-toggle").setAttribute(
    "aria-label",
    `Abrir carrito, ${count} ${count === 1 ? "producto" : "productos"}, ${totalText}`
  );
}

function renderAmericanoCart() {
  clearCartError("americano-cart-error");
  const wrap = document.getElementById("americano-cart-items");
  const emptyMsg = document.getElementById("americano-cart-empty");
  const items = Object.entries(americanoCart);

  const total = americanoCartTotal();
  const minMXN = CONFIG.AMERICANO.MIN_ORDER_MXN || 0;
  const belowMin = items.length > 0 && total < minMXN;

  document.getElementById("americano-cart-total-label").textContent = `Total productos (${americanoCartCount()})`;
  document.getElementById("americano-cart-total").textContent = formatPrice(total);
  updateHeaderCartBadge();

  const minMsg = document.getElementById("americano-cart-min-order");
  if (belowMin) {
    minMsg.textContent = `Te faltan ${formatPrice(minMXN - total)} para tu pedido mínimo de ${formatPrice(minMXN)}.`;
    minMsg.classList.remove("hidden");
  } else {
    minMsg.classList.add("hidden");
  }

  const sendBtn = document.getElementById("americano-send-quote");
  sendBtn.disabled = items.length === 0 || belowMin;

  const focusBefore = captureCartFocus(wrap);

  if (!items.length) {
    wrap.innerHTML = "";
    emptyMsg.classList.remove("hidden");
    restoreCartFocus(wrap, focusBefore, document.getElementById("americano-cart-drawer"));
    return;
  }
  emptyMsg.classList.add("hidden");

  wrap.innerHTML = items
    .map(([id, it]) => {
      const img = it.product.imagen || "./assets/americano-coming-soon.jpg";
      const moq = Math.max(1, it.product.moq || 1);
      const name = escapeAttr(it.product.nombre);
      return `
      <div class="flex gap-3 items-center rounded-xl -mx-2 px-2 py-1" data-line="${escapeAttr(id)}">
        <img src="${escapeAttr(img)}" alt="${name}" class="w-16 h-16 rounded-lg object-cover border border-ink/10" />
        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-ink truncate">${escapeHtml(it.product.nombre)}</p>
          <p class="text-xs text-ink/75">${formatPrice(it.product.precio)} c/u · MOQ ${moq}</p>
          <div class="mt-1 flex items-center gap-2" role="group" aria-label="Cantidad de ${name}">
            <button type="button" data-americano-dec="${escapeAttr(id)}" aria-label="Quitar una pieza de ${name}" class="tap w-7 h-7 coarse:w-9 coarse:h-9 rounded-full border border-ink/20 text-ink text-base leading-none hover:bg-ink/5">−</button>
            <span class="text-sm w-5 text-center">${it.qty}</span>
            <button type="button" data-americano-inc="${escapeAttr(id)}" aria-label="Agregar una pieza de ${name}" class="tap w-7 h-7 coarse:w-9 coarse:h-9 rounded-full border border-ink/20 text-ink text-base leading-none hover:bg-ink/5">+</button>
            <button type="button" data-americano-remove="${escapeAttr(id)}" aria-label="Quitar ${name} de tu pedido" class="tap ml-3 text-xs text-ink/75 hover:text-ink underline">Quitar</button>
          </div>
        </div>
        <span class="text-sm font-semibold text-ink whitespace-nowrap tabular-nums">${formatPrice(it.product.precio * it.qty)}</span>
      </div>`;
    })
    .join("");

  wrap.querySelectorAll("[data-americano-inc]").forEach((b) => b.addEventListener("click", () => changeAmericanoQty(b.dataset.americanoInc, 1)));
  wrap.querySelectorAll("[data-americano-dec]").forEach((b) => b.addEventListener("click", () => changeAmericanoQty(b.dataset.americanoDec, -1)));
  wrap.querySelectorAll("[data-americano-remove]").forEach((b) => b.addEventListener("click", () => removeFromAmericanoCart(b.dataset.americanoRemove)));
  restoreCartFocus(wrap, focusBefore, document.getElementById("americano-cart-drawer"));
}

function openAmericanoCart() {
  document.getElementById("americano-cart-drawer").classList.remove("translate-x-full");
  document.getElementById("americano-cart-overlay").classList.remove("opacity-0", "pointer-events-none");
}

function closeAmericanoCart() {
  document.getElementById("americano-cart-drawer").classList.add("translate-x-full");
  document.getElementById("americano-cart-overlay").classList.add("opacity-0", "pointer-events-none");
}

function buildAmericanoWhatsAppMessage() {
  const items = Object.values(americanoCart);
  const name = document.getElementById("americano-customer-name").value.trim();
  const phone = document.getElementById("americano-customer-phone").value.trim();
  const notes = document.getElementById("americano-customer-notes").value.trim();

  const lines = items.map((it, i) => {
    const marca = it.product.marca ? `${it.product.marca} — ` : "";
    return `${i + 1}. ${marca}${it.product.nombre} x${it.qty} (MOQ ${it.product.moq}) — ${formatPrice(it.product.precio * it.qty)}`;
  });

  const parts = [
    `Hola ${CONFIG.AMERICANO.BUSINESS_NAME}! Quiero pedir esto de ${CONFIG.AMERICANO.TITLE || "Cosmético Americano"}:`,
    "",
    ...lines,
    "",
    `*Total: ${formatPrice(americanoCartTotal())}*`,
    "Envío e importación se cotizan aparte.",
    "",
    `Nombre: ${name}`,
  ];
  if (phone) parts.push(`Teléfono: ${phone}`);
  if (notes) parts.push(`Notas: ${notes}`);

  return parts.join("\n");
}

function sendAmericanoQuote(e) {
  e.preventDefault();
  if (!Object.keys(americanoCart).length) return;

  const minMXN = CONFIG.AMERICANO.MIN_ORDER_MXN || 0;
  if (americanoCartTotal() < minMXN) {
    showCartError("americano-cart-error", `Tu pedido todavía no llega al mínimo de ${formatPrice(minMXN)}.`);
    return;
  }

  const numberIsPlaceholder = !CONFIG.AMERICANO.WHATSAPP_NUMBER || CONFIG.AMERICANO.WHATSAPP_NUMBER.includes("XXXX");
  if (numberIsPlaceholder) {
    setStatus("Falta configurar CONFIG.AMERICANO.WHATSAPP_NUMBER en app.js con tu número real.");
    return;
  }

  const message = buildAmericanoWhatsAppMessage();
  const url = `https://wa.me/${CONFIG.AMERICANO.WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  const opened = window.open(url, "_blank", "noopener");
  if (!opened) window.location.href = url;

  americanoCart = {};
  saveAmericanoCart();
  renderAmericanoCart();
  document.getElementById("americano-quote-form").reset();
  closeAmericanoCart();
}

/* ======================================================================
   Carrito
   ====================================================================== */
/* Aviso de "agregado" (el carrito ya no se abre solo). Si se vació otro
   carrito, el aviso lo dice; "Ver carrito" abre el que corresponde. */
let avisoCarritoTimer = null;
function avisoAgregado(texto, { americano = false, producto = null, signo = "✓ ", noticeId = americano ? "americano-cart-switch-notice" : "cart-switch-notice" } = {}) {
  let el = document.getElementById("aviso-carrito");
  if (!el) {
    el = document.createElement("div");
    el.id = "aviso-carrito";
    el.setAttribute("role", "status");
    el.className = "fixed left-1/2 -translate-x-1/2 bottom-24 z-[60] w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white text-ink border border-ink/10 shadow-[0_12px_40px_-10px_rgba(17,17,17,.35)] px-3 py-3 flex items-center gap-3 text-sm transition-opacity duration-300 opacity-0 pointer-events-none";
    document.body.appendChild(el);
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-aviso-ver]");
      if (!b) return;
      el.classList.add("opacity-0", "pointer-events-none");
      if (b.dataset.avisoVer === "americano") openAmericanoCart(); else openCart();
    });
  }
  const notice = document.getElementById(noticeId);
  const extra = notice && !notice.classList.contains("hidden") ? notice.textContent : "";
  const nombre = producto ? [nombreSinMarca(splitBaseName(producto).base, producto.marca), tonoLimpio(splitBaseName(producto).shade)].filter(Boolean).join(" · ") : "";
  el.innerHTML = `${producto && producto.imagen ? `<span class="shrink-0 w-12 h-12 rounded-2xl overflow-hidden bg-pill"><img src="${escapeAttr(producto.imagen)}" alt="" class="w-full h-full object-contain" /></span>` : ""}
    <span class="flex-1 min-w-0"><b class="block text-rose-ink">${signo}${escapeHtml(texto)}</b>${nombre ? `<span class="block text-xs text-ink/70 mt-0.5 truncate">${escapeHtml(nombre)}</span>` : ""}${extra ? `<span class="block text-xs text-ink/70 mt-0.5">${escapeHtml(extra)}</span>` : ""}</span>
    <button type="button" data-aviso-ver="${americano ? "americano" : "normal"}" class="shrink-0 rounded-full bg-rose-deep text-cream px-4 py-2 text-xs font-bold">Ver carrito</button>`;
  el.classList.remove("opacity-0", "pointer-events-none");
  clearTimeout(avisoCarritoTimer);
  avisoCarritoTimer = setTimeout(() => el.classList.add("opacity-0", "pointer-events-none"), extra ? 6000 : 3500);
}

/* Ya no hay más piezas: antes solo lo decía el lector de pantalla y parecía
   que el botón no servía. */
function avisoLimite(product) {
  announce(stockLimitMessage(product));
  const n = product.stockPiezas;
  const llevas = cart[product.id] ? cart[product.id].qty : 0;
  avisoAgregado(llevas >= n ? (n === 1 ? "Ya llevas la única pieza" : `Ya llevas las ${n} piezas que hay`) : `Solo hay ${n} ${n === 1 ? "pieza" : "piezas"}`, { producto: product, signo: "" });
}

/* En las tarjetas, lo que ya está en el carrito cambia "Agregar" por − 2 +. */
function pintarEnCarrito() {
  document.querySelectorAll("#main [data-add]").forEach((btn) => {
    const id = btn.dataset.add;
    const qty = id && cart[id] ? cart[id].qty : 0;
    let paso = btn.nextElementSibling;
    if (paso && !paso.matches("[data-paso]")) paso = null;
    if (!qty) {
      if (paso) { paso.remove(); btn.style.display = ""; }
      return;
    }
    if (!paso) {
      paso = document.createElement("div");
      paso.className = "ml-auto h-10 w-[5.75rem] shrink-0 flex items-center justify-between rounded-full bg-rose-deep text-cream";
      paso.setAttribute("role", "group");
      paso.innerHTML = `<button type="button" data-paso-n="-1" aria-label="Quitar una pieza" class="h-full w-8 text-xl font-semibold leading-none">−</button>
        <span class="text-sm font-bold tabular-nums"></span>
        <button type="button" data-paso-n="1" aria-label="Agregar otra pieza" class="h-full w-8 text-xl font-semibold leading-none">+</button>`;
      btn.after(paso);
      btn.style.display = "none";
    }
    if (paso.dataset.paso === id && paso.dataset.qty === String(qty)) return;
    paso.dataset.paso = id;
    paso.dataset.qty = String(qty);
    paso.setAttribute("aria-label", `En tu carrito: ${qty}`);
    paso.querySelector("span").textContent = qty;
  });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-paso-n]");
  if (!b) return;
  changeQty(b.closest("[data-paso]").dataset.paso, Number(b.dataset.pasoN));
});
document.addEventListener("change", (e) => { if (e.target.matches && e.target.matches("[data-variant-select]")) pintarEnCarrito(); });
// Las tarjetas se pintan en muchos lugares (filas, listados, búsqueda, "ver
// más"): se revisan solas cuando aparecen.
function vigilarTarjetas() {
  const main = document.getElementById("main");
  if (!main || !("MutationObserver" in window)) return;
  let pendiente = false;
  new MutationObserver(() => {
    if (pendiente || !Object.keys(cart).length) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; pintarEnCarrito(); });
  }).observe(main, { childList: true, subtree: true });
}

function addToCart(id, piezas = 1) {
  const product = products.find((p) => p.id === id);
  if (!product || !product.disponible) return;
  const n = Math.max(1, Math.floor(Number(piezas) || 1));
  const currentQty = cart[id] ? cart[id].qty : 0;
  if (product.enStock && currentQty + n > product.stockPiezas) {
    avisoLimite(product);
    return;
  }

  const switchNotice = document.getElementById("cart-switch-notice");
  if (Object.keys(americanoCart).length) {
    americanoCart = {};
    saveAmericanoCart();
    renderAmericanoCart();
    switchNotice.textContent = "Se vació tu carrito de Cosmético Americano al agregar un producto de Skincare Coreano.";
    switchNotice.classList.remove("hidden");
  } else {
    switchNotice.classList.add("hidden");
  }

  if (cart[id]) cart[id].qty += n;
  else cart[id] = { product, qty: n };
  saveCart();
  renderCart();
  acknowledgeCartChange("cart-items", id);
  avisoAgregado(n > 1 ? `${n} piezas agregadas` : "Agregado a tu carrito", { producto: product });
  const switched = switchNotice.classList.contains("hidden") ? "" : `${switchNotice.textContent} `;
  announce(`${switched}Agregaste ${product.nombre} a tu carrito. Llevas ${cart[id].qty} ${cart[id].qty === 1 ? "pieza" : "piezas"}.`);
}

function changeQty(id, delta) {
  if (!cart[id]) return;
  const product = cart[id].product;
  const nextQty = cart[id].qty + delta;
  if (product.enStock && delta > 0 && nextQty > product.stockPiezas) {
    avisoLimite(product);
    return;
  }
  cart[id].qty = nextQty;
  if (cart[id].qty <= 0) delete cart[id];
  saveCart();
  renderCart();
  if (cart[id]) acknowledgeCartChange("cart-items", id);
  announce(
    cart[id]
      ? `${product.nombre}: ${cart[id].qty} ${cart[id].qty === 1 ? "pieza" : "piezas"}.`
      : `Quitaste ${product.nombre} de tu carrito.`
  );
}

function removeFromCart(id) {
  const product = cart[id] && cart[id].product;
  delete cart[id];
  saveCart();
  renderCart();
  if (product) announce(`Quitaste ${product.nombre} de tu carrito.`);
}

/* Acuse de "sí se agregó": la línea que cambió en el carrito se ilumina
   en blush y se desvanece, para que se vea de un vistazo cuál producto
   subió o bajó; y el globito del carrito del header da un pequeño salto.
   El color se conserva aunque se pida menos movimiento (es información,
   no adorno); el salto no. */
function acknowledgeCartChange(wrapId, id) {
  const row = [...document.querySelectorAll(`#${wrapId} [data-line]`)].find((r) => r.dataset.line === id);
  if (row && row.animate) {
    row.animate(
      [{ backgroundColor: "rgba(246, 202, 219, 0.75)" }, { backgroundColor: "rgba(246, 202, 219, 0)" }],
      { duration: 500, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
    );
  }
  const badge = document.getElementById("cart-count");
  if (badge && badge.animate && !prefersReducedMotion.matches) {
    badge.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }],
      { duration: 200, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
    );
  }
}

function stockLimitMessage(product) {
  const n = product.stockPiezas;
  return `Solo ${n === 1 ? "hay 1 pieza disponible" : `hay ${n} piezas disponibles`} de ${product.nombre} en stock.`;
}

function cartTotal() {
  return Object.values(cart).reduce((sum, it) => sum + it.product.precio * it.qty, 0);
}

/* Total del carrito si se paga con tarjeta vía Mercado Pago -- usa el
   precio de la columna "Precio Tarjeta" de cada producto (o el precio
   normal si esa columna no está configurada para ese producto). */
function cartTotalTarjeta() {
  return Object.values(cart).reduce(
    (sum, it) => sum + (it.product.precioTarjeta ?? it.product.precio) * it.qty,
    0
  );
}

function cartCount() {
  return Object.values(cart).reduce((sum, it) => sum + it.qty, 0);
}

function cartWeight() {
  return Object.values(cart).reduce((sum, it) => sum + (it.product.peso || 0) * it.qty, 0);
}

/* Envíos desde Corea del carrito: solo los productos que NO están en
   stock; cada caja en su propio envío (ver koreaParcelWeights). */
function cartKoreaParcels() {
  return koreaParcelWeights(
    Object.values(cart)
      .filter((it) => !it.product.enStock)
      .map((it) => ({ peso: it.product.peso, qty: it.qty, presentacion: it.product.presentacion }))
  );
}

/* Para revender: cuánto le sale cada pieza ya con envío y en cuánto
   venderla. El envío de Corea se reparte por peso entre lo que viene de
   Corea y el nacional entre todo. El precio sugerido queda un poco abajo
   del de Amazon México (investigado a mano en
   assets/data/precio-amazon.json, por marca + nombre sin tono); si no hay
   dato, costo × 1.35. Nunca por debajo de costo × 1.3. */
let precioAmazon = null;
function cargarPrecioAmazon() {
  if (precioAmazon) return;
  precioAmazon = {};
  fetch("./assets/data/precio-amazon.json")
    .then((r) => (r.ok ? r.json() : {}))
    .then((d) => {
      precioAmazon = d || {};
      actualizarReventa();
    })
    .catch(() => {});
}

function claveAmazon(p) {
  const base = (p.nombre || "").replace(/\s\((#?[^)]*)\)$/, "").replace(/\s*-\s*\d+\s+[A-Za-zÀ-ÿ]+$/, "");
  return `${p.marca || ""}|${base}`.toLowerCase();
}

// Sube al siguiente precio que termina en 9 ($359, $1,249).
const precioEn9 = (x) => Math.ceil((x + 1) / 10) * 10 - 1;

function cartReventa() {
  const cp = document.getElementById("customer-cp").value.trim();
  const r = calcReventa(Object.entries(cart), cartShippingEstimate(cp));
  return { ...r, conNacional: r.conNacional || entregaPersonalActiva() || juntarPendienteActivo() };
}

/* items: [[id, { product, qty }]], s: resultado de shippingEstimate (o
   null). También lo usan los kits (kits.js). */
function calcReventa(items, s) {
  const kgCorea = items.reduce((t, [, it]) => t + (it.product.enStock ? 0 : (it.product.peso || 0) * it.qty), 0);
  const kgTodo = items.reduce((t, [, it]) => t + (it.product.peso || 0) * it.qty, 0);
  const lineas = {};
  let costoTotal = 0;
  let ventaTotal = 0;
  for (const [id, it] of items) {
    const kg = it.product.peso || 0;
    const corea = s && !it.product.enStock && kgCorea > 0 ? (s.coreaMXN * kg) / kgCorea : 0;
    const nacional = s && kgTodo > 0 ? (s.nacionalMXN * kg) / kgTodo : 0;
    const costo = it.product.precio + corea + nacional;
    // Las cajas se revenden por pieza: costo y precio sugerido por pieza
    // ("Caja con 40 piezas" -> 40), y el de la caja es por pieza × piezas.
    const m = /(\d+)\s*piezas?/i.exec(/^caja/i.test(it.product.presentacion || "") ? it.product.presentacion : "");
    const piezas = m ? Number(m[1]) || 1 : 1;
    const costoPieza = costo / piezas;
    const amazon = (precioAmazon && precioAmazon[claveAmazon(it.product)]) || 0;
    const ventaPieza = Math.max(precioEn9(amazon ? amazon * 0.9 : costoPieza * 1.35), precioEn9(costoPieza * 1.3));
    const venta = ventaPieza * piezas;
    lineas[id] = { costo, venta, amazon, piezas, costoPieza, ventaPieza, ganancia: (venta - costo) * it.qty };
    costoTotal += costo * it.qty;
    ventaTotal += venta * it.qty;
  }
  return { lineas, costoTotal, ventaTotal, conNacional: !!(s && s.hasNacional) };
}

/* Envío nacional más caro de la tabla para ese peso (para los kits con
   "envío incluido": así alcanza para cualquier estado). */
function nacionalMaxMXN(pesoKg) {
  const zonas = new Map();
  for (const r of shippingNacionalRates) {
    if (pesoKg > r.pesoKg) continue;
    const k = `${r.cpMin}-${r.cpMax}`;
    const prev = zonas.get(k);
    if (!prev || r.pesoKg < prev.pesoKg) zonas.set(k, r);
  }
  return Math.max(0, ...[...zonas.values()].map((r) => r.costoMXN));
}

function actualizarReventa() {
  const box = document.getElementById("cart-reventa");
  if (!box) return;
  const items = Object.keys(cart);
  box.classList.toggle("hidden", !items.length);
  if (!items.length) return;
  const r = cartReventa();
  document.getElementById("cart-reventa-ganancia").textContent = sinCentavos(Math.round(r.ventaTotal - r.costoTotal));
  const detalle = document.getElementById("cart-reventa-detalle");
  if (!detalle) return; // página anterior todavía en caché
  detalle.innerHTML = Object.entries(cart).map(([id, it]) => {
    const l = r.lineas[id];
    if (!l) return "";
    // Con pedidos chicos el envío por pieza pesa mucho y puede quedar arriba
    // de Amazon: se avisa en vez de esconderlo.
    const caro = l.amazon && l.ventaPieza > l.amazon;
    return `<li class="py-2">
      <span class="block truncate text-ink">${it.qty > 1 ? `${it.qty} × ` : ""}${escapeHtml(it.product.nombre)}</span>
      <span class="flex justify-between gap-3 text-ink/75"><span>Véndelo en <b class="text-ink">${sinCentavos(l.ventaPieza)}</b>${l.piezas > 1 ? " por pieza" : it.qty > 1 ? " c/u" : ""}</span><span>Ganas <b class="text-green-800">${sinCentavos(Math.round(l.ganancia))}</b></span></span>
      ${caro ? `<span class="block text-xs text-rose-ink">En Amazon está en ~${sinCentavos(l.amazon)}. Con un pedido más grande baja el envío por pieza.</span>` : ""}
    </li>`;
  }).join("");
  document.getElementById("cart-reventa-nota").textContent = r.conNacional
    ? "Ya cuenta tu envío. Son precios sugeridos; tú decides."
    : "Se ajusta a tu envío al poner tu código postal. Son precios sugeridos; tú decides.";
}

/* Total de solo los productos que NO están en stock -- el pedido mínimo
   no aplica a los productos en stock (entrega inmediata). */
function cartTotalNonStock() {
  return Object.values(cart).reduce(
    (sum, it) => sum + (it.product.enStock ? 0 : it.product.precio * it.qty),
    0
  );
}

function formatWeight(kg) {
  return `${(kg || 0).toLocaleString("es-MX", { maximumFractionDigits: 2 })} kg`;
}

function minOrderMXN() {
  // Código de "pedido compartido de Corea" (cupón con sinMinimo): sin mínimo.
  if (typeof cartCoupon !== "undefined" && cartCoupon && cartCoupon.terms.sinMinimo) return 0;
  return CONFIG.MIN_ORDER_MXN || 0;
}

/* Pinta los datos de depósito/transferencia (si se configuraron en el
   Sheet) en el bloque del carrito y en el del panel de éxito tras enviar
   el pedido -- ambos comparten el mismo contenido. Si no se configuró
   nada, el bloque se queda oculto y no cambia nada más del flujo. */
function bankDetailsHTML() {
  const s = shippingSettings;
  const rows = [];
  if (s.bankName) rows.push(`Banco: <strong>${escapeHtml(s.bankName)}</strong>`);
  if (s.bankHolder) rows.push(`Titular: <strong>${escapeHtml(s.bankHolder)}</strong>`);
  const copyBtn = (v) => ` <button type="button" data-copy="${escapeAttr(v)}" class="tap ml-1 text-xs font-semibold text-rose-ink underline">Copiar</button>`;
  if (s.bankClabe) rows.push(`CLABE: <strong class="tabular-nums">${escapeHtml(s.bankClabe)}</strong>${copyBtn(s.bankClabe)}`);
  if (s.bankAccount) rows.push(`Cuenta: <strong class="tabular-nums">${escapeHtml(s.bankAccount)}</strong>${copyBtn(s.bankAccount)}`);
  if (s.bankNote) rows.push(escapeHtml(s.bankNote));
  return rows.map((r) => `<p>${r}</p>`).join("");
}

function hasBankDetails() {
  const s = shippingSettings;
  return !!(s.bankName || s.bankHolder || s.bankClabe || s.bankAccount);
}

function renderBankDetails() {
  const show = hasBankDetails();
  const html = show ? bankDetailsHTML() : "";
  ["cart-bank-details", "success-bank-details"].forEach((wrapperId) => {
    const wrapper = document.getElementById(wrapperId);
    if (!wrapper) return;
    wrapper.classList.toggle("hidden", !show);
  });
  const cartBody = document.getElementById("cart-bank-details-body");
  if (cartBody) cartBody.innerHTML = html;
  const successBody = document.getElementById("success-bank-details-body");
  if (successBody) successBody.innerHTML = html;
}

/* Ciudad Juárez: Mae entrega en persona, sin envío nacional. Se reconoce
   por el CP (32000-32799) o por municipio "Juárez" en Chihuahua; la misma
   regla está en lib/pricing.js (el servidor no cobra el envío nacional
   si el pedido viene marcado y la dirección es de Juárez). */
function isJuarezAddress(c) {
  const cpText = String((c && c.cp) || "").trim();
  if (/^\d{5}$/.test(cpText)) return Number(cpText) >= 32000 && Number(cpText) <= 32799;
  const n = (t) => normalizeForSearch(t || "");
  return n(c && c.municipio).includes("juarez") && n(c && c.estado).includes("chihuahua");
}

function cartJuarez() {
  return isJuarezAddress({
    cp: document.getElementById("customer-cp").value,
    municipio: document.getElementById("customer-municipio").value,
    estado: document.getElementById("customer-estado").value,
  });
}

// La clienta escoge arriba de la dirección cómo lo recibe. Con entrega
// personal en Juárez no llena dirección: se ocultan esos campos y se
// rellenan solos con una dirección de Juárez (para que el envío salga en $0
// y el pedido diga "Entrega personal").
function entregaPersonalActiva() {
  const r = document.querySelector('input[name="entrega-modo"]:checked');
  return !!r && r.value === "personal";
}

/* "📦 Juntarlo con lo que ya tengo pendiente": solo aparece si la clienta
   tiene algo pagado y sin enviar (pedido de la tienda, compra de personal
   shopper o paquete del casillero). No paga envío nacional otra vez. */
function juntarPendienteActivo() {
  const r = document.querySelector('input[name="entrega-modo"]:checked');
  return !!r && r.value === "juntar";
}
let pendientesCarga = null;
// Botón "Inicia sesión" del aviso de juntar pedidos (el CSP no permite onclick).
document.addEventListener("click", (e) => {
  if (e.target.closest && e.target.closest("[data-juntar-login]")) openAccountPanelDefault();
});
function cargarPendientesEnvio() {
  const token = typeof getCustomerToken === "function" ? getCustomerToken() : "";
  const opcion = document.getElementById("entrega-juntar-opcion");
  if (!opcion) return;
  const aviso = document.getElementById("entrega-juntar-login");
  if (aviso) aviso.classList.toggle("hidden", !!token);
  if (!token) { opcion.classList.add("hidden"); return; }
  if (pendientesCarga) return;
  pendientesCarga = fetch("/.netlify/functions/customer-pendientes", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { pendientes: [] }))
    .catch(() => ({ pendientes: [] }))
    .then((data) => {
      const lista = (data && data.pendientes) || [];
      if (!lista.length) {
        opcion.classList.add("hidden");
        const r = opcion.querySelector("input");
        if (r && r.checked) { r.checked = false; const env = document.querySelector('input[name="entrega-modo"][value="envio"]'); if (env) env.checked = true; aplicarModoEntrega(); }
        return;
      }
      document.getElementById("entrega-juntar-lista").textContent = lista.map((p) => p.label).join(", ");
      opcion.classList.remove("hidden");
    })
    .finally(() => { setTimeout(() => { pendientesCarga = null; }, 60000); });
}

const ENTREGA_PERSONAL_DIR = { "customer-street": "Entrega personal", "customer-colonia": "Ciudad Juárez", "customer-municipio": "Juárez", "customer-cp": "32000", "customer-estado": "Chihuahua" };
function aplicarModoEntrega() {
  const personal = entregaPersonalActiva();
  document.querySelectorAll("[data-dir-envio]").forEach((el) => el.classList.toggle("hidden", personal));
  if (personal && !document.getElementById("cart-saved-addr").innerHTML.trim()) document.getElementById("cart-saved-addr").classList.add("hidden");
  Object.entries(ENTREGA_PERSONAL_DIR).forEach(([id, v]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (personal && el.dataset.auto !== "1") { el.dataset.prev = el.value; el.value = v; el.dataset.auto = "1"; }
    else if (!personal && el.dataset.auto === "1") { el.value = el.dataset.prev || ""; delete el.dataset.auto; delete el.dataset.prev; }
  });
  updateNacionalShippingUI();
  if (typeof updateCartSteps === "function") updateCartSteps();
}

/* Envío del carrito; con entrega personal en Juárez no lleva el nacional. */
function cartShippingEstimate(cp) {
  const s = shippingEstimate(cartWeight(), cp, cartKoreaParcels());
  if (!s || !(entregaPersonalActiva() || juntarPendienteActivo())) return s;
  const out = { ...s, totalMXN: s.totalMXN - s.nacionalMXN, totalMXNTarjeta: s.totalMXNTarjeta - s.nacionalMXNTarjeta, nacionalMXN: 0, nacionalMXNTarjeta: 0, hasNacional: false };
  return out.hasKorea || out.totalMXN > 0 ? out : null;
}

function updateNacionalShippingUI() {
  const row = document.getElementById("cart-shipping-nacional-row");
  const label = document.getElementById("cart-shipping-nacional-label");
  const amount = document.getElementById("cart-shipping-nacional");
  const cp = document.getElementById("customer-cp").value.trim();

  if (!Object.keys(cart).length || cp.length !== 5) {
    row.classList.add("hidden");
    renderGrandTotal();
    updateTransferNote();
    return;
  }

  const shipping = shippingEstimate(cartWeight(), cp, cartKoreaParcels());
  if (entregaPersonalActiva()) {
    label.textContent = "📍 Entrega personal en Ciudad Juárez";
    amount.textContent = "Sin costo";
  } else if (juntarPendienteActivo()) {
    label.textContent = "📦 Va junto con lo que ya tienes pendiente";
    amount.textContent = "Sin costo";
  } else if (shipping && shipping.hasNacional) {
    label.textContent = cartJuarez() ? `🚚 Envío nacional a CP ${cp} (¿eres de Juárez? elige "Entrega personal" arriba y no pagas envío)` : `🚚 Envío estimado a CP ${cp}`;
    amount.textContent = formatPrice(shipping.nacionalMXN);
  } else {
    label.textContent = "🚚 Envío nacional";
    amount.textContent = "Te contactaremos para confirmarlo";
  }
  row.classList.remove("hidden");
  renderGrandTotal();
  updateTransferNote();
}

/* Forma de pago elegida en el carrito ("transfer", "card" o "" si aún no
   elige). Antes el botón de Mercado Pago y el comprobante de transferencia
   salían juntos y muchas clientas creían que había que hacer las dos
   cosas; ahora primero se elige una y solo se ven sus pasos. */
function selectedPayMethod() {
  const el = document.querySelector('input[name="pay-method"]:checked');
  return el ? el.value : "";
}

/* Cupón del carrito: { code, terms } que ya revisó el servidor
   (coupon-check). El descuento es sobre los productos, nunca el envío, y
   el servidor lo vuelve a calcular al registrar el pedido. */
let cartCoupon = null;

function couponDiscount(base) {
  if (!cartCoupon) return 0;
  const t = cartCoupon.terms;
  if (t.minimo && cartTotal() < t.minimo) return 0;
  let d = t.tipo === "monto" ? t.valor : (base * t.valor) / 100;
  if (t.tipo === "pct" && t.tope) d = Math.min(d, t.tope);
  return Math.round(Math.min(d, base) * 100) / 100;
}

/* "AAAA-MM-DDTHH:MM" (hora de Juárez) -> "15 oct, 9:00 p.m." */
/* El código que se manda con el pedido: el de descuento solo si de verdad
   descuenta algo (si no llega a su mínimo, se ignora en vez de rechazar el
   pedido), y el de pedido compartido siempre, aunque no tenga descuento,
   porque es el que le quita el mínimo de Corea y cambia el envío. */
function cartCouponParaEnviar(subtotal) {
  if (!cartCoupon) return undefined;
  return cartCoupon.terms.sinMinimo || couponDiscount(subtotal) > 0 ? cartCoupon.code : undefined;
}

function couponHastaTexto(v) {
  if (!v) return "";
  const [d, t = "23:59"] = v.split("T");
  const [y, m, dd] = d.split("-").map(Number);
  const [hh, mi] = t.split(":").map(Number);
  const dia = new Date(Date.UTC(y, m - 1, dd, 12)).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
  return `${dia}, ${hh % 12 || 12}:${String(mi).padStart(2, "0")} ${hh < 12 ? "a.m." : "p.m."}`;
}

function renderCouponUI() {
  const row = document.getElementById("cart-coupon-row");
  const msg = document.getElementById("cart-coupon-msg");
  const input = document.getElementById("cart-coupon-input");
  const btn = document.getElementById("cart-coupon-apply");
  if (!row) return;
  const m = selectedPayMethod();
  const d = couponDiscount(m === "card" ? cartTotalTarjeta() : cartTotal());
  row.classList.toggle("hidden", !(cartCoupon && d > 0));
  if (cartCoupon) {
    document.getElementById("cart-coupon-label").textContent = `🎟️ Cupón ${cartCoupon.code}`;
    document.getElementById("cart-coupon-amount").textContent = `−${formatPrice(d)}`;
    input.value = cartCoupon.code;
    input.disabled = true;
    btn.textContent = "Quitar";
    const t = cartCoupon.terms;
    if (t.minimo && cartTotal() < t.minimo) {
      msg.textContent = `Este cupón es para compras desde ${formatPrice(t.minimo)}.`;
      msg.className = "mt-1 text-xs text-rose-ink";
    } else if (t.sinMinimo && !(t.valor > 0)) {
      msg.textContent = `👯 Pedido compartido de Corea activo: tu pedido no necesita llegar al mínimo${t.envioKg ? ` y el envío desde Corea es de ${formatPrice(t.envioKg)} por kilo (se cobra el kilo completo)` : ""}.${t.hasta ? ` Termina el ${couponHastaTexto(t.hasta)} (hora de Cd. Juárez).` : ""}`;
      msg.className = "mt-1 text-xs text-green-800";
    } else {
      msg.textContent = `✅ ${t.sinMinimo ? "Pedido compartido de Corea (sin mínimo) + " : "Cupón aplicado: "}${t.tipo === "pct" ? `${t.valor}% de descuento en productos${t.tope ? ` (máx. ${formatPrice(t.tope)})` : ""}` : `${formatPrice(t.valor)} de descuento`}.${t.hasta ? ` Válido hasta el ${couponHastaTexto(t.hasta)} (hora de Cd. Juárez).` : ""}`;
      msg.className = "mt-1 text-xs text-green-800";
    }
  } else {
    input.disabled = false;
    btn.textContent = "Aplicar";
  }
}

async function applyCartCoupon() {
  const input = document.getElementById("cart-coupon-input");
  const msg = document.getElementById("cart-coupon-msg");
  if (cartCoupon) {
    cartCoupon = null;
    input.value = "";
    msg.className = "hidden";
    renderCart();
    renderCouponUI();
    return;
  }
  const code = input.value.trim();
  if (!code) return;
  if (!getCustomerToken()) { msg.textContent = "Inicia sesión para usar un cupón."; msg.className = "mt-1 text-xs text-rose-ink"; return; }
  msg.textContent = "Revisando…";
  msg.className = "mt-1 text-xs text-ink/70";
  try {
    const res = await fetch("/.netlify/functions/coupon-check", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getCustomerToken()}` },
      body: JSON.stringify({ code, ambito: "tienda", base: cartTotal() }),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.ok) { msg.textContent = data.error || "Ese cupón no sirve."; msg.className = "mt-1 text-xs text-rose-ink"; return; }
    cartCoupon = { code: data.terms.code, terms: data.terms };
    renderCart();
    renderCouponUI();
  } catch (err) {
    msg.textContent = "No pudimos revisar el cupón. Intenta de nuevo.";
    msg.className = "mt-1 text-xs text-rose-ink";
  }
}

/* Extras opcionales del checkout (casillas):
   - Embalaje extra: $50.
   - Seguro adicional en la guía (lo da la paquetería, no Alpacca): 10% del
     valor de los productos + $50.
   Con tarjeta llevan la misma comisión que todo (precio x 1.06, hacia
   arriba). Es la misma cuenta que extrasCargos() en
   netlify/functions/lib/pricing.js: si cambia una, hay que cambiar la otra. */
const EMBALAJE_EXTRA_MXN = 50;
const SEGURO_PCT = 10;
const SEGURO_FIJO_MXN = 50;

function cartExtrasChecked() {
  const emb = document.getElementById("extra-embalaje");
  const seg = document.getElementById("extra-seguro");
  return { embalaje: !!(emb && emb.checked), seguro: !!(seg && seg.checked) };
}

function cartExtrasMXN() {
  const x = cartExtrasChecked();
  const seguroBaseSiMarca = Math.ceil((cartTotal() * SEGURO_PCT) / 100) + SEGURO_FIJO_MXN;
  const embalajeBase = x.embalaje ? EMBALAJE_EXTRA_MXN : 0;
  const seguroBase = x.seguro ? seguroBaseSiMarca : 0;
  const conTarjeta = (n) => (n > 0 ? ceilTo(n * (1 + (shippingSettings.transferDiscountPct || 0) / 100), 1) : 0);
  return {
    ...x,
    embalajeBase, seguroBase, seguroBaseSiMarca,
    embalajeCard: conTarjeta(embalajeBase), seguroCard: conTarjeta(seguroBase),
    totalBase: embalajeBase + seguroBase,
    totalCard: conTarjeta(embalajeBase) + conTarjeta(seguroBase),
  };
}

/* Lo que se manda al servidor (create-order.js) de las casillas. */
function cartExtrasParaEnviar() {
  const x = cartExtrasChecked();
  return x.embalaje || x.seguro ? x : undefined;
}

/* Renglones de embalaje y seguro en el resumen del carrito, y cuánto
   costaría el seguro (para que lo vea antes de marcarlo). */
function renderExtrasUI() {
  const e = cartExtrasMXN();
  const card = selectedPayMethod() === "card";
  const emb = document.getElementById("cart-extra-embalaje-row");
  const seg = document.getElementById("cart-extra-seguro-row");
  if (emb) {
    emb.classList.toggle("hidden", !e.embalaje);
    document.getElementById("cart-extra-embalaje").textContent = formatPrice(card ? e.embalajeCard : e.embalajeBase);
  }
  if (seg) {
    seg.classList.toggle("hidden", !e.seguro);
    document.getElementById("cart-extra-seguro").textContent = formatPrice(card ? e.seguroCard : e.seguroBase);
  }
  const monto = document.getElementById("extra-seguro-monto");
  if (monto) {
    const has = Object.keys(cart).length > 0;
    const cobro = card ? ceilTo(e.seguroBaseSiMarca * (1 + (shippingSettings.transferDiscountPct || 0) / 100), 1) : e.seguroBaseSiMarca;
    monto.textContent = has ? `En este pedido costaría ${formatPrice(cobro)}.` : "";
  }
}

/* Total a pagar con cada forma de pago (productos + envío, si ya se
   puede calcular con el CP, más los extras que marcó). Con tarjeta se usa
   el "Precio Tarjeta". */
function cartPayTotals() {
  const cp = document.getElementById("customer-cp").value.trim();
  const shipping = cartShippingEstimate(cp);
  const ex = cartExtrasMXN();
  return {
    transfer: cartTotal() - couponDiscount(cartTotal()) + (shipping ? shipping.totalMXN : 0) + ex.totalBase,
    card: cartTotalTarjeta() - couponDiscount(cartTotalTarjeta()) + (shipping ? shipping.totalMXNTarjeta : 0) + ex.totalCard,
  };
}

/* Montos en las dos opciones de pago y en el paso que se ve. Corre cada
   vez que cambia el carrito o el CP (ver updateNacionalShippingUI). */
document.addEventListener("click", (e) => {
  if (!(e.target.closest && e.target.closest("[data-ir-cp]"))) return;
  const cp = document.getElementById("customer-cp");
  cp.focus({ preventScroll: true });
  cp.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
});

/* Va por paquetería y todavía no pone su código postal: el total que se ve no
   trae el envío, así que no se le puede pedir que transfiera esa cantidad. */
function faltaCPDelEnvio() {
  return Object.keys(cart).length > 0 && !entregaPersonalActiva() && !juntarPendienteActivo()
    && document.getElementById("customer-cp").value.trim().length !== 5;
}

function updateTransferNote() {
  const oldNote = document.getElementById("cart-mp-surcharge-note");
  if (oldNote) oldNote.classList.add("hidden");
  const has = Object.keys(cart).length > 0;
  const t = cartPayTotals();
  renderExtrasUI();
  const save = t.card - t.transfer;
  const falta = faltaCPDelEnvio();
  const masEnvio = falta ? " + envío" : "";
  document.getElementById("pay-opt-transfer-total").textContent = has ? formatPrice(t.transfer) + masEnvio : "";
  document.getElementById("pay-opt-card-total").textContent = has ? formatPrice(t.card) + masEnvio : "";
  document.getElementById("pay-opt-transfer-note").textContent = has && save > 0.5 ? `Ahorras ${formatPrice(save)}` : "Sin comisión";
  document.getElementById("pay-card-amount").textContent = formatPrice(t.card) + masEnvio;
  const amount = document.getElementById("pay-transfer-amount");
  const texto = document.getElementById("pay-transfer-texto");
  if (texto) texto.textContent = falta ? "" : "Transfiere exactamente";
  alternarSiExiste("cart-bank-details", "!hidden", falta);
  if (falta) {
    amount.innerHTML = `<button type="button" data-ir-cp class="tap font-semibold text-rose-ink underline underline-offset-2">Pon tu código postal</button> para ver tu total con envío y los datos para transferir`;
    return;
  }
  amount.innerHTML = `<strong>${formatPrice(t.transfer)}</strong> <button type="button" data-copy="${t.transfer.toFixed(2)}" class="tap ml-1 align-middle text-xs font-semibold text-rose-ink underline">Copiar</button>`;
}

function updatePayMethodUI() {
  const m = selectedPayMethod();
  document.getElementById("pay-card-panel").classList.toggle("hidden", m !== "card");
  document.getElementById("pay-transfer-panel").classList.toggle("hidden", m !== "transfer");
  // El comprobante solo es obligatorio si eligió transferencia (si no, el
  // navegador bloquea el formulario por un campo que ni se ve).
  document.getElementById("proof-file-input").required = m === "transfer";
  renderGrandTotal();
}

function renderGrandTotal() {
  const t = cartPayTotals();
  const m = selectedPayMethod();
  document.getElementById("cart-grand-total-label").textContent = faltaCPDelEnvio() ? "Total, falta tu envío" : m === "card" ? "Total con tarjeta" : m === "transfer" ? "Total por transferencia" : cartReventa().conNacional ? "Total estimado" : "Total, falta tu envío";
  document.getElementById("cart-grand-total").textContent = formatPrice(m === "card" ? t.card : t.transfer);
  // "Total productos" sobra si abajo sale el mismo número.
  const filaProductos = document.getElementById("cart-total-row");
  if (filaProductos) filaProductos.classList.toggle("hidden", cartCount() > 0 && document.getElementById("cart-total").textContent === document.getElementById("cart-grand-total").textContent);
  renderExtrasUI();
  renderCouponUI();
  // La rayita de arriba del total solo si hay renglones que separar.
  const filaTotal = document.getElementById("cart-grand-total-row");
  if (filaTotal) {
    const hayArriba = [...filaTotal.parentElement.children].some((el) => el !== filaTotal && !el.classList.contains("hidden"));
    ["pt-1.5", "border-t"].forEach((c) => filaTotal.classList.toggle(c, hayArriba));
    filaTotal.style.marginTop = hayArriba ? "" : "0";
  }
  actualizarReventa();
}

/* Una línea del carrito que ya no se puede pedir: agotada en el catálogo,
   o de stock con menos piezas de las que tiene en el carrito. */
function cartLineAgotada(it) {
  const p = it && it.product;
  if (!p) return false;
  if (!p.disponible) return true;
  return !!p.enStock && typeof p.stockPiezas === "number" && it.qty > p.stockPiezas;
}

function renderCart() {
  pintarEnCarrito();
  cargarPendientesEnvio();
  clearCartError("cart-error");
  const wrap = document.getElementById("cart-items");
  const emptyMsg = document.getElementById("cart-empty");
  const items = Object.entries(cart);

  updateCartLoginGate();
  renderBankDetails();

  const total = cartTotal();
  const nonStockTotal = cartTotalNonStock();
  const hasNonStockItems = Object.values(cart).some((it) => !it.product.enStock);
  const minMXN = minOrderMXN();
  const belowMin = hasNonStockItems && nonStockTotal < minMXN;

  document.getElementById("cart-total-label").textContent = `Total productos (${cartCount()})`;
  document.getElementById("cart-total").textContent = formatPrice(total);
  updateHeaderCartBadge();

  const minMsg = document.getElementById("cart-min-order");
  if (belowMin) {
    minMsg.textContent = `Te faltan ${formatPrice(minMXN - nonStockTotal)} para tu pedido mínimo de ${formatPrice(minMXN)} (no aplica a productos en stock).`;
    minMsg.classList.remove("hidden");
  } else {
    minMsg.classList.add("hidden");
  }

  const koreaRow = document.getElementById("cart-shipping-korea-row");
  const shipping = shippingEstimate(cartWeight(), "", cartKoreaParcels());
  if (items.length && shipping && shipping.hasKorea) {
    document.getElementById("cart-shipping-korea").textContent = formatPrice(shipping.coreaMXN);
    // Cada caja viaja en su propio envío: se avisa cuántos son.
    document.getElementById("cart-shipping-korea-label").textContent =
      koreaPorKgCompartido() ? `✈️ Envío Corea→México (${koreaKgCompletos(cartKoreaParcels())} kg × ${formatPrice(koreaPorKgCompartido())})`
        : shipping.coreaEnvios > 1 ? `✈️ Envío Corea→México (${shipping.coreaEnvios} envíos)` : "✈️ Envío Corea→México";
    koreaRow.classList.remove("hidden");
  } else {
    koreaRow.classList.add("hidden");
  }
  updateNacionalShippingUI();

  // Lo que ya se agotó (o ya no alcanza) se dice por nombre y no deja pagar hasta quitarlo.
  const agotados = items.filter(([, it]) => cartLineAgotada(it));
  if (agotados.length) {
    const noms = agotados.map(([, it]) => `“${it.product.nombre}${it.product.presentacion ? ` (${it.product.presentacion})` : ""}”`).join(", ");
    minMsg.textContent = `${noms} ${agotados.length === 1 ? "ya no está disponible" : "ya no están disponibles"} en la cantidad que tienes. Quítalo o baja la cantidad (abajo, en rojo) para poder hacer tu pedido.`;
    minMsg.classList.remove("hidden");
  }
  const sendBtn = document.getElementById("send-quote");
  const payBtn = document.getElementById("pay-mercadopago");
  sendBtn.disabled = items.length === 0 || belowMin || agotados.length > 0;
  if (payBtn) payBtn.disabled = items.length === 0 || belowMin || agotados.length > 0;

  const focusBefore = captureCartFocus(wrap);

  // Productos de la preventa: van arriba; si solo hay de esos, no se
  // muestra "carrito vacío" ni los totales del pedido normal.
  const conPreventa = typeof renderCartPreventa === "function" && renderCartPreventa() > 0;
  document.getElementById("cart-footer").classList.toggle("hidden", !items.length && conPreventa);
  // Vacío: sin totales en $0 ni cupón (ver .carrito-vacio en input.css; si
  // acaba de hacer su pedido, ahí mismo sigue el aviso de que quedó listo).
  document.getElementById("cart-footer").classList.toggle("carrito-vacio", !items.length);

  if (!items.length) {
    wrap.innerHTML = "";
    emptyMsg.classList.toggle("hidden", conPreventa);
    restoreCartFocus(wrap, focusBefore, document.getElementById("cart-drawer"));
    return;
  }
  emptyMsg.classList.add("hidden");

  wrap.innerHTML = items
    .map(([id, it]) => {
      const img = it.product.imagen || placeholderImg(it.product.categoria || "Alpacca", "#e9c3be");
      const name = escapeAttr(it.product.nombre);
      const atStockLimit = it.product.enStock && it.qty >= it.product.stockPiezas;
      return `
      <div class="flex gap-3 items-center rounded-xl -mx-2 px-2 py-1" data-line="${escapeAttr(id)}">
        <img src="${escapeAttr(img)}" alt="${name}" class="w-[4.5rem] h-[4.5rem] shrink-0 rounded-2xl object-contain bg-pill" />
        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-ink leading-snug line-clamp-2">${escapeHtml(nombreSinMarca(splitBaseName(it.product).base, it.product.marca))}</p>
          ${splitBaseName(it.product).shade ? `<p class="text-xs font-semibold text-rose-ink">${escapeHtml(tonoLimpio(splitBaseName(it.product).shade))}</p>` : ""}
          ${it.product.presentacion ? `<p class="text-xs text-ink/75">${escapeHtml(it.product.presentacion)}</p>` : ""}
          <p class="text-xs text-ink/75">${formatPrice(it.product.precio)} c/u</p>
          ${cartLineAgotada(it) ? `<p class="text-xs font-semibold text-red-700">❌ ${!it.product.disponible || !it.product.stockPiezas ? "Se agotó: quítalo de tu carrito" : `Solo queda${it.product.stockPiezas === 1 ? "" : "n"} ${it.product.stockPiezas}: baja la cantidad`}</p>` : ""}
          ${it.product.preorden && !it.product.enStock ? `<p class="text-xs font-semibold text-[#8a5a00]">⏳ Preorden: ~${preordenDiasTxt(it.product)} días en llegar a la bodega de Corea</p>` : ""}
          <div class="mt-1 flex items-center gap-2" role="group" aria-label="Cantidad de ${name}">
            <button type="button" data-dec="${escapeAttr(id)}" aria-label="Quitar una pieza de ${name}" class="tap w-7 h-7 coarse:w-9 coarse:h-9 rounded-full border border-ink/20 text-ink text-base leading-none hover:bg-ink/5">−</button>
            <span class="text-sm w-5 text-center">${it.qty}</span>
            <button type="button" data-inc="${escapeAttr(id)}" aria-label="Agregar una pieza de ${name}" ${atStockLimit ? "disabled" : ""}
              class="tap w-7 h-7 coarse:w-9 coarse:h-9 rounded-full border border-ink/20 text-ink text-base leading-none hover:bg-ink/5 disabled:opacity-30 disabled:cursor-not-allowed">+</button>
            <button type="button" data-remove="${escapeAttr(id)}" aria-label="Quitar ${name} de tu carrito" class="tap ml-3 text-xs text-ink/75 hover:text-ink underline">Quitar</button>
          </div>
        </div>
        <span class="text-sm font-semibold text-ink whitespace-nowrap tabular-nums">${formatPrice(it.product.precio * it.qty)}</span>
      </div>`;
    })
    .join("");

  const preNote = document.getElementById("cart-preorden-note");
  if (preNote) preNote.classList.toggle("hidden", !items.some(([, it]) => it.product.preorden && !it.product.enStock));
  wrap.querySelectorAll("[data-inc]").forEach((b) => b.addEventListener("click", () => changeQty(b.dataset.inc, 1)));
  wrap.querySelectorAll("[data-dec]").forEach((b) => b.addEventListener("click", () => changeQty(b.dataset.dec, -1)));
  wrap.querySelectorAll("[data-remove]").forEach((b) => b.addEventListener("click", () => removeFromCart(b.dataset.remove)));
  cargarPrecioAmazon();
  actualizarReventa();
  updateCartSteps();
  restoreCartFocus(wrap, focusBefore, document.getElementById("cart-drawer"));
}

/* Barra de pasos arriba del carrito (Productos → Tus datos → Envío →
   Pago): marca con palomita lo que ya está completo, resalta lo que
   sigue y al tocar un paso lleva a esa parte del formulario. */
const CART_STEPS = [
  { label: "Productos", target: "cart-items", fields: [] },
  { label: "Tus datos", target: "customer-name", fields: ["customer-name", "customer-phone"] },
  { label: "Envío", target: "cart-entrega-modo", fields: ["customer-street", "customer-colonia", "customer-municipio", "customer-cp", "customer-estado"] },
  { label: "Pago", target: "pay-method", fields: [] },
];
function cartStepDone(i) {
  if (i === 0) return Object.keys(cart).length > 0;
  if (i === 3) return Boolean(document.querySelector('input[name="pay-method"]:checked'));
  return CART_STEPS[i].fields.every((id) => {
    const el = document.getElementById(id);
    return el && String(el.value || "").trim() && el.checkValidity();
  });
}
function updateCartSteps() {
  const nav = document.getElementById("cart-steps");
  const form = document.getElementById("quote-form");
  if (!nav || !form) return;
  const show = Object.keys(cart).length > 0 && !form.classList.contains("hidden");
  nav.classList.toggle("hidden", !show);
  if (!show) return;
  const listos = CART_STEPS.map((_, i) => cartStepDone(i));
  const current = listos.indexOf(false);
  // Sin palomita en un paso si todavía falta uno anterior.
  const done = listos.map((ok, i) => ok && (current < 0 || i < current));
  nav.querySelector("ol").innerHTML = CART_STEPS.map((st, i) => {
    const cls = done[i] ? "bg-green-600 text-white" : i === current ? "bg-rose-deep text-cream" : "bg-ink/10 text-ink/60";
    return `${i ? `<li aria-hidden="true" class="h-px flex-1 min-w-2 ${done[i - 1] ? "bg-green-600" : "bg-ink/15"}"></li>` : ""}
      <li><button type="button" data-cart-step="${i}" ${i === current ? 'aria-current="step"' : ""} class="flex items-center gap-1.5 whitespace-nowrap py-1 ${i === current ? "text-ink" : "text-ink/70"}">
        <span class="inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold ${cls}">${done[i] ? "✓" : i + 1}</span>${st.label}</button></li>`;
  }).join("");
}
function initCartSteps() {
  const nav = document.getElementById("cart-steps");
  const form = document.getElementById("quote-form");
  if (!nav || !form) return;
  form.addEventListener("input", updateCartSteps);
  form.addEventListener("change", updateCartSteps);
  nav.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cart-step]");
    if (!b) return;
    const st = CART_STEPS[Number(b.dataset.cartStep)];
    const el = document.getElementById(st.target);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

/* Cada cambio de cantidad vuelve a pintar las líneas del carrito, y eso
   reemplazaba el botón que tenía el foco -- con teclado, el foco se iba
   al inicio de la página. Esto recuerda qué botón de qué línea tenía el
   foco y lo regresa ahí (o a la línea siguiente si esa se quitó). */
function captureCartFocus(wrap) {
  const el = document.activeElement;
  if (!el || !wrap.contains(el)) return null;
  const attr = el.getAttributeNames().find((n) => n.startsWith("data-"));
  if (!attr) return null;
  const line = [...wrap.children].findIndex((row) => row.contains(el));
  return { attr, value: el.getAttribute(attr), line };
}

function restoreCartFocus(wrap, saved, fallback) {
  if (!saved) return;
  const same = [...wrap.querySelectorAll(`[${saved.attr}]`)].find(
    (b) => b.getAttribute(saved.attr) === saved.value && !b.disabled
  );
  const row = wrap.children[Math.min(saved.line, wrap.children.length - 1)];
  const target = same || (row && row.querySelector("button:not([disabled])")) || fallback;
  if (target) target.focus({ preventScroll: true });
}

/* No se permite comprar como invitado -- hay que iniciar sesión o crear
   cuenta antes de poder llenar el formulario de envío/pago, así todo
   pedido queda ligado a una cuenta (y se puede rastrear después desde
   "Mi cuenta"). Se llama cada vez que se abre el carrito o cambia, para
   que reaccione al instante si se loguea con el carrito abierto. */
function updateCartLoginGate() {
  const gate = document.getElementById("cart-login-required");
  const form = document.getElementById("quote-form");
  const loggedIn = Boolean(getCustomerToken());
  gate.classList.toggle("hidden", loggedIn);
  form.classList.toggle("hidden", !loggedIn);
  if (loggedIn) {
    const nameInput = document.getElementById("customer-name");
    const phoneInput = document.getElementById("customer-phone");
    if (nameInput && !nameInput.value && myAccountCache.name) nameInput.value = myAccountCache.name;
    if (phoneInput && !phoneInput.value && myAccountCache.phone) phoneInput.value = myAccountCache.phone;
  }
  updateCartSteps();
}

/* Si se loguea/registra viniendo del aviso de "inicia sesión para
   comprar" (con productos ya en el carrito), regresa directo al carrito
   en vez de dejarla parada en "Mis pedidos". */
function resumeCheckoutIfPending() {
  if (!Object.keys(cart).length) return;
  closeAccountPanel();
  openCart();
}

/* ======================================================================
   Drawer del carrito
   ====================================================================== */
function openCart() {
  const aviso = document.getElementById("aviso-carrito");
  if (aviso) aviso.classList.add("opacity-0", "pointer-events-none"); // ya está viendo su carrito
  updateCartLoginGate();
  prepararCarritoDirecciones();
  document.getElementById("cart-drawer").classList.remove("translate-x-full");
  const overlay = document.getElementById("cart-overlay");
  overlay.classList.remove("opacity-0", "pointer-events-none");
}

function closeCart() {
  document.getElementById("cart-drawer").classList.add("translate-x-full");
  const overlay = document.getElementById("cart-overlay");
  overlay.classList.add("opacity-0", "pointer-events-none");
  // Si se cerró el carrito mientras se mostraba el panel de "pedido
  // enviado" (comprobante), lo regresa a la vista del formulario para la
  // próxima vez que se abra.
  document.getElementById("quote-success-panel").classList.add("hidden");
  document.getElementById("quote-form").classList.remove("hidden");
  updateCartSteps();
}

/* ======================================================================
   Paneles y ventanas accesibles (carritos, Mi cuenta, menú móvil,
   Avísame, calificar y reseñas).
   Cada panel se abre y se cierra en su propia función (openCart,
   closeCart, openMobileMenu...) poniendo o quitando una clase. En vez de
   tocar cada una, aquí se observa esa clase y se hace lo que necesita
   quien navega con teclado o lector de pantalla:
     - Cerrado: el panel queda "inert" -- no se puede tabular hacia él ni
       se lee, aunque siga en la página (fuera de pantalla o transparente).
     - Abierto: el resto de la página queda inert, el foco entra al panel,
       Escape lo cierra con su propio botón "×", y al cerrarlo el foco
       regresa al botón que lo abrió.
   ====================================================================== */
const DIALOGS = [
  { panel: "cart-drawer", overlay: "cart-overlay", close: "cart-close", closedClass: "translate-x-full" },
  { panel: "americano-cart-drawer", overlay: "americano-cart-overlay", close: "americano-cart-close", closedClass: "translate-x-full" },
  { panel: "account-drawer", overlay: "account-overlay", close: "account-close", closedClass: "translate-x-full" },
  { panel: "mobile-menu", overlay: "menu-overlay", close: "menu-close", closedClass: "-translate-x-full" },
  { panel: "product-overlay", close: "product-close", closedClass: "opacity-0" },
  { panel: "restock-overlay", close: "restock-close", closedClass: "opacity-0" },
  { panel: "review-overlay", close: "review-close", closedClass: "opacity-0" },
  { panel: "reviews-list-overlay", close: "reviews-list-close", closedClass: "opacity-0" },
  { panel: "shipping-times-overlay", close: "shipping-times-close", closedClass: "opacity-0" },
  // Ventana "¿Qué es el embalaje extra?" del carrito: tiene que estar aquí
  // para que, con el carrito abierto, no quede inert (sin poder tocarse).
  { panel: "embalaje-info-modal", close: "embalaje-info-close", closedClass: "hidden" },
];

// Pila de paneles abiertos; el último es el que está hasta arriba.
const openDialogs = [];

function isDialogOpen(d) {
  return !d.panelEl.classList.contains(d.closedClass);
}

// Elementos de la página que se desactivaron por tener un panel abierto
// (para reactivar exactamente esos al cerrarlo).
const inertedByDialogs = new Set();

function syncPageInert() {
  const top = openDialogs[openDialogs.length - 1];
  inertedByDialogs.forEach((el) => (el.inert = false));
  inertedByDialogs.clear();

  // Un panel (o su fondo oscuro, que cierra al tocarlo) solo es
  // interactivo si es el de hasta arriba.
  DIALOGS.forEach((d) => {
    d.panelEl.inert = d !== top;
    if (d.overlayEl) d.overlayEl.inert = d !== top;
  });
  if (!top) return;

  // Todo lo demás se desactiva. Algunos paneles viven dentro de otro
  // elemento (el menú móvil está dentro de <main>), así que en vez de
  // desactivar a su contenedor se entra en él y se desactivan solo sus
  // hermanos.
  const keep = [top.panelEl, top.overlayEl, document.getElementById("live-region")].filter(Boolean);
  const isDialogPart = (el) => DIALOGS.some((d) => d.panelEl === el || d.overlayEl === el);
  const walk = (parent) => {
    for (const el of parent.children) {
      if (el.tagName === "SCRIPT" || keep.includes(el) || isDialogPart(el)) continue;
      if (keep.some((k) => el.contains(k))) {
        walk(el);
        continue;
      }
      el.inert = true;
      inertedByDialogs.add(el);
    }
  };
  walk(document.body);
}

/* Elementos a los que se puede llegar con Tab dentro de un panel. */
function dialogFocusables(panel) {
  return [
    ...panel.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
    ),
  ].filter((el) => el.getClientRects().length > 0 && !el.closest("[inert]"));
}

function onDialogChange(d) {
  const open = isDialogOpen(d);
  const idx = openDialogs.indexOf(d);
  if (open && idx === -1) {
    const active = document.activeElement;
    d.returnFocus = active && active !== document.body ? active : null;
    openDialogs.push(d);
    syncPageInert();
    // Se enfoca el panel completo (no el primer campo) para que en
    // celular no se abra el teclado solo, y el lector anuncie su título.
    requestAnimationFrame(() => {
      if (openDialogs.includes(d)) d.panelEl.focus({ preventScroll: true });
    });
  } else if (!open && idx !== -1) {
    openDialogs.splice(idx, 1);
    syncPageInert();
    const target = d.returnFocus;
    d.returnFocus = null;
    if (target && target.isConnected && !target.closest("[inert]")) {
      target.focus({ preventScroll: true });
    } else {
      // El disparador se volvió a pintar mientras el diálogo estaba abierto:
      // el foco va a un punto estable en vez de caer en el body.
      const main = document.getElementById("main");
      if (main) {
        main.setAttribute("tabindex", "-1");
        main.focus({ preventScroll: true });
      }
    }
  }
}

function initDialogs() {
  for (let i = DIALOGS.length - 1; i >= 0; i--) {
    const d = DIALOGS[i];
    d.panelEl = document.getElementById(d.panel);
    d.overlayEl = d.overlay ? document.getElementById(d.overlay) : null;
    if (!d.panelEl) {
      DIALOGS.splice(i, 1);
      continue;
    }
    new MutationObserver(() => onDialogChange(d)).observe(d.panelEl, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }
  DIALOGS.forEach((d) => {
    if (isDialogOpen(d)) onDialogChange(d);
  });
  syncPageInert();
}

document.addEventListener("keydown", (e) => {
  if (!openDialogs.length) return;
  const top = openDialogs[openDialogs.length - 1];

  if (e.key === "Escape") {
    const closeBtn = document.getElementById(top.close);
    if (!closeBtn) return;
    e.preventDefault();
    closeBtn.click();
    return;
  }

  // Tab da la vuelta dentro del panel: del último control regresa al
  // primero (y al revés con Shift+Tab), en vez de salirse a la barra
  // del navegador.
  if (e.key === "Tab") {
    const items = dialogFocusables(top.panelEl);
    const first = items[0];
    const last = items[items.length - 1];
    const current = document.activeElement;
    if (!first) {
      e.preventDefault();
      top.panelEl.focus();
    } else if (e.shiftKey && (current === first || current === top.panelEl)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && current === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

initDialogs();

/* Avisos para lectores de pantalla (región "live-region" en index.html).
   Se vacía y se vuelve a llenar para que un mensaje repetido -- por
   ejemplo, agregar dos veces el mismo producto -- se lea otra vez. */
let announceTimer = null;
const MP_CART_BACKUP_KEY = "alpacca_mp_cart_backup";

/* Mercado Pago regresa a la página con ?mp=success | failure | pending. Si
   el pago no se completó, se restaura el carrito que se guardó antes de
   redirigir; si sí se completó o está pendiente, el carrito queda vacío y el
   pedido se sigue en "Mi cuenta". Después se quita el parámetro de la URL
   para que recargar no vuelva a mostrar el aviso. */
function handleMercadoPagoReturn() {
  const mp = new URLSearchParams(window.location.search).get("mp");
  if (!mp) return;

  let backup = null;
  try {
    backup = localStorage.getItem(MP_CART_BACKUP_KEY);
    localStorage.removeItem(MP_CART_BACKUP_KEY);
  } catch (storageErr) {
    backup = null;
  }

  if (mp === "failure" && backup) {
    try {
      cart = JSON.parse(backup) || {};
    } catch (parseErr) {
      cart = {};
    }
    saveCart();
    renderCart();
    openCart();
    showCartError("cart-error", "El pago no se completó. Tu carrito está de vuelta; puedes intentar de nuevo.");
  } else if (mp === "success" || mp === "pending") {
    announce("Recibimos tu pago. Revisa el estado de tu pedido en Mi cuenta; te avisamos por WhatsApp cuando esté confirmado.");
  }

  history.replaceState(null, "", window.location.pathname);
}

function announce(message) {
  const region = document.getElementById("live-region");
  if (!region || !message) return;
  region.textContent = "";
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    region.textContent = message;
  }, 60);
}

/* ======================================================================
   Pedido por transferencia (registro directo, sin pasar por WhatsApp)
   ====================================================================== */
/* Lee todos los campos del formulario del carrito principal, incluida la
   dirección completa que se necesita para generar la guía de paquetería. */
function getCustomerFields() {
  return {
    name: document.getElementById("customer-name").value.trim(),
    phone: document.getElementById("customer-phone").value.trim(),
    ...((document.getElementById("customer-phone-country") || {}).value === "US" ? { phoneCountry: "US" } : {}),
    cp: document.getElementById("customer-cp").value.trim(),
    street: document.getElementById("customer-street").value.trim(),
    colonia: document.getElementById("customer-colonia").value.trim(),
    municipio: document.getElementById("customer-municipio").value.trim(),
    estado: document.getElementById("customer-estado").value.trim(),
    referencias: document.getElementById("customer-referencias").value.trim(),
    notes: document.getElementById("customer-notes").value.trim(),
    entregaPersonal: entregaPersonalActiva(),
    ...(juntarPendienteActivo() ? { juntarPendiente: true } : {}),
  };
}

async function sendQuote(e) {
  e.preventDefault();
  if (!Object.keys(cart).length) return;
  clearCartError("cart-error");
  // Enter en un campo manda el formulario: solo cuenta como pedido por
  // transferencia si eligió transferencia.
  const method = selectedPayMethod();
  if (method === "card") return payWithMercadoPago();
  if (method !== "transfer") {
    showCartError("cart-error", "Elige cómo quieres pagar: transferencia o tarjeta.");
    document.getElementById("pay-method").scrollIntoView({ behavior: scrollBehavior(), block: "center" });
    return;
  }
  // El formulario está oculto sin sesión (ver updateCartLoginGate), esto
  // es nomás por si acaso -- nunca debería llegar hasta aquí sin token.
  if (!getCustomerToken()) {
    showCartError("cart-error", "Inicia sesión para continuar tu compra.");
    return;
  }

  const hasNonStockItems = Object.values(cart).some((it) => !it.product.enStock);
  if (hasNonStockItems && cartTotalNonStock() < minOrderMXN()) {
    showCartError("cart-error", `Tu pedido todavía no llega al mínimo de ${formatPrice(minOrderMXN())} en productos de Corea.`);
    return;
  }

  // El comprobante de transferencia es obligatorio -- no se registra el
  // pedido sin él (el input ya tiene "required", esto es por si acaso).
  const fileInput = document.getElementById("proof-file-input");
  const files = Array.from(fileInput.files || []);
  const proofMessage = !files.length ? "Sube tu comprobante de transferencia para confirmar el pedido."
    : files.length > MAX_PROOF_FILES ? `Puedes subir hasta ${MAX_PROOF_FILES} comprobantes.`
    : files.map(validateProofFile).find(Boolean) || null;
  if (proofMessage) {
    showCartError("cart-error", proofMessage);
    fileInput.setAttribute("aria-invalid", "true");
    fileInput.setAttribute("aria-describedby", "cart-error");
    fileInput.focus();
    return;
  }
  fileInput.removeAttribute("aria-invalid");
  fileInput.removeAttribute("aria-describedby");

  const sendBtn = document.getElementById("send-quote");
  const originalLabel = sendBtn.innerHTML;
  sendBtn.disabled = true;
  sendBtn.innerHTML = "<span>Enviando…</span>";

  // El comprobante se manda junto con el pedido, en una sola petición (las
  // fotos pesadas se achican antes): sin comprobante no se crea el pedido.
  let proof;
  try {
    const listos = await Promise.all(files.map(achicarComprobante));
    if (listos.reduce((t, f) => t + f.size, 0) > MAX_PROOF_FILE_MB * 1024 * 1024) throw new Error("pesado");
    proof = await Promise.all(listos.map(async (f) => ({ filename: f.name, contentType: f.type, dataBase64: await fileToBase64(f) })));
  } catch (err) {
    sendBtn.disabled = false;
    sendBtn.innerHTML = originalLabel;
    showCartError("cart-error", err && err.message === "pesado" ? "Tu comprobante pesa demasiado. Súbelo como captura de pantalla o foto." : "No pudimos leer tu comprobante. Elige la imagen o el PDF otra vez.");
    return;
  }

  const direccionUsada = direccionDelCarrito();
  const { orderId, error } = await recordTransferOrder(proof);

  if (!orderId) {
    sendBtn.disabled = false;
    sendBtn.innerHTML = originalLabel;
    showCartError("cart-error", error || ORDER_FAILED_MESSAGE);
    return;
  }

  // El pedido ya existe: el carrito se vacía ya, no al terminar la subida,
  // para que una recarga durante la subida no registre el mismo pedido otra vez.
  cart = {};
  saveCart();
  renderCart();

  const proofFailed = false; // el comprobante ya se guardó junto con el pedido

  sendBtn.disabled = false;
  sendBtn.innerHTML = originalLabel;

  if (!entregaPersonalActiva()) guardarDireccionUsada(direccionUsada);
  document.getElementById("quote-form").reset();
  cartCoupon = null;
  updatePayMethodUI();
  // No se cierra el carrito aquí -- se queda abierto mostrando el panel
  // de "pedido enviado" (ver showQuoteSuccess).
  showQuoteSuccess(orderId, proofFailed);
}

const ORDER_IDEM_STORAGE_KEY = "alpacca_order_idem";

/* Clave de idempotencia para el intento de pedido actual. Se reutiliza si el
   carrito y los datos no cambiaron (así un reenvío tras una recarga devuelve
   el mismo pedido), y se genera una nueva si cambiaron. */
function orderIdempotencyKey(fingerprint) {
  try {
    const saved = JSON.parse(localStorage.getItem(ORDER_IDEM_STORAGE_KEY) || "null");
    if (saved && saved.fp === fingerprint && saved.key) return saved.key;
    const key = crypto.randomUUID ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(ORDER_IDEM_STORAGE_KEY, JSON.stringify({ key, fp: fingerprint }));
    return key;
  } catch (storageErr) {
    return crypto.randomUUID ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`;
  }
}

function clearOrderIdempotencyKey() {
  try {
    localStorage.removeItem(ORDER_IDEM_STORAGE_KEY);
  } catch (storageErr) {
    // Sin almacenamiento no hay nada que limpiar.
  }
}

/* Registra el pedido para que aparezca en /admin.html y, cuando
   confirmes el pago recibido, se descuenten las piezas vendidas del
   stock. Devuelve el orderId (o null si algo falló). */
function recordTransferOrder(proof) {
  try {
    const c = getCustomerFields();
    const items = cartItemsForOrder();
    const subtotal = cartTotal();
    const weight = cartWeight();
    const shipping = cartShippingEstimate(c.cp);
    const shippingMXN = shipping ? shipping.totalMXN : 0;

    const extrasMarcados = cartExtrasParaEnviar();
    const fingerprint = JSON.stringify({ source: "transferencia", c, items, subtotal, shippingMXN, weight, extras: extrasMarcados || null });
    return fetch("/.netlify/functions/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getCustomerToken()}` },
      body: JSON.stringify({
        source: "transferencia",
        idempotencyKey: orderIdempotencyKey(fingerprint),
        // Los comprobantes (hasta 3) viajan con el pedido: sin ellos no se registra.
        proofs: proof,
        customer: c,
        items,
        subtotal,
        shippingMXN,
        // En transferencia no hay comisión de tarjeta -- el precio ya
        // cobrado es el mismo que el base.
        subtotalBase: subtotal,
        shippingMXNBase: shippingMXN,
        grandTotal: subtotal - couponDiscount(subtotal) + shippingMXN + cartExtrasMXN().totalBase,
        coupon: cartCouponParaEnviar(subtotal),
        // Casillas de embalaje extra / seguro adicional (ya van en grandTotal).
        extras: extrasMarcados,
        // Desglose de envío y peso, para que /admin.html pueda mostrarlos
        // sin tener que volver a adivinar el peso de cada producto.
        shippingKoreaMXN: shipping ? shipping.coreaMXN : 0,
        shippingNacionalMXN: shipping ? shipping.nacionalMXN : 0,
        weightKg: weight,
      }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.orderId) throw new Error(data.error || "");
        clearOrderIdempotencyKey();
        return { orderId: data.orderId };
      })
      .catch((err) => {
        console.warn("No se pudo registrar el pedido:", err);
        // Se conserva el motivo que da el servidor (ej. "El teléfono debe
        // tener 10 dígitos.") para que la clienta sepa qué corregir.
        return { error: friendlyError(err, ORDER_FAILED_MESSAGE) };
      });
  } catch (err) {
    console.warn("No se pudo registrar el pedido:", err);
    return Promise.resolve({ error: ORDER_FAILED_MESSAGE });
  }
}

const ORDER_FAILED_MESSAGE =
  "No pudimos registrar tu pedido. Intenta de nuevo en un momento; si sigue fallando, escríbenos por WhatsApp. Tu carrito sigue guardado.";

/* Muestra, dentro del mismo carrito, el panel de "pedido enviado" con el
   folio y los datos de depósito/transferencia. El comprobante ya se subió
   como parte del mismo envío (ver sendQuote) -- si por alguna razón esa
   subida falló, aquí se muestra un bloque para reintentarla, para no
   dejar el pedido sin comprobante. */
function showQuoteSuccess(orderId, proofFailed) {
  document.getElementById("quote-form").classList.add("hidden");
  updateCartSteps();
  const panel = document.getElementById("quote-success-panel");
  panel.classList.remove("hidden");
  document.getElementById("success-order-id").textContent = orderId.slice(0, 8).toUpperCase();

  const retryBlock = document.getElementById("proof-retry-block");
  retryBlock.classList.toggle("hidden", !proofFailed);
  if (proofFailed) {
    const retryInput = document.getElementById("proof-retry-file-input");
    retryInput.value = "";
    const retryStatus = document.getElementById("proof-retry-status");
    retryStatus.textContent = "";
    retryStatus.className = "text-xs text-ink/75 mt-1";

    const retryBtn = document.getElementById("proof-retry-btn");
    retryBtn.disabled = false;
    retryBtn.innerHTML = "<span>📤 Reintentar subir comprobante</span>";
    retryBtn.onclick = () => {
      const file = retryInput.files && retryInput.files[0];
      const showError = (msg) => {
        retryStatus.textContent = msg;
        retryStatus.className = "text-xs text-rose-ink mt-1";
      };
      if (!file) {
        showError("Selecciona una imagen o PDF primero.");
        return;
      }
      const proofError = validateProofFile(file);
      if (proofError) {
        showError(proofError);
        return;
      }
      retryBtn.disabled = true;
      retryBtn.innerHTML = "<span>Subiendo…</span>";
      uploadProofFile(orderId, file)
        .then(() => {
          retryStatus.textContent = "✅ ¡Comprobante recibido! Gracias, te confirmaremos tu pedido pronto.";
          retryStatus.className = "text-xs text-ink/75 mt-1";
          retryBtn.innerHTML = "<span>✅ Comprobante enviado</span>";
        })
        .catch((err) => {
          showError(friendlyError(err, "No pudimos subir tu comprobante. Intenta de nuevo en un momento."));
          retryBtn.disabled = false;
          retryBtn.innerHTML = "<span>📤 Reintentar subir comprobante</span>";
        });
    };
  }
}

const MAX_PROOF_FILE_MB = 4; // en total, entre todos los comprobantes de un envío
const MAX_PROOF_FILES = 3;

/* Valida tipo y tamaño del comprobante antes de mandarlo -- regresa un
   mensaje de error, o null si el archivo está bien. */
function validateProofFile(file) {
  const isAllowedType = file.type.startsWith("image/") || file.type === "application/pdf";
  if (!isAllowedType) return "Solo se aceptan imágenes o archivos PDF.";
  // Las fotos se achican solas antes de subirlas; los PDF no.
  const limite = file.type === "application/pdf" ? MAX_PROOF_FILE_MB : 30;
  if (file.size > limite * 1024 * 1024) {
    return `El archivo pesa más de ${limite}MB. Usa uno más ligero.`;
  }
  return null;
}

/* Sube el comprobante de pago (imagen o PDF) de un pedido ya registrado.
   Regresa una Promise que se rechaza con un Error si algo falla, para
   que quien la llame decida cómo avisarle al cliente. */
/* Las capturas de iPhone pesan varios MB y no caben en una sola petición:
   las fotos se achican (JPG, lado mayor 1600 px); los PDF van tal cual. */
async function achicarComprobante(file) {
  if (!/^image\//.test(file.type) || file.size < 300 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k);
    canvas.height = Math.round(bmp.height * k);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch (err) {
    return file;
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });
}

async function uploadProofFile(orderId, fileOrFiles) {
  const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
  const proofs = await Promise.all(files.map(async (f) => ({ filename: f.name, contentType: f.type, dataBase64: await fileToBase64(f) })));
  const res = await fetch("/.netlify/functions/upload-payment-proof", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getCustomerToken()}` },
    body: JSON.stringify({ orderId, proofs }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "No se pudo subir el comprobante.");
}

function closeQuoteSuccess() {
  closeCart();
}

function cartItemsForOrder({ useTarjetaPrice = false } = {}) {
  return Object.values(cart).map((it) => ({
    // "stockSku" es el SKU real de la hoja de Stock (sin el sufijo
    // "__stock" que se usa solo como id de la tarjeta en el sitio); hace
    // falta para que el descuento de piezas vendidas afecte la fila
    // correcta de tu Google Sheet.
    sku: it.product.stockSku || it.product.id,
    nombre: it.product.presentacion ? `${it.product.nombre} (${it.product.presentacion})` : it.product.nombre,
    marca: it.product.marca || "",
    qty: it.qty,
    precio: useTarjetaPrice ? (it.product.precioTarjeta ?? it.product.precio) : it.product.precio,
    // Precio de transferencia (sin comisión de tarjeta), siempre, para que
    // /admin.html pueda mostrar cuánto de "precio" es comisión cuando se
    // pagó con Mercado Pago (ver create-order.js).
    precioBase: it.product.precio,
    enStock: !!it.product.enStock,
  }));
}

/* ======================================================================
   Pago con Mercado Pago
   ====================================================================== */
async function payWithMercadoPago() {
  if (!Object.keys(cart).length) return;
  clearCartError("cart-error");
  // El formulario está oculto sin sesión (ver updateCartLoginGate), esto
  // es nomás por si acaso -- nunca debería llegar hasta aquí sin token.
  if (!getCustomerToken()) {
    showCartError("cart-error", "Inicia sesión para continuar tu compra.");
    return;
  }

  // El comprobante de transferencia (obligatorio con "required" en el
  // HTML) vive en este mismo formulario, pero no aplica a Mercado Pago
  // -- se ignora nada más para esta validación.
  const form = document.getElementById("quote-form");
  const proofInput = document.getElementById("proof-file-input");
  const wasProofRequired = proofInput.required;
  proofInput.required = false;
  const formIsValid = form.reportValidity();
  proofInput.required = wasProofRequired;
  if (!formIsValid) return;

  const c = getCustomerFields();

  const hasNonStockItems = Object.values(cart).some((it) => !it.product.enStock);
  if (hasNonStockItems && cartTotalNonStock() < minOrderMXN()) {
    showCartError("cart-error", `Tu pedido todavía no llega al mínimo de ${formatPrice(minOrderMXN())} en productos de Corea.`);
    return;
  }

  const payBtn = document.getElementById("pay-mercadopago");
  const originalLabel = payBtn.innerHTML;
  payBtn.disabled = true;
  payBtn.innerHTML = "<span>Redirigiendo…</span>";

  try {
    const weight = cartWeight();
    const shipping = cartShippingEstimate(c.cp);
    const shippingMXN = shipping ? shipping.totalMXNTarjeta : 0;
    const subtotal = cartTotalTarjeta();
    // Precios/envío sin la comisión de tarjeta, solo para que
    // /admin.html pueda mostrar cuánto de lo cobrado es comisión (ver
    // create-order.js).
    const shippingMXNBase = shipping ? shipping.totalMXN : 0;
    const subtotalBase = cartTotal();

    const extrasMarcados = cartExtrasParaEnviar();
    const mpFingerprint = JSON.stringify({ source: "mercadopago", c, items: cartItemsForOrder({ useTarjetaPrice: true }), subtotal, shippingMXN, weight, extras: extrasMarcados || null });
    const res = await fetch("/.netlify/functions/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getCustomerToken()}` },
      body: JSON.stringify({
        source: "mercadopago",
        idempotencyKey: orderIdempotencyKey(mpFingerprint),
        customer: c,
        items: cartItemsForOrder({ useTarjetaPrice: true }),
        subtotal,
        shippingMXN,
        subtotalBase,
        shippingMXNBase,
        grandTotal: subtotal - couponDiscount(subtotal) + shippingMXN + cartExtrasMXN().totalCard,
        coupon: cartCouponParaEnviar(subtotal),
        // Casillas de embalaje extra / seguro adicional (ya van en grandTotal).
        extras: extrasMarcados,
        // Desglose de envío a precio de transferencia (igual que
        // shippingMXNBase), para que /admin.html pueda mostrarlo tal cual
        // siempre cobra Mae internamente, y también a precio de tarjeta
        // (lo que realmente se cobró aquí), para que el correo a la
        // clienta pueda desglosarlo renglón por renglón con el precio que
        // de verdad pagó. Más el peso, para que /admin.html lo muestre.
        shippingKoreaMXN: shipping ? shipping.coreaMXN : 0,
        shippingNacionalMXN: shipping ? shipping.nacionalMXN : 0,
        shippingKoreaMXNTarjeta: shipping ? shipping.coreaMXNTarjeta : 0,
        shippingNacionalMXNTarjeta: shipping ? shipping.nacionalMXNTarjeta : 0,
        weightKg: weight,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.redirectUrl) {
      throw new Error(data.error || "");
    }
    clearOrderIdempotencyKey();

    // El pedido ya existe en el servidor. Se vacía el carrito para que
    // volver atrás o recargar no permita pagar dos veces; una copia queda
    // guardada por si el pago no se completa (ver handleMercadoPagoReturn).
    try {
      localStorage.setItem(MP_CART_BACKUP_KEY, JSON.stringify(cart));
    } catch (storageErr) {
      // Sin almacenamiento, se pierde solo la copia de respaldo.
    }
    cart = {};
    saveCart();
    renderCart();
    if (!c.entregaPersonal) await Promise.race([guardarDireccionUsada(direccionDelCarrito()), new Promise((r) => setTimeout(r, 1500))]);
    window.location.href = data.redirectUrl;
  } catch (err) {
    console.error(err);
    showCartError(
      "cart-error",
      friendlyError(err, "No pudimos abrir Mercado Pago. Intenta de nuevo en un momento o paga por transferencia (con descuento).")
    );
    payBtn.disabled = false;
    payBtn.innerHTML = originalLabel;
  }
}

/* ======================================================================
   Helpers de escape (evitar inyección de HTML desde el CSV)
   ====================================================================== */
function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function escapeAttr(str) {
  return escapeHtml(str);
}

/* Nombres largos se ven bien en pantallas anchas pero se cortan con "..."
   en tarjetas angostas de celular (2 columnas). En vez de truncar, se
   reduce el tamaño de letra (y se permite una línea más en los muy
   largos) para que el nombre completo quepa. */
/* Nombre del producto: siempre 14 px. Antes los nombres largos bajaban
   a 11-12 px, justo cuando traen el dato que importa (tono, tipo, "6
   Types (Aqua Fit)"). Se recortan a 3 líneas; el nombre completo queda
   en el atributo title. */
function productNameSizeClass() {
  return "text-sm line-clamp-3";
}

/* ======================================================================
   Inicialización
   ====================================================================== */
/* Construye el link de WhatsApp con un mensaje dado, o null si todavía
   falta configurar CONFIG.WHATSAPP_NUMBER. Se usa en todos los botones
   "Hablar con Mae" del sitio (flotante, footer, hero, sección de
   confianza) para que ninguno quede con un link roto o desactualizado. */
function whatsappHref(message) {
  const numberIsPlaceholder = !CONFIG.WHATSAPP_NUMBER || CONFIG.WHATSAPP_NUMBER.includes("XXXX");
  if (numberIsPlaceholder) return null;
  return `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

function initWhatsAppFloat() {
  const buttons = [
    document.getElementById("whatsapp-float"),
    document.getElementById("footer-contact-link"),
    document.getElementById("why-alpacca-whatsapp"),
  ].filter(Boolean);

  const href = whatsappHref(`Hola ${CONFIG.BUSINESS_NAME}! Tengo una pregunta.`);

  if (!href) {
    buttons.forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        setStatus("Falta configurar CONFIG.WHATSAPP_NUMBER en app.js con tu número real.");
      })
    );
    return;
  }

  buttons.forEach((btn) => {
    btn.href = href;
    btn.target = "_blank";
    btn.rel = "noopener";
  });

  // En celular se esconde en cuanto bajas, para no tapar el "+" de las
  // tarjetas, y vuelve si subes un buen tramo o llegas arriba.
  const float = document.getElementById("whatsapp-float");
  if (float) {
    let lastY = window.scrollY;
    let subio = 0;
    window.addEventListener("scroll", () => {
      const y = window.scrollY;
      subio = y < lastY ? subio + (lastY - y) : 0;
      if (y < 40 || subio > 240 || window.innerWidth >= 640) float.classList.remove("wa-away");
      else if (y > lastY + 2) float.classList.add("wa-away");
      lastY = y;
    }, { passive: true });
  }
}

/* ======================================================================
   Mi cuenta (login / registro / mis pedidos)
   ====================================================================== */
const CUSTOMER_TOKEN_KEY = "alpacca_customer_token";

function getCustomerToken() {
  return localStorage.getItem(CUSTOMER_TOKEN_KEY);
}
function setCustomerToken(token) {
  localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
  misDirecciones = null;
  if (typeof swmOnAuthChange === "function") swmOnAuthChange();
  if (typeof preventaOnAuthChange === "function") preventaOnAuthChange();
  // Si inició sesión con el carrito abierto, que aparezca "Juntarlo con lo
  // que ya tengo pendiente" sin recargar.
  pendientesCarga = null;
  cargarPendientesEnvio();
}
function clearCustomerToken() {
  localStorage.removeItem(CUSTOMER_TOKEN_KEY);
  misDirecciones = null;
  if (typeof swmOnAuthChange === "function") swmOnAuthChange();
  if (typeof preventaOnAuthChange === "function") preventaOnAuthChange();
}

/* ---------- Mis direcciones ----------
   Se guardan en la cuenta (customer-addresses) para no volver a
   escribirlas en el carrito ni en "Pedir mi envío" de la dirección
   americana. Campos: alias, nombre, telefono, calle, colonia, ciudad,
   estado, cp, referencias; una es la principal. */
let misDirecciones = null; // null = todavía no se cargan
let misDireccionesCarga = null;
const MAX_DIRECCIONES = 8;

function loadMisDirecciones(force = false) {
  if (!getCustomerToken()) return Promise.resolve([]);
  if (misDirecciones && !force) return Promise.resolve(misDirecciones);
  if (!misDireccionesCarga) {
    misDireccionesCarga = fetch("/.netlify/functions/customer-addresses", { headers: { Authorization: `Bearer ${getCustomerToken()}` }, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : {}))
      .then((d) => { misDirecciones = d.direcciones || []; return misDirecciones; })
      .catch(() => misDirecciones || [])
      .finally(() => { misDireccionesCarga = null; });
  }
  return misDireccionesCarga;
}

async function direccionesPost(body) {
  const res = await fetch("/.netlify/functions/customer-addresses", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getCustomerToken()}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "No se pudo guardar la dirección.");
  misDirecciones = data.direcciones || [];
  return misDirecciones;
}

// Se guarda sola al pedir; si ya existe (misma calle y CP) solo se actualiza.
function guardarDireccionUsada(d) {
  if (!getCustomerToken() || !d || !d.nombre || !d.calle || !d.ciudad || !/^\d{5}$/.test(d.cp || "")) return Promise.resolve();
  return direccionesPost({ accion: "guardar", direccion: d }).catch(() => {});
}

const direccionPrincipal = () => (misDirecciones || []).find((d) => d.principal) || (misDirecciones || [])[0] || null;
const direccionLinea = (d) => [d.calle, d.colonia, d.ciudad, d.estado, d.cp && `CP ${d.cp}`].filter(Boolean).join(", ");
const textoSimple = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/* Carrito: la dirección escrita en el formulario, y llenarlo con una guardada. */
function direccionDelCarrito() {
  const c = getCustomerFields();
  return { nombre: c.name, telefono: c.phone, calle: c.street, colonia: c.colonia, ciudad: c.municipio, estado: c.estado, cp: c.cp, referencias: c.referencias };
}

function usarDireccionEnCarrito(d) {
  const set = (id, v) => {
    const el = document.getElementById(id);
    if (!el || !v) return;
    if (el.tagName === "SELECT") {
      const opt = [...el.options].find((o) => o.value && textoSimple(o.value) === textoSimple(v));
      if (!opt) return;
      el.value = opt.value;
    } else el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  [["customer-name", d.nombre], ["customer-phone", d.telefono], ["customer-street", d.calle], ["customer-colonia", d.colonia],
    ["customer-municipio", d.ciudad], ["customer-estado", d.estado], ["customer-cp", d.cp], ["customer-referencias", d.referencias]].forEach(([id, v]) => set(id, v));
  renderCartDirecciones();
}

function renderCartDirecciones() {
  const box = document.getElementById("cart-saved-addr");
  if (!box) return;
  const list = getCustomerToken() ? misDirecciones || [] : [];
  box.classList.toggle("hidden", !list.length);
  if (!list.length) { box.innerHTML = ""; return; }
  const actual = direccionDelCarrito();
  box.innerHTML = `<p class="text-xs text-ink/70 mb-1.5">Usar una dirección guardada:</p>
    <div class="flex flex-wrap gap-1.5">${list.map((d) => {
      const on = textoSimple(d.calle) === textoSimple(actual.calle) && d.cp === actual.cp;
      return `<button type="button" data-cart-dir="${escapeAttr(d.id)}" aria-pressed="${on}" class="rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? "border-rose-deep bg-blush/40 text-rose-ink" : "border-ink/20 bg-white text-ink/80"}">📍 ${escapeHtml(d.alias || d.calle)}</button>`;
    }).join("")}</div>`;
}

// Al abrir el carrito con sesión: si la dirección está vacía, pone la principal.
function prepararCarritoDirecciones() {
  if (!getCustomerToken()) { renderCartDirecciones(); return; }
  loadMisDirecciones().then(() => {
    const p = direccionPrincipal();
    if (p && !document.getElementById("customer-street").value.trim()) usarDireccionEnCarrito(p);
    else renderCartDirecciones();
    if (!p) ponerDatosDeCuenta();
  });
}

/* Sin dirección guardada, al menos no tiene que volver a escribir su nombre
   ni su teléfono: salen de su cuenta (una sola vez por visita). */
let datosDeCuentaPedidos = false;
async function ponerDatosDeCuenta() {
  if (!myAccountCache.name && !datosDeCuentaPedidos) {
    datosDeCuentaPedidos = true;
    try {
      const res = await fetch("/.netlify/functions/customer-orders", { headers: { Authorization: `Bearer ${getCustomerToken()}` } });
      if (!res.ok) return;
      const d = await res.json();
      myAccountCache = { name: d.name || "", phone: d.phone || "", phoneCountry: d.phoneCountry || "", email: d.email || "" };
      const pais = document.getElementById("customer-phone-country");
      if (d.phoneCountry === "US" && pais && !document.getElementById("customer-phone").value) pais.value = "US";
    } catch (err) { return; }
  }
  if (getCustomerToken()) updateCartLoginGate();
}

/* Mi cuenta → Mis direcciones: ver, agregar, editar, borrar y elegir la principal. */
function openMisDirecciones() {
  showAccountView("addresses");
  document.getElementById("addr-form-box").innerHTML = "";
  document.getElementById("addr-list").innerHTML = '<p class="text-sm text-ink/70">Cargando…</p>';
  loadMisDirecciones(true).then(renderMisDirecciones);
}

function renderMisDirecciones() {
  const list = misDirecciones || [];
  const btn = (attr, txt, cls = "text-ink/70") => `<button type="button" ${attr} class="text-xs font-semibold underline ${cls}">${txt}</button>`;
  document.getElementById("addr-list").innerHTML = (list.length ? list.map((d) => `<div class="rounded-2xl border ${d.principal ? "border-rose-deep/40 bg-blush/15" : "border-ink/10 bg-white"} p-3 text-sm">
      <div class="flex items-center justify-between gap-2"><b>📍 ${escapeHtml(d.alias || "Mi dirección")}</b>${d.principal ? '<span class="rounded-full bg-rose-deep px-2 py-0.5 text-[10px] font-bold text-cream">PRINCIPAL</span>' : ""}</div>
      <p class="mt-1">${escapeHtml(d.nombre)}</p><p class="text-ink/75">${escapeHtml(direccionLinea(d))}</p>${d.telefono ? `<p class="text-xs text-ink/60">Tel. ${escapeHtml(d.telefono)}</p>` : ""}
      <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1">${btn(`data-addr-edit="${escapeAttr(d.id)}"`, "Editar", "text-rose-ink")}${d.principal ? "" : btn(`data-addr-principal="${escapeAttr(d.id)}"`, "Usar como principal")}${btn(`data-addr-del="${escapeAttr(d.id)}"`, "Borrar", "text-red-700")}</div>
    </div>`).join("") : '<p class="rounded-2xl bg-pill px-4 py-5 text-center text-sm text-ink/70">Todavía no tienes direcciones guardadas. Agrega una y ya no tendrás que escribirla al pedir.</p>')
    + (list.length < MAX_DIRECCIONES ? '<button type="button" data-addr-new class="w-full rounded-full border-2 border-dashed border-rose-deep/40 py-2.5 text-sm font-semibold text-rose-ink hover:bg-blush/20">+ Agregar dirección</button>' : "");
}

function renderDireccionForm(d = {}) {
  const v = (k) => escapeAttr(d[k] || "");
  const inp = (k, label, attrs = "") => `<label class="block text-xs font-semibold text-ink/75">${label}<input data-af="${k}" value="${v(k)}" ${attrs} class="mt-1 w-full rounded-lg border border-ink/20 bg-white/70 px-3 py-2 text-base sm:text-sm font-normal focus:outline-none focus:ring-2 focus:ring-lilac" /></label>`;
  const estados = [...document.getElementById("customer-estado").options].filter((o) => o.value).map((o) => `<option${textoSimple(o.value) === textoSimple(d.estado) ? " selected" : ""}>${escapeHtml(o.value)}</option>`).join("");
  const box = document.getElementById("addr-form-box");
  box.innerHTML = `<form data-addr-form="${escapeAttr(d.id || "")}" class="space-y-3 rounded-2xl border border-ink/10 bg-white p-4" novalidate>
      <b class="block text-sm">${d.id ? "Editar dirección" : "Nueva dirección"}</b>
      ${inp("alias", "Nombre para reconocerla (opcional)", 'maxlength="30" placeholder="Casa, Trabajo, Mamá…"')}
      ${inp("nombre", "Quién recibe *", 'maxlength="100" autocomplete="name"')}
      ${inp("telefono", "Teléfono *", 'maxlength="20" inputmode="tel" autocomplete="tel"')}
      ${inp("calle", "Calle y número *", 'maxlength="150" autocomplete="address-line1"')}
      ${inp("colonia", "Colonia *", 'maxlength="100" autocomplete="address-line2"')}
      <div class="grid grid-cols-2 gap-3">${inp("ciudad", "Municipio o ciudad *", 'maxlength="80" autocomplete="address-level2"')}${inp("cp", "Código postal *", 'maxlength="5" inputmode="numeric" autocomplete="postal-code"')}</div>
      <label class="block text-xs font-semibold text-ink/75">Estado *<select data-af="estado" class="mt-1 w-full rounded-lg border border-ink/20 bg-white/70 px-3 py-2 text-base sm:text-sm font-normal"><option value=""${d.estado ? "" : " selected"} disabled>Selecciona tu estado</option>${estados}</select></label>
      ${inp("referencias", "Referencias (opcional)", 'maxlength="200" placeholder="Entre calles, color de fachada…"')}
      ${d.principal ? "" : '<label class="flex items-center gap-2 text-sm"><input type="checkbox" data-af="principal" class="accent-[#cc3f77]" /> Usarla como mi dirección principal</label>'}
      <p data-addr-err role="alert" class="hidden text-xs text-rose-ink"></p>
      <div class="flex gap-2"><button type="submit" class="rounded-full bg-rose-deep px-5 py-2.5 text-sm font-semibold text-cream hover:bg-rose-ink disabled:opacity-50">Guardar dirección</button>
        <button type="button" data-addr-cancel class="rounded-full px-4 py-2.5 text-sm font-semibold text-ink/70">Cancelar</button></div>
    </form>`;
  box.querySelector('[data-af="nombre"]').focus();
}

function initMisDirecciones() {
  document.getElementById("cart-saved-addr").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cart-dir]");
    const d = b && (misDirecciones || []).find((x) => x.id === b.dataset.cartDir);
    if (d) usarDireccionEnCarrito(d);
  });
  const view = document.getElementById("account-view-addresses");
  view.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-addr-back]")) { showAccountView("orders"); renderAccountProfile(); return; }
    if (t.closest("[data-addr-new]")) { renderDireccionForm({ principal: !(misDirecciones || []).length }); return; }
    if (t.closest("[data-addr-cancel]")) { document.getElementById("addr-form-box").innerHTML = ""; return; }
    const edit = t.closest("[data-addr-edit]");
    if (edit) { renderDireccionForm((misDirecciones || []).find((d) => d.id === edit.dataset.addrEdit) || {}); return; }
    const pri = t.closest("[data-addr-principal]");
    if (pri) { direccionesPost({ accion: "principal", id: pri.dataset.addrPrincipal }).then(renderMisDirecciones, (err) => alert(err.message)); return; }
    const del = t.closest("[data-addr-del]");
    if (del && confirm("¿Borrar esta dirección? Esto no se puede deshacer.")) direccionesPost({ accion: "borrar", id: del.dataset.addrDel }).then(renderMisDirecciones, (err) => alert(err.message));
  });
  view.addEventListener("submit", async (e) => {
    const form = e.target.closest("[data-addr-form]");
    if (!form) return;
    e.preventDefault();
    const err = form.querySelector("[data-addr-err]");
    const d = { id: form.dataset.addrForm || undefined };
    form.querySelectorAll("[data-af]").forEach((el) => { d[el.dataset.af] = el.type === "checkbox" ? el.checked : el.value.trim(); });
    if (!d.nombre || !d.telefono || !d.calle || !d.colonia || !d.ciudad || !d.estado || !/^\d{5}$/.test(d.cp)) {
      err.textContent = "Completa todos los datos marcados con * (el código postal lleva 5 números).";
      err.classList.remove("hidden");
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      await direccionesPost({ accion: "guardar", direccion: d });
      document.getElementById("addr-form-box").innerHTML = "";
      renderMisDirecciones();
    } catch (ex) {
      err.textContent = ex.message;
      err.classList.remove("hidden");
      btn.disabled = false;
    }
  });
}

function openAccountPanel() {
  document.getElementById("account-drawer").classList.remove("translate-x-full");
  const overlay = document.getElementById("account-overlay");
  overlay.classList.remove("opacity-0", "pointer-events-none");
}

function closeAccountPanel() {
  document.getElementById("account-drawer").classList.add("translate-x-full");
  const overlay = document.getElementById("account-overlay");
  overlay.classList.add("opacity-0", "pointer-events-none");
}

const ACCOUNT_VIEWS = ["login", "signup", "forgot", "reset", "orders", "settings", "addresses"];
function showAccountView(view) {
  ACCOUNT_VIEWS.forEach((v) => {
    document.getElementById(`account-view-${v}`).classList.toggle("hidden", v !== view);
  });
  const welcome = document.getElementById("account-welcome");
  if (welcome) {
    welcome.classList.toggle("hidden", view !== "login" && view !== "signup");
    welcome.querySelectorAll("[data-acct-tab]").forEach((t) => {
      const on = t.dataset.acctTab === view;
      t.setAttribute("aria-selected", String(on));
      t.classList.toggle("bg-white", on);
      t.classList.toggle("shadow-sm", on);
      t.classList.toggle("text-ink", on);
      t.classList.toggle("text-ink/60", !on);
    });
  }
  const heading = document.querySelector(`#account-view-${view} h2, #account-view-${view} h3`);
  // Solo si el encabezado está visible (el panel está abierto): si no, el
  // foco se movería a algo oculto.
  if (heading && heading.offsetParent !== null) {
    heading.setAttribute("tabindex", "-1");
    heading.focus();
  }
}

/* Al abrir el panel: si hay sesión, muestra "Mis pedidos" (y los carga);
   si no, la pantalla de inicio de sesión. */
function openAccountPanelDefault() {
  openAccountPanel();
  if (getCustomerToken()) {
    showAccountView("orders");
    loadMyOrders();
  } else {
    showAccountView("login");
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const errorEl = document.getElementById("login-error");
  const btn = document.getElementById("login-submit");
  errorEl.classList.add("hidden");
  btn.disabled = true;
  try {
    const res = await fetch("/.netlify/functions/customer-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo iniciar sesión.");
    setCustomerToken(data.token);
    document.getElementById("login-form").reset();
    showAccountView("orders");
    await loadMyOrders();
    resumeCheckoutIfPending();
  } catch (err) {
    errorEl.textContent = friendlyError(err, "No pudimos iniciar tu sesión. Intenta de nuevo en un momento.");
    errorEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
  }
}

async function handleSignupSubmit(e) {
  e.preventDefault();
  const name = document.getElementById("signup-name").value.trim();
  const email = document.getElementById("signup-email").value.trim();
  const phone = document.getElementById("signup-phone").value.trim();
  const password = document.getElementById("signup-password").value;
  const errorEl = document.getElementById("signup-error");
  const btn = document.getElementById("signup-submit");
  errorEl.classList.add("hidden");
  btn.disabled = true;
  try {
    const res = await fetch("/.netlify/functions/customer-signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, password, phoneCountry: (document.getElementById("signup-phone-country") || {}).value === "US" ? "US" : "" }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo crear tu cuenta.");
    setCustomerToken(data.token);
    document.getElementById("signup-form").reset();
    showAccountView("orders");
    await loadMyOrders();
    resumeCheckoutIfPending();
  } catch (err) {
    errorEl.textContent = friendlyError(err, "No pudimos crear tu cuenta. Intenta de nuevo en un momento.");
    errorEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
  }
}

async function handleForgotSubmit(e) {
  e.preventDefault();
  const email = document.getElementById("forgot-email").value.trim();
  const btn = document.getElementById("forgot-submit");
  const successEl = document.getElementById("forgot-success");
  btn.disabled = true;
  try {
    await fetch("/.netlify/functions/customer-forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
  } catch (err) {
    // Aunque falle la conexión, se muestra el mismo mensaje -- ver nota
    // en customer-forgot-password.js sobre no revelar qué correos existen.
  } finally {
    document.getElementById("forgot-form").reset();
    successEl.classList.remove("hidden");
    announce(successEl.textContent);
    btn.disabled = false;
  }
}

async function handleResetSubmit(e) {
  e.preventDefault();
  const params = new URLSearchParams(window.location.search);
  const email = params.get("email") || "";
  const token = params.get("reset") || "";
  const newPassword = document.getElementById("reset-password").value;
  const errorEl = document.getElementById("reset-error");
  const btn = document.getElementById("reset-submit");
  errorEl.classList.add("hidden");
  btn.disabled = true;
  try {
    const res = await fetch("/.netlify/functions/customer-reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, token, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo cambiar tu contraseña.");
    document.getElementById("reset-form").reset();
    // Limpia el link de la URL para que no se pueda reusar por accidente.
    window.history.replaceState({}, "", window.location.pathname);
    showAccountView("login");
    // Se avisa dentro del panel de Mi cuenta (el aviso de la página
    // quedaba detrás del panel abierto).
    const notice = document.getElementById("login-notice");
    notice.textContent = "✅ Tu contraseña se cambió. Ya puedes iniciar sesión.";
    notice.classList.remove("hidden");
  } catch (err) {
    errorEl.textContent = friendlyError(err, "No pudimos cambiar tu contraseña. Intenta de nuevo en un momento.");
    errorEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
  }
}

function logoutCustomer() {
  clearCustomerToken();
  showAccountView("login");
}

const ORDER_STATUS_LABELS = {
  pending: "⏳ Pendiente",
  paid: "✅ Pagado",
  cancelled: "✕ Cancelado",
  failed: "⚠️ No se pudo procesar",
};

const ORDER_STATUS_BADGE_CLASSES = {
  pending: "bg-lilac/20 text-ink/75",
  paid: "bg-green-100 text-green-700",
  cancelled: "bg-ink/10 text-ink/75",
  failed: "bg-red-100 text-red-700",
};

/* Mismo número corto que ya se manda por WhatsApp y se ve en el panel
   de éxito al pagar -- así la clienta puede usarlo para preguntar por
   su pedido y Mae lo ubica al toque en /admin.html. */
function orderNumber(o) {
  return (o.id || "").slice(0, 8).toUpperCase();
}

function orderItemsDetailHTML(o) {
  // Solo se puede calificar lo que ya se pagó de verdad -- lo revalida
  // también el servidor en customer-submit-review.js.
  const canReview = o.status === "paid";
  return (o.items || [])
    .map(
      (it) => `
      <li class="flex items-center gap-3 text-sm">
        ${myItemThumbHTML(it, "w-10 h-10")}
        <span class="text-ink/80 flex-1 min-w-0">
          ${escapeHtml(it.nombre)} <span class="text-ink/75">x${it.qty}</span>
          ${
            canReview && it.sku
              ? `<button type="button" data-review="${escapeAttr(it.sku)}" data-review-name="${escapeAttr(it.nombre)}"
                  class="block text-xs text-rose-ink font-semibold hover:underline mt-0.5">⭐ Calificar</button>`
              : ""
          }
        </span>
        <span class="text-ink/75 shrink-0">${formatPrice((it.precio || 0) * it.qty)}</span>
      </li>`
    )
    .join("");
}

function orderAddressHTML(o) {
  const c = o.customer || {};
  if (c.entregaPersonal) return `<p class="text-xs text-ink/75">📍 Entrega personal en Ciudad Juárez${c.name ? ` · ${escapeHtml(c.name)}` : ""}</p>`;
  const parts = [c.street, c.colonia, c.municipio, c.estado, c.cp && `CP ${c.cp}`].filter(Boolean).join(", ");
  if (!parts) return "";
  // Dirección completa para que la clienta revise a dónde va (o fue) su pedido.
  const salio = !!o.trackingNumber;
  return `<div class="text-xs text-ink/75 rounded-xl bg-ink/[0.03] px-3 py-2 mt-1">
    <p class="font-semibold text-ink/85">📍 ${salio ? "Se envió a" : "Se envía a"}:</p>
    <p>${c.name ? `${escapeHtml(c.name)}${c.phone ? ` · Tel. ${escapeHtml(c.phone)}` : ""}<br>` : ""}${escapeHtml(parts)}${c.referencias ? `<br><span class="text-ink/60">Referencias: ${escapeHtml(c.referencias)}</span>` : ""}</p>
    ${salio ? "" : `<p class="mt-1 text-ink/60">¿Algo está mal? Escríbeme por WhatsApp antes de que salga tu pedido.</p>`}
  </div>`;
}

/* No todas las paqueterías tienen una URL de rastreo simple y
   predecible (el campo "Paquetería" es texto libre en /admin.html, y
   puede traer cosas como "enviosperros fedex_express" o el nombre que
   haya escrito Mae a mano). En vez de armar un mapa de URLs por
   paquetería que se puede romper o quedar incompleto, se manda a una
   búsqueda de Google con la guía y la paquetería -- casi siempre lleva
   directo a la página de rastreo correcta, sea cual sea. */
/* Cajas del pedido con su guía y lo que lleva cada una (cuando no cupo todo
   en una sola caja). Si solo salió una parte, viene en "envioParcial". */
function orderCajas(o) {
  if (o.envioParcial && !o.trackingNumber) return (o.envioParcial.cajas || []);
  if ((o.cajasEnvio || []).length) return o.cajasEnvio;
  const arm = o.cajasArmado || [];
  if (!arm.length || !o.trackingNumber) return [];
  const guias = [{ guia: o.trackingNumber, paqueteria: o.carrier }, ...(o.guiasExtra || [])];
  return arm.map((c, i) => ({ ...c, ...(guias[i] || {}) }));
}
const guiaUrl = (paq, guia) => `https://www.google.com/search?q=${encodeURIComponent(`rastrear guía ${paq || ""} ${guia}`.trim())}`;

function orderTrackingUrl(o) {
  if (!o.trackingNumber) {
    const c = o.envioParcial && (o.envioParcial.cajas || []).find((x) => x.guia);
    return c ? guiaUrl(c.paqueteria, c.guia) : null;
  }
  const query = `rastrear guía ${o.carrier || ""} ${o.trackingNumber}`.trim();
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

function orderTrackingDetailHTML(o) {
  const cajas = orderCajas(o);
  if (cajas.length) {
    const parcial = !!(o.envioParcial && !o.trackingNumber);
    return `<div class="rounded-lg bg-lilac/10 px-3 py-2 space-y-2">
      <p class="text-xs font-semibold text-lilac-ink">${parcial ? "📦 Enviado parcialmente: tu pedido va en partes y lo demás sale en otra caja." : `🚚 Tu pedido va en ${cajas.length} cajas:`}</p>
      ${cajas.map((c) => `<div class="text-xs">
        <div class="flex items-center justify-between gap-2"><b>Caja ${escapeHtml(String(c.n || ""))}${c.guia ? ` · ${escapeHtml(c.paqueteria || "")} ${escapeHtml(c.guia)}` : ""}</b>${c.guia && !c.porPagar ? `<a href="${escapeAttr(guiaUrl(c.paqueteria, c.guia))}" target="_blank" rel="noopener" class="font-bold text-lilac-ink shrink-0">Rastrear ›</a>` : c.porPagar ? `<span class="text-ink/60 shrink-0">sale al pagar su envío</span>` : ""}</div>
        ${(c.items || []).length ? `<details class="mt-1"><summary class="cursor-pointer text-ink/70">Qué lleva${c.piezas ? ` (${c.piezas} piezas)` : ""}</summary><p class="mt-1 text-ink/75">${c.items.map((x) => `${x.q} × ${escapeHtml(x.t)}`).join("<br>")}</p></details>` : ""}
      </div>`).join("")}
    </div>`;
  }
  if (conGuiaLista(o)) {
    return `<div class="rounded-lg bg-lilac/10 px-3 py-2">
      <p class="text-xs font-semibold text-lilac-ink">🧾 Tu guía: ${escapeHtml(o.guiaLista.paqueteria || "")} ${escapeHtml(o.guiaLista.guia)}</p>
      <p class="mt-0.5 text-xs text-ink/70">Estamos empacando tu pedido. El rastreo se mueve cuando la paquetería lo recoja.</p>
    </div>`;
  }
  if (!o.trackingNumber) return "";
  const url = orderTrackingUrl(o);
  return `
    <a href="${escapeAttr(url)}" target="_blank" rel="noopener"
      class="flex items-center justify-between gap-2 rounded-lg bg-lilac/10 px-3 py-2 hover:bg-lilac/20 transition">
      <span class="text-xs text-lilac-ink font-semibold">🚚 Guía: ${escapeHtml(o.trackingNumber)}${o.carrier ? " · " + escapeHtml(o.carrier) : ""}</span>
      <span class="text-xs font-bold text-lilac-ink shrink-0">Rastrear ›</span>
    </a>`;
}

function orderWhatsAppButtonHTML(o) {
  const href = whatsappHref(`Hola ${CONFIG.BUSINESS_NAME}! Tengo una duda sobre mi pedido #${orderNumber(o)}.`);
  if (!href) return "";
  return `<a href="${escapeAttr(href)}" target="_blank" rel="noopener"
      class="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/20 text-ink text-xs font-semibold py-2 hover:border-rose hover:text-rose transition">
      💬 Dudas de este pedido
    </a>`;
}

/* ======================================================================
   Mi cuenta: panel de la clienta. Saludo con sus números, el pedido que
   va en camino con su avance, accesos rápidos, lo que más compra (para
   volver a pedirlo), sus favoritos y sus pedidos con fotos.
   ====================================================================== */
/* Etapa del pedido para la clienta. "stage" lo marca Mae en el admin
   (pagado -> pedido_abw -> llego -> enviado -> entregado); la guía y la
   entrega confirmada también la adelantan. */
const MY_STAGE_ORDER = ["pagado", "pedido_abw", "llego", "enviado", "entregado"];

function myOrderStage(o) {
  if (o.status !== "paid") return null;
  let i = Math.max(0, MY_STAGE_ORDER.indexOf(o.stage || "pagado"));
  if (o.trackingNumber) i = Math.max(i, 3);
  if (o.deliveredAt) i = 4;
  return MY_STAGE_ORDER[i];
}

function isStockOnlyOrder(o) {
  return (o.items || []).length > 0 && (o.items || []).every((it) => it.enStock);
}

function myOrderSteps(o) {
  const steps = [
    { key: "pagado", label: "Pagado" },
    { key: "pedido_abw", label: "Pedido a Corea" },
    { key: "llego", label: "Llegó a México" },
    { key: "enviado", label: "En camino" },
    { key: "entregado", label: "Entregado" },
  ];
  return isStockOnlyOrder(o) ? steps.filter((s) => s.key !== "pedido_abw" && s.key !== "llego") : steps;
}

/* Guía hecha por adelantado: ya tiene número, pero su caja no ha salido. */
const conGuiaLista = (o) => !!(o.guiaLista && o.guiaLista.guia && !o.trackingNumber && o.status === "paid" && !["enviado", "entregado"].includes(o.stage));

const MY_STAGE_TEXT = {
  pagado: { title: "¡Pago confirmado!", text: "Ya estamos preparando tu pedido.", emoji: "💗" },
  pedido_abw: { title: "Tu pedido ya se pidió a Corea", text: "En cuanto llegue a México lo preparamos para enviártelo.", emoji: "🇰🇷" },
  llego: { title: "¡Tu pedido ya llegó a México!", text: "Lo estamos empacando para mandártelo.", emoji: "🇲🇽" },
  enviado: { title: "Tu pedido va en camino", text: "Ya tiene guía; puedes rastrearlo.", emoji: "🚚" },
  entregado: { title: "¡Tu pedido llegó!", text: "Esperamos que lo disfrutes.", emoji: "🎁" },
};

function myOrderChip(o) {
  if (o.status === "pending") return { label: "Esperando pago", cls: "bg-[#fff1d8] text-[#8a5a00]" };
  if (o.status === "paid" && o.montoPagado != null && (Number(o.grandTotal) || 0) - Number(o.montoPagado) > 0.5) return { label: "Falta pagar diferencia", cls: "bg-[#fff1d8] text-[#8a5a00]" };
  if (o.status === "cancelled") return { label: "Cancelado", cls: "bg-ink/10 text-ink/70" };
  if (o.status === "failed") return { label: "No se procesó", cls: "bg-red-100 text-red-700" };
  if (conGuiaLista(o)) return { label: "Guía lista", cls: "bg-lilac/20 text-lilac-ink" };
  const st = myOrderStage(o);
  const map = {
    pagado: { label: "Pagado", cls: "bg-green-100 text-green-800" },
    pedido_abw: { label: "Pedido a Corea", cls: "bg-lilac/20 text-lilac-ink" },
    llego: { label: "En México", cls: "bg-lilac/20 text-lilac-ink" },
    enviado: { label: "En camino", cls: "bg-[#e2f0fb] text-[#0b6bc2]" },
    entregado: { label: "Entregado", cls: "bg-green-100 text-green-800" },
  };
  return map[st] || { label: "Pagado", cls: "bg-green-100 text-green-800" };
}

function myItemProduct(it) {
  return it.enStock
    ? products.find((p) => p.stockSku === it.sku && p.enStock) || products.find((p) => p.id === it.sku)
    : products.find((p) => p.id === it.sku);
}

function myItemThumbHTML(it, size = "w-11 h-11") {
  const p = myItemProduct(it);
  const img = (p && p.imagen) || it.imagen || "";
  return img
    ? `<img src="${escapeAttr(img)}" alt="" loading="lazy" class="${size} shrink-0 rounded-lg bg-pill object-contain ring-2 ring-white" />`
    : `<span class="${size} shrink-0 rounded-lg bg-blush/40 ring-2 ring-white flex items-center justify-center text-base" aria-hidden="true">🧴</span>`;
}

function myThumbStackHTML(o, max = 3) {
  const items = o.items || [];
  const extra = items.length - max;
  return `<div class="flex -space-x-3 shrink-0">${items.slice(0, max).map((it) => myItemThumbHTML(it)).join("")}${extra > 0 ? `<span class="w-11 h-11 rounded-lg bg-ink text-cream text-xs font-bold flex items-center justify-center ring-2 ring-white">+${extra}</span>` : ""}</div>`;
}

function myStepperHTML(o) {
  const steps = myOrderSteps(o);
  const cur = myOrderStage(o);
  const curIdx = steps.findIndex((s) => s.key === cur);
  return `<ol class="flex items-start" aria-label="Avance del pedido">${steps
    .map((s, i) => {
      const done = i <= curIdx;
      const now = i === curIdx;
      return `<li class="flex-1 flex flex-col items-center text-center relative" ${now ? 'aria-current="step"' : ""}>
        ${i > 0 ? `<span class="absolute top-[11px] right-1/2 w-full h-1 -z-0 rounded ${i <= curIdx ? "bg-rose" : "bg-ink/10"}"></span>` : ""}
        <span class="relative z-10 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${done ? "bg-rose-deep text-cream" : "bg-white border-2 border-ink/15 text-ink/40"} ${now ? "ring-4 ring-rose/25" : ""}">${done ? "✓" : i + 1}</span>
        <span class="mt-1 text-[11px] leading-tight ${now ? "font-bold text-ink" : done ? "text-ink/80" : "text-ink/50"}">${s.label}</span>
      </li>`;
    })
    .join("")}</ol>`;
}

/* Línea de tiempo dentro de cada pedido (reemplaza la de 3 pasos). */
function orderTimelineHTML(o) {
  if (o.status === "cancelled") {
    return `<p class="text-xs font-semibold text-ink/75 bg-ink/5 rounded-lg px-3 py-2">✕ Este pedido fue cancelado.</p>`;
  }
  if (o.status === "failed") {
    return `<p class="text-xs font-semibold text-rose-ink bg-rose/10 rounded-lg px-3 py-2">⚠️ No se pudo procesar el pago de este pedido. Si crees que es un error, contáctanos.</p>`;
  }
  if (o.status === "pending") {
    return `<p class="text-xs font-semibold text-[#8a5a00] bg-[#fff1d8] rounded-lg px-3 py-2">⏳ Recibimos tu pedido. En cuanto confirmemos tu pago empieza a avanzar.</p>`;
  }
  return myStepperHTML(o);
}

function initialsOf(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0] || "?")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
}

function renderAccountDashboard(orders) {
  const paid = orders.filter((o) => o.status === "paid");
  const name = myAccountCache.name || "";
  document.getElementById("account-name").textContent = name.split(/\s+/)[0] || name;
  document.getElementById("account-avatar").textContent = initialsOf(name);
  const first = orders.map((o) => o.createdAt).filter(Boolean).sort()[0];
  const since = first ? new Date(first).toLocaleDateString("es-MX", { month: "long", year: "numeric" }) : "";
  document.getElementById("account-member").innerHTML = [
    since ? `Clienta Alpacca desde ${escapeHtml(since)}` : "Bienvenida a Alpacca",
    paid.length >= 3 ? `<span class="inline-block ml-1 align-middle rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-bold text-rose-deep">⭐ Clienta frecuente</span>` : "",
  ].join(" ");

  const pieces = paid.reduce((s, o) => s + (o.items || []).reduce((t, it) => t + (it.qty || 0), 0), 0);
  const spent = paid.reduce((s, o) => s + (o.grandTotal || 0), 0);
  const kpi = (n, label) => `<div class="rounded-2xl bg-white/85 px-2 py-2.5 text-center shadow-sm"><b class="block text-base font-bold text-ink tabular-nums">${n}</b><span class="text-[11px] text-ink/70">${label}</span></div>`;
  // Todavía sin compras: tres ceros no dicen nada.
  document.getElementById("account-kpis").classList.toggle("hidden", !paid.length);
  document.getElementById("account-kpis").innerHTML =
    kpi(paid.length, paid.length === 1 ? "pedido" : "pedidos") + kpi(pieces.toLocaleString("es-MX"), "piezas") + kpi(formatPrice(spent).replace(/\.00$/, ""), "en compras");

  renderAccountCurrent(orders);
  renderAccountQuick(orders);
  renderAccountTop(paid);
  renderAccountFavs();
  renderAccountProfile();
}

/* El pedido más reciente que sigue en proceso, grande y con su avance. */
function renderAccountCurrent(orders) {
  const el = document.getElementById("account-current");
  const active = orders
    .filter((o) => o.status === "pending" || (o.status === "paid" && myOrderStage(o) !== "entregado"))
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  if (!active.length) { el.innerHTML = ""; return; }
  const o = active[0];
  const st = myOrderStage(o);
  const info = o.status === "pending"
    ? { title: "Esperando tu pago", text: o.hasPaymentProof ? "Ya recibimos tu comprobante; lo estamos revisando." : "Si pagaste por transferencia, sube tu comprobante en el pedido de abajo.", emoji: "⏳" }
    : o.envioParcial && !o.trackingNumber ? { title: "Enviado parcialmente", text: "Una parte de tu pedido ya va en camino y lo demás sale en otra caja. En “Ver detalle” ves qué lleva cada caja y su guía.", emoji: "📦" }
    : conGuiaLista(o) ? { title: "Tu guía ya está lista", text: "Estamos empacando tu pedido. El rastreo se mueve cuando la paquetería lo recoja.", emoji: "🧾" }
    : MY_STAGE_TEXT[st] || MY_STAGE_TEXT.pagado;
  const url = orderTrackingUrl(o);
  const pcs = (o.items || []).reduce((t, it) => t + (it.qty || 0), 0);
  el.innerHTML = `<div class="rounded-3xl border border-rose/25 bg-white p-4 shadow-[0_6px_20px_-12px_rgba(196,70,110,.45)]">
      <div class="flex items-start gap-3">
        <span class="text-3xl leading-none" aria-hidden="true">${info.emoji}</span>
        <div class="min-w-0 flex-1">
          <p class="text-[11px] font-bold uppercase tracking-wider text-rose-deep">Tu pedido #${orderNumber(o)}</p>
          <p class="font-display text-lg text-ink leading-snug">${info.title}</p>
          <p class="text-xs text-ink/70 mt-0.5">${info.text}</p>
        </div>
      </div>
      <div class="mt-3 flex items-center gap-3">${myThumbStackHTML(o, 4)}<span class="text-xs text-ink/70">${pcs} pieza${pcs === 1 ? "" : "s"} · ${formatPrice(o.grandTotal)}</span></div>
      ${o.status === "paid" ? `<div class="mt-4">${myStepperHTML(o)}</div>` : ""}
      <div class="mt-4 flex gap-2">
        ${url ? `<a href="${escapeAttr(url)}" target="_blank" rel="noopener" class="flex-1 text-center rounded-full bg-ink text-cream text-xs font-semibold py-2.5">🚚 Rastrear</a>` : ""}
        <button type="button" data-acct-open-order="${escapeAttr(o.id)}" class="flex-1 rounded-full border border-ink/15 text-ink text-xs font-semibold py-2.5 hover:bg-ink/5">Ver detalle</button>
      </div>
      ${active.length > 1 ? `<p class="mt-3 text-xs text-ink/60 text-center">y ${active.length - 1} pedido${active.length - 1 === 1 ? "" : "s"} más en proceso</p>` : ""}
    </div>`;
}

function renderAccountQuick(orders) {
  const el = document.getElementById("account-quick");
  const lastPaid = orders.filter((o) => o.status === "paid" && (o.items || []).length).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))[0];
  let skin = "";
  try { skin = localStorage.getItem(SKIN_QUIZ_KEY) || ""; } catch (err) { skin = ""; }
  const tile = (attrs, emoji, title, sub, cls) => `<button type="button" ${attrs} class="text-left rounded-2xl ${cls} p-3 flex flex-col gap-1 hover:-translate-y-0.5 transition">
      <span class="text-xl" aria-hidden="true">${emoji}</span><span class="text-sm font-semibold text-ink leading-tight">${title}</span><span class="text-[11px] text-ink/65 leading-tight">${sub}</span></button>`;
  const tiles = [];
  if (lastPaid) tiles.push(tile(`data-reorder="${escapeAttr(lastPaid.id)}"`, "🔁", "Repetir mi último pedido", `#${orderNumber(lastPaid)} · ${(lastPaid.items || []).length} productos`, "bg-blush/30"));
  tiles.push(tile('data-acct-action="favs"', "💗", "Mis favoritos", wishlist.size ? `${wishlist.size} guardado${wishlist.size === 1 ? "" : "s"}` : "Toca el ♡ en un producto", "bg-lilac/15"));
  tiles.push(tile('data-acct-action="skin"', "🧴", skin ? `Mi piel: ${escapeHtml(skin)}` : "¿Cuál es mi tipo de piel?", skin ? "Ver productos para mí" : "Haz el quiz en 1 minuto", "bg-[#eef8f2]"));
  tiles.push(tile('data-acct-action="whatsapp"', "💬", "Hablar con Mae", "Dudas de tus pedidos por WhatsApp", "bg-[#fff6e5]"));
  tiles.push(tile('data-acct-action="swm"', "🇺🇸", "Mi dirección americana", "Compra en EE.UU. y te lo traemos a México", lastPaid ? "bg-[#eef3ff] col-span-2" : "bg-[#eef3ff]"));
  el.innerHTML = tiles.slice(0, 5).join("");
}

/* "Lo que más compras": lo que más piezas ha pedido (pagado), con su
   precio de hoy y botón para agregar otra vez. Útil para revendedoras. */
function renderAccountTop(paid) {
  const el = document.getElementById("account-top");
  const agg = new Map();
  paid.forEach((o) => (o.items || []).forEach((it) => {
    const k = `${it.enStock ? "s" : "k"}|${it.sku}`;
    const cur = agg.get(k) || { it, qty: 0, orders: 0 };
    cur.qty += it.qty || 0;
    cur.orders++;
    agg.set(k, cur);
  }));
  const list = [...agg.values()]
    .map((x) => ({ ...x, p: myItemProduct(x.it) }))
    .filter((x) => x.p)
    .sort((a, b) => b.orders - a.orders || b.qty - a.qty)
    .slice(0, 10);
  if (!list.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="flex items-baseline justify-between mb-2"><h4 class="font-display text-lg text-ink">Lo que más compras</h4><span class="text-[11px] text-ink/60">precio de hoy</span></div>
    <div class="flex gap-3 overflow-x-auto snap-x scroll-px-5 -mx-5 px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">${list.map(({ p, qty, it }) => {
      const out = !p.disponible || (p.enStock && p.stockPiezas <= 0);
      return `<div class="snap-start shrink-0 w-[8.5rem] flex flex-col gap-1.5">
        <button type="button" data-open-product="${escapeAttr(p.id)}" class="aspect-square rounded-2xl bg-pill overflow-hidden"><img src="${escapeAttr(p.imagen || "")}" alt="" loading="lazy" class="w-full h-full object-contain" /></button>
        <p class="text-[11px] font-bold text-ink truncate">${escapeHtml(p.marca || "")}</p>
        <p class="text-xs text-ink/80 leading-snug line-clamp-2 min-h-[2.4em]">${escapeHtml(nombreSinMarca(p.nombre, p.marca))}</p>
        <p class="text-[11px] text-ink/60">Has pedido ${qty} pz${qty === 1 ? "" : "s"}</p>
        <div class="flex items-center gap-1.5">
          <span class="text-sm font-bold text-ink tabular-nums flex-1">${formatPrice(p.precio)}</span>
          ${out ? `<span class="text-[11px] font-semibold text-ink/50">Agotado</span>` : `<button type="button" data-acct-add="${escapeAttr(p.id)}" aria-label="Agregar ${escapeAttr(p.nombre)} al carrito" class="w-8 h-8 rounded-full bg-ink text-cream text-lg leading-none flex items-center justify-center hover:bg-rose-deep">+</button>`}
        </div>
        <button type="button" data-review="${escapeAttr(it.sku)}" data-review-name="${escapeAttr(p.nombre)}" class="self-start text-[11px] font-semibold text-rose-ink hover:underline">⭐ Calificar</button>
      </div>`;
    }).join("")}</div>`;
}

function renderAccountFavs() {
  const el = document.getElementById("account-favs");
  const favs = products.filter((p) => wishlist.has(p.id)).slice(0, 10);
  if (!favs.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="flex items-baseline justify-between mb-2"><h4 class="font-display text-lg text-ink">Mis favoritos</h4>
      <button type="button" data-acct-action="favs" class="text-xs font-semibold text-rose-ink underline">Ver todos</button></div>
    <div class="flex gap-2.5 overflow-x-auto snap-x scroll-px-5 -mx-5 px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">${favs.map((p) => `
      <button type="button" data-open-product="${escapeAttr(p.id)}" class="snap-start shrink-0 w-24 text-left">
        <span class="block aspect-square rounded-2xl bg-pill overflow-hidden"><img src="${escapeAttr(p.imagen || "")}" alt="" loading="lazy" class="w-full h-full object-contain" /></span>
        <span class="block mt-1 text-[11px] text-ink/80 leading-tight line-clamp-2">${escapeHtml(p.nombre)}</span>
        <span class="block text-xs font-bold text-ink tabular-nums">${formatPrice(p.precio)}</span>
      </button>`).join("")}</div>`;
}

function renderAccountProfile() {
  const el = document.getElementById("account-profile");
  const row = (label, value) => value ? `<div class="flex justify-between gap-3 py-2 border-b border-ink/5 last:border-0"><span class="text-ink/60">${label}</span><span class="text-ink font-medium text-right truncate">${escapeHtml(value)}</span></div>` : "";
  el.innerHTML = `<div class="rounded-2xl bg-ink/[0.03] p-4">
      <div class="flex items-center justify-between mb-1"><h4 class="font-display text-base text-ink">Mis datos</h4>
        <button type="button" data-acct-action="settings" class="text-xs font-semibold text-rose-ink underline">Editar</button></div>
      <div class="text-sm">${row("Nombre", myAccountCache.name)}${row("Teléfono", myAccountCache.phone)}${row("Correo", myAccountCache.email)}</div>
    </div>
    <div class="mt-3 rounded-2xl bg-ink/[0.03] p-4">
      <div class="flex items-center justify-between mb-1"><h4 class="font-display text-base text-ink">📍 Mis direcciones</h4>
        <button type="button" data-acct-action="addresses" class="text-xs font-semibold text-rose-ink underline">${(misDirecciones || []).length ? "Administrar" : "Agregar"}</button></div>
      ${misDirecciones === null ? '<p class="text-sm text-ink/60">Cargando…</p>'
        : direccionPrincipal() ? `<p class="text-sm"><b>${escapeHtml(direccionPrincipal().alias || direccionPrincipal().nombre)}</b> · ${escapeHtml(direccionLinea(direccionPrincipal()))}</p>${misDirecciones.length > 1 ? `<p class="text-xs text-ink/60 mt-0.5">y ${misDirecciones.length - 1} más</p>` : ""}`
        : '<p class="text-sm text-ink/70">Guarda tu dirección y ya no tendrás que escribirla en cada pedido.</p>'}
    </div>`;
  if (misDirecciones === null) loadMisDirecciones().then(renderAccountProfile);
}

function initAccountDashboard() {
  const view = document.getElementById("account-view-orders");
  view.addEventListener("click", (e) => {
    const add = e.target.closest("[data-acct-add]");
    if (add) {
      closeAccountPanel();
      addToCart(add.dataset.acctAdd);
      return;
    }
    const open = e.target.closest("[data-acct-open-order]");
    if (open) {
      const det = view.querySelector(`details[data-order-id="${CSS.escape(open.dataset.acctOpenOrder)}"]`);
      if (det) { det.open = true; det.scrollIntoView({ behavior: scrollBehavior(), block: "start" }); }
      return;
    }
    const prod = e.target.closest("[data-open-product]");
    if (prod) { closeAccountPanel(); return; } // la ficha la abre el listener general
    const reorder = e.target.closest("#account-quick [data-reorder]");
    if (reorder) { reorderFromOrder(reorder.dataset.reorder); return; }
    const act = e.target.closest("[data-acct-action]");
    if (!act) return;
    const a = act.dataset.acctAction;
    if (a === "settings") { openAccountSettings(); return; }
    if (a === "addresses") { openMisDirecciones(); return; }
    if (a === "swm" && typeof openSwmSection === "function") { closeAccountPanel(); openSwmSection(); return; }
    if (a === "whatsapp") {
      const href = whatsappHref(`Hola ${CONFIG.BUSINESS_NAME}! Tengo una duda sobre mis pedidos.`);
      if (href) window.open(href, "_blank", "noopener");
      return;
    }
    closeAccountPanel();
    if (a === "favs") openWishlistSection();
    if (a === "skin") openSkinQuiz();
  });
  // Foto que no carga (producto que ya no está en el catálogo): se cambia
  // por un recuadro rosa en vez del ícono de imagen rota.
  document.getElementById("account-drawer").addEventListener("error", (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.fallback) return;
    img.dataset.fallback = "1";
    const span = document.createElement("span");
    span.className = `${img.className} flex items-center justify-center text-base bg-blush/40`;
    span.setAttribute("aria-hidden", "true");
    span.textContent = "🧴";
    img.replaceWith(span);
  }, true);
  // Links dentro del panel (ej. "Ver el catálogo") cierran el panel.
  document.getElementById("account-drawer").addEventListener("click", (e) => {
    if (e.target.closest("[data-acct-close]")) closeAccountPanel();
    const tab = e.target.closest("[data-acct-tab]");
    if (tab) showAccountView(tab.dataset.acctTab);
  });
}

function myOrderCardHTML(o) {
  const fecha = o.createdAt
    ? new Date(o.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })
    : "";
  const itemsSummary = (o.items || []).map((it) => it.nombre).join(", ");
  const subtotal = o.subtotal != null ? o.subtotal : o.grandTotal;
  const shippingMXN = o.shippingMXN || 0;
  const canReorder = (o.items || []).length > 0;

  // Pedido por transferencia sin comprobante: se puede subir desde aquí si
  // la página se recargó durante la subida o si falló (ver sendQuote).
  const needsProof = o.status === "pending" && !o.hasPaymentProof && (o.source === "transferencia" || o.source === "whatsapp");
  const proofBlock = needsProof
    ? `<div class="pt-2 border-t border-ink/10 space-y-2">
        <p class="text-xs text-ink/75">Este pedido todavía no tiene comprobante de transferencia.</p>
        <input type="file" accept="image/*,application/pdf" multiple data-my-proof-file="${escapeAttr(o.id)}"
          aria-label="Comprobante de transferencia de este pedido (hasta 3)" class="text-xs w-full" />
        <p class="text-[11px] text-ink/60">Puedes elegir hasta 3 archivos a la vez.</p>
        <button type="button" data-my-proof-btn="${escapeAttr(o.id)}"
          class="tap w-full rounded-full bg-rose-deep text-cream text-xs font-semibold py-2 hover:bg-rose-ink transition">📤 Subir comprobante</button>
        <p data-my-proof-status="${escapeAttr(o.id)}" class="text-xs"></p>
      </div>`
    : "";
  // Pedido pagado al que Mae le agregó cosas: falta pagar la diferencia.
  const pagadoMXN = o.montoPagado != null ? Number(o.montoPagado) : Number(o.grandTotal) || 0;
  const debe = o.status === "paid" ? Math.round(((Number(o.grandTotal) || 0) - pagadoMXN) * 100) / 100 : 0;
  const enRevision = (o.proofsExtra || []).some((p) => p.status === "revision");
  const rechazado = !enRevision && (o.proofsExtra || []).slice(-1)[0] && (o.proofsExtra || []).slice(-1)[0].status === "rechazado" ? (o.proofsExtra || []).slice(-1)[0] : null;
  const debeBlock = debe > 0.5
    ? `<div class="pt-2 border-t border-ink/10 space-y-2 rounded-xl bg-[#fff1d8]/60 p-3 -mx-1">
        <p class="text-sm font-bold text-[#8a5a00]">⚠️ Te falta pagar ${formatPrice(debe)}</p>
        <p class="text-xs text-ink/75">${o.cargoEnvio && o.cargoEnvio.monto ? `Ya armamos tu caja${o.cargoEnvio.kg ? ` y pesó ${o.cargoEnvio.kg} kg` : ""}: falta pagar ${formatPrice(o.cargoEnvio.monto)} de envío${o.cargoEnvio.consolidacion ? " (incluye la consolidación por juntar tus pedidos)" : ""}. En cuanto lo confirmemos te mandamos tu guía.` : `Cambiamos tu pedido: ya pagaste ${formatPrice(pagadoMXN)} y el total nuevo es ${formatPrice(o.grandTotal)}.`} ${enRevision ? "Ya recibimos tu comprobante; lo estamos revisando." : "Paga la diferencia por transferencia y sube aquí tu comprobante."}</p>
        ${rechazado ? `<p class="text-xs text-rose-ink">No pudimos validar tu comprobante: ${escapeHtml(rechazado.motivo || "")}. Súbelo de nuevo.</p>` : ""}
        ${!enRevision && typeof hasBankDetails === "function" && hasBankDetails() ? `<div class="text-xs text-ink/80 space-y-0.5">${bankDetailsHTML()}</div>` : ""}
        ${enRevision ? "" : `<input type="file" accept="image/*,application/pdf" multiple data-my-proof-file="${escapeAttr(o.id)}" aria-label="Comprobante de la diferencia (hasta 3)" class="text-xs w-full" />
        <button type="button" data-my-proof-btn="${escapeAttr(o.id)}" class="tap w-full rounded-full bg-rose-deep text-cream text-xs font-semibold py-2 hover:bg-rose-ink transition">📤 Subir comprobante de la diferencia</button>
        <p data-my-proof-status="${escapeAttr(o.id)}" class="text-xs"></p>`}
      </div>`
    : "";
  const chip = myOrderChip(o);
  const pcs = (o.items || []).reduce((t, it) => t + (it.qty || 0), 0);
  return `
    <details data-order-id="${escapeAttr(o.id)}" class="group/order rounded-2xl border border-ink/10 overflow-hidden bg-white shadow-sm">
      <summary class="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center gap-3 p-3 hover:bg-ink/[0.03] transition">
        ${myThumbStackHTML(o)}
        <div class="min-w-0 flex-1">
          <span class="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full ${chip.cls}">${chip.label}</span>
          <p class="text-xs text-ink/70 mt-1">#${orderNumber(o)} · ${fecha}</p>
          <p class="text-xs text-ink/60 truncate" title="${escapeAttr(itemsSummary)}">${pcs} pieza${pcs === 1 ? "" : "s"} · ${(o.items || []).length} producto${(o.items || []).length === 1 ? "" : "s"}</p>
        </div>
        <div class="flex flex-col items-end gap-1 shrink-0">
          <span class="text-sm font-bold text-ink tabular-nums">${formatPrice(o.grandTotal)}</span>
          <span class="text-ink/40 text-xs transition group-open/order:rotate-180" aria-hidden="true">▾</span>
        </div>
      </summary>
      <div class="border-t border-ink/10 p-3 space-y-3">
        ${orderTimelineHTML(o)}
        <ul class="space-y-2">${orderItemsDetailHTML(o)}</ul>
        <div class="text-xs text-ink/75 space-y-0.5 pt-2 border-t border-ink/10">
          <div class="flex justify-between"><span>Subtotal</span><span>${formatPrice(subtotal)}</span></div>
          ${shippingMXN > 0 ? `<div class="flex justify-between"><span>Envío</span><span>${formatPrice(shippingMXN)}</span></div>` : ""}
          ${o.extras && o.extras.embalajeMXN > 0 ? `<div class="flex justify-between"><span>📦 Embalaje extra</span><span>${formatPrice(o.extras.embalajeMXN)}</span></div>` : ""}
          ${o.extras && o.extras.seguroMXN > 0 ? `<div class="flex justify-between"><span>🛡️ Seguro adicional del envío</span><span>${formatPrice(o.extras.seguroMXN)}</span></div>` : ""}
          <div class="flex justify-between text-ink font-bold text-sm pt-1"><span>Total</span><span>${formatPrice(o.grandTotal)}</span></div>
        </div>
        ${orderAddressHTML(o)}
        ${orderTrackingDetailHTML(o)}
        <div class="flex gap-2 pt-1">
          ${canReorder ? `<button type="button" data-reorder="${escapeAttr(o.id)}"
              class="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-rose/10 text-rose-ink text-xs font-semibold py-2 hover:bg-rose/20 transition">
              🔁 Volver a pedir
            </button>` : ""}
          ${orderWhatsAppButtonHTML(o)}
        </div>
        ${proofBlock}${debeBlock}
      </div>
    </details>`;
}

/* Copia local de los pedidos ya cargados -- para "Volver a pedir" sin
   tener que volver a pedirle los datos al servidor. */
let myOrdersCache = [];

/* Datos de la cuenta (nombre/teléfono/correo) ya cargados, para
   precargar el formulario de "Editar mis datos" sin otra llamada. */
let myAccountCache = { name: "", phone: "", email: "" };

/* Filtro activo de la lista de pedidos: por estatus y por rango de
   fecha -- ver orderBucket() y ACCOUNT_ORDERS_RANGES más abajo. */
let accountOrdersStatusFilter = "all";
let accountOrdersRangeFilter = "all";

/* Agrupa un pedido en una de las 4 categorías que se muestran en el
   resumen -- "paid" se separa en "pagado" (todavía sin guía) y
   "enviado" (ya tiene guía), que es como Mae marca sus pedidos en
   /admin.html. No hay un estatus "entregado" separado todavía, así que
   no se muestra esa categoría (siempre saldría en cero). */
function orderBucket(o) {
  if (o.status === "pending") return "pending";
  if (o.status === "cancelled" || o.status === "failed") return "cancelled";
  if (o.status === "paid" && (o.trackingNumber || ["enviado", "entregado"].includes(myOrderStage(o)))) return "shipped";
  if (o.status === "paid") return "paid";
  return "other";
}

const ACCOUNT_ORDERS_STATS = [
  { key: "pending", label: "Pendientes", icon: "⏳" },
  { key: "paid", label: "Pagados", icon: "✅" },
  { key: "shipped", label: "Enviados", icon: "🚚" },
  { key: "cancelled", label: "Cancelados", icon: "✕" },
];

const ACCOUNT_ORDERS_RANGES = [
  { key: "all", label: "Todo" },
  { key: "month", label: "Este mes" },
  { key: "3months", label: "Últimos 3 meses" },
];

function accountOrdersRangeBounds(rangeKey) {
  if (rangeKey === "all") return null;
  const days = rangeKey === "month" ? 30 : 90;
  const from = new Date();
  from.setDate(from.getDate() - days);
  return from;
}

function renderAccountOrdersStats(orders) {
  const el = document.getElementById("account-orders-stats");
  const counts = { pending: 0, paid: 0, shipped: 0, cancelled: 0 };
  orders.forEach((o) => {
    const bucket = orderBucket(o);
    if (counts[bucket] != null) counts[bucket]++;
  });
  el.innerHTML = ACCOUNT_ORDERS_STATS.map((s) => {
    const active = accountOrdersStatusFilter === s.key;
    return `
      <button type="button" data-stat-filter="${s.key}" aria-pressed="${active}"
        class="shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${active ? "bg-rose-deep text-cream" : "bg-ink/5 text-ink hover:bg-ink/10"}">
        ${s.icon} ${s.label} <span class="tabular-nums ${active ? "text-cream/90" : "text-ink/60"}">${counts[s.key]}</span>
      </button>`;
  }).join("");
  el.classList.remove("hidden");
  el.querySelectorAll("[data-stat-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      accountOrdersStatusFilter = accountOrdersStatusFilter === btn.dataset.statFilter ? "all" : btn.dataset.statFilter;
      renderAccountOrdersStats(orders);
      applyAccountOrdersFilter();
    });
  });
}

function renderAccountOrdersRangeChips() {
  const el = document.getElementById("account-orders-range");
  el.innerHTML = ACCOUNT_ORDERS_RANGES.map((r) => {
    const active = accountOrdersRangeFilter === r.key;
    return `
      <button type="button" data-range-filter="${r.key}" aria-pressed="${active}"
        class="rounded-full px-3 py-1.5 text-xs font-semibold transition ${active ? "bg-ink text-cream" : "bg-ink/5 text-ink/75 hover:bg-ink/10"}">
        ${r.label}
      </button>`;
  }).join("");
  el.classList.remove("hidden");
  el.querySelectorAll("[data-range-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      accountOrdersRangeFilter = btn.dataset.rangeFilter;
      renderAccountOrdersRangeChips();
      applyAccountOrdersFilter();
    });
  });
}

/* Aplica el filtro de estatus + rango de fecha sobre myOrdersCache y
   vuelve a pintar la lista -- se llama al cargar los pedidos y cada vez
   que se toca un filtro. */
function applyAccountOrdersFilter() {
  const listEl = document.getElementById("account-orders-list");
  const filteredEmptyEl = document.getElementById("account-orders-filtered-empty");
  const bounds = accountOrdersRangeBounds(accountOrdersRangeFilter);

  const filtered = myOrdersCache.filter((o) => {
    if (accountOrdersStatusFilter !== "all" && orderBucket(o) !== accountOrdersStatusFilter) return false;
    if (bounds && (!o.createdAt || new Date(o.createdAt) < bounds)) return false;
    return true;
  });

  const sorted = filtered.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  listEl.innerHTML = sorted.map(myOrderCardHTML).join("");
  listEl.querySelectorAll("[data-reorder]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      reorderFromOrder(btn.dataset.reorder);
    });
  });
  listEl.querySelectorAll("[data-my-proof-btn]").forEach((btn) => {
    btn.addEventListener("click", () => uploadMyOrderProof(btn.dataset.myProofBtn));
  });

  filteredEmptyEl.classList.toggle("hidden", sorted.length > 0 || myOrdersCache.length === 0);
}

/* Sube el comprobante de un pedido desde Mi cuenta (ver myOrderCardHTML). */
async function uploadMyOrderProof(orderId) {
  const input = document.querySelector(`[data-my-proof-file="${orderId}"]`);
  const btn = document.querySelector(`[data-my-proof-btn="${orderId}"]`);
  const statusEl = document.querySelector(`[data-my-proof-status="${orderId}"]`);
  if (!input || !btn || !statusEl) return;
  const show = (msg, ok) => {
    statusEl.textContent = msg;
    statusEl.className = `text-xs ${ok ? "text-ink/75" : "text-rose-ink"}`;
  };
  const files = Array.from(input.files || []);
  if (!files.length) return show("Selecciona una imagen o PDF primero.", false);
  if (files.length > MAX_PROOF_FILES) return show(`Puedes subir hasta ${MAX_PROOF_FILES} comprobantes.`, false);
  const proofError = files.map(validateProofFile).find(Boolean);
  if (proofError) return show(proofError, false);

  btn.disabled = true;
  btn.textContent = "Subiendo…";
  try {
    const listos = await Promise.all(files.map(achicarComprobante));
    if (listos.reduce((t, f) => t + f.size, 0) > MAX_PROOF_FILE_MB * 1024 * 1024) throw new Error("Tus comprobantes pesan demasiado juntos. Súbelos como capturas de pantalla o fotos.");
    await uploadProofFile(orderId, listos);
    const order = myOrdersCache.find((o) => o.id === orderId);
    const esDiferencia = order && order.status === "paid";
    show(esDiferencia ? "✅ ¡Comprobante recibido! Mae lo revisa y te avisa." : "✅ ¡Comprobante recibido! Te confirmaremos tu pedido pronto.", true);
    btn.textContent = "✅ Comprobante enviado";
    if (order && esDiferencia) order.proofsExtra = [...(order.proofsExtra || []), { status: "revision", at: new Date().toISOString() }];
    else if (order) order.hasPaymentProof = true;
  } catch (err) {
    show(friendlyError(err, "No pudimos subir tu comprobante. Intenta de nuevo en un momento."), false);
    btn.disabled = false;
    btn.textContent = "📤 Subir comprobante";
  }
}

/* Busca cada producto del pedido en el catálogo actual (por SKU) y lo
   agrega al carrito con la misma cantidad -- respetando el stock
   disponible si es un producto "en stock". Los que ya no existan o no
   quepan se avisan en vez de fallar en silencio. */
function reorderFromOrder(orderId) {
  const order = myOrdersCache.find((o) => o.id === orderId);
  if (!order) return;

  let addedCount = 0;
  const skipped = [];

  (order.items || []).forEach((it) => {
    const product = it.enStock
      ? products.find((p) => p.stockSku === it.sku && p.enStock)
      : products.find((p) => p.id === it.sku);
    if (!product || !product.disponible) {
      skipped.push(it.nombre);
      return;
    }
    const maxQty = product.enStock ? product.stockPiezas : Infinity;
    const currentQty = cart[product.id] ? cart[product.id].qty : 0;
    const qtyToAdd = Math.min(it.qty, Math.max(0, maxQty - currentQty));
    if (qtyToAdd <= 0) {
      skipped.push(it.nombre);
      return;
    }
    if (cart[product.id]) cart[product.id].qty += qtyToAdd;
    else cart[product.id] = { product, qty: qtyToAdd };
    addedCount += qtyToAdd;
  });

  saveCart();
  renderCart();

  const statusEl = document.getElementById("account-orders-status");
  if (addedCount > 0) {
    statusEl.textContent = skipped.length
      ? `Agregamos lo disponible de ese pedido al carrito. No se pudo agregar: ${skipped.join(", ")}.`
      : "✅ Agregamos los productos de ese pedido a tu carrito.";
    statusEl.classList.remove("hidden");
    closeAccountPanel();
    openCart();
  } else {
    statusEl.textContent = "Ningún producto de ese pedido está disponible ahorita.";
    statusEl.classList.remove("hidden");
  }
}

async function loadMyOrders() {
  const listEl = document.getElementById("account-orders-list");
  const emptyEl = document.getElementById("account-orders-empty");
  const filteredEmptyEl = document.getElementById("account-orders-filtered-empty");
  const loadingEl = document.getElementById("account-orders-loading");
  const summaryEl = document.getElementById("account-orders-summary");
  const statusEl = document.getElementById("account-orders-status");
  const statsEl = document.getElementById("account-orders-stats");
  const rangeEl = document.getElementById("account-orders-range");
  listEl.innerHTML = "";
  emptyEl.classList.add("hidden");
  filteredEmptyEl.classList.add("hidden");
  summaryEl.classList.add("hidden");
  statusEl.classList.add("hidden");
  statsEl.classList.add("hidden");
  rangeEl.classList.add("hidden");
  loadingEl.classList.remove("hidden");
  accountOrdersStatusFilter = "all";
  accountOrdersRangeFilter = "all";

  const token = getCustomerToken();
  if (!token) {
    loadingEl.classList.add("hidden");
    showAccountView("login");
    return;
  }

  try {
    const res = await fetch("/.netlify/functions/customer-orders", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    loadingEl.classList.add("hidden");
    if (res.status === 401) {
      clearCustomerToken();
      showAccountView("login");
      return;
    }
    if (!res.ok) throw new Error(data.error || "No se pudieron cargar tus pedidos.");

    document.getElementById("account-name").textContent = data.name || "";
    myAccountCache = { name: data.name || "", phone: data.phone || "", phoneCountry: data.phoneCountry || "", email: data.email || "" };
    // Su cuenta dice que su teléfono es de Estados Unidos: el carrito lo pone igual.
    if (data.phoneCountry === "US") { const sp = document.getElementById("customer-phone-country"); if (sp) sp.value = "US"; guardaPais("US"); }
    const orders = data.orders || [];
    myOrdersCache = orders;
    if (!orders.length) {
      renderAccountDashboard(orders);
      // Aunque no tenga pedidos de la tienda, puede tener un apartado del Sephora Sale por pagar.
      if (typeof renderPreventaAvisoCuenta === "function") renderPreventaAvisoCuenta();
      if (typeof renderMisCosas === "function") renderMisCosas(orders);
      emptyEl.classList.remove("hidden");
      return;
    }

    renderAccountDashboard(orders);
    if (typeof renderPreventaAvisoCuenta === "function") renderPreventaAvisoCuenta();
    if (typeof renderMisCosas === "function") renderMisCosas(orders);

    // Con pocos pedidos los filtros estorban: se ven todos de una vez.
    if (orders.length > 5) {
      renderAccountOrdersStats(orders);
      renderAccountOrdersRangeChips();
    }
    applyAccountOrdersFilter();
  } catch (err) {
    loadingEl.classList.add("hidden");
    emptyEl.textContent = "No se pudieron cargar tus pedidos. Intenta de nuevo.";
    emptyEl.classList.remove("hidden");
  }
}

/* Abre "Editar mis datos" precargado con lo que ya se cargó en
   loadMyOrders() (myAccountCache) -- no hace falta otra llamada. */
function openAccountSettings() {
  document.getElementById("settings-email").value = myAccountCache.email;
  document.getElementById("settings-name").value = myAccountCache.name;
  document.getElementById("settings-phone").value = myAccountCache.phone;
  const selPais = document.getElementById("settings-phone-country");
  if (selPais) selPais.value = myAccountCache.phoneCountry === "US" ? "US" : "MX";
  document.getElementById("settings-current-password").value = "";
  document.getElementById("settings-new-password").value = "";
  document.getElementById("settings-error").classList.add("hidden");
  document.getElementById("settings-success").classList.add("hidden");
  showAccountView("settings");
}

async function handleSettingsSubmit(e) {
  e.preventDefault();
  const token = getCustomerToken();
  const name = document.getElementById("settings-name").value.trim();
  const phone = document.getElementById("settings-phone").value.trim();
  const currentPassword = document.getElementById("settings-current-password").value;
  const newPassword = document.getElementById("settings-new-password").value;
  const errorEl = document.getElementById("settings-error");
  const successEl = document.getElementById("settings-success");
  const btn = document.getElementById("settings-submit");
  errorEl.classList.add("hidden");
  successEl.classList.add("hidden");
  btn.disabled = true;
  try {
    const res = await fetch("/.netlify/functions/customer-update-profile", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name, phone, currentPassword, newPassword, phoneCountry: (document.getElementById("settings-phone-country") || {}).value === "US" ? "US" : "" }),
    });
    const data = await res.json();
    if (res.status === 401 && !currentPassword) {
      clearCustomerToken();
      showAccountView("login");
      return;
    }
    if (!res.ok) throw new Error(data.error || "No se pudieron guardar tus datos.");
    myAccountCache = { ...myAccountCache, name: data.name, phone: data.phone, phoneCountry: data.phoneCountry || "" };
    { const sp = document.getElementById("customer-phone-country"); if (sp) sp.value = data.phoneCountry === "US" ? "US" : "MX"; guardaPais(data.phoneCountry === "US" ? "US" : "MX"); }
    document.getElementById("settings-current-password").value = "";
    document.getElementById("settings-new-password").value = "";
    document.getElementById("account-name").textContent = data.name || "";
    successEl.textContent = "✅ Tus datos se guardaron.";
    successEl.classList.remove("hidden");
  } catch (err) {
    errorEl.textContent = friendlyError(err, "No pudimos guardar tus datos. Intenta de nuevo en un momento.");
    errorEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
  }
}

function initAccountPanel() {
  initAccountDashboard();
  document.getElementById("account-toggle").addEventListener("click", openAccountPanelDefault);
  document.getElementById("account-close").addEventListener("click", closeAccountPanel);
  document.getElementById("account-overlay").addEventListener("click", closeAccountPanel);

  document.getElementById("login-form").addEventListener("submit", handleLoginSubmit);
  document.getElementById("signup-form").addEventListener("submit", handleSignupSubmit);
  document.getElementById("forgot-form").addEventListener("submit", handleForgotSubmit);
  document.getElementById("reset-form").addEventListener("submit", handleResetSubmit);
  document.getElementById("settings-form").addEventListener("submit", handleSettingsSubmit);
  initMisDirecciones();
  document.getElementById("account-logout").addEventListener("click", logoutCustomer);
  document.getElementById("account-settings-toggle").addEventListener("click", openAccountSettings);
  document.getElementById("account-settings-back").addEventListener("click", () => showAccountView("orders"));

  document.getElementById("show-signup").addEventListener("click", () => showAccountView("signup"));
  document.getElementById("show-login-from-signup").addEventListener("click", () => showAccountView("login"));
  document.getElementById("show-forgot").addEventListener("click", () => showAccountView("forgot"));
  document.getElementById("show-login-from-forgot").addEventListener("click", () => showAccountView("login"));

  // Si llegó desde el link del correo de recuperación (?reset=...&email=...),
  // abre el panel directo en la pantalla de "nueva contraseña".
  const params = new URLSearchParams(window.location.search);
  if (params.get("reset") && params.get("email")) {
    openAccountPanel();
    showAccountView("reset");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.scrollTo(0, 0);
  handleMercadoPagoReturn();
  document.getElementById("year").textContent = new Date().getFullYear();

  document.getElementById("cart-toggle").addEventListener("click", () => {
    if (activeCartIsAmericano()) openAmericanoCart();
    else openCart();
  });
  document.getElementById("cart-close").addEventListener("click", closeCart);
  document.getElementById("cart-overlay").addEventListener("click", closeCart);
  document.getElementById("cart-login-cta").addEventListener("click", () => {
    closeCart();
    openAccountPanelDefault();
  });

  document.getElementById("currency-toggle").addEventListener("click", () => {
    localStorage.setItem("displayCurrency", displayCurrency === "USD" ? "MXN" : "USD");
    location.reload();
  });
  updateCurrencyToggleButton();

  document.getElementById("americano-cart-close").addEventListener("click", closeAmericanoCart);
  document.getElementById("americano-cart-overlay").addEventListener("click", closeAmericanoCart);
  document.getElementById("americano-quote-form").addEventListener("submit", sendAmericanoQuote);
  document.getElementById("americano-close").addEventListener("click", () => showHomeView("home"));

  document.getElementById("menu-toggle").addEventListener("click", openMobileMenu);
  document.getElementById("menu-close").addEventListener("click", closeMobileMenu);
  document.getElementById("menu-overlay").addEventListener("click", closeMobileMenu);
  document.getElementById("quote-form").addEventListener("submit", sendQuote);
  // En cuanto la clienta corrige algo, el aviso de error del carrito se quita.
  document.getElementById("quote-form").addEventListener("input", () => clearCartError("cart-error"));
  document.getElementById("americano-quote-form").addEventListener("input", () => clearCartError("americano-cart-error"));
  document.getElementById("login-form").addEventListener("input", () => document.getElementById("login-notice").classList.add("hidden"));
  document.getElementById("pay-mercadopago").addEventListener("click", payWithMercadoPago);
  // Casillas de extras: recalculan totales; el "?" explica el embalaje extra.
  ["extra-embalaje", "extra-seguro"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("change", () => { renderGrandTotal(); updateTransferNote(); });
  });
  const embInfo = document.getElementById("extra-embalaje-info");
  const embModal = document.getElementById("embalaje-info-modal");
  if (embInfo && embModal) {
    const cerrarEmb = () => { embModal.classList.add("hidden"); embInfo.focus(); };
    embInfo.addEventListener("click", () => { embModal.classList.remove("hidden"); document.getElementById("embalaje-info-close").focus(); });
    document.getElementById("embalaje-info-close").addEventListener("click", cerrarEmb);
    embModal.addEventListener("click", (e) => { if (e.target === embModal) cerrarEmb(); });
  }
  document.getElementById("cart-coupon-apply").addEventListener("click", applyCartCoupon);
  document.getElementById("cart-coupon-input").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyCartCoupon(); } });
  document.querySelectorAll('input[name="pay-method"]').forEach((r) => r.addEventListener("change", updatePayMethodUI));
  // "Copiar" junto a la CLABE, la cuenta y el monto a transferir.
  document.getElementById("cart-drawer").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn) return;
    const label = btn.textContent;
    const done = () => { btn.textContent = "¡Copiado!"; setTimeout(() => { btn.textContent = label; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(btn.dataset.copy).then(done, () => {});
  });
  document.getElementById("customer-cp").addEventListener("input", updateNacionalShippingUI);
  ["customer-municipio", "customer-estado"].forEach((id) => document.getElementById(id).addEventListener("change", updateNacionalShippingUI));
  document.querySelectorAll('input[name="entrega-modo"]').forEach((r) => r.addEventListener("change", aplicarModoEntrega));
  cargarPendientesEnvio();
  document.getElementById("quote-success-close").addEventListener("click", closeQuoteSuccess);

  const empezar = document.getElementById("quiz-empezar");
  if (empezar) empezar.addEventListener("click", () => {
    quizAbierto = true;
    plegarQuiz();
  });
  document.getElementById("quiz-retake").addEventListener("click", () => {
    quizAbierto = true;
    resetSkinQuiz();
    plegarQuiz();
    document.getElementById("skintype-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  });
  document.getElementById("skin-routine-add").addEventListener("click", addSkinRoutineToCart);
  document.getElementById("skin-routine-wa").addEventListener("click", () => {
    window.open(skinRoutineWhatsAppUrl(), "_blank", "noopener");
  });

  document.getElementById("brand-products-clear").addEventListener("click", () => {
    showHomeView("home");
    document.getElementById("brands-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  });

  document.getElementById("category-products-clear").addEventListener("click", () => {
    showHomeView("home");
  });

  document.getElementById("country-products-clear").addEventListener("click", () => {
    showHomeView("home");
  });

  document.getElementById("concern-products-clear").addEventListener("click", () => {
    showHomeView("home");
  });

  document.getElementById("footer-shipping-link").addEventListener("click", openCart);

  renderFaqMinOrder();

  // Si el usuario hace clic en un enlace ancla (menú, footer, CTAs) mientras
  // la búsqueda está activa, primero hay que volver a mostrar las secciones
  // normales -- si no, el navegador intenta saltar a una sección que sigue
  // oculta y no pasa nada.
  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const href = link.getAttribute("href").slice(1);
    if (href === "catalog-section") {
      openFullCatalog();
      return;
    }
    if (href === "americano-section" && americanoProducts.length) {
      showHomeView("americano");
      return;
    }
    if (href === "stock-section") {
      openStockSection();
      return;
    }
    if ((href === "preventa-section" || href === "preventa-box") && typeof openPreventa === "function") {
      e.preventDefault();
      openPreventa();
      return;
    }
    if (href === "skintype-section") {
      e.preventDefault();
      openSkinQuiz();
      return;
    }
    if (href === "swm-section" && typeof openSwmSection === "function") {
      e.preventDefault();
      openSwmSection();
      return;
    }
    if (href === "kits-section" && typeof openKitsSection === "function") {
      e.preventDefault();
      openKitsSection();
      return;
    }
    if (href === "ps-calc" && typeof openPsCalc === "function") {
      e.preventDefault();
      openPsCalc();
      return;
    }
    if (href === "ps-section" && typeof openPsSection === "function") {
      e.preventDefault();
      openPsSection(link.dataset.psOpen || "");
      return;
    }
    const target = document.getElementById(href);
    const homepageSections = document.getElementById("homepage-sections");
    if (target && homepageSections.contains(target) && homepageSections.classList.contains("hidden")) {
      showHomeView("home");
    }
  });

  const searchInput = document.getElementById("search-input");
  document.getElementById("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    renderSearchResults(searchInput.value);
    document.getElementById("search-results-section").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  });
  document.getElementById("search-results-clear").addEventListener("click", () => {
    searchInput.value = "";
    showHomeView("home");
  });
  document.getElementById("catalog-clear").addEventListener("click", () => showHomeView("home"));
  document.getElementById("stock-clear").addEventListener("click", () => showHomeView("home"));

  renderTopBar();
  renderQuickIcons(); // los accesos salen antes de que cargue el catálogo
  renderHeroSlide();
  wireHeroControls();
  restartHeroTimer();
  renderPromoBanner();
  renderBenefits();
  initWhatsAppFloat();
  initBarraAbajo();
  vigilarTarjetas();
  vigilarVersion();
  initAccountPanel();
  initPhoneMasks();
  initCartSteps();
  initWishlist();
  initRestock();
  initReviews();
  initProductSheet();
  initSearchSuggest();
  wireShippingTimesModal();

  // Por si alguien traía carritos de ambas colecciones guardados de antes
  // de que el carrito fuera uno solo: se queda el de Skincare Coreano.
  if (Object.keys(cart).length && Object.keys(americanoCart).length) {
    americanoCart = {};
    saveAmericanoCart();
  }

  adelantarRuta();
  loadProducts();
  loadShippingSettings();
  loadBankDetails();
  loadShippingKoreaRates();
  loadShippingNacionalRates();
  loadStockData();
  loadReviewSummaries();
  renderCart();

  loadAmericanoProducts();
  renderAmericanoCart();
});
