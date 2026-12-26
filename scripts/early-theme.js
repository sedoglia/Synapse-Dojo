// The theme, brightness and text size chosen in the app, set before the first paint: without this a dark theme would flash
// white at every start. vite.config.ts writes it inside every page rather than as a file of its own, which on a silent
// network would keep the page blank; scripts/build-csp.mjs then allows exactly this text in the site's
// Content-Security-Policy. src/look.ts does the same (and more) once the app runs: keep the two in step.
(function () {
  var root = document.documentElement;
  var s = {};
  try {
    s = (JSON.parse(localStorage.getItem('synapse-dojo/v1') || '{}') || {}).settings || {};
  } catch (e) {
    /* no save, or storage not available: the phone's own theme */
  }
  var theme = s.theme;
  if (['light', 'sepia', 'dark', 'contrast'].indexOf(theme) < 0) theme = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.setAttribute('data-theme', theme);
  var light = s.brightness;
  if (typeof light === 'number' && light >= 50 && light < 100) {
    root.style.setProperty('--dim', String(((100 - light) / 100) * (theme === 'dark' ? 0.8 : 1)));
    root.setAttribute('data-dim', '');
  }
  var size = s.textSize || (s.bigText ? 'large' : '');
  if (size === 'large' || size === 'xlarge') root.setAttribute('data-text', size);
})();
