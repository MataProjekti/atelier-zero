import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F2EFE7',
        'paper-deep': '#E8E3D8',
        graphite: '#111214',
        'graphite-soft': '#1B1D21',
        'graphite-line': '#2A2C31',
        silver: '#B5BAC1',
        'silver-light': '#D9DCE0',
        'silver-line': '#C9C5BB',
        electric: '#1F4BFF',
        'electric-soft': '#DCE3FF',
        oxide: '#A4472E',
        bone: '#EDE8DC',
      },
      fontFamily: {
        sans: ['"Manrope Variable"', 'Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        'display-sm': ['clamp(2.8rem, 7vw, 6rem)', { lineHeight: '0.92', letterSpacing: '-0.045em' }],
        display: ['clamp(3.5rem, 10vw, 9.5rem)', { lineHeight: '0.86', letterSpacing: '-0.055em' }],
        'display-xl': ['clamp(4.5rem, 15vw, 15rem)', { lineHeight: '0.8', letterSpacing: '-0.06em' }],
      },
      letterSpacing: {
        micro: '0.22em',
        wide2: '0.14em',
      },
      transitionTimingFunction: {
        architectural: 'cubic-bezier(0.22, 1, 0.36, 1)',
        swift: 'cubic-bezier(0.65, 0, 0.35, 1)',
      },
      boxShadow: {
        lift: '0 30px 80px -30px rgba(17, 18, 20, 0.35)',
        drawer: '-30px 0 80px -30px rgba(17, 18, 20, 0.35)',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        marquee: 'marquee 38s linear infinite',
        'pulse-soft': 'pulseSoft 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
