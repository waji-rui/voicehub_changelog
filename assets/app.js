/* 前端交互与动效 —— 零依赖 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* JS 已就绪标记：揭示类动画只在 JS 可用时启用，保证渐进增强 */
  if (!reduceMotion) root.classList.add('js-ready');

  /* ============================================================
     涟漪效果（按钮点击）
     ============================================================ */
  function attachRipple(el) {
    el.addEventListener('pointerdown', function (e) {
      if (reduceMotion) return;
      var rect = el.getBoundingClientRect();
      var size = Math.max(rect.width, rect.height);
      var ripple = document.createElement('span');
      ripple.className = 'ripple';
      ripple.style.width = ripple.style.height = size + 'px';
      ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
      ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
      el.appendChild(ripple);
      setTimeout(function () { ripple.remove(); }, 600);
    });
  }
  document.querySelectorAll('.icon-btn, .load-more').forEach(attachRipple);

  /* ============================================================
     主题切换：默认深色 + 圆形扩散 View Transition
     ============================================================ */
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
    toggle.addEventListener('click', function (e) {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      var x = e.clientX, y = e.clientY;
      var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

      if (!reduceMotion && document.startViewTransition) {
        var transition = document.startViewTransition(function () { applyTheme(next); });
        transition.ready.then(function () {
          var clip = 'circle(0px at ' + x + 'px ' + y + 'px)';
          var end = 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)';
          document.documentElement.animate(
            { clipPath: [clip, end] },
            { duration: 520, easing: 'cubic-bezier(0.2, 0, 0, 1)', pseudoElement: '::view-transition-new(root)' }
          );
        });
      } else {
        applyTheme(next);
      }
      try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
    });
  }

  /* ============================================================
     滚动揭示：元素进入视口时逐个淡入上浮
     ============================================================ */
  var revealObserver = null;
  if (!reduceMotion && 'IntersectionObserver' in window) {
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var el = entry.target;
          var delay = Number(el.dataset.revealDelay || 0);
          setTimeout(function () { el.classList.add('in-view'); }, delay);
          revealObserver.unobserve(el);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  }

  function observeReveal(el, delay) {
    if (!revealObserver) { el.classList.add('in-view'); return; }
    el.classList.add('reveal');
    if (delay) el.dataset.revealDelay = delay;
    revealObserver.observe(el);
    /* 最终兜底：2s 后无论 observer 是否触发，强制显示，杜绝永久空白 */
    setTimeout(function () { el.classList.add('in-view'); }, 2000 + (delay || 0));
  }

  /* 详情页正文元素揭示 */
  document.querySelectorAll('.markdown-body > *').forEach(function (el, i) {
    observeReveal(el, Math.min(i, 8) * 45);
  });

  /* ============================================================
     首页：搜索 + 分页 + 卡片交互
     ============================================================ */
  var dataEl = document.getElementById('posts-data');
  if (!dataEl) return; // 详情页到此为止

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
  var firstRender = true;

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

  function cardHtml(post) {
    return '<a class="post-card" href="' + encodeURIComponent(post.url) + '">' +
      '<span class="card-glow"></span>' +
      '<span class="card-version">' + escapeHtml(post.version) + '</span>' +
      '<span class="card-body">' +
        '<span class="card-title">' + escapeHtml(post.title) + '</span>' +
        '<span class="card-date">' + escapeHtml(post.date) + '</span>' +
      '</span>' +
      '<svg class="card-arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>' +
    '</a>';
  }

  /* 卡片 3D 倾斜 + 鼠标跟随高光 */
  function attachCardTilt(card) {
    if (reduceMotion || !window.matchMedia('(hover: hover)').matches) return;
    var glow = card.querySelector('.card-glow');
    card.addEventListener('pointermove', function (e) {
      var rect = card.getBoundingClientRect();
      var px = (e.clientX - rect.left) / rect.width;
      var py = (e.clientY - rect.top) / rect.height;
      if (glow) {
        glow.style.setProperty('--mx', (px * 100) + '%');
        glow.style.setProperty('--my', (py * 100) + '%');
      }
      var rx = (0.5 - py) * 6;
      var ry = (px - 0.5) * 8;
      card.style.transform = 'perspective(900px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translateY(-3px)';
    });
    card.addEventListener('pointerleave', function () {
      card.style.transform = '';
    });
  }

  function render() {
    var filtered = posts.filter(function (p) { return matches(p, query); });
    var slice = filtered.slice(0, visibleCount);

    listEl.innerHTML = slice.map(function (p) { return cardHtml(p); }).join('');
    emptyEl.hidden = filtered.length !== 0;
    loadMoreBtn.hidden = visibleCount >= filtered.length;
    if (loadMoreBtn.hidden) {
      loadMoreBtn.textContent = '加载更多';
    } else {
      loadMoreBtn.textContent = '加载更多（剩余 ' + (filtered.length - visibleCount) + ' 条）';
    }

    /* 给新卡片绑定倾斜 + 滚动揭示（错峰） */
    var cards = listEl.querySelectorAll('.post-card');
    cards.forEach(function (card, i) {
      attachCardTilt(card);
      if (firstRender) {
        observeReveal(card, Math.min(i, 10) * 55);
      } else {
        // 搜索/加载后的卡片直接播放入场
        card.style.animationDelay = Math.min(i, 10) * 25 + 'ms';
      }
    });
    firstRender = false;
  }

  /* 搜索防抖 + 结果数脉冲反馈 */
  var searchTimer = null;
  function pulseStats() {
    var stats = document.querySelector('.stats');
    if (!stats || reduceMotion) return;
    stats.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }],
      { duration: 340, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
    );
  }

  if (searchEl) {
    searchEl.addEventListener('input', function () {
      clearBtn.hidden = !searchEl.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        query = searchEl.value.trim();
        visibleCount = PAGE_SIZE;
        render();
        pulseStats();
      }, 120);
    });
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
      loadMoreBtn.classList.add('loading');
      var oldCount = visibleCount;
      setTimeout(function () {
        visibleCount += PAGE_SIZE;
        render();
        loadMoreBtn.classList.remove('loading');
        // 滚动到新加载的第一条
        var cards = listEl.querySelectorAll('.post-card');
        if (cards[oldCount]) cards[oldCount].scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }, reduceMotion ? 0 : 180);
    });
  }

  render();
})();
