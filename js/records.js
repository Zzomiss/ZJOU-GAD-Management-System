/* ========================================
   js/records.js — Records + Pagination + CSV Export
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;
var recPage = 1, recPageSize = 20;

/* -------- Pagination -------- */
ZH._renderPagination = function(containerId, totalCount, page, pageSize, onChange) {
  var container = document.getElementById(containerId);
  if (!container) return;
  var totalPages = Math.ceil(totalCount / pageSize);
  if (totalPages <= 1) { container.style.display = 'none'; return; }
  container.style.display = 'flex';

  var html = '';
  html += '<button' + (page <= 1 ? ' disabled' : '') + ' data-p="' + (page - 1) + '">◀</button>';
  html += '<span class="page-info">第 ' + page + ' / ' + totalPages + ' 页（共 ' + totalCount + ' 条）</span>';
  html += '<button' + (page >= totalPages ? ' disabled' : '') + ' data-p="' + (page + 1) + '">▶</button>';
  container.innerHTML = html;
  container.querySelectorAll('button[data-p]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var p = parseInt(btn.getAttribute('data-p'));
      if (p > 0 && p <= totalPages) onChange(p);
    });
  });
};

/* -------- CSV Export -------- */
function exportCSV(filename, headers, rows) {
  var bom = '﻿';
  var csv = bom + headers.join(',') + '\n';
  csv += rows.map(function(row) {
    return row.map(function(cell) { return '"' + String(cell || '').replace(/"/g, '""') + '"'; }).join(',');
  }).join('\n');
  var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = filename + '.csv'; a.click();
  URL.revokeObjectURL(url);
}

/* -------- Records -------- */
function loadRecords() {
  if (!ZH.requireAuth()) return;
  if (!ZH.state.supabase) { ZH.showToast('请先配置 Supabase 连接', 'error'); return; }
  recPage = 1;
  fetchRecords();
}

function fetchRecords() {
  var search = (ZH.$('#recSearch') ? ZH.$('#recSearch').value : '').trim().toLowerCase();
  var typeFilter = (ZH.$('#recTypeFilter') ? ZH.$('#recTypeFilter').value : '');

  var promises = [];
  if (!typeFilter || typeFilter === 'inbound') {
    promises.push(ZH.state.supabase.from('inbound_records').select('*', { count: 'exact' }).order('created_at', { ascending: false }));
  }
  if (!typeFilter || typeFilter === 'outbound') {
    promises.push(ZH.state.supabase.from('outbound_records').select('*', { count: 'exact' }).order('created_at', { ascending: false }));
  }

  Promise.all(promises).then(function(results) {
    var records = [];
    results.forEach(function(r) {
      (r.data || []).forEach(function(item) {
        item._type = item.recipient !== undefined ? '出库' : '入库';
        records.push(item);
      });
    });

    if (search) {
      records = records.filter(function(r) {
        return (r.material_name || '').toLowerCase().indexOf(search) !== -1 ||
               (r.operator || '').toLowerCase().indexOf(search) !== -1 ||
               (r.recipient || '').toLowerCase().indexOf(search) !== -1;
      });
    }

    records.sort(function(a, b) { return new Date(b.created_at) - new Date(a.created_at); });
    var totalCount = records.length;
    var paged = records.slice((recPage - 1) * recPageSize, recPage * recPageSize);
    renderRecordsTable(paged, totalCount);
  });
}

function renderRecordsTable(records, totalCount) {
  var wrap = ZH.$('#recordsTableWrap');
  if (records.length === 0) {
    wrap.innerHTML = '<div class="empty-state"><div class="empty-icon">📝</div><p>暂无出入库记录</p></div>';
    ZH.$('#recordsPagination').style.display = 'none';
    return;
  }
  var rows = '';
  for (var i = 0; i < records.length; i++) {
    var r = records[i];
    var typeTag = r._type === '入库' ? '<span class="tag green">📥 入库</span>' : '<span class="tag orange">📤 出库</span>';
    rows += '<tr>' +
      '<td>' + ZH.formatDate(r.created_at) + '</td>' +
      '<td>' + typeTag + '</td>' +
      '<td>' + ZH.escHtml(r.material_name || '—') + '</td>' +
      '<td>' + r.quantity + '</td>' +
      '<td>' + (r.total_price ? '¥' + Number(r.total_price).toFixed(2) : (r.unit_price ? '¥' + Number(r.unit_price).toFixed(2) : '—')) + '</td>' +
      '<td>' + ZH.escHtml(r.operator || '—') + '</td>' +
      '<td>' + ZH.escHtml(r.recipient || '—') + '</td>' +
      '<td><small>' + ZH.escHtml(r.notes || '—') + '</small></td>' +
      '</tr>';
  }
  wrap.innerHTML = '<table><thead><tr><th>时间</th><th>类型</th><th>物资名称</th><th>数量</th><th>金额</th><th>经办人</th><th>领用人</th><th>备注</th></tr></thead><tbody>' + rows + '</tbody></table>';

  ZH._renderPagination('recordsPagination', totalCount, recPage, recPageSize, function(p) {
    recPage = p; fetchRecords();
    ZH.$('#mgmt-records').scrollIntoView({ behavior: 'smooth' });
  });
}

/* -------- Event Bindings -------- */
ZH._initRecords = function() {
  var recSearch = ZH.$('#recSearch');
  var recTypeFilter = ZH.$('#recTypeFilter');
  if (recSearch) recSearch.addEventListener('input', function() { recPage = 1; fetchRecords(); });
  if (recTypeFilter) recTypeFilter.addEventListener('change', function() { recPage = 1; fetchRecords(); });

  // Export buttons
  var btnExportCSV = ZH.$('#btnExportCSV');
  if (btnExportCSV) btnExportCSV.addEventListener('click', function() {
    if (!ZH.requireAuth()) return;
    if (!ZH.state.supabase) return;
    ZH.state.supabase.from('materials').select('*').order('name').then(function(res) {
      if (!res.data || res.data.length === 0) { ZH.showToast('没有数据可导出', 'info'); return; }
      exportCSV('物资列表_' + new Date().toISOString().slice(0,10),
        ['物资名称','规格','类别','库存','单位','单价','供应商','存放位置','最低库存','更新时间'],
        res.data.map(function(m) { return [m.name, m.spec, m.category, m.quantity, m.unit, m.unit_price, m.supplier, m.location, m.min_stock, ZH.formatDate(m.updated_at)]; }));
      ZH.showToast('导出成功！', 'success');
    });
  });

  var btnExportRecords = ZH.$('#btnExportRecords');
  if (btnExportRecords) btnExportRecords.addEventListener('click', function() {
    if (!ZH.requireAuth()) return;
    if (!ZH.state.supabase) return;
    var EXPORT_LIMIT = 2000;
    Promise.all([
      ZH.state.supabase.from('inbound_records').select('*', { count: 'exact' }).order('created_at', { ascending: false }).limit(EXPORT_LIMIT),
      ZH.state.supabase.from('outbound_records').select('*', { count: 'exact' }).order('created_at', { ascending: false }).limit(EXPORT_LIMIT)
    ]).then(function(results) {
      var records = [];
      var totalInbound  = (results[0].count || 0);
      var totalOutbound = (results[1].count || 0);
      (results[0].data || []).forEach(function(r) { r._type = '入库'; records.push(r); });
      (results[1].data || []).forEach(function(r) { r._type = '出库'; records.push(r); });
      records.sort(function(a, b) { return new Date(b.created_at) - new Date(a.created_at); });
      if (records.length === 0) { ZH.showToast('没有数据可导出', 'info'); return; }
      exportCSV('出入库记录_' + new Date().toISOString().slice(0,10),
        ['时间','类型','物资名称','数量','单价','总价','供应商','经办人','领用人','用途','备注'],
        records.map(function(r) { return [ZH.formatDate(r.created_at), r._type, r.material_name, r.quantity, r.unit_price, r.total_price, r.supplier, r.operator, r.recipient, r.purpose, r.notes]; }));
      // Warn if data was truncated
      if (totalInbound > EXPORT_LIMIT || totalOutbound > EXPORT_LIMIT) {
        ZH.showToast('⚠️ 记录总数超过 ' + EXPORT_LIMIT + ' 条，仅导出最近 ' + EXPORT_LIMIT + ' 条', 'info');
      } else {
        ZH.showToast('导出成功！共 ' + records.length + ' 条记录', 'success');
      }
    });
  });
};

// Expose
ZH._loadRecords = loadRecords;

})();
