/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        heading: [
          "'Plus Jakarta Sans'",
          "'Inter'",
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        body: [
          "'Inter'",
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
      },
      colors: {
        canvas: '#F8F6F2',
        surface: '#FFFFFF',
        'surface-secondary': '#F3F1ED',
        footer: '#EAE7E1',
        highlight: '#FCE068',
        stroke: '#1E2025',
        'stroke-subtle': '#D6D3CD',
        'stroke-input': '#C4C1BB',
        'stroke-dashed': '#8A8E96',
        ink: {
          primary: '#0F1115',
          hover: '#272B33',
          secondary: '#5E626A',
          muted: '#8A8E96',
          'on-dark': '#FFFFFF',
        },
        accent: {
          primary: '#FCE068',
          strong: '#F7C948',
          lavender: '#C9B6F8',
          sky: '#A6D1F8',
          coral: '#F9B2A8',
          butter: '#FCE29C',
          orange: '#F9A84D',
          blue: '#56B4E9',
          pink: '#F48FB1',
        },
        status: {
          star: '#F5B82E',
          success: '#2E7D32',
          warning: '#ED6C02',
          error: '#D32F2F',
        },
      },
      boxShadow: {
        'brutal-xs': '2px 2px 0px #1E2025',
        'brutal-sm': '3px 3px 0px #1E2025',
        'brutal-md': '4px 4px 0px #1E2025',
        panel: '6px 6px 0px #1E2025',
      },
    },
  },
  plugins: [],
};
