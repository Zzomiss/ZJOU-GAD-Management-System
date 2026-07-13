/* ========================================
   js/materials.js — Materials CRUD + Detail Overlay
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;
var matPage = 1, matPageSize = 20, matSortCol = 'updated_at', matSortDir = 'desc';

/* -------- Detail Overlay -------- */
var detailMaterialId = null;
var isDetailEditing = false;
var editingMaterialId = null;

ZH._openDetail = function(material) {
  detailMaterialId = material.id;
  ZH.$('#detailTitle').textContent = '📋 ' + material.name;
  var rows = [
    { label: '物资名称', value: material.name },
    { label: '规格/型号', value: material.spec || '—' },
    { label: '类别', value: material.category || '—' },
    { label: '当前库存', value: material.quantity + ' ' + (material.unit || '个') },
    { label: '单价', value: material.unit_price ? '¥' + Number(material.unit_price).toFixed(2) : '—' },
    { label: '供应商', value: material.supplier || '—' },
    { label: '存放位置', value: material.location || '—' },
    { label: '最低库存预警', value: material.min_stock + ' ' + (material.unit || '个') },
    { label: '备注', value: material.notes || '—' },
    { label: '最后更新', value: new Date(material.updated_at).toLocaleString('zh-CN') }
  ];
  var statusTag = '';
  if (material.quantity <= 0) statusTag = '<span class="tag red">已用完</span>';
  else if (material.quantity <= (material.min_stock || 5)) statusTag = '<span class="tag orange">低库存</span>';
  else statusTag = '<span class="tag green">正常</span>';
  rows.push({ label: '库存状态', value: statusTag });

  var html = '';
  for (var i = 0; i < rows.length; i++) {
    html += '<div class="detail-row"><span class="detail-label">' + rows[i].label + '</span><span class="detail-value">' + rows[i].value + '</span></div>';
  }
  ZH.$('#detailBody').innerHTML = html;
  ZH.openOverlay('detailOverlay');
  restoreDetailButtons();
};

function closeDetail() {
  ZH.closeOverlay('detailOverlay');
  detailMaterialId = null;
}

function restoreDetailButtons() {
  isDetailEditing = false;
  editingMaterialId = null;
  ZH.$('#btnDetailInbound').style.display = '';
  ZH.$('#btnDetailOutbound').style.display = '';
  ZH.$('#btnDetailDelete').style.display = '';
  ZH.$('#btnDetailEdit').style.display = '';
  ZH.$('#btnDetailEdit').textContent = '✏️ 编辑';
}

/* -------- Edit Mode -------- */
function enterEditMode(id) {
  if (!ZH.state.supabase) return;
  ZH.state.supabase.from('materials').select('*').eq('id', id).single().then(function(res) {
    if (!res.data) return;
    var m = res.data;
    isDetailEditing = true;
    editingMaterialId = id;
    ZH.$('#detailTitle').textContent = '✏️ 编辑物资';
    var cats = ZH.categories;
    var catOpts = '';
    for (var i = 0; i < cats.length; i++) {
      catOpts += '<option value="' + cats[i] + '"' + (m.category === cats[i] ? ' selected' : '') + '>' + cats[i] + '</option>';
    }
    ZH.$('#detailBody').innerHTML =
      '<div class="form-group"><label class="form-label">物资名称 <span style="color:red">*</span></label><input type="text" id="editName" class="mgmt-edit-input" value="' + ZH.escHtml(m.name) + '"></div>' +
      '<div class="form-row">' +
        '<div class="form-group"><label class="form-label">规格/型号</label><input type="text" id="editSpec" class="mgmt-edit-input" value="' + ZH.escHtml(m.spec || '') + '"></div>' +
        '<div class="form-group"><label class="form-label">类别</label><select id="editCategory" class="mgmt-edit-input">' + catOpts + '</select></div>' +
      '</div>' +
      '<div class="form-row">' +
        '<div class="form-group"><label class="form-label">当前库存</label><input type="number" id="editQuantity" class="mgmt-edit-input" value="' + m.quantity + '" min="0"></div>' +
        '<div class="form-group"><label class="form-label">单位</label><input type="text" id="editUnit" class="mgmt-edit-input" value="' + ZH.escHtml(m.unit || '个') + '"></div>' +
      '</div>' +
      '<div class="form-row">' +
        '<div class="form-group"><label class="form-label">单价（元）</label><input type="number" id="editPrice" class="mgmt-edit-input" value="' + (m.unit_price || '') + '" step="0.01"></div>' +
        '<div class="form-group"><label class="form-label">供应商</label><input type="text" id="editSupplier" class="mgmt-edit-input" value="' + ZH.escHtml(m.supplier || '') + '"></div>' +
      '</div>' +
      '<div class="form-row">' +
        '<div class="form-group"><label class="form-label">存放位置</label><input type="text" id="editLocation" class="mgmt-edit-input" value="' + ZH.escHtml(m.location || '') + '"></div>' +
        '<div class="form-group"><label class="form-label">最低库存预警值</label><input type="number" id="editMinStock" class="mgmt-edit-input" value="' + (m.min_stock || 5) + '" min="0"></div>' +
      '</div>' +
      '<div class="form-group"><label class="form-label">备注</label><textarea id="editNotes" class="mgmt-edit-input" style="min-height:64px;resize:vertical">' + ZH.escHtml(m.notes || '') + '</textarea></div>';
    ZH.$('#btnDetailInbound').style.display = 'none';
    ZH.$('#btnDetailOutbound').style.display = 'none';
    ZH.$('#btnDetailDelete').style.display = 'none';
    ZH.$('#btnDetailEdit').textContent = '💾 保存';
    ZH.openOverlay('detailOverlay');
  });
}

