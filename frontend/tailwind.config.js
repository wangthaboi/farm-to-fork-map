const color = (name) => `rgb(var(--c-${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: ['selector', '[data-theme=dark]'], // set by src/look.js
  theme: {
    extend: {
      fontFamily: { sans: ['"Montserrat Variable"', '"Arial as Montserrat"', 'Poppins', '"Hind Siliguri"', 'system-ui', 'sans-serif'] },
      // Values are in src/styles.css, so each design can give its own.
      colors: {
        ink: color('ink'), forest: color('forest'), leaf: color('leaf'), canvas: color('canvas'), sun: color('sun'), clay: color('clay'), route: color('route'),
        fill: color('fill'), on: color('on'), note: color('note'), star: color('star'), bad: { DEFAULT: color('bad'), ground: color('bad-ground') }, edge: color('edge'),
        // The names shadcn components use, in this site's colours.
        background: color('surface'), foreground: color('ink'), border: color('border'), ring: color('forest'),
        muted: { DEFAULT: color('muted'), foreground: color('quiet') }, accent: { DEFAULT: color('accent'), foreground: color('ink') }, popover: { DEFAULT: color('surface'), foreground: color('ink') },
      },
      borderRadius: { sm: 'var(--r-sm)', DEFAULT: 'var(--r)', md: 'var(--r-md)', lg: 'var(--r-lg)', xl: 'var(--r-xl)', '2xl': 'var(--r-2xl)', '3xl': 'var(--r-3xl)', full: 'var(--r-full)' },
    },
  },
  plugins: [],
}
