/* 前端交互与动效 —— 零依赖 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* JS 已就绪标记：揭示类动画只在 JS 可用时启用，保证渐进增强 */
  if (!reduceMotion) root.classList.add('js-ready');

  /* ============================================================
     顶部进度条
     - 加载时从 0 渐进到 90%，load 后补满并淡出
     - 站内跳转时重新启动，配合跨文档 View Transition
     ============================================================ */
  var progressBar = document.getElementById('progress-bar');
  var progressTimer = null;
  var progressStartAt = 0;
  var progressFinished = false;

  function progressStart() {
    if (!progressBar || reduceMotion) return;
    clearTimeout(progressTimer);
    progressFinished = false;
    progressStartAt = Date.now();
    progressBar.classList.add('active');
    progressBar.style.transition = 'none';
    progressBar.style.transform = 'scaleX(0)';
    void progressBar.offsetWidth;
    progressBar.style.transition = 'transform 0.35s cubic-bezier(0.2, 0, 0, 1), opacity 0.25s ease';
    var p = 0;
    (function tick() {
      p += (0.9 - p) * 0.08;
      progressBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      progressTimer = setTimeout(tick, 180);
    })();
  }

  function progressDone() {
    if (!progressBar || reduceMotion || progressFinished) return;
    progressFinished = true;
    var wait = Math.max(0, 350 - (Date.now() - progressStartAt));
    clearTimeout(progressTimer);
    setTimeout(function () {
      progressBar.style.transform = 'scaleX(1)';
      setTimeout(function () {
        progressBar.classList.remove('active');
        progressBar.style.transform = 'scaleX(0)';
      }, 280);
    }, wait);
  }

  progressStart();
  window.addEventListener('load', progressDone, { once: true });
  setTimeout(progressDone, 3000);

  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a') : null;
    if (!a) return;
    if (a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || /^([a-z][a-z0-9+.-]*:)?\/\//i.test(href)) return;
    if (/^(mailto|tel|javascript):/i.test(href)) return;
    progressStart();
  });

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
  var switchSeq = 0;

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
        var mySeq = ++switchSeq;
        var applied = false;
        /* 幂等应用：View Transition 回调与超时兜底谁先到谁生效 */
        var doApply = function () {
          if (applied || mySeq !== switchSeq) return;
          applied = true;
          applyTheme(next);
        };
        root.classList.add('theme-switching');
        var cleanup = function () {
          /* 只允许最新一次切换清除标记，防止连续点击时互相覆盖 */
          if (mySeq === switchSeq) root.classList.remove('theme-switching');
        };
        var transition = document.startViewTransition(doApply);
        /* 双保险：finished 回调 + 超时兜底，确保标记一定会被移除 */
        if (transition.finished) transition.finished.then(cleanup, cleanup);
        setTimeout(cleanup, 900);
        /* 过渡回调未及时执行时，保证主题仍然切换 */
        setTimeout(doApply, 300);
        transition.ready.then(function () {
          var clip = 'circle(0px at ' + x + 'px ' + y + 'px)';
          var end = 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)';
          root.animate(
            { clipPath: [clip, end] },
            { duration: 520, easing: 'cubic-bezier(0.2, 0, 0, 1)', pseudoElement: '::view-transition-new(root)' }
          );
        }).catch(function () {});
      } else {
        applyTheme(next);
      }
      try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
    });
  }

  /* ============================================================
     滚动揭示
     原则：只有加载时位于视口外的元素才启用隐藏 + 揭示
           首屏元素一律直接可见，只播放入场动画，杜绝二次跳变
     ============================================================ */
  var revealObserver = null;
  if (!reduceMotion && 'IntersectionObserver' in window) {
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -32px 0px' });
  }

  function inViewport(el) {
    var r = el.getBoundingClientRect();
    return r.top < window.innerHeight * 0.98 && r.bottom > 0;
  }

  function enableReveal(el) {
    if (reduceMotion) return false;
    if (inViewport(el)) return false;
    if (!revealObserver) return false;
    el.classList.add('reveal');
    revealObserver.observe(el);
    return true;
  }

  /* 详情页正文：首屏段落直接可见，视口外的滚动进入时淡入 */
  document.querySelectorAll('.markdown-body > *').forEach(function (el) {
    enableReveal(el);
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

  /**
   * @param {number} animateFrom 从该索引开始播放入场动画；-1 表示全部不播（搜索场景）
   */
  function render(animateFrom) {
    var filtered = posts.filter(function (p) { return matches(p, query); });
    var slice = filtered.slice(0, visibleCount);

    listEl.innerHTML = slice.map(function (p) { return cardHtml(p); }).join('');
    emptyEl.hidden = filtered.length !== 0;
    loadMoreBtn.hidden = visibleCount >= filtered.length;
    loadMoreBtn.textContent = loadMoreBtn.hidden
      ? '加载更多'
      : '加载更多（剩余 ' + (filtered.length - visibleCount) + ' 条）';

    var cards = listEl.querySelectorAll('.post-card');
    cards.forEach(function (card, i) {
      attachCardTilt(card);
      if (reduceMotion) return;
      /* 视口外的卡片交给滚动揭示 */
      if (enableReveal(card)) return;
      /* 视口内：首屏或新增的卡片错峰入场，其余保持静态 */
      if (animateFrom >= 0 && i >= animateFrom) {
        card.style.animationDelay = (Math.min(i - animateFrom, 8) * 45) + 'ms';
      } else {
        card.style.animation = 'none';
      }
    });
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
        render(-1); // 搜索时列表瞬时更新，不播入场动画
        pulseStats();
      }, 120);
    });
    searchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var first = posts.find(function (p) { return matches(p, query); });
        if (first) {
          progressStart();
          window.location.href = encodeURIComponent(first.url);
        }
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      searchEl.value = '';
      query = '';
      visibleCount = PAGE_SIZE;
      clearBtn.hidden = true;
      render(-1);
      searchEl.focus();
    });
  }

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', function () {
      loadMoreBtn.classList.add('loading');
      var oldCount = visibleCount;
      setTimeout(function () {
        visibleCount += PAGE_SIZE;
        render(oldCount);
        loadMoreBtn.classList.remove('loading');
        var cards = listEl.querySelectorAll('.post-card');
        if (cards[oldCount]) cards[oldCount].scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }, reduceMotion ? 0 : 180);
    });
  }

  render(0);
})();
