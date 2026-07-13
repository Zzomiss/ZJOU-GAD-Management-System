/* ========================================
   js/auth.js — Supabase Auth (Login/Register/Logout/Session)
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;

ZH.state.currentUser    = null;
ZH.state.currentProfile = null;
ZH.state.mgmtInitialized = false;

/* -------- Auth UI -------- */
function showAuth(tab) {
  tab = tab || 'login';
  ZH.openOverlay('authOverlay');
  setAuthTab(tab);
  ZH.$('#authError').style.display = 'none';
  ZH.$('#authEmail').value = '';
  ZH.$('#authPassword').value = '';
  ZH.$('#authDisplayName').value = '';
}

function closeAuth() {
  ZH.closeOverlay('authOverlay');
}

function setAuthTab(tab) {
  var isLogin = tab === 'login';
  ZH.$$('#authTabs .auth-tab').forEach(function(t) {
    t.classList.toggle('active', t.getAttribute('data-tab') === tab);
  });
  ZH.$('#authTitle').textContent = isLogin ? '🔐 登录物资管理系统' : '📝 注册账号';
  ZH.$('#authSubtitle').textContent = isLogin ? '使用账号密码登录以管理物资' : '创建新账号以加入物资管理系统';
  ZH.$('#authSubmit').textContent = isLogin ? '登 录' : '注 册';
  ZH.$('#authNameGroup').style.display = isLogin ? 'none' : 'block';
  ZH.$('#authRoleGroup').style.display = isLogin ? 'none' : 'block';
  ZH.$('#authError').style.display = 'none';
}

function showAuthError(msg) {
  ZH.$('#authError').textContent = msg;
  ZH.$('#authError').style.display = 'block';
}

/* -------- Auth Operations -------- */
function upsertProfile(user, displayName, role) {
  if (!ZH.state.supabase) return Promise.resolve();
  return ZH.state.supabase.from('profiles').upsert({
    id: user.id,
    email: user.email,
    display_name: displayName || (user.user_metadata && user.user_metadata.display_name) || user.email,
    role: role || (user.user_metadata && user.user_metadata.role) || 'member'
  }).then(function(r) {
    if (r.error) {
      console.error('Profile upsert 失败:', r.error);
      ZH.showToast('用户资料保存失败，部分功能可能受限', 'error');
    }
  });
}

ZH.loadUserProfile = function(user) {
  ZH.state.currentUser = user;
  if (!ZH.state.supabase) return;
  ZH.state.supabase.from('profiles').select('*').eq('id', user.id).single().then(function(res) {
    if (res.data) {
      ZH.state.currentProfile = res.data;
    } else {
      ZH.state.currentProfile = {
        id: user.id,
        email: user.email,
        display_name: (user.user_metadata && user.user_metadata.display_name) || user.email.split('@')[0],
        role: (user.user_metadata && user.user_metadata.role) || 'member'
      };
      upsertProfile(user, ZH.state.currentProfile.display_name, ZH.state.currentProfile.role);
    }
    updateUserUI();
  });
};

function updateUserUI() {
  var badge  = ZH.$('#userBadge');
  var avatar = ZH.$('#userAvatar');
  var name   = ZH.$('#userName');
  var role   = ZH.$('#userRole');

  if (ZH.state.currentProfile) {
    badge.style.display = 'flex';
    name.textContent   = ZH.state.currentProfile.display_name || ZH.state.currentUser.email;
    role.textContent   = ZH.state.currentProfile.role === 'teacher' ? '👨‍🏫 老师' : '👤 部门成员';
    avatar.textContent = (ZH.state.currentProfile.display_name || '?')[0].toUpperCase();
    if (!ZH.state.mgmtInitialized) {
      ZH.state.mgmtInitialized = true;
      ZH._initManagement();
    }
  }
}

/* -------- Session -------- */
function checkSession() {
  if (!ZH.initSupabase()) return;
  ZH.state.supabase.auth.getSession().then(function(res) {
    if (res.data && res.data.session) {
      ZH.loadUserProfile(res.data.session.user);
    }
  });
  ZH.state.supabase.auth.onAuthStateChange(function(event, session) {
    if (event === 'SIGNED_IN' && session) {
      ZH.loadUserProfile(session.user);
    } else if (event === 'SIGNED_OUT') {
      ZH.state.currentUser = null;
      ZH.state.currentProfile = null;
      ZH.state.mgmtInitialized = false;
      ZH.$('#userBadge').style.display = 'none';
      ZH.$('#mgmtContent').style.display = 'none';
      var hero = ZH.$('#mainContent').querySelector('.hero');
      var tutorialContent = ZH.$$('.content')[0];
      if (hero) hero.style.display = '';
      if (tutorialContent) tutorialContent.style.display = '';
    }
  });
}

