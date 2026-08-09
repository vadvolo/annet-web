/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Slate-based ops palette with a cyan/emerald accent.
        ink: {
          950: '#0a0f1a',
          900: '#0d1424',
          850: '#111a2e',
          800: '#152238',
          700: '#1c2c48',
          600: '#26395c',
        },
        accent: {
          DEFAULT: '#22d3ee',
          soft: '#0e7490',
        },
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.15s ease-out',
      },
    },
  },
  plugins: [],
}
