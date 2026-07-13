/* ========================================
   js/utils.js — Shared Utilities
   ======================================== */
(function() {
'use strict';

const ZH = window.ZH = window.ZH || {};

/**
 * Shortcut for document.querySelector
 * @param {string} s - CSS selector
 * @returns {Element|null}
 */
ZH.$ = function(s) { return document.querySelector(s); };

/**
 * Shortcut for document.querySelectorAll
 * @param {string} s - CSS selector
 * @returns {NodeList}
 */
ZH.$$ = function(s) { return document.querySelectorAll(s); };

/**
 * Escape HTML special characters
 * @param {string} s
 * @returns {string}
 */
ZH.escHtml = function(s) {
  if (!s) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
};

/**
 * Format ISO date string to readable Chinese format
 * @param {string} dateStr
 * @returns {string}
 */
ZH.formatDate = function(dateStr) {
  if (!dateStr) return '—';
  var d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  var pad = function(n) { return n < 10 ? '0' + n : n; };
  return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
};

/**
 * Escape special regex characters
 * @param {string} s
 * @returns {string}
 */
ZH.escapeRegExp = function(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

})();
