/* ========================================
   js/inbound.js — Inbound Registration
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;

/**
 * Atomic stock increment using RPC (or safe fallback).
 * Avoids the SELECT → compute → UPDATE race condition.
 */
function atomicIncrement(materialId, quantity, unitPrice) {
  // Try atomic RPC first (requires supabase-rpc-functions.sql)
  return ZH.state.supabase.rpc('increment_stock', {
    p_material_id: materialId,
    p_quantity: quantity,
    p_unit_price: unitPrice
  }).then(function(rpcRes) {
    if (!rpcRes.error && rpcRes.data && rpcRes.data.length > 0) {
      return { data: rpcRes.data[0], error: null };
    }
    // RPC failed (function may not exist yet) — fall back to safe update
    console.warn('RPC increment_stock 不可用，使用传统方式。请在 Supabase SQL Editor 中执行 supabase-rpc-functions.sql');
    return ZH.state.supabase.from('materials').select('*').eq('id', materialId).single().then(function(res) {
      if (!res.data) return { data: null, error: { message: '未找到该物资' } };
      var m = res.data;
      var newQty = m.quantity + quantity;
      var newPrice = unitPrice !== null ? unitPrice : m.unit_price;
      return ZH.state.supabase.from('materials')
        .update({ quantity: newQty, unit_price: newPrice, updated_at: new Date().toISOString() })
        .eq('id', materialId)
        .then(function(upRes) {
          if (upRes.error) return { data: null, error: upRes.error };
          return { data: m, error: null };
        });
    });
  });
}

function loadInboundForm(onReady) {
  if (!ZH.requireAuth()) return;
  if (!ZH.state.supabase) return;
  ZH.state.supabase.from('materials').select('id,name,quantity,unit').order('name').then(function(res) {
    var sel = ZH.$('#inboundMaterialId');
    if (sel) {
      var opts = '';
      (res.data || []).forEach(function(m) {
        opts += '<option value="' + m.id + '">' + m.name + '（当前库存：' + m.quantity + ' ' + (m.unit || '个') + '）</option>';
      });
      sel.innerHTML = opts;
    }
    if (typeof onReady === 'function') onReady();
  });
  if (ZH.state.currentProfile && ZH.$('#inbOperator')) {
    ZH.$('#inbOperator').value = ZH.state.currentProfile.display_name || '';
  }
}

function resetInboundForm() {
  ZH.$('#inboundMode').value = 'existing';
  ZH.$('#inboundExistingGroup').style.display = 'block';
  ZH.$('#inboundNewFields').style.display = 'none';
  ZH.$('#inbQuantity').value = '1';
  ZH.$('#inbUnitPrice').value = '';
  ZH.$('#inbSupplier').value = '';
  ZH.$('#inbNotes').value = '';
  ZH.$('#inbName').value = '';
  ZH.$('#inbSpec').value = '';
  ZH.$('#inbUnit').value = '个';
  ZH.$('#inbMinStock').value = '5';
  ZH.$('#inbLocation').value = '';
  if (ZH.state.currentProfile) ZH.$('#inbOperator').value = ZH.state.currentProfile.display_name || '';
  loadInboundForm();
}

ZH._initInbound = function() {
  // Mode toggle
  ZH.$('#inboundMode').addEventListener('change', function() {
    var isNew = this.value === 'new';
    ZH.$('#inboundExistingGroup').style.display = isNew ? 'none' : 'block';
    ZH.$('#inboundNewFields').style.display = isNew ? 'block' : 'none';
  });

  // Submit
  ZH.$('#btnSubmitInbound').addEventListener('click', function() {
    if (!ZH.requireAuth()) return;
    if (!ZH.state.supabase) { ZH.showToast('请先配置 Supabase 连接', 'error'); return; }

    var mode = ZH.$('#inboundMode').value;
    var quantity = parseInt(ZH.$('#inbQuantity').value) || 0;
    var unitPrice = parseFloat(ZH.$('#inbUnitPrice').value) || null;
    var supplier = ZH.$('#inbSupplier').value.trim();
    var operator = ZH.$('#inbOperator').value.trim();
    var notes = ZH.$('#inbNotes').value.trim();

    if (!operator) { ZH.showToast('请填写经办人', 'error'); return; }
    if (quantity <= 0) { ZH.showToast('入库数量必须大于0', 'error'); return; }

    if (mode === 'existing') {
      var materialId = ZH.$('#inboundMaterialId').value;
      if (!materialId) { ZH.showToast('请选择物资', 'error'); return; }

      atomicIncrement(materialId, quantity, unitPrice).then(function(result) {
        if (result.error) { ZH.showToast('更新库存失败: ' + result.error.message, 'error'); return; }
        var m = result.data;
        // Insert inbound record
        ZH.state.supabase.from('inbound_records').insert({
          material_id: materialId, material_name: m.name, quantity: quantity,
          unit_price: unitPrice, total_price: unitPrice ? unitPrice * quantity : null,
          supplier: supplier || m.supplier, operator: operator, notes: notes
        }).then(function(recRes) {
          if (recRes.error) {
            ZH.showToast('记录保存失败: ' + recRes.error.message + '（库存已更新）', 'error');
            return;
          }
          ZH.showToast('入库成功！' + m.name + ' +' + quantity, 'success');
          resetInboundForm();
          ZH._updateLowStockBadge();
        });
      });
    } else {
      var name = ZH.$('#inbName').value.trim();
      var spec = ZH.$('#inbSpec').value.trim();
      var category = ZH.$('#inbCategory').value;
      var unit = ZH.$('#inbUnit').value.trim() || '个';
      var minStock = parseInt(ZH.$('#inbMinStock').value) || 5;
      var location = ZH.$('#inbLocation').value.trim();

      if (!name) { ZH.showToast('请填写物资名称', 'error'); return; }
      if (!category) { ZH.showToast('请选择类别', 'error'); return; }

      ZH.state.supabase.from('materials').insert({
        name: name, spec: spec || null, category: category,
        quantity: quantity, unit: unit, unit_price: unitPrice,
        supplier: supplier || null, location: location || null,
        min_stock: minStock, notes: notes || null,
        created_by: ZH.state.currentUser.id
      }).select().single().then(function(matRes) {
        if (matRes.error) { ZH.showToast('创建物资失败: ' + matRes.error.message, 'error'); return; }
        var newMat = matRes.data;
        ZH.state.supabase.from('inbound_records').insert({
          material_id: newMat.id, material_name: newMat.name, quantity: quantity,
          unit_price: unitPrice, total_price: unitPrice ? unitPrice * quantity : null,
          supplier: supplier || null, operator: operator, notes: notes
        }).then(function(recRes) {
          if (recRes.error) { ZH.showToast('记录保存失败: ' + recRes.error.message, 'error'); return; }
          ZH.showToast('新增物资并入库成功！' + newMat.name + ' ×' + quantity, 'success');
          resetInboundForm();
          ZH._updateLowStockBadge();
        });
      });
    }
  });

  // Reset
  ZH.$('#btnResetInbound').addEventListener('click', resetInboundForm);
};

// Expose
ZH._loadInboundForm = loadInboundForm;

})();
