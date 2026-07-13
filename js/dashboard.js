/* ========================================
   js/dashboard.js — Dashboard & Stats
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;
var categories = ['办公用品', '活动装饰', '食品饮料', '打印耗材', '电子设备', '清洁用品', '其他'];

/* -------- Categories -------- */
function loadCategories() {
  var filters = [ZH.$('#matCategoryFilter'), ZH.$('#inbCategory')];
  filters.forEach(function(sel) {
    if (!sel) return;
    var currentVal = sel.value;
    if (sel.id === 'matCategoryFilter') {
      sel.innerHTML = '<option value="">全部类别</option>' + categories.map(function(c) { return '<option value="' + c + '">' + c + '</option>'; }).join('');
    } else {
      sel.innerHTML = categories.map(function(c) { return '<option value="' + c + '">' + c + '</option>'; }).join('');
    }
    if (currentVal) sel.value = currentVal;
  });
}

/* -------- Load Dashboard -------- */
function loadDashboard() {
  if (!ZH.requireAuth()) return;
  if (!ZH.state.supabase) { ZH.showToast('请先配置 Supabase 连接', 'error'); return; }

  ZH.state.supabase.from('materials').select('*').then(function(res) {
    if (res.error) { console.error(res.error); return; }
    var materials = res.data || [];
    var totalTypes  = materials.length;
    var totalQty    = materials.reduce(function(s, m) { return s + (m.quantity || 0); }, 0);
    var lowCount    = materials.filter(function(m) { return m.quantity > 0 && m.quantity <= (m.min_stock || 5); }).length;
    var totalValue  = materials.reduce(function(s, m) { return s + (m.quantity || 0) * (m.unit_price || 0); }, 0);

    ZH.$('#statTotal').textContent = totalTypes;
    ZH.$('#statItems').textContent = totalQty;
    ZH.$('#statLow').textContent   = lowCount;
    ZH.$('#statValue').textContent = totalValue.toFixed(2);

    // Low stock table
    var lowItems = materials.filter(function(m) { return m.quantity <= (m.min_stock || 5); });
    var wrap = ZH.$('#lowStockTableWrap');
    if (lowItems.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><div class="empty-icon">🎉</div><p>暂无低库存预警，所有物资库存充足</p></div>';
    } else {
      var rows = '';
      for (var i = 0; i < lowItems.length; i++) {
        var m = lowItems[i];
        var cls = m.quantity <= 0 ? 'low-stock' : '';
        rows += '<tr><td>' + ZH.escHtml(m.name) + '</td><td>' + ZH.escHtml(m.spec || '—') + '</td><td class="' + cls + '">' + m.quantity + ' ' + ZH.escHtml(m.unit || '个') + '</td><td>' + (m.min_stock || 5) + '</td><td>' + ZH.escHtml(m.location || '—') + '</td><td><div class="row-actions"><button data-action="detail" data-id="' + m.id + '">详情</button><button data-action="inbound" data-id="' + m.id + '">入库</button></div></td></tr>';
      }
      wrap.innerHTML = '<table><thead><tr><th>物资名称</th><th>规格</th><th>当前库存</th><th>最低库存</th><th>存放位置</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table>';
      wrap.querySelectorAll('[data-action="detail"]').forEach(function(btn) {
        btn.addEventListener('click', function() { openMaterialDetail(btn.getAttribute('data-id')); });
      });
      wrap.querySelectorAll('[data-action="inbound"]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          ZH.switchMgmtTab('mgmt-inbound');
          var sel = ZH.$('#inboundMaterialId');
          if (sel) sel.value = btn.getAttribute('data-id');
        });
      });
    }
  });

  // Recent records
  ZH.state.supabase.rpc('get_recent_records', {}).then(function(res) {
    var wrap = ZH.$('#recentRecordsWrap');
    if (res.error) {
      Promise.all([
        ZH.state.supabase.from('inbound_records').select('*').order('created_at', { ascending: false }).limit(5),
        ZH.state.supabase.from('outbound_records').select('*').order('created_at', { ascending: false }).limit(5)
      ]).then(function(results) {
        var records = [];
        (results[0].data || []).forEach(function(r) { r._type = '入库'; records.push(r); });
        (results[1].data || []).forEach(function(r) { r._type = '出库'; records.push(r); });
        records.sort(function(a, b) { return new Date(b.created_at) - new Date(a.created_at); });
        records = records.slice(0, 5);
        renderRecentRecords(wrap, records);
      });
      return;
    }
    renderRecentRecords(wrap, res.data || []);
  });
}

function renderRecentRecords(wrap, records) {
  if (records.length === 0) {
    wrap.innerHTML = '<div class="empty-state"><div class="empty-icon">📝</div><p>暂无出入库记录</p></div>';
    return;
  }
  var rows = '';
  for (var i = 0; i < records.length; i++) {
    var r = records[i];
    var typeTag = r._type === '入库' ? '<span class="tag green">入库</span>' : '<span class="tag orange">出库</span>';
    rows += '<tr><td>' + ZH.formatDate(r.created_at) + '</td><td>' + typeTag + '</td><td>' + ZH.escHtml(r.material_name || '—') + '</td><td>' + r.quantity + '</td><td>' + ZH.escHtml(r.operator || '—') + '</td></tr>';
  }
  wrap.innerHTML = '<table><thead><tr><th>时间</th><th>类型</th><th>物资名称</th><th>数量</th><th>经办人</th></tr></thead><tbody>' + rows + '</tbody></table>';
}

function updateLowStockBadge() {
  if (!ZH.state.supabase || !ZH.state.currentUser) return;
  // Fetch all materials and filter client-side for cross-column comparison
  // (Supabase JS client doesn't support comparing two columns directly)
  ZH.state.supabase.from('materials').select('id,quantity,min_stock').then(function(res) {
    var items = res.data || [];
    var count = items.filter(function(m) {
      return m.quantity > 0 && m.quantity <= (m.min_stock || 5);
    }).length;
    var badge = ZH.$('#lowStockBadge');
    if (badge) { badge.textContent = count; badge.style.display = count > 0 ? 'inline-flex' : 'none'; }
  });
}

function openMaterialDetail(id) {
  if (!ZH.state.supabase) return;
  ZH.state.supabase.from('materials').select('*').eq('id', id).single().then(function(res) {
    if (res.data) ZH._openDetail(res.data);
  });
}

/* -------- Init -------- */
ZH._initManagement = function() {
  loadCategories();
  ZH.switchMgmtTab('mgmt-dashboard');
  updateLowStockBadge();
  setInterval(updateLowStockBadge, 60000);
};

// Expose
ZH.categories = categories;
ZH._loadDashboard = loadDashboard;
ZH._updateLowStockBadge = updateLowStockBadge;
ZH._openMaterialDetail = openMaterialDetail;

})();
