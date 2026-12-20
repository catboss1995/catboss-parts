/* 貓大的零件開發鋪：所有內容都來自 data/software.json，這個檔案通常不需要修改。 */
(function () {
  'use strict';

  var DATA_URL = 'data/software.json';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function $(sel) { return document.querySelector(sel); }

  /* 線條圖示（24×24，stroke 用文字顏色）。分類的 "icon" 欄位填這裡的名稱。 */
  var ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    browser: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M6.5 6.5h.01M9.5 6.5h.01"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    terminal: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m7 10 3 3-3 3M13 16h4"/>',
    box: '<path d="M12 2.5 3.5 7v10l8.5 4.5 8.5-4.5V7z"/><path d="m3.5 7 8.5 4.5L20.5 7M12 11.5v10"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>'
  };

  function icon(name, cls) {
    return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.box) + '</svg>';
  }

  function params() { return new URLSearchParams(location.search); }

  function fmtDate(iso) {
    if (!iso) return '';
    var p = String(iso).split('-');
    return p.length === 3 ? p[0] + '/' + p[1] + '/' + p[2] : iso;
  }

  function daysAgo(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return '';
    var n = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (n <= 0) return '今天';
    if (n < 30) return n + ' 天前';
    if (n < 365) return Math.floor(n / 30) + ' 個月前';
    return Math.floor(n / 365) + ' 年前';
  }

  function downloadUrl(site, dl) {
    if (dl.url) return dl.url;
    if (site.downloadRepo && dl.tag && dl.file) {
      return 'https://github.com/' + site.downloadRepo + '/releases/download/' +
        encodeURIComponent(dl.tag) + '/' + encodeURIComponent(dl.file);
    }
    return '#';
  }

  function iconHtml(sw, cls) {
    if (sw.icon) return '<img class="' + cls + '" src="' + esc(sw.icon) + '" alt="" loading="lazy">';
    return '<span class="' + cls + ' icon-fallback" aria-hidden="true">' + esc((sw.name || '?').charAt(0)) + '</span>';
  }

  function catOf(data, id) {
    for (var i = 0; i < data.categories.length; i++) if (data.categories[i].id === id) return data.categories[i];
    return { id: id, name: id, icon: 'box' };
  }

  function applySite(site) {
    document.querySelectorAll('[data-site-name]').forEach(function (el) { el.textContent = site.name; });
    document.querySelectorAll('[data-site-tagline]').forEach(function (el) { el.textContent = site.tagline || ''; });
    var f = $('#footer');
    if (f) {
      f.innerHTML =
        '<div class="footer-brand"><strong>' + esc(site.name) + '</strong><p>' + esc(site.tagline || '') + '</p></div>' +
        '<div class="footer-links"><a href="./#explore">全部軟體</a><a href="./#showcase">作品展示</a><a href="knowledge.html">知識專區</a>' +
          (site.github ? '<a href="' + esc(site.github) + '" rel="noopener">GitHub</a>' : '') + '</div>' +
        '<p class="footer-copy">© ' + new Date().getFullYear() + ' ' + esc(site.author || site.name) + ' · 本站軟體皆為作者自行開發，免費提供下載。</p>';
    }
    var gh = $('#nav-gh');
    if (gh && site.github) gh.href = site.github;
  }

  /* 捲動到畫面內時淡入；系統設定「減少動態」時直接顯示 */
  var revealObserver = ('IntersectionObserver' in window) && !matchMedia('(prefers-reduced-motion: reduce)').matches
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-in'); revealObserver.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px' })
    : null;

  function reveal(selector) {
    if (!revealObserver) return;
    document.querySelectorAll(selector).forEach(function (el, i) {
      if (el.classList.contains('reveal')) return;
      el.classList.add('reveal');
      el.style.setProperty('--d', Math.min(i, 6) * 60 + 'ms');
      revealObserver.observe(el);
    });
  }

  /* ---------- 首頁 ---------- */

  function coverOf(sw) {
    if (sw.cover) return sw.cover;
    var s = (sw.screenshots || []).filter(function (x) { return x.src; })[0];
    return s ? s.src : '';
  }

  function renderHome(data) {
    var site = data.site;
    document.title = site.name;
    var state = { cat: params().get('cat') || '', q: params().get('q') || '', sort: params().get('sort') || 'updated' };
    var qInput = $('#q'), heroQ = $('#hero-q'), sortSel = $('#sort');
    qInput.value = heroQ.value = state.q;
    sortSel.value = state.sort;
    var byDate = data.software.slice().sort(function (a, b) { return String(b.updated).localeCompare(String(a.updated)); });

    /* 統計 */
    $('#stats').innerHTML = [
      [data.software.length, '個作品'],
      [data.categories.length, '個分類'],
      ['100%', '免費下載']
    ].map(function (s) { return '<div><dt>' + esc(s[1]) + '</dt><dd>' + esc(s[0]) + '</dd></div>'; }).join('');

    /* 最新上架 */
    var latest = byDate[0];
    if (latest) {
      var lc = catOf(data, latest.category);
      $('#bento-latest').href = 'software.html?id=' + encodeURIComponent(latest.id);
      $('#bento-latest').insertAdjacentHTML('beforeend',
        '<span class="latest-row">' + iconHtml(latest, 'latest-icon') +
          '<span class="latest-text"><strong>' + esc(latest.name) + '</strong><small>' + icon(lc.icon) + esc(lc.name) + ' · v' + esc(latest.version) + '</small></span></span>' +
        '<span class="latest-foot"><span>' + fmtDate(latest.updated) + ' 更新</span><span class="round-arrow">' + icon('arrow') + '</span></span>');
    }

    /* 分類便當格 */
    $('#bento-cats').innerHTML = data.categories.map(function (c) {
      var n = data.software.filter(function (s) { return s.category === c.id; }).length;
      return '<button type="button" class="bento-cat" data-cat="' + esc(c.id) + '">' + icon(c.icon) +
        '<span>' + esc(c.name) + '</span><em>' + n + '</em></button>';
    }).join('');
    $('#bento-cats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.dataset.cat;
      update();
      $('#explore').scrollIntoView();
    });

    /* 跑馬燈 */
    var words = [];
    data.software.forEach(function (s) { words.push(s.name); (s.tags || []).forEach(function (t) { words.push('#' + t); }); });
    data.categories.forEach(function (c) { words.push('#' + c.name); });
    words = words.concat(['#免費下載', '#無廣告', '#無追蹤', '#獨立開發']).filter(function (w, i, a) { return a.indexOf(w) === i; });
    var run = words.map(function (w) { return '<span>' + esc(w) + '</span><i>✦</i>'; }).join('');
    $('#marquee').innerHTML = '<div>' + run + '</div><div>' + run + '</div>';

    /* 作品展示 */
    /* 每個作品取前兩張截圖，輪流排（推薦的作品優先），避免同一個作品連續好幾張 */
    var slides = [], perSw = data.software.slice().sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); }).map(function (sw) {
      return (sw.screenshots || []).filter(function (s) { return s.src; }).slice(0, 2).map(function (s) { return { sw: sw, src: s.src, caption: s.caption }; });
    });
    for (var round = 0; round < 2; round++) perSw.forEach(function (arr) { if (arr[round]) slides.push(arr[round]); });
    Coverflow($('#coverflow'), slides, data);

    /* 探索 */
    function matches(sw, q) {
      if (!q) return true;
      var hay = [sw.name, sw.summary, sw.description, (sw.tags || []).join(' '), (sw.platforms || []).join(' '),
        catOf(data, sw.category).name].join(' ').toLowerCase();
      return q.toLowerCase().split(/\s+/).every(function (w) { return !w || hay.indexOf(w) !== -1; });
    }

    function syncUrl() {
      var p = new URLSearchParams();
      if (state.cat) p.set('cat', state.cat);
      if (state.q) p.set('q', state.q);
      if (state.sort !== 'updated') p.set('sort', state.sort);
      var s = p.toString();
      history.replaceState(null, '', (s ? '?' + s : location.pathname) + location.hash);
    }

    function renderCats() {
      var bySearch = data.software.filter(function (sw) { return matches(sw, state.q); });
      var items = [{ id: '', name: '全部', icon: 'grid' }].concat(data.categories);
      $('#categories').innerHTML = items.map(function (c) {
        var n = bySearch.filter(function (sw) { return !c.id || sw.category === c.id; }).length;
        return '<button type="button" class="pill' + (c.id === state.cat ? ' active' : '') + '" data-cat="' + esc(c.id) + '" aria-pressed="' + (c.id === state.cat) + '">' +
          icon(c.icon) + '<span>' + esc(c.name) + '</span><em>' + n + '</em></button>';
      }).join('');
    }

    function renderList() {
      var list = data.software.filter(function (sw) {
        return (!state.cat || sw.category === state.cat) && matches(sw, state.q);
      });
      list.sort(state.sort === 'name'
        ? function (a, b) { return a.name.localeCompare(b.name, 'zh-Hant'); }
        : function (a, b) { return String(b.updated).localeCompare(String(a.updated)); });

      $('#list-title').textContent = state.q ? '「' + state.q + '」的搜尋結果' : (state.cat ? catOf(data, state.cat).name : '探索全部軟體');
      $('#list-count').textContent = list.length + ' 個作品';
      $('#empty').hidden = list.length > 0;
      $('#list').classList.toggle('is-single', list.length === 1);

      $('#list').innerHTML = list.map(function (sw) {
        var c = catOf(data, sw.category);
        var href = 'software.html?id=' + encodeURIComponent(sw.id);
        var cover = coverOf(sw);
        return '<article class="sw-tile">' +
          '<a class="tile-cover" href="' + href + '" tabindex="-1" aria-hidden="true">' +
            (cover ? '<img src="' + esc(cover) + '" alt="" loading="lazy">' : '<span class="tile-cover-fallback">' + iconHtml(sw, 'tile-fallback-icon') + '</span>') +
            '<span class="tile-tags">' + (sw.featured ? '<span class="tag tag-hot">' + icon('star') + '推薦</span>' : '') +
              '<span class="tag">' + esc(sw.license || '免費') + '</span></span>' +
            '<span class="tile-go">查看與下載 ' + icon('arrow') + '</span>' +
          '</a>' +
          '<div class="tile-body">' +
            iconHtml(sw, 'tile-icon') +
            '<div class="tile-text"><h3><a href="' + href + '">' + esc(sw.name) + '</a></h3>' +
              '<p>' + icon(c.icon) + esc(c.name) + '</p></div>' +
            '<span class="ver-chip">v' + esc(sw.version) + '</span>' +
          '</div>' +
          '<p class="tile-summary">' + esc(sw.summary) + '</p>' +
          '<div class="tile-extra">' +
            '<p class="chips">' + (sw.tags || []).map(function (t) { return '<span class="chip">#' + esc(t) + '</span>'; }).join('') + '</p>' +
            '<p class="tile-actions"><a class="btn btn-dl" href="' + href + '#download">' + icon('download') + '下載 v' + esc(sw.version) + '</a>' +
              '<a class="btn btn-ghost" href="' + href + '">看介紹與截圖</a></p>' +
          '</div>' +
          '<p class="tile-meta"><span>' + icon('calendar') + fmtDate(sw.updated) + '</span><span>' + esc((sw.platforms || []).join(' · ')) + '</span></p>' +
        '</article>';
      }).join('');
    }

    function update() { syncUrl(); renderCats(); renderList(); reveal('.sw-tile'); }

    $('#categories').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.getAttribute('data-cat');
      update();
    });
    function setQ(v, from) {
      state.q = v.trim();
      if (from !== qInput) qInput.value = v;
      if (from !== heroQ) heroQ.value = v;
      update();
    }
    qInput.addEventListener('input', function () { setQ(qInput.value, qInput); });
    qInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#explore').scrollIntoView(); });
    heroQ.addEventListener('input', function () { setQ(heroQ.value, heroQ); });
    $('#hero-search').addEventListener('submit', function (e) { e.preventDefault(); setQ(heroQ.value, heroQ); $('#explore').scrollIntoView(); });
    sortSel.addEventListener('change', function () { state.sort = sortSel.value; update(); });
    update();
    reveal('.bento-card');
    renderPicks(data);
  }

  /* 推薦其他開發者的作品：資料在 software.json 的 recommended，可用 #tag 篩選 */
  function safeUrl(u) { return /^https:\/\//.test(String(u || '')) ? String(u) : ''; }
  function renderPicks(data) {
    var picks = (data.recommended || []).filter(function (p) { return p && p.name && safeUrl(p.url); });
    var sec = $('#picks');
    if (!sec || !picks.length) return;
    sec.hidden = false;
    var tags = [];
    /* 篩選列只放兩個以上項目共用的標籤，避免一長串；卡片上的標籤一樣可以點 */
    var tagCount = {};
    picks.forEach(function (p) { (p.tags || []).forEach(function (t) { tagCount[t] = (tagCount[t] || 0) + 1; if (tags.indexOf(t) < 0) tags.push(t); }); });
    tags = tags.filter(function (t) { return tagCount[t] > 1; });
    var active = '';
    function drawTags() {
      var bar = tags.slice(); if (active && bar.indexOf(active) < 0) bar.push(active);
      $('#pick-tags').innerHTML = [''].concat(bar).map(function (t) {
        return '<button type="button" class="pick-tag' + (t === active ? ' active' : '') + '" data-tag="' + esc(t) + '">' + (t ? '#' + esc(t) : '全部') + '</button>';
      }).join('');
    }
    function draw() {
      drawTags();
      var GROUPS = [['works', '好作品', 'WORKS'], ['ai', 'AI 專區', 'AI'], ['sites', '推薦站點', 'SITES'], ['tools', '推薦工具', 'TOOLS']];
      var shown = picks.filter(function (p) { return !active || (p.tags || []).indexOf(active) >= 0; });
      $('#pick-list').innerHTML = GROUPS.map(function (g) {
        var items = shown.filter(function (p) { return (p.group || 'works') === g[0]; });
        if (!items.length) return '';
        return '<div class="pick-group"><h3 class="pick-group-title"><span>' + g[2] + '</span>' + esc(g[1]) + '<em>' + items.length + '</em></h3>' +
          '<div class="pick-grid">' + items.map(card).join('') + '</div></div>';
      }).join('');
      reveal('.pick-card');
    }
    function card(p) {
      var hues = [18, 330, 265, 200, 150, 40];
        var hue = typeof p.hue === 'number' ? p.hue : hues[picks.indexOf(p) % hues.length];
        var initial = Array.from(String(p.name).trim())[0] || '?';
        var links = (p.links || []).filter(function (l) { return l && l.label && safeUrl(l.url); }).map(function (l) {
          return '<a class="pick-link" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + ' ↗</a>';
        }).join('');
        return '<article class="pick-card" style="--h:' + hue + '">' +
          '<div class="pick-top"><span class="pick-avatar" aria-hidden="true">' + esc(initial) + '</span>' +
            '<div class="pick-title"><h3><a href="' + esc(safeUrl(p.url)) + '" target="_blank" rel="noopener">' + esc(p.name) + '</a></h3>' +
            '<p>by ' + esc(p.author || '—') + (p.kind ? ' · ' + esc(p.kind) : '') + '</p></div>' +
            '<span class="pick-out" aria-hidden="true">' + icon('arrow') + '</span></div>' +
          '<p class="pick-summary">' + esc(p.summary || '') + '</p>' +
          '<p class="pick-chips">' + (p.tags || []).map(function (t) { return '<button type="button" class="pick-chip" data-tag="' + esc(t) + '">#' + esc(t) + '</button>'; }).join('') + '</p>' +
          (links ? '<p class="pick-links">' + links + '</p>' : '') +
        '</article>';
    }
    sec.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tag]');
      if (!b) return;
      var t = b.getAttribute('data-tag');
      active = (b.classList.contains('pick-chip') && t === active) ? '' : t;
      draw();
    });
    draw();
  }

  /* 環形輪播（coverflow）：中間一張放大，兩側往後傾斜；可拖曳、滑動、方向鍵、自動播放 */
  function Coverflow(root, slides, data) {
    var dots = $('#cf-dots');
    if (!slides.length) { root.closest('.showcase').hidden = true; return; }
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var n = slides.length, cur = 0, timer = 0;

    root.innerHTML = slides.map(function (s, i) {
      var c = catOf(data, s.sw.category);
      return '<a class="cf-slide" href="software.html?id=' + encodeURIComponent(s.sw.id) + '#shots" data-i="' + i + '" draggable="false">' +
        '<img class="cf-bg" src="' + esc(s.src) + '" alt="" draggable="false"' + (i > 2 ? ' loading="lazy"' : '') + '>' +
        '<img class="cf-fg" src="' + esc(s.src) + '" alt="' + esc(s.caption) + '" draggable="false"' + (i > 2 ? ' loading="lazy"' : '') + '>' +
        '<span class="cf-chip">' + icon(c.icon) + esc(c.name) + '</span>' +
        '<span class="cf-info"><strong>' + esc(s.sw.name) + '</strong><small>' + esc(s.caption) + '</small></span></a>';
    }).join('');
    dots.innerHTML = slides.map(function (s, i) { return '<button type="button" aria-label="第 ' + (i + 1) + ' 張"></button>'; }).join('');
    var els = [].slice.call(root.children), dotEls = [].slice.call(dots.children);

    function layout() {
      var half = Math.floor(n / 2);
      els.forEach(function (el, i) {
        var off = n > 2 ? ((i - cur + n + half) % n) - half : i - cur;
        var abs = Math.abs(off);
        el.style.setProperty('--off', off);
        el.style.setProperty('--abs', abs);
        el.style.zIndex = 10 - abs;
        el.style.opacity = abs > 2 ? 0 : 1;
        el.style.pointerEvents = abs > 2 ? 'none' : '';
        el.classList.toggle('is-active', off === 0);
        el.setAttribute('aria-hidden', off === 0 ? 'false' : 'true');
        el.tabIndex = off === 0 ? 0 : -1;
      });
      dotEls.forEach(function (d, i) { d.classList.toggle('is-active', i === cur); });
      $('#cf-prev').disabled = n < 2;
      $('#cf-next').disabled = n < 2;
    }
    function go(i) { cur = (i + n) % n; layout(); restart(); }
    function restart() {
      clearInterval(timer);
      if (!reduce && n > 1) timer = setInterval(function () { if (!document.hidden && !root.matches(':hover')) go(cur + 1); }, 4500);
    }

    $('#cf-prev').addEventListener('click', function () { go(cur - 1); });
    $('#cf-next').addEventListener('click', function () { go(cur + 1); });
    dots.addEventListener('click', function (e) { var i = dotEls.indexOf(e.target); if (i >= 0) go(i); });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    });
    // 點側邊那張 → 轉到中間；點中間那張 → 進介紹頁
    root.addEventListener('click', function (e) {
      var a = e.target.closest('.cf-slide');
      if (!a) return;
      if (drag && drag.moved) { e.preventDefault(); return; }
      if (!a.classList.contains('is-active')) { e.preventDefault(); go(+a.dataset.i); }
    });
    // 拖曳／滑動
    var drag = null;
    root.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, moved: false }; });
    window.addEventListener('pointermove', function (e) { if (drag && Math.abs(e.clientX - drag.x) > 8) drag.moved = true; });
    window.addEventListener('pointerup', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1));
      setTimeout(function () { drag = null; }, 0);
    });
    layout();
    restart();
  }

  /* ---------- 介紹頁 ---------- */

  function renderDetail(data) {
    var site = data.site;
    var id = params().get('id');
    var sw = data.software.filter(function (s) { return s.id === id; })[0];
    var root = $('#detail');

    if (!sw) {
      document.title = '找不到軟體 – ' + site.name;
      root.innerHTML = '<div class="panel"><h1>找不到這個軟體</h1><p>網址可能有誤，或軟體已下架。</p><p><a class="btn" href="./">回到軟體列表</a></p></div>';
      return;
    }

    var c = catOf(data, sw.category);
    document.title = sw.name + ' v' + sw.version + ' – ' + site.name;
    var meta = document.createElement('meta');
    meta.name = 'description';
    meta.content = sw.summary || '';
    document.head.appendChild(meta);

    var downloads = sw.downloads || [];
    var main = downloads[0];

    var paragraphs = String(sw.description || '').split(/\n\s*\n/).map(function (p) {
      return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>';
    }).join('');

    var shots = (sw.screenshots || []).length ? '<div id="gallery"></div>' : '';

    var rows = [
      ['版本', esc('v' + sw.version)],
      ['更新日期', esc(fmtDate(sw.updated) + '（' + daysAgo(sw.updated) + '）')],
      ['分類', '<span class="with-ico">' + icon(c.icon) + esc(c.name) + '</span>'],
      ['授權', sw.license && esc(sw.license)],
      ['平台', esc((sw.platforms || []).join('、'))],
      ['檔案大小', main && main.size && esc(main.size)],
      ['官方網站', sw.homepage && /^https:\/\//.test(sw.homepage) && '<a href="' + esc(sw.homepage) + '" target="_blank" rel="noopener">' + esc(sw.homepage.replace(/^https:\/\/|\/$/g, '')) + ' ↗</a>'],
      ['原始碼', sw.source && /^https:\/\//.test(sw.source) && '<a href="' + esc(sw.source) + '" target="_blank" rel="noopener">GitHub ↗</a>']
    ].filter(function (r) { return r[1]; });

    /* 下載按鈕：圖示＋兩行文字（標題／平台・格式・大小）＋箭頭；長標題也能整齊換行 */
    var dlButtons = downloads.map(function (d, i) {
      var label = String(d.label || ('下載 ' + (d.file || '')));
      var m = label.match(/^(.*?)\s*[（(]([^）)]+)[）)]\s*$/);
      var title = m ? m[1] : label;
      var ext = d.file && /\.([a-z0-9]{2,4})$/i.exec(d.file);
      var meta = [ext && ext[1].toUpperCase(), d.size].filter(Boolean).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
      var isFile = !!d.file;
      return '<a class="dl-btn' + (i ? '' : ' is-primary') + (isFile ? '' : ' is-link') + '" href="' + esc(downloadUrl(site, d)) + '" rel="noopener"' + (isFile ? '' : ' target="_blank"') + '>' +
          '<span class="dl-ico">' + icon(isFile ? 'download' : 'globe') + '</span>' +
          '<span class="dl-text"><strong>' + esc(title) + '</strong>' + (m ? '<em class="dl-plat">' + esc(m[2]) + '</em>' : '') + (meta ? '<small>' + meta + '</small>' : '') + '</span>' +
          '<span class="dl-go" aria-hidden="true">' + icon('arrow') + '</span>' +
        '</a>' +
        (d.note ? '<p class="dl-note">' + esc(d.note) + '</p>' : '');
    }).join('') || '<p class="muted">目前尚無可下載的檔案。</p>';
    /* 有官網就在下載按鈕下面多放一顆「官網」 */
    var home = safeUrl(sw.homepage);
    if (home) dlButtons += '<a class="dl-btn is-link is-home" href="' + esc(home) + '" target="_blank" rel="noopener">' +
      '<span class="dl-ico">' + icon('globe') + '</span>' +
      '<span class="dl-text"><strong>官網</strong><small><span>' + esc(home.replace(/^https:\/\/|\/$/g, '')) + '</span></small></span>' +
      '<span class="dl-go" aria-hidden="true">' + icon('arrow') + '</span></a>';
    dlButtons = '<div class="dl-list">' + dlButtons + '</div>';

    var hashes = downloads.filter(function (d) { return d.sha256; }).map(function (d) {
      return '<p class="hash"><span>' + esc(d.file) + ' SHA-256</span><code>' + esc(d.sha256) + '</code></p>';
    }).join('');

    var section = function (id, title, body) {
      return body ? '<section class="panel" id="' + id + '"><h2>' + title + '</h2>' + body + '</section>' : '';
    };

    var toc = [['intro', '軟體介紹'], ['shots', '截圖'], ['req', '系統需求'], ['install', '安裝方式'], ['changelog', '更新紀錄'], ['download', '下載']];

    root.innerHTML =
      '<nav class="crumbs" aria-label="導覽路徑"><a href="./">首頁</a> › <a href="./?cat=' + encodeURIComponent(c.id) + '">' + esc(c.name) + '</a> › <span>' + esc(sw.name) + '</span></nav>' +
      '<div class="detail-grid">' +
        '<div class="detail-main">' +
          '<header class="panel detail-head">' +
            iconHtml(sw, 'detail-icon') +
            '<div><h1>' + esc(sw.name) + ' <span class="ver">v' + esc(sw.version) + '</span></h1>' +
            '<p class="lead">' + esc(sw.summary) + '</p>' +
            '<p class="chips">' + (sw.tags || []).map(function (t) { return '<a class="chip" href="./?q=' + encodeURIComponent(t) + '">#' + esc(t) + '</a>'; }).join('') + '</p></div>' +
          '</header>' +
          '<nav class="toc" aria-label="本頁內容">' + toc.map(function (t) { return '<a href="#' + t[0] + '">' + t[1] + '</a>'; }).join('') + '</nav>' +
          section('intro', '軟體介紹', paragraphs +
            ((sw.features || []).length ? '<h3>主要功能</h3><ul class="features">' + sw.features.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' : '')) +
          section('shots', '截圖', shots) +
          section('req', '系統需求', (sw.requirements || []).length
            ? '<table class="kv">' + sw.requirements.map(function (r) { return '<tr><th>' + esc(r.label) + '</th><td>' + esc(r.value) + '</td></tr>'; }).join('') + '</table>' : '') +
          section('install', '安裝方式', (sw.install || []).length
            ? '<ol class="steps">' + sw.install.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '') +
          section('changelog', '更新紀錄', (sw.changelog || []).map(function (ch, i) {
            return '<div class="change"><h3>v' + esc(ch.version) + (i === 0 ? ' <span class="badge new">最新</span>' : '') +
              ' <span class="muted small">' + fmtDate(ch.date) + '</span></h3><ul>' +
              (ch.notes || []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>';
          }).join('')) +
          section('download', '下載', dlButtons + hashes) +
        '</div>' +
        '<aside class="detail-side">' +
          '<div class="panel side-box">' + dlButtons +
            '<table class="kv compact">' + rows.map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</table>' +
          '</div>' +
        '</aside>' +
      '</div>';

    if (window.Gallery && $('#gallery')) window.Gallery($('#gallery'), sw.screenshots);
    reveal('.detail-main > .panel, .detail-side .panel');
    // 內容是載入後才畫出來的，網址帶 #錨點 時補捲動一次
    if (location.hash) {
      var anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (anchor) anchor.scrollIntoView();
    }
  }

  /* ---------- 知識專區 ---------- */
  var KB_URL = 'data/knowledge.json';
  /* 只允許 https 或站內相對連結 */
  function linkOk(u) { u = String(u || ''); return /^https:\/\//.test(u) || /^\.?\/?[\w\-.]*(\?[\w=&\-]*)?(#[\w\-]*)?$/.test(u) ? u : ''; }
  /* 先跳脫，再套 **粗體** 與 `程式碼`，不接受任何 HTML */
  function inline(t) {
    return esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  function kbBlock(b) {
    if (b.h) return '<h2>' + inline(b.h) + '</h2>';
    if (b.p) return '<p>' + inline(b.p) + '</p>';
    if (b.ol) return '<ol class="kb-steps">' + b.ol.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ol>';
    if (b.ul) return '<ul class="kb-list">' + b.ul.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ul>';
    if (b.code) return '<div class="kb-code"><pre><code>' + esc(b.code) + '</code></pre><button type="button" class="kb-copy" data-copy="' + esc(b.code) + '">複製</button></div>';
    if (b.tip) return '<p class="kb-note is-tip"><strong>小提醒</strong>' + inline(b.tip) + '</p>';
    if (b.warn) return '<p class="kb-note is-warn"><strong>注意</strong>' + inline(b.warn) + '</p>';
    if (b.links) return '<p class="kb-links">' + b.links.filter(function (l) { return linkOk(l.url); }).map(function (l) {
      var ext = /^https:/.test(l.url);
      return '<a class="pick-link" href="' + esc(l.url) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + esc(l.label) + (ext ? ' ↗' : ' →') + '</a>';
    }).join('') + '</p>';
    return '';
  }

  function renderKnowledge(data) {
    var root = $('#kb');
    fetch(KB_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (kb) {
        var cats = kb.categories || [], arts = kb.articles || [];
        function catName(id) { var c = cats.filter(function (x) { return x.id === id; })[0]; return c ? c.name : ''; }
        var id = params().get('a');
        var art = id && arts.filter(function (a) { return a.id === id; })[0];
        if (art) return article(art);
        list();

        function card(a) {
          return '<a class="kb-card" href="knowledge.html?a=' + encodeURIComponent(a.id) + '">' +
            '<span class="kb-cat">' + esc(catName(a.category)) + '</span>' +
            '<h3>' + esc(a.title) + '</h3><p>' + esc(a.summary || '') + '</p>' +
            '<span class="kb-meta"><span>' + icon('calendar') + fmtDate(a.updated) + '</span><span class="kb-read">閱讀' + icon('arrow') + '</span></span></a>';
        }

        function list() {
          var state = { cat: params().get('cat') || '', q: '' };
          document.title = '知識專區 – ' + data.site.name;
          root.innerHTML =
            '<section class="kb-hero"><p class="picks-kicker">KNOWLEDGE</p><h1>知識專區</h1>' +
              '<p class="muted">用貓大的軟體會遇到的問題、AI 工具入門，整理成一篇一篇的小知識。</p>' +
              '<label class="kb-search"><span class="sr-only">搜尋文章</span>' + icon('search') + '<input id="kb-q" type="search" placeholder="搜尋文章，例如：安裝、Gemini、SHA-256" autocomplete="off"></label></section>' +
            '<nav class="filter-pills" id="kb-cats" aria-label="文章分類"></nav>' +
            '<div class="kb-grid" id="kb-list"></div><p class="empty" id="kb-empty" hidden>找不到符合的文章，換個關鍵字試試。</p>';
          function draw() {
            $('#kb-cats').innerHTML = [{ id: '', name: '全部' }].concat(cats).map(function (c) {
              var n = arts.filter(function (a) { return !c.id || a.category === c.id; }).length;
              return '<button type="button" class="pill' + (state.cat === c.id ? ' active' : '') + '" data-cat="' + esc(c.id) + '">' + esc(c.name) + '<em>' + n + '</em></button>';
            }).join('');
            var q = state.q.trim().toLowerCase();
            var shown = arts.filter(function (a) {
              if (state.cat && a.category !== state.cat) return false;
              if (!q) return true;
              return [a.title, a.summary, (a.tags || []).join(' '), JSON.stringify(a.blocks || [])].join(' ').toLowerCase().indexOf(q) >= 0;
            });
            $('#kb-list').innerHTML = shown.map(card).join('');
            $('#kb-empty').hidden = shown.length > 0;
            reveal('.kb-card');
          }
          $('#kb-cats').addEventListener('click', function (e) {
            var b = e.target.closest('[data-cat]'); if (!b) return;
            state.cat = b.getAttribute('data-cat');
            var u = new URL(location.href); if (state.cat) u.searchParams.set('cat', state.cat); else u.searchParams.delete('cat');
            history.replaceState(null, '', u); draw();
          });
          $('#kb-q').addEventListener('input', function (e) { state.q = e.target.value; draw(); });
          draw();
        }

        function article(a) {
          document.title = a.title + ' – 知識專區 – ' + data.site.name;
          var related = (a.related || []).map(function (sid) { return data.software.filter(function (s) { return s.id === sid; })[0]; }).filter(Boolean);
          var others = arts.filter(function (x) { return x.id !== a.id; }).slice(0, 4);
          root.innerHTML =
            '<nav class="crumbs" aria-label="麵包屑"><a href="./">首頁</a> › <a href="knowledge.html">知識專區</a> › ' + esc(a.title) + '</nav>' +
            '<div class="detail-grid">' +
              '<article class="panel kb-article">' +
                '<p class="kb-art-meta"><a class="kb-cat" href="knowledge.html?cat=' + encodeURIComponent(a.category) + '">' + esc(catName(a.category)) + '</a>' +
                  '<span>' + icon('calendar') + fmtDate(a.updated) + ' 更新</span></p>' +
                '<h1>' + esc(a.title) + '</h1>' +
                (a.summary ? '<p class="lead">' + esc(a.summary) + '</p>' : '') +
                '<div class="kb-body">' + (a.blocks || []).map(kbBlock).join('') + '</div>' +
                ((a.tags || []).length ? '<p class="chips">' + a.tags.map(function (t) { return '<span class="chip">#' + esc(t) + '</span>'; }).join('') + '</p>' : '') +
              '</article>' +
              '<aside class="detail-side">' +
                (related.length ? '<div class="panel side-box"><h2>相關軟體</h2><div class="kb-rel">' + related.map(function (sw) {
                  return '<a class="kb-rel-item" href="software.html?id=' + encodeURIComponent(sw.id) + '">' + iconHtml(sw, 'kb-rel-icon') +
                    '<span><strong>' + esc(sw.name) + '</strong><small>v' + esc(sw.version) + ' · ' + esc(catOf(data, sw.category).name) + '</small></span></a>';
                }).join('') + '</div></div>' : '') +
                '<div class="panel side-box"><h2>其他文章</h2><div class="kb-more">' + others.map(function (x) {
                  return '<a href="knowledge.html?a=' + encodeURIComponent(x.id) + '">' + esc(x.title) + '</a>';
                }).join('') + '</div><p class="kb-back"><a href="knowledge.html">← 回到知識專區</a></p></div>' +
              '</aside>' +
            '</div>';
          reveal('.kb-article, .detail-side .panel');
          root.addEventListener('click', function (e) {
            var b = e.target.closest('.kb-copy'); if (!b) return;
            var t = b.getAttribute('data-copy');
            (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () {
              b.textContent = '已複製'; setTimeout(function () { b.textContent = '複製'; }, 1500);
            }, function () { b.textContent = '請手動複製'; });
          });
        }
      })
      .catch(function (err) {
        root.innerHTML = '<div class="panel"><h2>文章載入失敗</h2><p>無法讀取 ' + KB_URL + '（' + esc(err.message) + '）。</p></div>';
      });
  }

  /* ---------- 啟動 ---------- */

  fetch(DATA_URL, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) {
      applySite(data.site);
      var page = document.body.dataset.page;
      if (page === 'detail') renderDetail(data); else if (page === 'knowledge') renderKnowledge(data); else renderHome(data);
    })
    .catch(function (err) {
      var target = $('#detail') || $('#kb') || $('#list');
      target.innerHTML = '<div class="panel"><h2>資料載入失敗</h2><p>無法讀取 ' + DATA_URL + '（' + esc(err.message) +
        '）。如果你是直接雙擊開啟 HTML 檔，請改用本機伺服器預覽，見 README。</p></div>';
    });
})();