function saveMaterialEdit(id) {
  if (!ZH.state.supabase) return;
  var name = (document.getElementById('editName') ? document.getElementById('editName').value : '').trim();
  if (!name) { ZH.showToast('物资名称不能为空', 'error'); return; }
  var updates = {
    name: name,
    spec: (document.getElementById('editSpec') ? document.getElementById('editSpec').value : '').trim() || null,
    category: (document.getElementById('editCategory') ? document.getElementById('editCategory').value : '') || '其他',
    quantity: parseInt(document.getElementById('editQuantity') ? document.getElementById('editQuantity').value : 0) || 0,
    unit: (document.getElementById('editUnit') ? document.getElementById('editUnit').value : '').trim() || '个',
    unit_price: parseFloat(document.getElementById('editPrice') ? document.getElementById('editPrice').value : 0) || null,
    supplier: (document.getElementById('editSupplier') ? document.getElementById('editSupplier').value : '').trim() || null,
    location: (document.getElementById('editLocation') ? document.getElementById('editLocation').value : '').trim() || null,
    min_stock: parseInt(document.getElementById('editMinStock') ? document.getElementById('editMinStock').value : 0) || 5,
    notes: (document.getElementById('editNotes') ? document.getElementById('editNotes').value : '').trim() || null,
    updated_at: new Date().toISOString()
  };
  ZH.state.supabase.from('materials').update(updates).eq('id', id).then(function(res) {
    if (res.error) { ZH.showToast('保存失败: ' + res.error.message, 'error'); return; }
    restoreDetailButtons();
    closeDetail();
    ZH.showToast('物资信息已更新', 'success');
    fetchMaterials();
    ZH._updateLowStockBadge();
  });
}

function deleteMaterial(id) {
  if (!ZH.state.supabase) return;
  ZH.state.supabase.from('materials').delete().eq('id', id).then(function(res) {
    if (res.error) { ZH.showToast('删除失败: ' + res.error.message, 'error'); return; }
    ZH.showToast('物资已删除', 'success');
    fetchMaterials();
    ZH._updateLowStockBadge();
  });
}

/* -------- Materials List -------- */
function loadMaterials() {
  if (!ZH.requireAuth()) return;
  if (!ZH.state.supabase) { ZH.showToast('请先配置 Supabase 连接', 'error'); return; }
  matPage = 1;
  fetchMaterials();
}

function fetchMaterials() {
  var search = (ZH.$('#matSearch') ? ZH.$('#matSearch').value : '').trim().toLowerCase();
  var categoryFilter = (ZH.$('#matCategoryFilter') ? ZH.$('#matCategoryFilter').value : '');
  var stockFilter = (ZH.$('#matStockFilter') ? ZH.$('#matStockFilter').value : '');

  var query = ZH.state.supabase.from('materials').select('*', { count: 'exact' });
  if (categoryFilter) query = query.eq('category', categoryFilter);
  if (search) query = query.or('name.ilike.%' + search + '%,spec.ilike.%' + search + '%,location.ilike.%' + search + '%');

  // Server-side stock filtering
  if (stockFilter === 'zero') {
    query = query.lte('quantity', 0);
  }
  // For 'low' and 'normal', we need cross-column comparison (quantity vs min_stock).
  // Supabase JS client doesn't support this directly, so we fetch all matching rows
  // without pagination, filter client-side, then paginate.

  if (stockFilter === 'low' || stockFilter === 'normal') {
    // Fetch all matching rows (no range limit), filter client-side
    query = query.order(matSortCol, { ascending: matSortDir === 'asc' });
    query.then(function(res) {
      if (res.error) { console.error(res.error); return; }
      var materials = res.data || [];
      if (stockFilter === 'low') {
        materials = materials.filter(function(m) { return m.quantity > 0 && m.quantity <= (m.min_stock || 5); });
      } else if (stockFilter === 'normal') {
        materials = materials.filter(function(m) { return m.quantity > (m.min_stock || 5); });
      }
      var totalCount = materials.length;
      var paged = materials.slice((matPage - 1) * matPageSize, matPage * matPageSize);
      renderMaterialsTable(paged, totalCount);
    });
    return;
  }

  // Normal path: server-side pagination (no client-side stock filter needed)
  query = query.order(matSortCol, { ascending: matSortDir === 'asc' }).range((matPage - 1) * matPageSize, matPage * matPageSize - 1);

  query.then(function(res) {
    if (res.error) { console.error(res.error); return; }
    var materials = res.data || [];
    var count = res.count || materials.length;
    renderMaterialsTable(materials, count);
  });
}

