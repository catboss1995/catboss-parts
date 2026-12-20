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
      f.innerHTML = '© ' + new Date().getFullYear() + ' ' + esc(site.author || site.name) +
        (site.github ? ' · <a href="' + esc(site.github) + '" rel="noopener">GitHub</a>' : '') +
        ' · 本站軟體皆為作者自行開發，免費提供下載。';
    }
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

  function renderHome(data) {
    var site = data.site;
    document.title = site.name;
    var stat = $('#hero-stat');
    if (stat) stat.textContent = data.software.length + ' 個作品 · ' + data.categories.length + ' 個分類';
    var state = { cat: params().get('cat') || '', q: params().get('q') || '', sort: params().get('sort') || 'updated' };
    var qInput = $('#q'), sortSel = $('#sort');
    qInput.value = state.q;
    sortSel.value = state.sort;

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
      history.replaceState(null, '', s ? '?' + s : location.pathname);
    }

    function renderCats() {
      var bySearch = data.software.filter(function (sw) { return matches(sw, state.q); });
      var items = [{ id: '', name: '全部軟體', icon: 'grid' }].concat(data.categories);
      $('#categories').innerHTML = items.map(function (c) {
        var n = bySearch.filter(function (sw) { return !c.id || sw.category === c.id; }).length;
        return '<button type="button" class="cat' + (c.id === state.cat ? ' active' : '') + '" data-cat="' + esc(c.id) + '">' +
          '<span class="cat-label">' + icon(c.icon) + '<span>' + esc(c.name) + '</span></span><span class="cat-n">' + n + '</span></button>';
      }).join('');
    }

    function renderList() {
      var list = data.software.filter(function (sw) {
        return (!state.cat || sw.category === state.cat) && matches(sw, state.q);
      });
      list.sort(state.sort === 'name'
        ? function (a, b) { return a.name.localeCompare(b.name, 'zh-Hant'); }
        : function (a, b) { return String(b.updated).localeCompare(String(a.updated)); });

      var title = state.cat ? catOf(data, state.cat).name : '全部軟體';
      if (state.q) title += '：「' + state.q + '」的搜尋結果';
      $('#list-title').textContent = title;
      $('#list-count').textContent = '共 ' + list.length + ' 個';
      $('#empty').hidden = list.length > 0;

      $('#list').innerHTML = list.map(function (sw) {
        var c = catOf(data, sw.category);
        var href = 'software.html?id=' + encodeURIComponent(sw.id);
        return '<article class="sw-card">' +
          '<a class="sw-icon-link" href="' + href + '">' + iconHtml(sw, 'sw-icon') + '</a>' +
          '<div class="sw-body">' +
            '<h3><a href="' + href + '">' + esc(sw.name) + '</a> <span class="ver">v' + esc(sw.version) + '</span>' +
              (sw.featured ? ' <span class="badge hot">' + icon('star') + '推薦</span>' : '') + '</h3>' +
            '<p class="sw-summary">' + esc(sw.summary) + '</p>' +
            '<p class="sw-meta">' +
              '<span>' + icon(c.icon) + esc(c.name) + '</span>' +
              '<span>' + icon('calendar') + '更新：' + fmtDate(sw.updated) + '（' + daysAgo(sw.updated) + '）</span>' +
              (sw.license ? '<span>' + icon('check') + '授權：' + esc(sw.license) + '</span>' : '') +
            '</p>' +
            '<p class="chips">' + (sw.platforms || []).map(function (p) { return '<span class="chip">' + esc(p) + '</span>'; }).join('') + '</p>' +
          '</div>' +
          '<a class="btn btn-dl sw-cta" href="' + href + '">' + icon('download') + '前往下載</a>' +
        '</article>';
      }).join('');
    }

    function update() { syncUrl(); renderCats(); renderList(); reveal('.sw-card'); }

    $('#categories').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.getAttribute('data-cat');
      update();
    });
    qInput.addEventListener('input', function () { state.q = qInput.value.trim(); update(); });
    sortSel.addEventListener('change', function () { state.sort = sortSel.value; update(); });
    update();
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
      ['檔案大小', main && main.size && esc(main.size)]
    ].filter(function (r) { return r[1]; });

    var dlButtons = downloads.map(function (d, i) {
      return '<a class="btn btn-dl' + (i ? ' btn-secondary' : ' btn-big') + '" href="' + esc(downloadUrl(site, d)) + '" rel="noopener">' +
        icon('download', 'dl-arrow') + esc(d.label || ('下載 ' + d.file)) +
        (d.size ? '<small>' + esc(d.size) + '</small>' : '') + '</a>' +
        (d.note ? '<p class="muted small">' + esc(d.note) + '</p>' : '');
    }).join('') || '<p class="muted">目前尚無可下載的檔案。</p>';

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

  /* ---------- 啟動 ---------- */

  fetch(DATA_URL, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) {
      applySite(data.site);
      if (document.body.dataset.page === 'detail') renderDetail(data); else renderHome(data);
    })
    .catch(function (err) {
      var target = $('#detail') || $('#list');
      target.innerHTML = '<div class="panel"><h2>資料載入失敗</h2><p>無法讀取 ' + DATA_URL + '（' + esc(err.message) +
        '）。如果你是直接雙擊開啟 HTML 檔，請改用本機伺服器預覽，見 README。</p></div>';
    });
})();
