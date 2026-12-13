/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#030708',
        surface: '#101719',
        elevated: '#1A2225',
        stroke: '#273236',
        accent: {
          primary: '#4DE3D5',
          secondary: '#39C5EF',
        },
        ink: {
          primary: '#F5F7F7',
          secondary: '#A5AFB2',
        },
      },
      boxShadow: {
        'cyan-sm': '0 4px 18px -4px rgba(77, 227, 213, 0.32)',
        'cyan-md': '0 10px 30px -10px rgba(77, 227, 213, 0.24)',
        'panel': '0 20px 50px -20px rgba(0, 0, 0, 0.75)',
      },
    },
  },
  plugins: [],
};
