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
        // Azul muy claro para fondos de fotos y cajitas; "cielo" es el color de
        // la portada, la franja de EE.UU. y el pie. El rosa se guarda para el
        // logo y los botones para comprar (con rosa en todo, cansaba).
        pill: "#f1f7fa",
        nube: "#eaf4fa",
        cielo: "#d3e8f4",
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
        // Azul de apoyo (se quedó con el nombre "lilac", que se usa en todo el
        // sitio): DEFAULT para tintes, bordes y el anillo de foco; "band" para
        // franjas con texto blanco (5.2:1); "ink" para texto sobre claro.
        lilac: {
          DEFAULT: "#6a8ea8",
          band: "#4c708b",
          ink: "#3f637d",
        },
        // Tinte de lo elegido y de los avisos (antes rosita, ahora azul).
        blush: "#c3dfee",
      },
      fontFamily: {
        display: ["Figtree", "sans-serif"],
        body: ["Figtree", "sans-serif"],
        // La letra del logo: solo la frase de la portada y los títulos de
        // página de los servicios.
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
