/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#050505',
          soft: '#0a0a0a',
          lift: '#121212',
          line: 'rgba(255,255,255,0.08)',
        },
        champagne: {
          50: '#fbf6ea',
          100: '#f5ecd4',
          200: '#ead9ac',
          300: '#ddc185',
          400: '#cfa860',
          500: '#bd8f42',
          600: '#9d7132',
        },
        cyanic: {
          200: '#b8e8ef',
          300: '#7fd4e2',
          400: '#4db8cb',
          500: '#2e9aab',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"Courier New"', 'ui-monospace', 'Menlo', 'monospace'],
      },
      letterSpacing: {
        widest2: '0.35em',
      },
    },
  },
  plugins: [],
};
