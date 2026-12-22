/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Playfair Display', 'Georgia', 'serif'],
      },
      colors: {
        ink: {
          50: '#faf9f6', 100: '#f3f1eb', 200: '#e5e1d8', 300: '#d0cabe',
          400: '#a29c90', 500: '#746e64', 600: '#57534b', 700: '#403d37',
          800: '#2b2925', 900: '#1e1d1a', 950: '#111110',
        },
        brand: {
          50: '#fff5f5', 100: '#fee3e4', 200: '#fbcacd', 300: '#f7a3a8',
          400: '#ed6870', 500: '#e2363e', 600: '#c8161d', 700: '#9e1116',
          800: '#801015', 900: '#651015', 950: '#39070a',
        },
        accent: {
          50: '#fffbef', 100: '#faefce', 200: '#efd795', 300: '#deb962',
          400: '#d5ab50', 500: '#c89b3c', 600: '#aa7a24', 700: '#80591a',
          800: '#684619', 900: '#523714', 950: '#301e09',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,0.06), 0 8px 24px -8px rgba(0,0,0,0.12)',
        'card-hover': '0 2px 4px rgba(0,0,0,0.08), 0 16px 40px -12px rgba(0,0,0,0.2)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0, transform: 'translateY(12px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        'fade-in-slow': { from: { opacity: 0 }, to: { opacity: 1 } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
      },
      animation: {
        'fade-in': 'fade-in 0.5s ease-out both',
        'fade-in-slow': 'fade-in-slow 1s ease-out both',
        shimmer: 'shimmer 1.6s linear infinite',
      },
    },
  },
  plugins: [],
}
