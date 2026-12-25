/* 截圖輪播＋全螢幕燈箱：頁內切換，可滑動、拖曳、鍵盤操作，不開新分頁。 */
(function () {
  'use strict';

  var ARROW_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  var ARROW_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  var ZOOM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';

  function smSrc(src) { return /^assets\/screenshots\/[^/]+\.(webp|png|jpe?g)$/i.test(src) ? src.replace('assets/screenshots/', 'assets/screenshots/sm/').replace(/\.(png|jpe?g)$/i, '.webp') : src; }

  function srcsetAttr(src) { var s = smSrc(src); return s === src ? '' : ' srcset="' + esc(s) + ' 640w, ' + esc(src) + ' 1600w" sizes="(max-width: 900px) 92vw, 820px"'; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 一條可滑動的軌道：原生 scroll-snap 處理觸控，滑鼠另外支援拖曳。 */
  function makeSlider(track, onChange) {
    var slides = track.children;
    var current = 0;
    var raf = 0;

    function width() { return track.clientWidth || 1; }

    function go(i, smooth) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      track.scrollTo({ left: i * width(), behavior: smooth === false || reduceMotion ? 'auto' : 'smooth' });
      set(i);
    }

    function set(i) {
      if (i === current) return;
      current = i;
      onChange(i);
    }

    track.addEventListener('scroll', function () {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () { set(Math.round(track.scrollLeft / width())); });
    }, { passive: true });

    // 滑鼠拖曳（觸控與觸控板用原生捲動）
    var drag = null;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, left: track.scrollLeft, moved: false };
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 4) { drag.moved = true; track.classList.add('is-dragging'); }
      if (!drag.moved) return;
      track.scrollLeft = drag.left - dx;
    });
    window.addEventListener('pointerup', function (e) {
      if (!drag) return;
      var d = drag;
      drag = null;
      track.classList.remove('is-dragging');
      if (!d.moved) return;
      var dx = e.clientX - d.x;
      var base = Math.round(d.left / width());
      go(Math.abs(dx) > width() * 0.12 ? base + (dx < 0 ? 1 : -1) : base);
      // 拖曳結束不要觸發點擊
      track.addEventListener('click', function stop(ev) { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
    });
    track.addEventListener('dragstart', function (e) { e.preventDefault(); });

    window.addEventListener('resize', function () { track.scrollLeft = current * width(); });

    return { go: go, index: function () { return current; }, count: function () { return slides.length; } };
  }

  /* ---------- 燈箱（全站共用一個） ---------- */

  var lb = null;

  function lightbox() {
    if (lb) return lb;
    var el = document.createElement('div');
    el.className = 'lb';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '截圖檢視');
    el.hidden = true;
    el.innerHTML =
      '<div class="lb-bar"><span class="lb-counter"></span><button type="button" class="lb-btn lb-close" aria-label="關閉（Esc）">' + CLOSE + '</button></div>' +
      '<div class="lb-track"></div>' +
      '<button type="button" class="lb-btn lb-nav lb-prev" aria-label="上一張">' + ARROW_L + '</button>' +
      '<button type="button" class="lb-btn lb-nav lb-next" aria-label="下一張">' + ARROW_R + '</button>' +
      '<p class="lb-caption"></p>';
    document.body.appendChild(el);

    var track = el.querySelector('.lb-track');
    var state = { items: [], slider: null, onClose: null, returnFocus: null, timer: 0 };
    state.slider = makeSlider(track, function (i) { if (state.items.length) update(i); });

    function update(i) {
      el.querySelector('.lb-counter').textContent = (i + 1) + ' / ' + state.items.length;
      el.querySelector('.lb-caption').textContent = state.items[i].caption || '';
      el.querySelector('.lb-prev').disabled = i === 0;
      el.querySelector('.lb-next').disabled = i === state.items.length - 1;
    }

    function close() {
      if (el.hidden || !el.classList.contains('is-open')) return;
      el.classList.remove('is-open');
      document.documentElement.classList.remove('lb-lock');
      var done = function () { el.hidden = true; };
      if (reduceMotion) done(); else state.timer = setTimeout(done, 220);
      if (state.onClose) state.onClose(state.slider.index());
      if (state.returnFocus) state.returnFocus.focus({ preventScroll: true });
    }

    el.querySelector('.lb-close').addEventListener('click', close);
    el.querySelector('.lb-prev').addEventListener('click', function () { state.slider.go(state.slider.index() - 1); });
    el.querySelector('.lb-next').addEventListener('click', function () { state.slider.go(state.slider.index() + 1); });
    // 點圖片以外的空白處關閉
    track.addEventListener('click', function (e) { if (!e.target.closest('img')) close(); });
    document.addEventListener('keydown', function (e) {
      if (el.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') state.slider.go(state.slider.index() - 1);
      else if (e.key === 'ArrowRight') state.slider.go(state.slider.index() + 1);
      else if (e.key === 'Tab') { // 焦點留在燈箱內
        var f = [].slice.call(el.querySelectorAll('button:not([disabled])'));
        var i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });

    lb = {
      open: function (items, start, onClose) {
        state.items = items;
        state.onClose = onClose;
        state.returnFocus = document.activeElement;
        track.innerHTML = items.map(function (it) {
          return '<div class="lb-slide"><img src="' + esc(it.src) + '" alt="' + esc(it.caption) + '" draggable="false"></div>';
        }).join('');
        clearTimeout(state.timer); // 剛關就再開時，別被上一次的關閉藏起來
        el.hidden = false;
        document.documentElement.classList.add('lb-lock');
        state.slider.go(start, false);
        update(start);
        void el.offsetWidth; // 先套用透明狀態，淡入才會動
        el.classList.add('is-open');
        el.querySelector('.lb-close').focus({ preventScroll: true });
      }
    };
    return lb;
  }

  /* ---------- 頁內輪播 ---------- */

  function Gallery(root, items) {
    if (!items.length) return;
    var viewable = items.filter(function (it) { return it.src; });

    root.classList.add('gallery');
    root.innerHTML =
      '<div class="g-stage">' +
        '<div class="g-track" tabindex="0" role="region" aria-roledescription="輪播" aria-label="截圖，可用左右方向鍵切換">' +
          items.map(function (it, i) {
            var body = it.src
              ? '<button type="button" class="g-open" data-i="' + i + '" aria-label="放大檢視：' + esc(it.caption) + '">' +
                  '<img src="' + esc(it.src) + '"' + srcsetAttr(it.src) + ' alt="' + esc(it.caption) + '" draggable="false"' + (i ? ' loading="lazy"' : '') + '>' +
                  '<span class="g-zoom">' + ZOOM + '</span></button>'
              : '<div class="shot-placeholder"><span>截圖準備中</span></div>';
            return '<figure class="g-slide" aria-label="第 ' + (i + 1) + ' 張，共 ' + items.length + ' 張">' + body + '</figure>';
          }).join('') +
        '</div>' +
        (items.length > 1
          ? '<button type="button" class="g-nav g-prev" aria-label="上一張">' + ARROW_L + '</button>' +
            '<button type="button" class="g-nav g-next" aria-label="下一張">' + ARROW_R + '</button>'
          : '') +
        '<span class="g-counter"></span>' +
      '</div>' +
      '<p class="g-caption" aria-live="polite"></p>' +
      (items.length > 1
        ? '<div class="g-thumbs" role="tablist" aria-label="選擇截圖">' + items.map(function (it, i) {
            return '<button type="button" class="g-thumb" role="tab" data-i="' + i + '" aria-label="' + esc(it.caption || ('第 ' + (i + 1) + ' 張')) + '">' +
              (it.src ? '<img src="' + esc(smSrc(it.src)) + '" alt="" loading="lazy" draggable="false">' : '<span></span>') +
              '</button>';
          }).join('') + '</div>'
        : '');

    var track = root.querySelector('.g-track');
    var thumbs = [].slice.call(root.querySelectorAll('.g-thumb'));

    function update(i) {
      root.querySelector('.g-counter').textContent = (i + 1) + ' / ' + items.length;
      root.querySelector('.g-caption').textContent = items[i].caption || '';
      thumbs.forEach(function (t, j) {
        t.classList.toggle('is-active', j === i);
        t.setAttribute('aria-selected', j === i ? 'true' : 'false');
      });
      var prev = root.querySelector('.g-prev'), next = root.querySelector('.g-next');
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === items.length - 1;
    }

    var slider = makeSlider(track, update);
    update(0);

    root.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !root.contains(b)) return;
      if (b.classList.contains('g-prev')) slider.go(slider.index() - 1);
      else if (b.classList.contains('g-next')) slider.go(slider.index() + 1);
      else if (b.classList.contains('g-thumb')) slider.go(+b.dataset.i);
      else if (b.classList.contains('g-open')) {
        var src = items[+b.dataset.i].src;
        var start = viewable.findIndex(function (it) { return it.src === src; });
        lightbox().open(viewable, start, function (j) {
          slider.go(items.indexOf(viewable[j]), false);
        });
      }
    });

    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); slider.go(slider.index() - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); slider.go(slider.index() + 1); }
    });
  }

  window.Gallery = Gallery;
  window.Lightbox = function (items, start) { lightbox().open(items, start || 0); };
})();