/* -------- Auth Guard -------- */
ZH.requireAuth = function(cb) {
  if (!ZH.state.supabaseUrl || !ZH.state.supabaseAnonKey) {
    ZH.showToast('请先配置数据库连接', 'info');
    ZH.openOverlay('configOverlay');
    return false;
  }
  if (!ZH.state.currentUser || !ZH.state.supabase) {
    ZH.showToast('请先登录物资管理系统', 'info');
    showAuth('login');
    return false;
  }
  if (typeof cb === 'function') cb();
  return true;
};

/* -------- Event Bindings -------- */
ZH._initAuth = function() {
  // Auth overlay listeners
  ZH.$('#authOverlay').addEventListener('click', function(e) {
    if (e.target === ZH.$('#authOverlay')) closeAuth();
  });

  ZH.$$('#authTabs .auth-tab').forEach(function(t) {
    t.addEventListener('click', function() { setAuthTab(t.getAttribute('data-tab')); });
  });

  ZH.$('#authSubmit').addEventListener('click', function() {
    var activeTab = ZH.$$('#authTabs .auth-tab.active')[0];
    var isLogin = activeTab && activeTab.getAttribute('data-tab') === 'login';
    var email = ZH.$('#authEmail').value.trim();
    var password = ZH.$('#authPassword').value.trim();

    if (!email || !password) { showAuthError('请填写邮箱和密码'); return; }
    if (password.length < 6) { showAuthError('密码至少需要6位'); return; }

    if (!ZH.initSupabase()) {
      ZH.showToast('请先配置数据库连接', 'info');
      closeAuth();
      setTimeout(function() { ZH.openOverlay('configOverlay'); }, 400);
      return;
    }

    ZH.$('#authSubmit').disabled = true;
    ZH.$('#authSubmit').textContent = '处理中...';

    if (isLogin) {
      ZH.state.supabase.auth.signInWithPassword({ email: email, password: password }).then(function(res) {
        ZH.$('#authSubmit').disabled = false;
        ZH.$('#authSubmit').textContent = '登 录';
        if (res.error) { showAuthError(res.error.message); return; }
        closeAuth();
        ZH.loadUserProfile(res.data.user);
        ZH.showToast('登录成功！', 'success');
      });
    } else {
      var displayName = ZH.$('#authDisplayName').value.trim();
      var role = ZH.$('#authRole').value;
      if (!displayName) { showAuthError('请填写显示名称'); ZH.$('#authSubmit').disabled = false; ZH.$('#authSubmit').textContent = '注 册'; return; }

      ZH.state.supabase.auth.signUp({ email: email, password: password, options: { data: { display_name: displayName, role: role } } }).then(function(res) {
        ZH.$('#authSubmit').disabled = false;
        ZH.$('#authSubmit').textContent = '注 册';
        // 调试：打印完整响应
        console.log('SignUp 响应:', JSON.stringify(res, null, 2));
        if (res.error) { showAuthError(res.error.message); return; }
        if (!res.data || !res.data.user) {
          // 邮箱验证开启 + 用户已存在或已被限制 → 不暴露具体原因
          showAuthError('注册请求已提交。如邮箱未验证，请检查收件箱（含垃圾邮件）并点击确认链接');
          return;
        }
        if (res.data.user) {
          // 检查是否获得了 session（邮箱验证关闭时有 session，开启时无）
          if (res.data.session) {
            // 邮箱验证已关闭，直接登录
            upsertProfile(res.data.user, displayName, role).then(function() {
              closeAuth();
              ZH.loadUserProfile(res.data.user);
              ZH.showToast('注册成功！欢迎 ' + displayName, 'success');
            }).catch(function(err) {
              console.error('Profile creation error:', err);
              closeAuth();
              ZH.loadUserProfile(res.data.user);
              ZH.showToast('注册成功，但资料保存失败，请稍后更新', 'error');
            });
          } else {
            // 邮箱验证开启中，需要先去邮箱确认
            closeAuth();
            ZH.showToast('📧 请检查邮箱，点击确认链接后即可登录', 'info');
          }
        }
      });
    }
  });

  // Logout
  ZH.$('#userLogout').addEventListener('click', function() {
    if (!ZH.state.supabase) return;
    ZH.state.supabase.auth.signOut().then(function() {
      ZH.state.currentUser = null;
      ZH.state.currentProfile = null;
      ZH.state.mgmtInitialized = false;
      ZH.$('#userBadge').style.display = 'none';
      ZH.$('#mgmtContent').style.display = 'none';
      var hero = ZH.$('#mainContent').querySelector('.hero');
      var tutorialContent = ZH.$$('.content')[0];
      if (hero) hero.style.display = '';
      if (tutorialContent) tutorialContent.style.display = '';
      ZH.showToast('已退出登录', 'info');
    });
  });

  // Kick off session check
  setTimeout(checkSession, 500);
};

})();
