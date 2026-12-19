/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // app.json pins the light theme; 'media' would make NativeWind throw on web when Expo sets the scheme.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Brand: "Sage Hint" #BFCFBB (= sage / sage-300). The rest of the scale is derived from it.
        sage: {
          DEFAULT: '#BFCFBB',
          50: '#F5F8F4',
          100: '#E9EFE7',
          200: '#D7E2D4',
          300: '#BFCFBB',
          400: '#A3B89E',
          500: '#86A081',
          600: '#6A8465',
          700: '#52684E',
          800: '#3C4D39',
          900: '#2A3628',
          950: '#1C251B', // ink: body text and the darkest UI
        },
      },
    },
  },
  plugins: [],
};
