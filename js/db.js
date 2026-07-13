/* ========================================
   js/db.js — Supabase Initialization & Config
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;
var STORAGE_KEY_URL = 'zonghebu-supabase-url';
var STORAGE_KEY_KEY  = 'zonghebu-supabase-key';

ZH.state = ZH.state || {};
ZH.state.supabaseUrl    = '';
ZH.state.supabaseAnonKey = '';
ZH.state.supabase       = null;

function loadSupabaseConfig() {
  ZH.state.supabaseUrl    = localStorage.getItem(STORAGE_KEY_URL) || '';
  ZH.state.supabaseAnonKey = localStorage.getItem(STORAGE_KEY_KEY) || '';
}

ZH.initSupabase = function() {
  loadSupabaseConfig();
  if (!ZH.state.supabaseUrl || !ZH.state.supabaseAnonKey) {
    console.warn('⚠️ 未配置 Supabase。点击侧边栏 ⚙️ 按钮以打开配置面板。');
    return false;
  }
  if (!ZH.state.supabase && ZH.state.supabaseUrl && ZH.state.supabaseAnonKey) {
    try {
      ZH.state.supabase = window.supabase.createClient(ZH.state.supabaseUrl, ZH.state.supabaseAnonKey);
      console.log('✅ Supabase 已连接');
      return true;
    } catch (e) {
      console.error('Supabase 初始化失败:', e);
      return false;
    }
  }
  return !!ZH.state.supabase;
};

/* -------- Config Panel -------- */
function updateConfigStatus() {
  loadSupabaseConfig();
  var statusEl = ZH.$('#configStatus');
  if (!statusEl) return;
  if (ZH.state.supabaseUrl && ZH.state.supabaseAnonKey) {
    statusEl.textContent = '已连接 — ' + ZH.state.supabaseUrl.replace(/^https?:\/\//, '');
    statusEl.className = 'config-status connected';
    ZH.$('#configUrl').value = ZH.state.supabaseUrl;
    ZH.$('#configKey').value = ZH.state.supabaseAnonKey;
  } else {
    statusEl.textContent = '未配置数据库连接';
    statusEl.className = 'config-status disconnected';
  }
}

function openConfig() {
  updateConfigStatus();
  ZH.openOverlay('configOverlay');
  if (!ZH.state.supabaseUrl) ZH.$('#configUrl').focus();
}

function closeConfig() {
  ZH.closeOverlay('configOverlay');
}

ZH._initConfig = function() {
  // Save config
  ZH.$('#configSave').addEventListener('click', function() {
    var url = ZH.$('#configUrl').value.trim().replace(/\/+$/, '');
    var key = ZH.$('#configKey').value.trim();
    if (!url || !key) { ZH.showToast('请填写完整的 URL 和 Key', 'error'); return; }
    localStorage.setItem(STORAGE_KEY_URL, url);
    localStorage.setItem(STORAGE_KEY_KEY, key);
    loadSupabaseConfig();
    ZH.state.supabase = null;
    if (ZH.initSupabase()) {
      ZH.showToast('✅ 数据库连接成功！', 'success');
      updateConfigStatus();
      if (ZH.state.currentUser) {
        ZH.state.mgmtInitialized = false;
        ZH.loadUserProfile(ZH.state.currentUser);
      }
    } else {
      ZH.showToast('⚠️ 连接失败，请检查 URL 和 Key 是否正确', 'error');
    }
  });

  // Clear config
  ZH.$('#configClear').addEventListener('click', function() {
    ZH.showConfirm('清除配置', '确定要清除数据库配置吗？清除后物资管理功能将不可用。', '🗑️', function() {
      localStorage.removeItem(STORAGE_KEY_URL);
      localStorage.removeItem(STORAGE_KEY_KEY);
      ZH.state.supabaseUrl = '';
      ZH.state.supabaseAnonKey = '';
      ZH.state.supabase = null;
      ZH.$('#configUrl').value = '';
      ZH.$('#configKey').value = '';
      updateConfigStatus();
      ZH.showToast('配置已清除', 'info');
      if (ZH.state.currentUser && ZH.$('#userLogout')) ZH.$('#userLogout').click();
    });
  });

  // Toggle key visibility
  var keyVisible = false;
  var eyeOpen   = ZH.$('#toggleKeyVis .icon-eye-open');
  var eyeClosed = ZH.$('#toggleKeyVis .icon-eye-closed');
  ZH.$('#toggleKeyVis').addEventListener('click', function() {
    keyVisible = !keyVisible;
    ZH.$('#configKey').type = keyVisible ? 'text' : 'password';
    eyeOpen.style.display   = keyVisible ? 'none' : '';
    eyeClosed.style.display = keyVisible ? '' : 'none';
    this.title = keyVisible ? '隐藏密钥' : '显示密钥';
  });

  // Open/close
  ZH.$('#configTrigger').addEventListener('click', openConfig);
  ZH.$('#configClose').addEventListener('click', closeConfig);
  ZH.$('#configOverlay').addEventListener('click', function(e) {
    if (e.target === ZH.$('#configOverlay')) closeConfig();
  });
};

})();
