/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./app.js", "./swm.js", "./preventa.js", "./kits.js", "./privacidad.html", "./terminos.html", "./reembolsos.html", "./404.html"],
  theme: {
    extend: {
      colors: {
        // La marca: la alpaca del logo. Blanco lana, el rosa suave de sus
        // cachetes y el rosa del logo (#ea6c90). El rosa fuerte solo va en
        // botones y títulos: en bloques grandes cansa (ya pasó).
        // "cream" es blanco; el nombre se usa en todo el sitio.
        cream: "#ffffff",
        ink: "#241c20",
        // Lana: fondo de las fotos de producto y pastillas (neutro, para que
        // no se vea todo rosa).
        pill: "#f8f5f3",
        // Fondo de la portada (en rosa empalagaba).
        lana: "#fbf7f4",
        // Cachete: rosa suave, solo en detalles chicos. "nube" es más claro.
        mejilla: "#fbdae3",
        nube: "#fdecf2",
        // Los otros colores de los banners, uno por servicio.
        lavanda: "#ebe6f8",
        durazno: "#fdf0e0",
        menta: "#e4f4ec",
        // Rojo para descuentos.
        sale: "#e8173f",
        // DEFAULT = rosa del logo, solo rellenos sin texto. "deep" = mismo tono
        // con contraste para texto blanco (4.6:1). "ink" = texto y links.
        rose: {
          DEFAULT: "#ea6c90",
          deep: "#d03c69",
          ink: "#ad2d57",
          // Letra de la marca en grande (3.8:1): más cerca del logo.
          titulo: "#dc5079",
        },
        lilac: {
          DEFAULT: "#8b84ac",
          band: "#766f96",
          ink: "#645d84",
        },
        // Tinte de lo elegido y de los botones "+".
        blush: "#f9ccd9",
      },
      fontFamily: {
        display: ["Figtree", "sans-serif"],
        body: ["Figtree", "sans-serif"],
        // La letra de la marca: portada, títulos de sección y de página.
        logo: ["Ready to Party", "sans-serif"],
      },
    },
  },
  plugins: [
    // "coarse:" = pantallas táctiles (dedo), sin importar el tamaño de la
    // pantalla: controles más grandes para tocar, más compactos con mouse.
    require("tailwindcss/plugin")(({ addVariant }) => {
      addVariant("coarse", "@media (pointer: coarse)");
    }),
  ],
};
