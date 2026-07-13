/* ========================================
   js/app.js — Entry Point: Tab Switching, Global Events, Init
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;

/* -------- Management Tab Switching -------- */
ZH.switchMgmtTab = function(tabId) {
  // Toggle section visibility
  ZH.$$('.mgmt-section').forEach(function(s) { s.classList.remove('active'); });
  var target = document.getElementById(tabId);
  if (target) target.classList.add('active');

  // Highlight nav items
  ZH.$$('.mgmt-nav').forEach(function(n) {
    n.classList.toggle('active', n.getAttribute('data-section') === tabId);
  });

  // Show/hide tutorial vs management content
  var isMgmt = tabId && tabId.indexOf('mgmt-') === 0;
  var mainContent = ZH.$('#mainContent');
  var mgmtContent = ZH.$('#mgmtContent');
  var heroSection = mainContent.querySelector('.hero');
  var tutorialContentDiv = ZH.$$('.content')[0];

  if (isMgmt) {
    if (heroSection) heroSection.style.display = 'none';
    if (tutorialContentDiv) tutorialContentDiv.style.display = 'none';
    if (mgmtContent) mgmtContent.style.display = 'block';
  } else {
    if (heroSection) heroSection.style.display = '';
    if (tutorialContentDiv) tutorialContentDiv.style.display = '';
    if (mgmtContent) mgmtContent.style.display = 'none';
  }

  // Load data for the active tab (pass optional callback for post-load actions)
  if (tabId === 'mgmt-dashboard') ZH._loadDashboard();
  else if (tabId === 'mgmt-materials') ZH._loadMaterials();
  else if (tabId === 'mgmt-inbound') ZH._loadInboundForm();
  else if (tabId === 'mgmt-outbound') ZH._loadOutboundForm();  // callback variant: call _loadOutboundForm(fn) directly
  else if (tabId === 'mgmt-records') ZH._loadRecords();
};

/* -------- Global Event Bindings -------- */
function bindGlobalEvents() {
  // Management nav click
  document.addEventListener('click', function(e) {
    var btn = e.target.closest('.mgmt-nav');
    if (!btn) return;

    // If not logged in and not configured, intercept
    if (!ZH.state.currentUser) {
      e.preventDefault();
      if (!ZH.state.supabaseUrl || !ZH.state.supabaseAnonKey) {
        ZH.showToast('请先配置数据库连接', 'info');
        ZH.openOverlay('configOverlay');
        return;
      }
      ZH.showToast('请先登录物资管理系统', 'info');
      ZH.$('#authOverlay').classList.add('open');
      document.body.style.overflow = 'hidden';
      return;
    }

    e.preventDefault();
    var tabId = btn.getAttribute('data-section');
    if (tabId) ZH.switchMgmtTab(tabId);
  });

  // Tutorial nav items — restore tutorial view
  ZH.$$('.nav-item:not(.mgmt-nav)').forEach(function(item) {
    item.addEventListener('click', function() {
      var mgmtContent = ZH.$('#mgmtContent');
      var heroSection = ZH.$('#mainContent').querySelector('.hero');
      var tutorialContent = ZH.$$('.content')[0];
      if (mgmtContent) mgmtContent.style.display = 'none';
      if (heroSection) heroSection.style.display = '';
      if (tutorialContent) tutorialContent.style.display = '';
      ZH.$$('.mgmt-nav').forEach(function(n) { n.classList.remove('active'); });
    });
  });

  // Theme toggle
  ZH.$('#themeToggle').addEventListener('click', ZH.toggleTheme);

  // Keyboard shortcuts
  document.addEventListener('keydown', function(e) {
    // Ctrl+K or / to open search
    if ((e.ctrlKey && e.key === 'k') || (e.key === '/' && !e.ctrlKey && !e.metaKey && document.activeElement === document.body)) {
      e.preventDefault();
      ZH.openOverlay('searchOverlay');
      ZH.$('#searchInput').value = '';
      ZH.$('#searchResults').innerHTML = '<div class="search-empty">输入关键词开始搜索</div>';
      ZH.$('#searchInput').focus();
    }
    // Escape to close overlays
    if (e.key === 'Escape') {
      ['searchOverlay', 'wizardOverlay', 'lightboxOverlay', 'configOverlay', 'authOverlay'].forEach(function(id) {
        var el = ZH.$('#' + id);
        if (el && el.classList.contains('open')) ZH.closeOverlay(id);
      });
      // Also handle detail overlay (needs restoreDetailButtons)
      var detailEl = ZH.$('#detailOverlay');
      if (detailEl && detailEl.classList.contains('open')) {
        ZH.closeOverlay('detailOverlay');
        // restoreDetailButtons equivalent
        ZH.$('#btnDetailInbound').style.display = '';
        ZH.$('#btnDetailOutbound').style.display = '';
        ZH.$('#btnDetailDelete').style.display = '';
        ZH.$('#btnDetailEdit').style.display = '';
        ZH.$('#btnDetailEdit').textContent = '✏️ 编辑';
      }
    }
  });

  // Lightbox: attach to all content images
  ZH.$$('.content img').forEach(function(img) {
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', function() {
      var clone = img.cloneNode(true);
      clone.style.maxHeight = '80vh';
      clone.style.maxWidth = '85vw';
      clone.style.objectFit = 'contain';
      ZH.$('#lightboxContent').innerHTML = '';
      ZH.$('#lightboxContent').appendChild(clone);
      ZH.openOverlay('lightboxOverlay');
    });
  });

  // Lightbox close
  ZH.$('#lightboxClose').addEventListener('click', function() { ZH.closeOverlay('lightboxOverlay'); });
  ZH.$('#lightboxOverlay').addEventListener('click', function(e) {
    if (e.target === ZH.$('#lightboxOverlay')) ZH.closeOverlay('lightboxOverlay');
  });
}

/* -------- Bootstrap -------- */
function init() {
  // Order matters: utils already loaded (window.ZH exists)
  // theme.js auto-initializes on load

  // 1. Init UI helpers (confirm dialog bindings)
  ZH._initUI();

  // 2. Init Nav (sidebar, scroll spy, accordion, back-to-top)
  ZH._initNav();

  // 3. Init Search
  ZH._initSearch();

  // 4. Init Wizard
  ZH._initWizard();

  // 5. Init Config Panel
  ZH._initConfig();

  // 6. Init Auth (starts session check)
  ZH._initAuth();

  // 7. Init Materials (detail overlay + list listeners)
  ZH._initMaterials();

  // 8. Init Inbound
  ZH._initInbound();

  // 9. Init Outbound
  ZH._initOutbound();

  // 10. Init Records (including CSV export)
  ZH._initRecords();

  // 11. Bind global events (keyboard shortcuts, lightbox, nav intercept)
  bindGlobalEvents();

  console.log('📋 综合事务部 · 工作教程已就绪');
  console.log('   Ctrl+K 或按 / 键快速搜索');
  console.log('   点击"⚙️"配置数据库连接');
  console.log('📦 物资管理系统等待配置');
  console.log('   ① 点击侧边栏 ⚙️ 按钮配置 Supabase');
  console.log('   ② 在 Supabase SQL Editor 执行项目目录下的 supabase-setup.sql');
  console.log('   ③ 注册/登录即可使用');
}

// Fire when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

})();
