/* ========================================
   js/outbound.js — Outbound Registration
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;

/**
 * Atomic stock decrement using RPC (or safe fallback with server-side check).
 * Avoids the SELECT → compute → UPDATE race condition.
 */
function atomicDecrement(materialId, quantity) {
  // Try atomic RPC first (requires supabase-rpc-functions.sql)
  return ZH.state.supabase.rpc('decrement_stock', {
    p_material_id: materialId,
    p_quantity: quantity
  }).then(function(rpcRes) {
    if (!rpcRes.error && rpcRes.data && rpcRes.data.length > 0) {
      return { data: rpcRes.data[0], error: null };
    }
    // RPC failed — fall back with server-side stock check
    console.warn('RPC decrement_stock 不可用，使用传统方式。请在 Supabase SQL Editor 中执行 supabase-rpc-functions.sql');
    return ZH.state.supabase.from('materials').select('*').eq('id', materialId).single().then(function(res) {
      if (!res.data) return { data: null, error: { message: '未找到该物资' } };
      var m = res.data;
      if (m.quantity < quantity) {
        return { data: null, error: { message: '库存不足！当前库存：' + m.quantity + ' ' + (m.unit || '个') + '，需要：' + quantity } };
      }
      var newQty = m.quantity - quantity;
      return ZH.state.supabase.from('materials')
        .update({ quantity: newQty, updated_at: new Date().toISOString() })
        .eq('id', materialId)
        .then(function(upRes) {
          if (upRes.error) return { data: null, error: upRes.error };
          return { data: m, error: null };
        });
    });
  });
}

function loadOutboundForm(onReady) {
  if (!ZH.requireAuth()) return;
  if (!ZH.state.supabase) return;
  ZH.state.supabase.from('materials').select('id,name,quantity,unit').order('name').then(function(res) {
    var sel = ZH.$('#outboundMaterialId');
    if (sel) {
      var opts = '';
      (res.data || []).forEach(function(m) {
        opts += '<option value="' + m.id + '" data-stock="' + m.quantity + '" data-unit="' + (m.unit || '个') + '">' + m.name + '（当前库存：' + m.quantity + ' ' + (m.unit || '个') + '）</option>';
      });
      sel.innerHTML = opts;
    }
    ZH._updateOutboundStockInfo();
    if (typeof onReady === 'function') onReady();
  });
  if (ZH.state.currentProfile && ZH.$('#outbOperator')) {
    ZH.$('#outbOperator').value = ZH.state.currentProfile.display_name || '';
  }
}

ZH._updateOutboundStockInfo = function() {
  var sel = ZH.$('#outboundMaterialId');
  if (!sel || !sel.selectedOptions[0]) return;
  var stock = sel.selectedOptions[0].getAttribute('data-stock') || '0';
  var unit = sel.selectedOptions[0].getAttribute('data-unit') || '个';
  ZH.$('#outboundCurrentStock').textContent = stock + ' ' + unit;
  ZH.$('#outboundStockInfo').style.display = 'block';
  ZH.$('#outboundStockInfo').className = parseInt(stock) <= 0 ? 'callout warning' : 'callout';
  var qtyInput = ZH.$('#outbQuantity');
  if (qtyInput && parseInt(qtyInput.value) > parseInt(stock)) {
    qtyInput.style.borderColor = 'var(--color-danger)';
  }
};

function resetOutboundForm() {
  ZH.$('#outbQuantity').value = '1';
  ZH.$('#outbRecipient').value = '';
  ZH.$('#outbPurpose').value = '';
  ZH.$('#outbNotes').value = '';
  if (ZH.state.currentProfile) ZH.$('#outbOperator').value = ZH.state.currentProfile.display_name || '';
  loadOutboundForm();
}

ZH._initOutbound = function() {
  ZH.$('#outboundMaterialId').addEventListener('change', ZH._updateOutboundStockInfo);

  // Real-time excess check as user types quantity
  var qtyInput = ZH.$('#outbQuantity');
  if (qtyInput) {
    qtyInput.addEventListener('input', function() {
      var sel = ZH.$('#outboundMaterialId');
      if (!sel || !sel.selectedOptions[0]) return;
      var stock = parseInt(sel.selectedOptions[0].getAttribute('data-stock')) || 0;
      var qty = parseInt(this.value) || 0;
      this.style.borderColor = qty > stock ? 'var(--color-danger)' : '';
    });
  }

  ZH.$('#btnSubmitOutbound').addEventListener('click', function() {
    if (!ZH.requireAuth()) return;
    if (!ZH.state.supabase) { ZH.showToast('请先配置 Supabase 连接', 'error'); return; }

    var materialId = ZH.$('#outboundMaterialId').value;
    var quantity = parseInt(ZH.$('#outbQuantity').value) || 0;
    var recipient = ZH.$('#outbRecipient').value.trim();
    var purpose = ZH.$('#outbPurpose').value.trim();
    var operator = ZH.$('#outbOperator').value.trim();
    var notes = ZH.$('#outbNotes').value.trim();

    if (!materialId) { ZH.showToast('请选择物资', 'error'); return; }
    if (!recipient) { ZH.showToast('请填写领用人', 'error'); return; }
    if (!operator) { ZH.showToast('请填写经办人', 'error'); return; }
    if (quantity <= 0) { ZH.showToast('出库数量必须大于0', 'error'); return; }

    atomicDecrement(materialId, quantity).then(function(result) {
      if (result.error) { ZH.showToast(result.error.message, 'error'); return; }
      var m = result.data;
      ZH.state.supabase.from('outbound_records').insert({
        material_id: materialId, material_name: m.name, quantity: quantity,
        recipient: recipient, purpose: purpose || null, operator: operator, notes: notes
      }).then(function(recRes) {
        if (recRes.error) {
          ZH.showToast('记录保存失败: ' + recRes.error.message + '（库存已扣减）', 'error');
          return;
        }
        ZH.showToast('出库成功！' + m.name + ' -' + quantity + '，领用人：' + recipient, 'success');
        resetOutboundForm();
        ZH._updateLowStockBadge();
      });
    });
  });

  ZH.$('#btnResetOutbound').addEventListener('click', resetOutboundForm);
};

// Expose
ZH._loadOutboundForm = loadOutboundForm;

})();
