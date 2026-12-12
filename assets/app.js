/* 前端交互：主题切换、搜索过滤、分页加载 —— 零依赖 */
(function () {
  'use strict';

  /* ---------- 主题切换：默认深色，记住用户选择 ---------- */
  var root = document.documentElement;
  var toggle = document.getElementById('theme-toggle');
  var STORAGE_KEY = 'changelog-theme';

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#111111' : '#fafafa');
    if (toggle) toggle.setAttribute('aria-label', theme === 'dark' ? '切换到浅色主题' : '切换到深色主题');
  }

  var saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) {}
  applyTheme(saved === 'light' || saved === 'dark' ? saved : 'dark');

  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
    });
  }

  /* ---------- 首页：搜索 + 分页 ---------- */
  var dataEl = document.getElementById('posts-data');
  if (!dataEl) return; // 详情页没有列表数据

  var posts;
  try { posts = JSON.parse(dataEl.textContent || '[]'); } catch (e) { posts = []; }

  var listEl = document.getElementById('post-list');
  var emptyEl = document.getElementById('empty-state');
  var loadMoreBtn = document.getElementById('load-more');
  var searchEl = document.getElementById('search');
  var clearBtn = document.getElementById('search-clear');
  var PAGE_SIZE = 20;

  var query = '';
  var visibleCount = PAGE_SIZE;

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function matches(post, q) {
    if (!q) return true;
    var lower = q.toLowerCase();
    return post.version.toLowerCase().indexOf(lower) !== -1 ||
      post.title.toLowerCase().indexOf(lower) !== -1 ||
      post.date.indexOf(lower) !== -1;
  }

  function cardHtml(post, index) {
    var delay = Math.min(index, 10) * 20;
    return '<a class="post-card" href="' + encodeURIComponent(post.url) + '" style="animation-delay:' + delay + 'ms">' +
      '<span class="card-version">' + escapeHtml(post.version) + '</span>' +
      '<span class="card-body">' +
        '<span class="card-title">' + escapeHtml(post.title) + '</span>' +
        '<span class="card-date">' + escapeHtml(post.date) + '</span>' +
      '</span>' +
      '<svg class="card-arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>' +
    '</a>';
  }

  function render() {
    var filtered = posts.filter(function (p) { return matches(p, query); });
    var slice = filtered.slice(0, visibleCount);

    listEl.innerHTML = slice.map(function (p, i) { return cardHtml(p, i); }).join('');
    emptyEl.hidden = filtered.length !== 0;
    loadMoreBtn.hidden = visibleCount >= filtered.length;
    if (loadMoreBtn.hidden) {
      loadMoreBtn.textContent = '加载更多';
    } else {
      loadMoreBtn.textContent = '加载更多（剩余 ' + (filtered.length - visibleCount) + ' 条）';
    }
  }

  if (searchEl) {
    searchEl.addEventListener('input', function () {
      query = searchEl.value.trim();
      visibleCount = PAGE_SIZE;
      clearBtn.hidden = !query;
      render();
    });
    // 回车直接跳转到第一条匹配结果
    searchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var first = posts.find(function (p) { return matches(p, query); });
        if (first) window.location.href = encodeURIComponent(first.url);
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      searchEl.value = '';
      query = '';
      visibleCount = PAGE_SIZE;
      clearBtn.hidden = true;
      render();
      searchEl.focus();
    });
  }

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', function () {
      visibleCount += PAGE_SIZE;
      render();
    });
  }

  render();
})();
