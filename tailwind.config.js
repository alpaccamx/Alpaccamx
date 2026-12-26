/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./app.js", "./swm.js", "./preventa.js", "./kits.js", "./privacidad.html", "./terminos.html", "./reembolsos.html", "./404.html"],
  theme: {
    extend: {
      colors: {
        // Fondo blanco y texto casi negro, al estilo de StyleKorean. Se
        // conserva el nombre "cream" porque se usa en todo el sitio (fondos
        // y texto sobre botones rosas).
        cream: "#ffffff",
        ink: "#111111",
        // Gris casi blanco para fondos de fotos, cajitas y franjas. El rosa se
        // guarda para el logo y lo que se toca (con rosa en todo, cansaba).
        pill: "#f7f6f7",
        // Rojo para descuentos (como el "40%" de StyleKorean).
        sale: "#fc123e",
        // Rosa de dos tonos: el rosa brillante (DEFAULT) es solo para
        // rellenos sin texto (círculos de íconos, corazón de favoritos,
        // puntos del banner, tintes). Todo lo que lleva texto usa "deep"
        // (botones, crema encima: 4.6:1) o "ink" (texto y links sobre
        // crema, y hover de botones: 5.7:1).
        rose: {
          DEFAULT: "#ee6c92",
          deep: "#cc3f77",
          ink: "#b0305f",
        },
        // Lilac: DEFAULT para tintes, bordes y el anillo de foco; "band"
        // para las franjas con texto crema encima (4.6:1); "ink" para
        // texto lilac sobre fondos claros (etiquetas de caja).
        lilac: {
          DEFAULT: "#8b84ac",
          band: "#766f96",
          ink: "#696288",
        },
        blush: "#f6cadb",
      },
      fontFamily: {
        // Inter: misma base latina que Pretendard (la fuente de
        // StyleKorean), y sí está en Google Fonts.
        display: ["Inter", "sans-serif"],
        body: ["Inter", "sans-serif"],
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
