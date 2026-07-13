/* ========================================
   js/search.js — Full-text Search
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;
var searchIndex = [];

function buildSearchIndex() {
  searchIndex = [];
  ZH.$$('.section').forEach(function(section) {
    var id = section.id;
    var titleEl = section.querySelector('h2');
    var title = titleEl ? titleEl.textContent.trim() : '';
    var body = section.textContent.replace(/\s+/g, ' ').trim();
    searchIndex.push({ id: id, title: title, body: body });
  });
}

function openSearch() {
  ZH.openOverlay('searchOverlay');
  ZH.$('#searchInput').value = '';
  ZH.$('#searchResults').innerHTML = '<div class="search-empty">输入关键词开始搜索</div>';
  ZH.$('#searchInput').focus();
}

function closeSearch() {
  ZH.closeOverlay('searchOverlay');
}

ZH._initSearch = function() {
  buildSearchIndex();

  ZH.$('#searchTrigger').addEventListener('click', openSearch);

  ZH.$('#searchOverlay').addEventListener('click', function(e) {
    if (e.target === ZH.$('#searchOverlay')) closeSearch();
  });

  ZH.$('#searchInput').addEventListener('input', function() {
    var query = ZH.$('#searchInput').value.trim().toLowerCase();
    if (!query) {
      ZH.$('#searchResults').innerHTML = '<div class="search-empty">输入关键词开始搜索</div>';
      return;
    }
    var results = [];
    for (var i = 0; i < searchIndex.length; i++) {
      var item = searchIndex[i];
      var titleMatch = item.title.toLowerCase().indexOf(query) !== -1;
      var bodyIdx = item.body.toLowerCase().indexOf(query);
      if (titleMatch || bodyIdx !== -1) {
        var preview = '';
        if (bodyIdx !== -1) {
          var start = Math.max(0, bodyIdx - 30);
          var end = Math.min(item.body.length, bodyIdx + query.length + 60);
          preview = (start > 0 ? '…' : '') + item.body.slice(start, end) + (end < item.body.length ? '…' : '');
        }
        results.push({ id: item.id, title: item.title, titleMatch: titleMatch, preview: preview || item.body.slice(0, 100) + '…' });
      }
    }
    if (results.length === 0) {
      ZH.$('#searchResults').innerHTML = '<div class="search-empty">未找到相关内容，试试其他关键词</div>';
      return;
    }
    var html = '';
    for (var r = 0; r < results.length; r++) {
      var re = new RegExp('(' + ZH.escapeRegExp(query) + ')', 'gi');
      var hlTitle = results[r].titleMatch ? results[r].title.replace(re, '<mark>$1</mark>') : results[r].title;
      var hlPreview = results[r].preview.replace(re, '<mark>$1</mark>');
      html += '<button class="search-result-item" data-section="' + results[r].id + '"><div class="match-title">' + hlTitle + '</div><div class="match-preview">' + hlPreview + '</div></button>';
    }
    ZH.$('#searchResults').innerHTML = html;
    ZH.$$('.search-result-item').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var sectionId = btn.getAttribute('data-section');
        closeSearch();
        var el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      });
    });
  });
};

})();
