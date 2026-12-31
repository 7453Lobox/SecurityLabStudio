const c = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const pair = (name) => ({ DEFAULT: c(name), foreground: c(`${name}-fg`) });

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        background: c('background'),
        surface: c('surface'),
        card: c('surface'),
        muted: c('muted'),
        border: c('border'),
        foreground: c('foreground'),
        secondary: c('secondary'),
        ring: c('ink'),
        primary: pair('primary'),
        success: pair('success'),
        warning: pair('warning'),
        error: pair('error'),
        ink: c('ink'),
        'warning-ink': c('warning-ink'),
      },
      boxShadow: {
        soft: '0 1px 2px rgb(0 0 0 / .06), 0 4px 12px rgb(0 0 0 / .05)',
        floating: '0 8px 30px rgb(0 0 0 / .12)',
        glow: '0 0 0 1px rgb(var(--ink) / .3), 0 0 24px rgb(var(--ink) / .25)',
      },
      borderRadius: { lg: '.75rem', md: '.5rem', sm: '.375rem' },
    },
  },
  plugins: [],
};
