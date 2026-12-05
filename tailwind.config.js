/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        blackhood: ['Blackhood', 'sans-serif'],
        // small headings, labels and buttons (Blackhood gets muddy below ~22px)
        label: ['Rubik', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
