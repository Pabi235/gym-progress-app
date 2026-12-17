import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#0a0a0a',
        foreground: '#fafaf9',
        // Strava-inspired burnt-orange brand accent, used in place of any
        // "primary" blue. Keep neutral (true black/gray, not slate's blue
        // undertone) for everything else.
        brand: {
          50: '#fff4ed',
          100: '#ffe6d5',
          200: '#feccaa',
          300: '#fdac74',
          400: '#fb7f3c',
          500: '#fc4c02',
          600: '#e84503',
          700: '#c23803',
          800: '#9a2f08',
          900: '#7c2808',
          950: '#431206',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'ui-serif', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};

export default config;
