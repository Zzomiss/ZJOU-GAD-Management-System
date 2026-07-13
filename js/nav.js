/* ========================================
   js/nav.js — Sidebar, Scroll Spy, Progress Bar, Back to Top
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;

/* -------- Mobile Sidebar -------- */
function openSidebar() {
  ZH.$('#sidebar').classList.add('open');
  ZH.$('#sidebarOverlay').classList.add('visible');
  document.body.style.overflow = 'hidden';
}

function closeSidebar() {
  ZH.$('#sidebar').classList.remove('open');
  ZH.$('#sidebarOverlay').classList.remove('visible');
  document.body.style.overflow = '';
}

/* -------- Scroll Spy -------- */
var sectionIds = [];
function getCurrentSection() {
  var scrollY = window.scrollY + 120;
  var current = sectionIds[0];
  for (var i = 0; i < sectionIds.length; i++) {
    var el = document.getElementById(sectionIds[i]);
    // 跳过不可见元素 — display:none 的 offsetParent 为 null 且 offsetTop 恒为 0
    if (!el || el.offsetParent === null) continue;
    if (el.offsetTop <= scrollY) current = sectionIds[i];
  }
  return current;
}

function updateActiveNav() {
  var current = getCurrentSection();
  ZH.$$('.nav-item[data-section]').forEach(function(item) {
    var section = item.getAttribute('data-section');
    item.classList.toggle('active', section === current);
  });
}

/* -------- Progress Bar -------- */
function updateProgress() {
  var scrollH = document.documentElement.scrollHeight - window.innerHeight;
  var progress = scrollH > 0 ? (window.scrollY / scrollH) * 100 : 0;
  ZH.$('#progress-bar').style.width = Math.min(progress, 100) + '%';
}

/* -------- Back to Top -------- */
function updateBackToTop() {
  ZH.$('#backToTop').classList.toggle('visible', window.scrollY > 500);
}

/* -------- Combined Scroll Handler -------- */
var ticking = false;
window.addEventListener('scroll', function() {
  if (!ticking) {
    requestAnimationFrame(function() {
      updateActiveNav();
      updateProgress();
      updateBackToTop();
      ticking = false;
    });
    ticking = true;
  }
}, { passive: true });

/* -------- Sidebar Resize (Drag) -------- */
var SIDEBAR_MIN = 200;
var SIDEBAR_MAX = 500;
var SIDEBAR_KEY = 'zonghebu-sidebar-w';

function loadSidebarWidth() {
  var saved = localStorage.getItem(SIDEBAR_KEY);
  if (saved) {
    var w = parseInt(saved, 10);
    if (w >= SIDEBAR_MIN && w <= SIDEBAR_MAX) {
      document.documentElement.style.setProperty('--sidebar-w', w + 'px');
    }
  }
}

function saveSidebarWidth(w) {
  localStorage.setItem(SIDEBAR_KEY, w);
}

function initSidebarResize() {
  var resizer = ZH.$('#sidebarResizer');
  if (!resizer) return;

  var startX, startW;
  var dragging = false;

  function onDown(e) {
    e.preventDefault();
    startX = e.clientX;
    startW = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w').trim(), 10);
    if (isNaN(startW)) startW = 268;
    dragging = true;
    resizer.classList.add('active');
    document.body.classList.add('sidebar-resizing');
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function onMove(e) {
    if (!dragging) return;
    var delta = e.clientX - startX;
    var newW = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, startW + delta));
    document.documentElement.style.setProperty('--sidebar-w', newW + 'px');
  }

  function onUp() {
    if (!dragging) return;
    dragging = false;
    resizer.classList.remove('active');
    document.body.classList.remove('sidebar-resizing');
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    var finalW = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w').trim(), 10);
    if (!isNaN(finalW)) saveSidebarWidth(finalW);
  }

  resizer.addEventListener('mousedown', onDown);
}

/* -------- Initialization -------- */
ZH._initNav = function() {
  // Restore saved sidebar width
  loadSidebarWidth();

  // Collect section IDs for scroll spy
  ZH.$$('.section[id]').forEach(function(s) { sectionIds.push(s.id); });

  // Mobile menu toggle
  ZH.$('#menuToggle').addEventListener('click', function() {
    ZH.$('#sidebar').classList.contains('open') ? closeSidebar() : openSidebar();
  });
  ZH.$('#sidebarOverlay').addEventListener('click', closeSidebar);

  // Nav item clicks — smooth scroll
  ZH.$$('.nav-item[data-section]').forEach(function(item) {
    item.addEventListener('click', function() {
      if (window.innerWidth <= 900) closeSidebar();
      var section = item.getAttribute('data-section');
      var el = document.getElementById(section);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // Back to top
  ZH.$('#backToTop').addEventListener('click', function() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Accordion is handled by Alpine.js (see HTML: x-data, @click, x-show, x-collapse on #faq).

  // Sidebar resize
  initSidebarResize();

  // Resize handler: close sidebar on desktop
  window.addEventListener('resize', function() {
    if (window.innerWidth > 900) closeSidebar();
  });

  // Initial state
  updateActiveNav();
  updateProgress();
  updateBackToTop();
};

})();
