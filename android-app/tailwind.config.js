/** Tailwind 3 compilato in locale (al posto dello script CDN) così l'app funziona offline.
 *  I colori puntano alle variabili CSS dei temi (../sg-theme.js, condiviso con il sito). */
const { tailwindConfig } = require('../sg-theme.js');

module.exports = {
  darkMode: 'class',
  content: ['./www/**/*.html', './www/*.js', '!./www/vendor/**'],
  theme: tailwindConfig.theme,
  plugins: [],
};
