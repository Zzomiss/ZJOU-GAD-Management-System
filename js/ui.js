/* ========================================
   js/ui.js — Toast, Confirm, Generic Overlay helpers
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;

/* -------- Toast -------- */
ZH.showToast = function(msg, type) {
  type = type || 'info';
  var container = ZH.$('#toastContainer');
  if (!container) return;
  var toast = document.createElement('div');
  toast.className = 'toast ' + type;
  var iconMap = { success: '✅', error: '❌', info: 'ℹ️' };
  toast.textContent = (iconMap[type] || '') + ' ' + msg;
  container.appendChild(toast);
  setTimeout(function() {
    toast.classList.add('removing');
    setTimeout(function() { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 200);
  }, 3200);
};

/* -------- Confirm Dialog -------- */
var confirmCallback = null;

ZH.showConfirm = function(title, msg, icon, cb) {
  ZH.$('#confirmTitle').textContent = title || '确认操作';
  ZH.$('#confirmMsg').textContent = msg || '确定要执行此操作吗？';
  ZH.$('#confirmIcon').textContent = icon || '⚠️';
  confirmCallback = cb || null;
  ZH.$('#confirmOverlay').classList.add('open');
};

function closeConfirm() {
  ZH.$('#confirmOverlay').classList.remove('open');
  confirmCallback = null;
}

/* -------- Generic Overlay helper -------- */
/**
 * Open any overlay element by its id
 * @param {string} overlayId
 */
ZH.openOverlay = function(overlayId) {
  var el = ZH.$('#' + overlayId);
  if (el) { el.classList.add('open'); document.body.style.overflow = 'hidden'; }
};

/**
 * Close any overlay element by its id
 * @param {string} overlayId
 */
ZH.closeOverlay = function(overlayId) {
  var el = ZH.$('#' + overlayId);
  if (el) { el.classList.remove('open'); document.body.style.overflow = ''; }
};

/* -------- Event Bindings (deferred until DOM ready) -------- */
ZH._initUI = function() {
  // Confirm dialog
  ZH.$('#confirmCancel').addEventListener('click', closeConfirm);
  ZH.$('#confirmOk').addEventListener('click', function() {
    var cb = confirmCallback;
    closeConfirm();
    if (typeof cb === 'function') cb();
  });
  ZH.$('#confirmOverlay').addEventListener('click', function(e) {
    if (e.target === ZH.$('#confirmOverlay')) closeConfirm();
  });
};

})();
