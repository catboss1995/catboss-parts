/* =========================================================
   亮色／星空暗色皮膚切換＋星空背景
   - 記住使用者的選擇（localStorage），沒選過就跟系統設定
   - 星空只在暗色模式畫；分頁隱藏時暫停；減少動態時只畫靜態星星
   ========================================================= */
(function () {
  'use strict';
  var KEY = 'catboss-theme';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function current() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }

  function apply(theme, remember) {
    root.setAttribute('data-theme', theme);
    if (remember) { try { localStorage.setItem(KEY, theme); } catch (e) {} }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#070812' : '#f3f1ed');
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.setAttribute('aria-pressed', String(theme === 'dark'));
      btn.setAttribute('aria-label', theme === 'dark' ? '切換成亮色模式' : '切換成星空暗色模式');
      btn.title = btn.getAttribute('aria-label');
    }
    stars.sync();
  }

  /* ---------- 星空 ---------- */
  var stars = (function () {
    var canvas, ctx, list = [], meteors = [], raf = 0, w = 0, h = 0, dpr = 1, nextMeteor = 0;

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(420, w * h / 4200));
      var tints = ['255,255,255', '255,255,255', '200,215,255', '255,226,200', '220,205,255'];
      list = [];
      for (var i = 0; i < n; i++) {
        var depth = Math.random();
        list.push({
          x: Math.random() * w, y: Math.random() * h * 1.6,
          r: .25 + depth * depth * 1.35, d: depth,
          a: .35 + Math.random() * .65, s: .6 + Math.random() * 2.2, p: Math.random() * 6.28,
          c: tints[(Math.random() * tints.length) | 0]
        });
      }
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      var sy = window.scrollY || 0, span = h * 1.6;
      for (var i = 0; i < list.length; i++) {
        var s = list[i];
        var y = ((s.y - sy * (.02 + s.d * .08)) % span + span) % span;
        if (y > h + 4) continue;
        var tw = reduce ? 1 : .55 + .45 * Math.sin(t / 1000 * s.s + s.p);
        ctx.globalAlpha = s.a * tw;
        ctx.fillStyle = 'rgb(' + s.c + ')';
        ctx.beginPath(); ctx.arc(s.x, y, s.r, 0, 6.2832); ctx.fill();
        if (s.r > 1.15) { /* 亮星加一點光暈 */
          ctx.globalAlpha = s.a * tw * .18;
          ctx.beginPath(); ctx.arc(s.x, y, s.r * 3.2, 0, 6.2832); ctx.fill();
        }
      }
      if (!reduce) {
        if (t > nextMeteor) {
          meteors.push({ x: w * (.3 + Math.random() * .7), y: -20 + Math.random() * h * .35, v: 9 + Math.random() * 6, life: 0 });
          nextMeteor = t + 5000 + Math.random() * 7000;
        }
        for (var j = meteors.length - 1; j >= 0; j--) {
          var m = meteors[j]; m.life += 1; m.x -= m.v; m.y += m.v * .45;
          var fade = Math.max(0, 1 - m.life / 70);
          var g = ctx.createLinearGradient(m.x, m.y, m.x + 120, m.y - 54);
          g.addColorStop(0, 'rgba(255,240,225,' + .9 * fade + ')'); g.addColorStop(1, 'rgba(255,240,225,0)');
          ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x + 120, m.y - 54); ctx.stroke();
          if (fade <= 0 || m.x < -150) meteors.splice(j, 1);
        }
      }
      ctx.globalAlpha = 1;
    }

    function loop(t) { draw(t); raf = requestAnimationFrame(loop); }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    function start() {
      if (!canvas) return;
      if (reduce) { draw(0); return; }
      if (!raf && !document.hidden) { nextMeteor = performance.now() + 2500; raf = requestAnimationFrame(loop); }
    }

    function sync() {
      if (!canvas) return;
      if (current() === 'dark') { if (!list.length) build(); start(); }
      else { stop(); ctx.clearRect(0, 0, w, h); }
    }

    function init() {
      canvas = document.getElementById('starfield');
      if (!canvas || !canvas.getContext) { canvas = null; return; }
      ctx = canvas.getContext('2d');
      var rt = 0;
      window.addEventListener('resize', function () {
        clearTimeout(rt);
        rt = setTimeout(function () { if (current() === 'dark') { build(); if (reduce) draw(0); } else list = []; }, 150);
      });
      if (reduce) window.addEventListener('scroll', function () { if (current() === 'dark') draw(0); }, { passive: true });
      document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (current() === 'dark') start(); });
      sync();
    }
    return { init: init, sync: sync };
  })();

  function init() {
    stars.init();
    var btn = document.getElementById('theme-toggle');
    if (btn) btn.addEventListener('click', function () {
      root.classList.add('theme-anim');
      apply(current() === 'dark' ? 'light' : 'dark', true);
      setTimeout(function () { root.classList.remove('theme-anim'); }, 600);
    });
    apply(current(), false);
    if (mq && mq.addEventListener) mq.addEventListener('change', function (e) { if (!saved()) apply(e.matches ? 'dark' : 'light', false); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
