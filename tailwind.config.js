/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
      },
      colors: {
        brand: {
          primary: '#4F46E5',
          secondary: '#6366F1',
          light: '#EEF2FF',
        }
      }
    },
  },
  plugins: [],
}
