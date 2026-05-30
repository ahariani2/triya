/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        triya: {
          peach: '#FDFBF9',     // Warm Linen / Ivory (Primary Light Background)
          alabaster: '#F4ECE1', // Tuscan Sand / Alabaster (Alternating Cozy Backdrop)
          cream: '#E2D4C5',     // Soft Creamy Oatmeal (Secondary Neutral)
          apricot: '#E9DEC4',   // Muted Oatmeal Clay (Borders & Dividers)
          coral: '#B8725C',     // Earthy Boho Terracotta (Primary CTA & Interactive Buttons)
          terracotta: '#B8725C',// Earthy Boho Terracotta (Density Headers)
          rose: '#AA6767',      // Signature Dusty Rose (Brand Elements)
          sage: '#98A895',      // Eucalyptus Sage Green (Success / Natural Highlights)
          espresso: '#2B201D',  // Cocoa Espresso Charcoal (Typography Base)
        }
      },
      borderRadius: {
        'organic-xl': '1.5rem',
        'organic-2xl': '2rem',
        'organic-3xl': '2.5rem',
      },
      fontFamily: {
        sans: ['Poppins', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['Frank Ruhl Libre', 'Fraunces', 'Playfair Display', 'serif'],
        lato: ['Lato', 'sans-serif'],
      },
      animation: {
        'logo-ticker': 'scroll-logo 60s linear infinite',
        'logo-ticker-mobile': 'scroll-logo-mobile 30s linear infinite',
      },
      keyframes: {
        'scroll-logo': {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        'scroll-logo-mobile': {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        }
      }
    },
  },
  plugins: [],
}
