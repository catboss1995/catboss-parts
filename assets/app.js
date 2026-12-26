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
  // 每個軟體與文章都有預先產生的靜態頁（scripts/prerender.mjs），網址比 ?id= 好讀、搜尋引擎也看得到內容
  // 手機用小張截圖（scripts/thumbs.mjs 產生）；大螢幕、燈箱仍用原圖
  function smSrc(src) { return /^assets\/screenshots\/[^/]+\.(webp|png|jpe?g)$/i.test(src) ? src.replace('assets/screenshots/', 'assets/screenshots/sm/').replace(/\.(png|jpe?g)$/i, '.webp') : src; }
  function srcsetAttr(src, sizes) { var s = smSrc(src); return s === src ? '' : ' srcset="' + esc(s) + ' 640w, ' + esc(src) + ' 1600w" sizes="' + sizes + '"'; }
  function swUrl(id) { return 'software-' + encodeURIComponent(id); }
  function artUrl(id) { return 'article-' + encodeURIComponent(id); }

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
          (site.portfolio ? '<a href="' + esc(site.portfolio) + '" rel="noopener">貓大的作品集與委託</a>' : '') +
          (site.github ? '<a href="' + esc(site.github) + '" rel="noopener">GitHub</a>' : '') + '</div>' +
        '<p class="footer-copy">© ' + new Date().getFullYear() + ' ' + esc(site.author || site.name) + ' · 「作品」由貓大開發，免費下載；「推薦」的軟體與網站為原作者所有，名稱與商標屬各自權利人。</p>';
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
    document.title = site.title || site.name;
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
      var cover = (latest.screenshots || []).map(function (s) { return typeof s === 'string' ? s : s.src; }).filter(Boolean)[0];
      $('#bento-latest').href = swUrl(latest.id);
      $('#bento-latest').querySelectorAll('.latest-shot, .latest-row').forEach(function (n) { n.remove(); }); // 預先產生的內容
      $('#bento-latest').insertAdjacentHTML('beforeend',
        (cover ? '<span class="latest-shot"><img src="' + esc(cover) + '"' + srcsetAttr(cover, '(max-width: 640px) 92vw, (max-width: 1080px) 94vw, 660px') + ' alt="" decoding="async"></span>' : '') +
        '<span class="latest-row">' + iconHtml(latest, 'latest-icon') +
          '<span class="latest-text"><strong>' + esc(latest.name) + '</strong><small>' + icon(lc.icon) + esc(lc.name) + ' · v' + esc(latest.version) + '<i>' + fmtDate(latest.updated) + ' 更新</i></small></span>' +
        '<span class="round-arrow">' + icon('arrow') + '</span></span>');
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
        var href = swUrl(sw.id);
        var cover = coverOf(sw);
        return '<article class="sw-tile">' +
          '<a class="tile-cover" href="' + href + '" tabindex="-1" aria-hidden="true">' +
            (cover ? '<img src="' + esc(smSrc(cover)) + '" alt="" loading="lazy" decoding="async">' : '<span class="tile-cover-fallback">' + iconHtml(sw, 'tile-fallback-icon') + '</span>') +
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
    reveal('.bento-card:not(.bento-main)'); // 標題那張不做淡入，首屏才能馬上看到
    renderPicks(data);
  }

  /* 推薦其他開發者的作品：資料在 software.json 的 recommended，可用 #tag 篩選 */
  /* 依字串產生固定的條碼圖樣（純裝飾） */
  function barcode(seed, w, h, color) {
    var x = 0, out = '', n = 0;
    for (var i = 0; i < String(seed).length; i++) n = (n * 31 + String(seed).charCodeAt(i)) >>> 0;
    while (x < w) {
      n = (n * 1103515245 + 12345) >>> 0;
      var bw = 1 + (n >>> 16) % 3, gap = 1 + (n >>> 20) % 3;
      if (x + bw > w) break;
      out += '<rect x="' + x + '" y="0" width="' + bw + '" height="' + h + '"/>';
      x += bw + gap;
    }
    return '<svg class="barcode" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" fill="' + (color || 'currentColor') + '" aria-hidden="true">' + out + '</svg>';
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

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
      var gi = 0;
      $('#pick-list').innerHTML = GROUPS.map(function (g) {
        var items = shown.filter(function (p) { return (p.group || 'works') === g[0]; });
        if (!items.length) return '';
        gi++;
        return '<div class="pick-group"><h3 class="pick-group-title"><b aria-hidden="true">' + pad2(gi) + '</b><span>' + g[2] + '</span>' + esc(g[1]) + '<em>' + items.length + '</em></h3>' +
          '<div class="pick-grid">' + items.map(function (p, i) { return card(p, i); }).join('') + '</div></div>';
      }).join('');
      reveal('.pick-card');
    }
    function card(p, i) {
      var hues = [18, 330, 265, 200, 150, 40];
      var hue = typeof p.hue === 'number' ? p.hue : hues[picks.indexOf(p) % hues.length];
      var initial = Array.from(String(p.name).trim())[0] || '?';
      var img = /^assets\/[\w\-\/.]+$/.test(String(p.image || '')) ? p.image : '';
      var logo = /^assets\/[\w\-\/.]+$/.test(String(p.logo || '')) ? p.logo : '';
      var links = (p.links || []).filter(function (l) { return l && l.label && safeUrl(l.url); }).map(function (l) {
        return '<a class="pick-link" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + ' ↗</a>';
      }).join('');
      return '<article class="pick-card" style="--h:' + hue + '">' +
        '<div class="pick-media">' +
          (img ? '<img src="' + esc(img) + '" alt="' + esc(p.name) + ' 網站畫面" loading="lazy" decoding="async">'
               : '<span class="pick-media-fallback" aria-hidden="true">' + esc(initial) + '</span>') +
          '<span class="pick-no">No.' + pad2(i + 1) + '</span>' +
          (p.kind ? '<span class="pick-kind">' + esc(p.kind) + '</span>' : '') +
          '<span class="pick-bar">' + barcode(p.name, 64, 18) + '</span>' +
        '</div>' +
        '<div class="pick-body">' +
          (logo ? '<span class="pick-avatar has-logo" aria-hidden="true"><img src="' + esc(logo) + '" alt="" loading="lazy" decoding="async"></span>'
                : '<span class="pick-avatar" aria-hidden="true">' + esc(initial) + '</span>') +
          '<div class="pick-top"><div class="pick-title"><h3><a href="' + esc(safeUrl(p.url)) + '" target="_blank" rel="noopener">' + esc(p.name) + '</a></h3>' +
            '<p>by ' + esc(p.author || '—') + '</p></div>' +
            '<span class="pick-out" aria-hidden="true">' + icon('arrow') + '</span></div>' +
          '<p class="pick-summary">' + esc(p.summary || '') + '</p>' +
          '<p class="pick-chips">' + (p.tags || []).map(function (t) { return '<button type="button" class="pick-chip' + (t === active ? ' active' : '') + '" data-tag="' + esc(t) + '">#' + esc(t) + '</button>'; }).join('') + '</p>' +
          (links ? '<p class="pick-links">' + links + '</p>' : '') +
        '</div>' +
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
      return '<a class="cf-slide" href="' + swUrl(s.sw.id) + '#shots" data-i="' + i + '" draggable="false">' +
        '<img class="cf-bg" src="' + esc(smSrc(s.src)) + '" alt="" draggable="false"' + (i > 2 ? ' loading="lazy"' : '') + '>' +
        '<img class="cf-fg" src="' + esc(s.src) + '"' + srcsetAttr(s.src, '(max-width: 700px) 82vw, min(56vw, 760px)') + ' alt="' + esc(s.caption) + '" draggable="false"' + (i > 2 ? ' loading="lazy"' : '') + '>' +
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
    var id = params().get('id') || document.body.dataset.swId;
    var sw = data.software.filter(function (s) { return s.id === id; })[0];
    var root = $('#detail');

    if (!sw) {
      document.title = '找不到軟體 – ' + site.name;
      root.innerHTML = '<div class="panel"><h1>找不到這個軟體</h1><p>網址可能有誤，或軟體已下架。</p><p><a class="btn" href="./">回到軟體列表</a></p></div>';
      return;
    }

    var c = catOf(data, sw.category);
    document.title = sw.name + (sw.headline ? '：' + sw.headline : ' v' + sw.version) + ' – ' + site.name;
    var meta = document.querySelector('meta[name="description"]') || document.createElement('meta');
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
  /* 文章配圖：點了放大；有 dark 的話深色模式換另一張 */
  function imgOk(u) { return /^assets\/[\w\-./]+\.(webp|png|jpe?g|svg)$/.test(String(u || '')) ? String(u) : ''; }
  function kbFig(f) {
    if (!imgOk(f.img)) return '';
    var size = f.w && f.h ? ' width="' + (+f.w) + '" height="' + (+f.h) + '"' : '', dark = imgOk(f.dark);
    function tag(src, cls) { return '<img src="' + esc(src) + '"' + size + (cls ? ' class="' + cls + '"' : '') + ' alt="' + esc(f.caption || '') + '" loading="lazy" decoding="async">'; }
    return '<figure class="kb-fig"><button type="button" class="kb-zoom" aria-label="放大圖片：' + esc(f.caption || '') + '">' +
      tag(f.img, dark ? 'on-light' : '') + (dark ? tag(dark, 'on-dark') : '') + '</button>' +
      (f.caption ? '<figcaption>' + esc(f.caption) + '</figcaption>' : '') + '</figure>';
  }
  function kbBlock(b) {
    if (b.img) return kbFig(b);
    if (b.imgs) return '<div class="kb-figs n' + b.imgs.length + '">' + b.imgs.map(kbFig).join('') + '</div>';
    if (b.h) return '<h2>' + inline(b.h) + '</h2>';
    if (b.p) return '<p>' + inline(b.p) + '</p>';
    if (b.ol) return '<ol class="kb-steps">' + b.ol.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ol>';
    if (b.ul) return '<ul class="kb-list">' + b.ul.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ul>';
    if (b.code) return '<div class="kb-code"><pre><code>' + esc(b.code) + '</code></pre><button type="button" class="kb-copy" data-copy="' + esc(b.code) + '">複製</button></div>';
    if (b.tip) return '<p class="kb-note is-tip"><strong>小提醒</strong>' + inline(b.tip) + '</p>';
    if (b.warn) return '<p class="kb-note is-warn"><strong>注意</strong>' + inline(b.warn) + '</p>';
    if (b.table) return '<div class="kb-table"><table><thead><tr>' + (b.table.head || []).map(function (x) { return '<th>' + inline(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (b.table.rows || []).map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + inline(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    if (b.sources) return '<section class="kb-src"><h2>資料來源</h2><ol>' + b.sources.filter(function (l) { return linkOk(l.url); }).map(function (l) {
      return '<li><a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a></li>'; }).join('') + '</ol></section>';
    if (b.links) return '<p class="kb-links">' + b.links.filter(function (l) { return linkOk(l.url); }).map(function (l) {
      var ext = /^https:/.test(l.url);
      return '<a class="pick-link" href="' + esc(l.url) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + esc(l.label) + (ext ? ' ↗' : ' →') + '</a>';
    }).join('') + '</p>';
    return '';
  }

  /* ---------- 知識專區封面：程式畫的海報（不用任何外部圖片） ---------- */
  function textW(t, size) {
    var w = 0; Array.from(String(t)).forEach(function (ch) { w += ch.charCodeAt(0) > 255 ? size : size * .62; });
    return w;
  }
  function pillsSvg(list, x, y, ink, fillLast) {
    var out = '', cx = x;
    list.forEach(function (t, i) {
      var w = textW(t, 12) + 24, last = fillLast && i === list.length - 1;
      if (cx + w > 462) return;
      out += '<rect x="' + cx + '" y="' + y + '" width="' + w + '" height="24" rx="12" fill="' + (last ? fillLast : 'none') + '" stroke="' + (last ? fillLast : ink) + '" stroke-width="1.6"/>' +
        '<text x="' + (cx + w / 2) + '" y="' + (y + 16.5) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + (last ? '#fff' : ink) + '">' + esc(t) + '</text>';
      cx += w + 6;
    });
    return out;
  }
  function starSvg(cx, cy, r, color, bg) {
    var arms = [0, 60, 120].map(function (deg) {
      return '<line x1="' + (cx - r) + '" y1="' + cy + '" x2="' + (cx + r) + '" y2="' + cy + '" transform="rotate(' + deg + ' ' + cx + ' ' + cy + ')"/>';
    }).join('');
    return '<g stroke-linecap="round" stroke="' + color + '" stroke-width="' + (r * .5) + '">' + arms + '</g>' +
           '<g stroke-linecap="round" stroke="' + bg + '" stroke-width="' + (r * .28) + '">' + arms + '</g>';
  }
  function kbCover(a, no, cat) {
    var c = a.cover || {}, word = String(c.word || a.title).slice(0, 10), sub = String(c.sub || '');
    var style = (cat && cat.style) || 'label', uid = 'c' + String(a.id).replace(/[^\w]/g, '');
    var num = 'No.' + pad2(no), tags = (a.tags || []).slice(0, 3);
    var fit = function (max, width) { return Math.min(max, width / (Array.from(word).length * .74)); };
    var svg = '';
    if (style === 'red') {
      var red = '#b3191f', ink = '#15110e', bg = '#efedea', fs = fit(64, 300);
      svg = '<rect width="480" height="300" fill="' + bg + '"/>' +
        '<rect x="214" y="16" width="250" height="206" rx="30" fill="#aab4c3"/>' +
        '<g stroke="#e2b93b" stroke-width="1" opacity=".95">' +
          [300, 330, 360, 390, 420, 450].map(function (x) { return '<line x1="' + x + '" y1="60" x2="' + x + '" y2="200"/>'; }).join('') +
          [60, 88, 116, 144, 172, 200].map(function (y) { return '<line x1="300" y1="' + y + '" x2="464" y2="' + y + '"/>'; }).join('') + '</g>' +
        '<circle cx="448" cy="34" r="24" fill="' + red + '"/>' +
        '<rect x="16" y="16" width="34" height="268" rx="17" fill="' + red + '"/>' +
        '<circle cx="33" cy="44" r="11" fill="#fff"/><circle cx="33" cy="44" r="4.5" fill="' + red + '"/>' +
        '<circle cx="33" cy="256" r="11" fill="#fff"/><circle cx="33" cy="256" r="4.5" fill="' + red + '"/>' +
        '<text x="70" y="40" font-family="Unbounded" font-size="12" font-weight="700" fill="' + ink + '">' + num + '</text>' +
        '<text x="70" y="58" font-size="11" fill="' + ink + '" opacity=".7">' + esc(cat ? cat.name : '') + '</text>' +
        starSvg(130, 112, 26, red, bg) + starSvg(438, 262, 14, red, bg) +
        '<g transform="translate(234,34)">' + barcode(a.id, 64, 20, '#fff') + '</g>' +
        '<text x="68" y="206" font-family="Unbounded" font-size="' + fs + '" font-weight="800" fill="' + ink + '" letter-spacing="-1">' + esc(word) + '</text>' +
        '<text x="70" y="228" font-family="Unbounded" font-size="9.5" font-weight="500" letter-spacing="1.5" fill="' + red + '">' + esc(sub) + '</text>' +
        pillsSvg(tags, 68, 252, ink, red);
    } else if (style === 'blue') {
      var blue = '#2f5bd3', ink2 = '#111', paper = '#f1eee7', fs2 = fit(78, 330);
      svg = '<defs><pattern id="' + uid + 'h" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.6" fill="#fff"/></pattern>' +
          '<radialGradient id="' + uid + 'g" cx=".72" cy=".35" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
          '<mask id="' + uid + 'm"><rect width="480" height="300" fill="url(#' + uid + 'g)"/></mask></defs>' +
        '<rect width="480" height="300" fill="' + paper + '"/>' +
        '<rect x="22" y="44" width="436" height="168" rx="26" fill="' + blue + '"/>' +
        '<rect x="22" y="44" width="436" height="168" rx="26" fill="url(#' + uid + 'h)" mask="url(#' + uid + 'm)"/>' +
        '<rect x="8" y="30" width="' + Math.min(450, Array.from(word).length * fs2 * .84 + 40) + '" height="' + (fs2 * .78 + 30) + '" rx="22" fill="' + paper + '"/>' +
        '<text x="26" y="' + (fs2 * .78 + 44) + '" font-family="Unbounded" font-size="' + fs2 + '" font-weight="800" fill="' + ink2 + '" letter-spacing="-2">' + esc(word) + '</text>' +
        '<text x="440" y="172" text-anchor="end" font-family="Unbounded" font-size="12" font-weight="800" fill="#fff" letter-spacing="1">' + num + '</text>' +
        '<text x="440" y="190" text-anchor="end" font-family="Unbounded" font-size="9.5" font-weight="500" fill="#fff" letter-spacing="1.4">' + esc(sub) + '</text>' +
        [0, 1, 2].map(function (i) {
          var x = 22 + i * 148;
          return '<rect x="' + x + '" y="226" width="140" height="58" rx="16" fill="' + blue + '"/>' +
            '<rect x="' + x + '" y="226" width="140" height="58" rx="16" fill="url(#' + uid + 'h)" opacity="' + (.25 + i * .2) + '"/>' +
            (tags[i] ? '<text x="' + (x + 14) + '" y="262" font-size="14" font-weight="900" fill="#fff">#' + esc(tags[i]) + '</text>' : '');
        }).join('');
    } else {
      var k = '#15110e', cream = '#f4f2ec', fs3 = fit(72, 268);
      svg = '<rect width="480" height="300" fill="' + cream + '"/>' +
        '<rect x="10" y="10" width="460" height="280" rx="22" fill="none" stroke="' + k + '" stroke-width="3"/>' +
        '<text x="30" y="46" font-family="Unbounded" font-size="13" font-weight="800" fill="' + k + '">' + num + '</text>' +
        '<rect x="96" y="30" width="' + (textW(cat ? cat.name : '', 12) + 24) + '" height="22" rx="11" fill="none" stroke="' + k + '" stroke-width="1.6"/>' +
        '<text x="108" y="45.5" font-size="12" font-weight="700" fill="' + k + '">' + esc(cat ? cat.name : '') + '</text>' +
        '<rect x="28" y="66" width="300" height="118" rx="10" fill="' + k + '"/>' +
        '<text x="44" y="' + (125 + fs3 * .36) + '" font-family="Unbounded" font-size="' + fs3 + '" font-weight="800" fill="#fff" letter-spacing="-1">' + esc(word) + '</text>' +
        '<g transform="translate(398,92)"><circle r="30" fill="none" stroke="' + k + '" stroke-width="7"/>' +
          [0, 45, 90, 135, 180, 225, 270, 315].map(function (d) { return '<rect x="-3" y="-38" width="6" height="12" rx="2" fill="' + k + '" transform="rotate(' + d + ')"/>'; }).join('') +
          '<circle r="11" fill="' + k + '"/></g>' +
        '<rect x="348" y="150" width="108" height="66" rx="18" fill="none" stroke="' + k + '" stroke-width="4"/>' +
        '<text x="402" y="196" text-anchor="middle" font-family="Unbounded" font-size="34" font-weight="800" fill="' + k + '">' + pad2(no) + '</text>' +
        '<g transform="translate(30,206)">' + barcode(a.id, 150, 40, k) + '</g>' +
        '<text x="30" y="266" font-family="Unbounded" font-size="9" fill="' + k + '" letter-spacing="2">' + esc(sub) + '</text>' +
        '<text x="200" y="222" font-size="15" font-weight="900" fill="' + k + '">MADE BY CATBOSS</text>' +
        '<text x="200" y="240" font-size="11" fill="' + k + '" opacity=".75">貓大的零件開發鋪・知識專區</text>' +
        '<g fill="' + k + '">' + (function () { var d = ''; for (var y = 0; y < 4; y++) for (var x = 0; x < 9; x++) d += '<circle cx="' + (360 + x * 10) + '" cy="' + (238 + y * 10) + '" r="' + (1.2 + (x + y) % 3 * .5) + '"/>'; return d; })() + '</g>';
    }
    return '<svg class="kb-cover is-' + style + '" viewBox="0 0 480 300" role="img" aria-label="' + esc(a.title) + ' 封面" font-family="Noto Sans TC, sans-serif">' + svg + '</svg>';
  }

  function renderKnowledge(data) {
    var root = $('#kb');
    fetch(KB_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (kb) {
        var cats = kb.categories || [], arts = kb.articles || [];
        function catName(id) { var c = cats.filter(function (x) { return x.id === id; })[0]; return c ? c.name : ''; }
        var recent = arts.slice().sort(function (a, b) { return String(b.updated).localeCompare(String(a.updated)) || arts.indexOf(b) - arts.indexOf(a); });
        var id = params().get('a') || document.body.dataset.articleId;
        var art = id && arts.filter(function (a) { return a.id === id; })[0];
        if (art) return article(art);
        list();

        function catOfKb(id) { return cats.filter(function (x) { return x.id === id; })[0]; }
        function noOf(a) { return arts.indexOf(a) + 1; } // 新文章加在 articles 最後面，編號才不會變
        function card(a, featured) {
          return '<a class="kb-card' + (featured ? ' is-featured' : '') + '" href="' + artUrl(a.id) + '">' +
            '<span class="kb-cover-wrap">' + kbCover(a, noOf(a), catOfKb(a.category)) + '</span>' +
            '<span class="kb-card-body">' +
            '<span class="kb-cat">' + esc(catName(a.category)) + '</span>' +
            '<h3>' + esc(a.title) + '</h3><p>' + esc(a.summary || '') + '</p>' +
            '<span class="kb-meta"><span>' + icon('calendar') + fmtDate(a.updated) + '</span><span class="kb-read">閱讀' + icon('arrow') + '</span></span></span></a>';
        }

        function list() {
          var PAGE = 13, state = { cat: params().get('cat') || '', q: '', n: PAGE };
          document.title = '知識專區 – ' + data.site.name;
          root.innerHTML =
            '<section class="kb-hero"><p class="picks-kicker">KNOWLEDGE</p><h1>知識專區</h1>' +
              '<p class="muted">軟體使用教學、AI 與網路時事、程式語言的歷史，整理成一篇一篇的小知識。</p>' +
              '<label class="kb-search"><span class="sr-only">搜尋文章</span>' + icon('search') + '<input id="kb-q" type="search" placeholder="搜尋文章，例如：安裝、Gemini、SHA-256" autocomplete="off"></label></section>' +
            '<nav class="filter-pills" id="kb-cats" aria-label="文章分類"></nav>' +
            '<div class="kb-grid" id="kb-list"></div><p class="empty" id="kb-empty" hidden>找不到符合的文章，換個關鍵字試試。</p>' +
            '<p class="kb-morebar" id="kb-morebar" hidden><button type="button" class="btn btn-ghost">看更多文章</button></p>';
          function draw() {
            $('#kb-cats').innerHTML = [{ id: '', name: '全部' }].concat(cats.filter(function (c) { return arts.some(function (a) { return a.category === c.id; }); })).map(function (c) {
              var n = arts.filter(function (a) { return !c.id || a.category === c.id; }).length;
              return '<button type="button" class="pill' + (state.cat === c.id ? ' active' : '') + '" data-cat="' + esc(c.id) + '">' + esc(c.name) + '<em>' + n + '</em></button>';
            }).join('');
            var q = state.q.trim().toLowerCase();
            var shown = recent.filter(function (a) {
              if (state.cat && a.category !== state.cat) return false;
              if (!q) return true;
              return [a.title, a.summary, (a.tags || []).join(' '), JSON.stringify(a.blocks || [])].join(' ').toLowerCase().indexOf(q) >= 0;
            });
            $('#kb-morebar').hidden = shown.length <= state.n;
            $('#kb-list').innerHTML = shown.slice(0, state.n).map(function (a, i) { return card(a, i === 0 && !state.q && shown.length > 2); }).join('');
            $('#kb-empty').hidden = shown.length > 0;
            reveal('.kb-card');
          }
          $('#kb-cats').addEventListener('click', function (e) {
            var b = e.target.closest('[data-cat]'); if (!b) return;
            state.cat = b.getAttribute('data-cat'); state.n = PAGE;
            var u = new URL(location.href); if (state.cat) u.searchParams.set('cat', state.cat); else u.searchParams.delete('cat');
            history.replaceState(null, '', u); draw();
          });
          $('#kb-morebar').addEventListener('click', function (e) { if (e.target.closest('button')) { state.n += 12; draw(); } });
          $('#kb-q').addEventListener('input', function (e) { state.q = e.target.value; state.n = PAGE; draw(); });
          draw();
        }

        function article(a) {
          document.title = a.title + ' – ' + data.site.name;
          var related = (a.related || []).map(function (sid) { return data.software.filter(function (s) { return s.id === sid; })[0]; }).filter(Boolean);
          var others = recent.filter(function (x) { return x.id !== a.id; }).sort(function (x, y) { return (y.category === a.category) - (x.category === a.category); }).slice(0, 5);
          root.innerHTML =
            '<nav class="crumbs" aria-label="麵包屑"><a href="./">首頁</a> › <a href="knowledge.html">知識專區</a> › ' + esc(a.title) + '</nav>' +
            '<div class="detail-grid">' +
              '<article class="panel kb-article">' +
                '<p class="kb-art-meta"><a class="kb-cat" href="knowledge.html?cat=' + encodeURIComponent(a.category) + '">' + esc(catName(a.category)) + '</a>' +
                  '<span>' + icon('calendar') + fmtDate(a.updated) + ' 更新</span></p>' +
                '<div class="kb-art-head"><div>' +
                '<h1>' + esc(a.title) + '</h1>' +
                (a.summary ? '<p class="lead">' + esc(a.summary) + '</p>' : '') +
                '</div>' + kbCover(a, arts.indexOf(a) + 1, cats.filter(function (x) { return x.id === a.category; })[0]) + '</div>' +
                '<div class="kb-body">' + (a.blocks || []).map(kbBlock).join('') + '</div>' +
                ((a.tags || []).length ? '<p class="chips">' + a.tags.map(function (t) { return '<span class="chip">#' + esc(t) + '</span>'; }).join('') + '</p>' : '') +
              '</article>' +
              '<aside class="detail-side">' +
                (related.length ? '<div class="panel side-box"><h2>相關軟體</h2><div class="kb-rel">' + related.map(function (sw) {
                  return '<a class="kb-rel-item" href="' + swUrl(sw.id) + '">' + iconHtml(sw, 'kb-rel-icon') +
                    '<span><strong>' + esc(sw.name) + '</strong><small>v' + esc(sw.version) + ' · ' + esc(catOf(data, sw.category).name) + '</small></span></a>';
                }).join('') + '</div></div>' : '') +
                '<div class="panel side-box"><h2>其他文章</h2><div class="kb-more">' + others.map(function (x) {
                  return '<a href="' + artUrl(x.id) + '">' + esc(x.title) + '</a>';
                }).join('') + '</div><p class="kb-back"><a href="knowledge.html">← 回到知識專區</a></p></div>' +
              '</aside>' +
            '</div>';
          reveal('.kb-article, .detail-side .panel');
          root.addEventListener('click', function (e) {
            var z = e.target.closest('.kb-zoom');
            if (z && window.Lightbox) {
              var all = [].slice.call(root.querySelectorAll('.kb-zoom'));
              window.Lightbox(all.map(function (x) {
                var im = [].slice.call(x.querySelectorAll('img')).filter(function (i) { return i.offsetWidth; })[0] || x.querySelector('img');
                return { src: im.getAttribute('src'), caption: im.alt };
              }), all.indexOf(z));
              return;
            }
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

  /* ---------- 點擊統計：下載、贊助、開網頁版、意見回饋（只記錄點了哪一類連結，不含個人資料） ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.href, name = '', p = { link_url: href, transport_type: 'beacon' };
    var m = href.match(/\/releases\/download\/([^/]+)\/([^/?#]+)/);
    if (m) { name = 'download'; p.file_name = decodeURIComponent(m[2]); var sw = document.body.dataset.swId; if (sw) p.software = sw; }
    else if (/ecpay\.com\.tw/.test(href)) { name = 'sponsor_click'; p.method = 'ecpay'; }
    else if (/ko-fi\.com/.test(href)) { name = 'sponsor_click'; p.method = 'kofi'; }
    else if (/catboss1995\.github\.io\/lumina-craft/.test(href)) name = 'open_web_app';
    else if (a.getAttribute('data-track') === 'feedback' || /\/issues\/new|forms\.gle|docs\.google\.com\/forms/.test(href)) name = 'feedback_click';
    if (name && typeof window.gtag === 'function') window.gtag('event', name, p); // gtag 定義在每頁的 <head>
  }, true);

  /* ---------- 回頂端：捲過一個畫面後出現，外圈顯示閱讀進度 ---------- */
  (function () {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'to-top';
    btn.setAttribute('aria-label', '回到頁面頂端');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg><span>TOP</span>';
    document.body.appendChild(btn);
    var raf = 0;
    function sync() {
      raf = 0;
      var h = window.innerHeight, max = document.documentElement.scrollHeight - h;
      // 3D 動畫播放中右下角是「跳過動畫」，先讓開
      var skip = $('.journey-skip'), r = skip && skip.getBoundingClientRect();
      var busy = r && r.height > 0 && r.bottom > h - 110 && r.top < h && $('.journey-after') && $('.journey-after').getBoundingClientRect().top > h - 110;
      btn.classList.toggle('is-on', window.scrollY > h * .8 && !busy);
      btn.style.setProperty('--p', max > 0 ? Math.min(1, window.scrollY / max).toFixed(3) : 0);
    }
    function queue() { if (!raf) raf = requestAnimationFrame(sync); }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    btn.addEventListener('click', function () { window.scrollTo({ top: 0 }); btn.blur(); }); // 平滑與否由 CSS 決定（會尊重「減少動態」）
    sync();
  })();

  /* ---------- 即時查最新版 ----------
     GitHub Actions 的排程常會延遲，所以開網頁時再直接問一次 GitHub；規則和 scripts/sync-releases.mjs 相同。
     查詢失敗、太慢，或新版檔案還沒傳齊時，就照 data/software.json 顯示。 */
  function verCmp(a, b) {
    var x = a.split('.'), y = b.split('.');
    for (var i = 0; i < 4; i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d; }
    return 0;
  }
  function verIn(name) { return (name.match(/\d+(\.\d+)+/) || [''])[0]; }
  function nameShape(name) { return name.replace(/\d+(\.\d+)+/g, '#'); }
  function sizeText(n) { var mb = n / 1048576; return mb >= 10 ? Math.round(mb) + ' MB' : mb >= 1 ? mb.toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB'; }
  function twDay(iso) { return new Date(new Date(iso).getTime() + 288e5).toISOString().slice(0, 10); }

  function repoReleases(repo) {
    var key = 'rel:' + repo, saved = null;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch (e) { /* 沒有快取 */ }
    if (saved && Date.now() - saved.at < 6e5) return Promise.resolve(saved.list); // 10 分鐘內不重複查
    return fetch('https://api.github.com/repos/' + repo + '/releases?per_page=30')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (list) {
        list = list.filter(function (r) { return !r.draft && !r.prerelease; }).map(function (r) {
          return { tag: r.tag_name, at: r.published_at, assets: r.assets.filter(function (a) { return a.state === 'uploaded'; }).map(function (a) { return { name: a.name, size: a.size, digest: a.digest }; }) };
        });
        try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), list: list })); } catch (e) { /* 無法快取就算了 */ }
        return list;
      });
  }

  function applyLatest(sw, repo, list) {
    var prefix = (sw.release && sw.release.tagPrefix) || sw.id + '-v';
    var news = list.filter(function (r) { return r.tag.indexOf(prefix) === 0 && /^\d+(\.\d+){1,3}$/.test(r.tag.slice(prefix.length)); })
      .map(function (r) { return { v: r.tag.slice(prefix.length), r: r }; })
      .filter(function (x) { return verCmp(x.v, sw.version) > 0; })
      .sort(function (a, b) { return verCmp(b.v, a.v); });
    if (!news.length) return;
    var top = news[0], ok = true;
    var downloads = (sw.downloads || []).map(function (d) {
      if (!d.file) return d;
      var a = top.r.assets.filter(function (x) { return nameShape(x.name) === nameShape(d.file); })[0];
      var sha = a && /^sha256:([0-9a-f]{64})$/.exec(a.digest || '');
      if (!sha) { ok = false; return d; }
      var n = Object.assign({}, d, { label: String(d.label || '').replace(verIn(d.file), verIn(a.name)), file: a.name, size: sizeText(a.size), sha256: sha[1] });
      if (d.url) n.url = 'https://github.com/' + repo + '/releases/download/' + encodeURIComponent(top.r.tag) + '/' + encodeURIComponent(a.name);
      if (d.tag) n.tag = top.r.tag;
      return n;
    });
    if (!ok) return;
    sw.version = top.v; sw.updated = twDay(top.r.at); sw.downloads = downloads;
    sw.changelog = news.map(function (x) { return { version: x.v, date: twDay(x.r.at), notes: ['功能更新與修正'] }; }).concat(sw.changelog || []);
  }

  function withLatest(data) {
    if (navigator.webdriver) return data; // 產生靜態頁時只用資料檔
    var repos = {}, open = true;
    data.software.forEach(function (sw) { var r = (sw.release && sw.release.repo) || data.site.downloadRepo; if (r) (repos[r] = repos[r] || []).push(sw); });
    var jobs = Object.keys(repos).map(function (repo) {
      return repoReleases(repo).then(function (list) { if (open) repos[repo].forEach(function (sw) { applyLatest(sw, repo, list); }); }).catch(function () { /* 用資料檔 */ });
    });
    // 最多等 1.2 秒，不讓畫面卡住；太慢的話結果會留在快取，下一頁就用得到
    return Promise.race([Promise.all(jobs), new Promise(function (done) { setTimeout(done, 1200); })]).then(function () { open = false; return data; });
  }

  /* ---------- 啟動 ---------- */

  fetch(DATA_URL, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) { return document.body.dataset.page === 'knowledge' ? data : withLatest(data); })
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