function renderMaterialsTable(materials, totalCount) {
  var wrap = ZH.$('#materialsTableWrap');
  if (materials.length === 0) {
    wrap.innerHTML = '<div class="empty-state"><div class="empty-icon">📦</div><p>暂无物资记录，点击"新增物资"开始添加</p></div>';
    ZH.$('#materialsPagination').style.display = 'none';
    return;
  }

  function sortIndicator(col) {
    if (col !== matSortCol) return ' <span class="sort-arrow">↕</span>';
    return matSortDir === 'asc' ? ' <span class="sort-arrow">▲</span>' : ' <span class="sort-arrow">▼</span>';
  }

  var rows = '';
  for (var i = 0; i < materials.length; i++) {
    var m = materials[i];
    var qtyClass = '';
    if (m.quantity <= 0) qtyClass = 'low-stock';
    else if (m.quantity <= (m.min_stock || 5)) qtyClass = 'low-stock';
    rows += '<tr>' +
      '<td><strong>' + ZH.escHtml(m.name) + '</strong>' + (m.spec ? '<br><small style="color:var(--text-muted)">' + ZH.escHtml(m.spec) + '</small>' : '') + '</td>' +
      '<td><span class="tag">' + ZH.escHtml(m.category || '—') + '</span></td>' +
      '<td class="' + qtyClass + '">' + m.quantity + ' ' + ZH.escHtml(m.unit || '个') + '</td>' +
      '<td>' + (m.unit_price ? '¥' + Number(m.unit_price).toFixed(2) : '—') + '</td>' +
      '<td>' + ZH.escHtml(m.location || '—') + '</td>' +
      '<td><small>' + ZH.formatDate(m.updated_at) + '</small></td>' +
      '<td><div class="row-actions">' +
        '<button data-action="detail" data-id="' + m.id + '">详情</button>' +
        '<button data-action="inbound" data-id="' + m.id + '">入库</button>' +
        '<button data-action="edit" data-id="' + m.id + '">编辑</button>' +
        '<button class="danger" data-action="delete" data-id="' + m.id + '">删除</button>' +
      '</div></td></tr>';
  }

  var cols = [
    { col: 'name', label: '物资名称' },
    { col: 'category', label: '类别' },
    { col: 'quantity', label: '库存' },
    { col: 'unit_price', label: '单价' },
    { col: '', label: '存放位置' },
    { col: 'updated_at', label: '更新时间' },
    { col: '', label: '操作' }
  ];
  var thead = '<tr>';
  for (var c = 0; c < cols.length; c++) {
    var cls = matSortCol === cols[c].col ? 'sorted' : '';
    var sortAttr = cols[c].col ? ' data-sort="' + cols[c].col + '"' : '';
    thead += '<th class="' + cls + '"' + sortAttr + '>' + cols[c].label + (cols[c].col ? sortIndicator(cols[c].col) : '') + '</th>';
  }
  thead += '</tr>';
  wrap.innerHTML = '<table><thead>' + thead + '</thead><tbody>' + rows + '</tbody></table>';

  // Sort headers
  wrap.querySelectorAll('th[data-sort]').forEach(function(th) {
    th.addEventListener('click', function() {
      var col = th.getAttribute('data-sort');
      if (matSortCol === col) matSortDir = matSortDir === 'asc' ? 'desc' : 'asc';
      else { matSortCol = col; matSortDir = 'asc'; }
      fetchMaterials();
    });
  });

  // Action buttons
  wrap.querySelectorAll('[data-action]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var action = btn.getAttribute('data-action');
      var id = btn.getAttribute('data-id');
      if (action === 'detail') { ZH._openMaterialDetail(id); }
      else if (action === 'inbound') { ZH.switchMgmtTab('mgmt-inbound'); ZH.$('#inboundMaterialId').value = id; }
      else if (action === 'edit') { detailMaterialId = id; enterEditMode(id); }
      else if (action === 'delete') { ZH.showConfirm('删除物资', '确定要删除该物资吗？', '🗑️', function() { deleteMaterial(id); }); }
    });
  });

  ZH._renderPagination('materialsPagination', totalCount, matPage, matPageSize, function(p) {
    matPage = p; fetchMaterials();
    ZH.$('#mgmt-materials').scrollIntoView({ behavior: 'smooth' });
  });
}

