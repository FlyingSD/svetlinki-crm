/** @type {import('tailwindcss').Config} */
/*
 * ========================================
 * ВАЖНО: Синхронизация на цветовете
 * ========================================
 *
 * Ако промениш cream цветовете тук, ЗАДЪЛЖИТЕЛНО
 * ги промени и в: src/styles/index.css (:root секцията)
 *
 * Защо: CSS @layer директивите не могат да използват
 * Tailwind custom цветове с @apply, затова имаме
 * CSS variables като fallback.
 */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Svetlinki.com brand colors
        sv: {
          yellow: '#FDD649',
          orange: '#E85D26',
          blue: '#2F529E',
          coral: '#FF8C7A',
          dark: '#1a1a2e',
          purple: '#16213e',
        },
        // Light/Cream theme colors
        cream: {
          50: '#FFFBF5',   // Lightest cream (main background)
          100: '#FFF8ED',  // Light cream
          200: '#FFF3E0',  // Cream
          300: '#FFE4C4',  // Warm cream
          400: '#DDD5C8',  // Muted cream (borders)
          500: '#C4B8A5',  // Darker cream (text muted)
        },
        primary: {
          DEFAULT: '#2F529E',  // Svetlinki blue
          hover: '#243f7a',
          light: '#e8eef8',
        },
        accent: {
          DEFAULT: '#FDD649',  // Svetlinki yellow
          hover: '#e8c23e',
          light: '#fef9e6',
        },
        danger: {
          DEFAULT: '#E85D26',  // Svetlinki orange
          hover: '#c94d1f',
          light: '#fde8e0',
        },
        success: {
          DEFAULT: '#10B981',
          hover: '#059669',
          light: '#D1FAE5',
        },
        warning: {
          DEFAULT: '#FF8C7A',  // Svetlinki coral
          hover: '#e87a68',
          light: '#fff0ed',
        },
      },
      // Glassmorphism utilities
      backdropBlur: {
        xs: '2px',
      },
      backgroundImage: {
        'sv-gradient': 'linear-gradient(135deg, #FFFBF5 0%, #FFF8ED 50%, #FFF3E0 100%)',
        'sv-gradient-light': 'linear-gradient(135deg, #FFFBF5 0%, #FFF8ED 100%)',
        'glass': 'linear-gradient(135deg, rgba(0,0,0,0.02) 0%, rgba(0,0,0,0.05) 100%)',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-in': 'slideIn 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideIn: {
          '0%': { transform: 'translateY(-10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-20px)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-in': 'slideIn 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'float': 'float 6s ease-in-out infinite',
        'float-delayed': 'float 6s ease-in-out 3s infinite',
      },
    },
  },
  plugins: [],
}
