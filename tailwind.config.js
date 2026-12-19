/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Noto Serif SC"', '"Songti SC"', 'Georgia', 'serif'],
        sans: ['"Noto Sans SC"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Cormorant Garamond"', '"Noto Serif SC"', 'serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        sea: {
          50: '#F6FAFD',
          100: '#ECF5FB',
          200: '#D4E9F7',
          300: '#A5D4F0',
          400: '#5BB6E5',
          500: '#0EA5E9',
          600: '#0284C7',
          700: '#0369A1',
          800: '#0A4B73',
          900: '#0B1929',
          950: '#07111C',
        },
        coral: {
          stamp: '#D94E4E',
          soft: '#FDECEC',
        },
      },
    },
  },
  plugins: [],
};