/* -------- Detail Overlay Events -------- */
ZH._initMaterials = function() {
  // Detail close
  ZH.$('#detailClose').addEventListener('click', closeDetail);
  ZH.$('#detailOverlay').addEventListener('click', function(e) {
    if (e.target === ZH.$('#detailOverlay')) closeDetail();
  });

  // Detail actions
  ZH.$('#btnDetailEdit').addEventListener('click', function() {
    if (isDetailEditing) { saveMaterialEdit(editingMaterialId); }
    else { if (detailMaterialId) { editingMaterialId = detailMaterialId; enterEditMode(detailMaterialId); } }
  });
  ZH.$('#btnDetailInbound').addEventListener('click', function() {
    if (!detailMaterialId || isDetailEditing) return;
    var preselectedId = detailMaterialId;
    closeDetail();
    ZH.switchMgmtTab('mgmt-inbound');
    // _loadInboundForm runs async — wait for it to finish before preselecting
    ZH._loadInboundForm(function() {
      var sel = ZH.$('#inboundMaterialId');
      if (sel) sel.value = preselectedId;
    });
  });
  ZH.$('#btnDetailOutbound').addEventListener('click', function() {
    if (!detailMaterialId || isDetailEditing) return;
    var preselectedId = detailMaterialId;
    closeDetail();
    // Switch UI to management → outbound without calling _loadOutboundForm twice
    ZH.$$('.mgmt-section').forEach(function(s) { s.classList.remove('active'); });
    var target = document.getElementById('mgmt-outbound');
    if (target) target.classList.add('active');
    ZH.$$('.mgmt-nav').forEach(function(n) {
      n.classList.toggle('active', n.getAttribute('data-section') === 'mgmt-outbound');
    });
    var heroSection = ZH.$('#mainContent').querySelector('.hero');
    var tutorialContentDiv = ZH.$$('.content')[0];
    var mgmtContent = ZH.$('#mgmtContent');
    if (heroSection) heroSection.style.display = 'none';
    if (tutorialContentDiv) tutorialContentDiv.style.display = 'none';
    if (mgmtContent) mgmtContent.style.display = 'block';
    // Load form once with pre-selection callback
    ZH._loadOutboundForm(function() {
      var sel = ZH.$('#outboundMaterialId');
      if (sel) { sel.value = preselectedId; ZH._updateOutboundStockInfo(); }
    });
  });
  ZH.$('#btnDetailDelete').addEventListener('click', function() {
    if (!detailMaterialId || isDetailEditing) return;
    var id = detailMaterialId;
    closeDetail();
    ZH.showConfirm('删除物资', '确定要删除该物资吗？此操作不可恢复，相关出入库记录将保留但会断开关联。', '🗑️', function() { deleteMaterial(id); });
  });

  // Material search/filter listeners
  var matSearch = ZH.$('#matSearch');
  var matCatFilter = ZH.$('#matCategoryFilter');
  var matStockFilter = ZH.$('#matStockFilter');
  if (matSearch) matSearch.addEventListener('input', function() { matPage = 1; fetchMaterials(); });
  if (matCatFilter) matCatFilter.addEventListener('change', function() { matPage = 1; fetchMaterials(); });
  if (matStockFilter) matStockFilter.addEventListener('change', function() { matPage = 1; fetchMaterials(); });

  // Add material button
  var btnAdd = ZH.$('#btnAddMaterial');
  if (btnAdd) btnAdd.addEventListener('click', function() {
    if (!ZH.requireAuth()) return;
    ZH.switchMgmtTab('mgmt-inbound');
    ZH.$('#inboundMode').value = 'new';
    ZH.$('#inboundExistingGroup').style.display = 'none';
    ZH.$('#inboundNewFields').style.display = 'block';
  });
};

// Expose
ZH._loadMaterials = loadMaterials;
ZH._renderMaterialsTable = renderMaterialsTable;
ZH._fetchMaterials = fetchMaterials;
ZH._deleteMaterial = deleteMaterial;

})();
