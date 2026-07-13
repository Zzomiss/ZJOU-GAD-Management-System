/* ========================================
   js/theme.js — Dark / Light Mode
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;
var THEME_KEY = 'zonghebu-theme';

function getSystemTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getTheme() {
  var stored = localStorage.getItem(THEME_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  return getSystemTheme();
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

ZH.toggleTheme = function() {
  var current = document.documentElement.getAttribute('data-theme') || 'light';
  var next = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_KEY, next);

  if (document.startViewTransition) {
    document.startViewTransition(function() { applyTheme(next); });
  } else {
    applyTheme(next);
  }
};

// Initialize
applyTheme(getTheme());

// Listen for system theme changes (only if no user preference stored)
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e) {
  if (!localStorage.getItem(THEME_KEY)) {
    applyTheme(e.matches ? 'dark' : 'light');
  }
});

})();
