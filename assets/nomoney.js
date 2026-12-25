/* 「No Money, No Commission!」會動的插畫（WebGL2），做法和 Live2D 一樣：
   每個部位是一張獨立的圖（scripts/nomoney-layers.py 切好、被擋住的地方補畫過），
   用骨架旋轉帶動，零件本身不變形；飾品是彈簧擺錘，跟著身體的慣性晃。
   座標都是 1600×977。載入失敗或減少動態時保留底下的靜態圖片。 */
const box = document.getElementById('nomoney-art');
const canvas = box && box.querySelector('canvas');
const W = 1600, H = 977;

/* 骨架：[父零件, 關節位置]；沒列的固定在畫面上 */
const RIG = {
  whiteHead: ['whiteBody', [1500, 240]], paw: ['whiteBody', [1345, 470]], card: ['paw', [1262, 500]], fur: ['paw', [1345, 470]],
  blueHead: [null, [1570, 710]], blueEar: ['blueHead', [1432, 402]], blueBangs: ['blueHead', [1388, 398]],
  whiteBody: [null, [1400, 660]], bearBody: [null, [980, 600]],
  scarf: ['bearBody', [905, 72]], bearHand: ['bearBody', [985, 420]], card1: ['bearHand', [1080, 420]], card2: ['bearHand', [1085, 420]], card3: ['bearHand', [1090, 420]],
  giveHand: ['bearBody', [1150, 545]], envelope: ['giveHand', [1222, 632]],
  crowBody: [null, [200, 800]], halo: ['crowBody', [0, 0]], head: ['crowBody', [395, 372]], hairBack: ['head', [345, 232]],
  coinTop: ['head', [288, 106]], coinLeft: ['head', [298, 114]], pomLeft: ['coinLeft', [172, 112]], coinRight: ['head', [553, 102]], pomRight: ['coinRight', [612, 82]],
  jaw: ['head', [428, 335]], mouth: ['jaw', [428, 335]], tongue: ['head', [428, 335]],
  armFar: ['crowBody', [560, 520]], armNear: ['crowBody', [510, 640]], braid: ['head', [308, 341]],
  word1: [null, [240, 880]], word2: [null, [590, 880]], word3: [null, [940, 880]], word4: [null, [1280, 900]]
};
/* 擺錘：[彈力, 阻尼, 慣性, 常態擺幅, 常態速度]；慣性是關節移動時甩動的程度 */
const SWING = {
  coinTop: [70, 3.2, .010, .035, 1.9], coinLeft: [55, 2.8, .010, .03, 1.6], pomLeft: [38, 2.6, .014, .05, 1.6], coinRight: [62, 3, -.010, .035, 1.8], pomRight: [40, 2.6, -.014, .06, 1.7],
  braid: [48, 2.4, -.012, .07, 1.5], hairBack: [40, 4, .004, .016, 1.3], scarf: [26, 2.2, -.010, .035, 1.25],
  card1: [90, 5, .003, .018, 1.4], card2: [90, 5, .003, .010, 1.4], card3: [90, 5, .003, .018, 1.4],
  envelope: [60, 3.4, .005, .022, 2.1], card: [70, 3.6, .005, .025, 1.9], blueBangs: [50, 4, .006, .022, 1.4]
};
/* 布和頭髮：從關節往外逐漸彎，[方向 x, y, 長度]。其他零件都是硬的 */
const BEND = { scarf: [-.18, .98, 200], braid: [-.15, .99, 72], hairBack: [-.95, .3, 200] };
/* 眼皮：零件, [x, 眼線上緣, 眼睛上緣, 眼睛下緣]…, 皮膚取樣的上下偏移, 眼線顏色 */
const LIDS = [
  ['head', [[425, 245, 253, 260], [440, 242, 249, 266], [458, 241, 248, 270], [478, 242, 249, 273], [494, 247, 254, 273], [503, 254, 261, 270]], -25, [.05, .04, .07]],
  ['head', [[546, 258, 263, 270], [556, 256, 260, 276], [567, 257, 261, 278], [578, 262, 267, 273]], -19, [.05, .04, .07]],
  ['blueHead', [[1384, 494, 500, 507], [1394, 493, 500, 522], [1406, 494, 502, 526], [1420, 499, 508, 525], [1434, 506, 514, 518]], 34, [.04, .06, .08]],
  ['whiteHead', [[1438, 122, 132, 146], [1450, 119, 126, 153], [1466, 120, 128, 156], [1482, 123, 131, 154], [1498, 127, 133, 148]], 34, [.06, .04, .06]],
  ['whiteHead', [[1356, 121, 130, 140], [1364, 118, 125, 144], [1372, 118, 124, 144], [1380, 122, 130, 138]], 26, [.06, .04, .06]]
];

const VERT = `#version 300 es
in vec2 aPos, aUv; in vec4 aTint; in float aOpacity; uniform vec3 cam; out vec2 uv; out vec4 tint; out float opacity;
void main() { uv = aUv; tint = aTint; opacity = aOpacity; vec2 p = (aPos - vec2(800., 488.5)) * cam.z + cam.xy; gl_Position = vec4(p.x / 800., -p.y / 488.5, 0., 1.); }`;
const FRAG = `#version 300 es
precision mediump float; in vec2 uv; in vec4 tint; in float opacity; uniform sampler2D img; out vec4 o;
void main() { vec4 c = texture(img, uv); c.rgb = mix(c.rgb, tint.rgb * c.a, tint.a); o = c * opacity; }`;

if (canvas) init().catch((e) => console.warn('插畫動畫停用：', e));

async function init() {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
  if (!gl) return;
  const img = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `assets/art/nomoney-${n}.webp`; });
  const [bg, atlas, info] = await Promise.all([img('bg'), img('parts'), fetch('assets/art/nomoney-parts.json').then((r) => r.json())]);
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [['aPos', 2, 0], ['aUv', 2, 8], ['aTint', 4, 16], ['aOpacity', 1, 32]].forEach(([n, k, o]) => { const a = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, k, gl.FLOAT, false, 36, o); });
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const [texBg, texParts] = [bg, atlas].map((im) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  });
  const uCam = gl.getUniformLocation(prog, 'cam');

  const parts = info.parts.map(([name, x0, y0, x1, y1, ax, ay]) => {
    const [parent, pivot] = RIG[name] || [null, [0, 0]];
    return { name, x0, y0, x1, y1, ax, ay, parent, px: pivot[0], py: pivot[1], x: 0, y: 0, r: 0, sx: 1, sy: 1, bend: 0, m: [1, 0, 0, 1, 0, 0], swing: SWING[name], a: 0, v: 0, wx: null, wvx: 0 };
  });
  const by = Object.fromEntries(parts.map((p) => [p.name, p]));
  const tree = []; // 父零件排在前面
  const visit = (p) => { if (tree.includes(p)) return; if (p.parent) visit(by[p.parent]); tree.push(p); };
  parts.forEach(visit);
  const pose = (n, x, y, r = 0, sx = 1, sy = 1) => Object.assign(by[n], { x, y, r, sx, sy });
  function place(p) { // 父矩陣 × 移到關節 × 旋轉縮放
    const c = Math.cos(p.r), s = Math.sin(p.r), a = c * p.sx, b = s * p.sx, d = -s * p.sy, e = c * p.sy;
    const tx = p.px + p.x - a * p.px - d * p.py, ty = p.py + p.y - b * p.px - e * p.py;
    const q = p.parent ? by[p.parent].m : [1, 0, 0, 1, 0, 0];
    p.m = [q[0] * a + q[2] * b, q[1] * a + q[3] * b, q[0] * d + q[2] * e, q[1] * d + q[3] * e, q[0] * tx + q[2] * ty + q[4], q[1] * tx + q[3] * ty + q[5]];
  }
  const joint = (p) => { const q = p.parent ? by[p.parent].m : [1, 0, 0, 1, 0, 0]; return [q[0] * p.px + q[2] * p.py + q[4], q[1] * p.px + q[3] * p.py + q[5]]; };

  /* ---- 頂點 ---- */
  const data = new Float32Array(36 * 9 * 400); let n = 0;
  function vert(p, x, y, u, v, t, o) {
    if (p.bend) { // 越遠彎得越多
      const [dx, dy, len] = BEND[p.name], k = Math.min(1, Math.max(0, ((x - p.px) * dx + (y - p.py) * dy) / len)), a = p.bend * k * k, c = Math.cos(a), s = Math.sin(a), X = x - p.px, Y = y - p.py;
      x = p.px + c * X - s * Y; y = p.py + s * X + c * Y;
    }
    const m = p.m;
    data.set([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], (u - p.x0 + p.ax) / info.size[0], (v - p.y0 + p.ay) / info.size[1], t[0], t[1], t[2], t[3], o], n); n += 9;
  }
  const NONE = [0, 0, 0, 0], SHADE = [.01, .03, .02, 1];
  function quad(p, q, tint, o) { q.slice(0, 3).concat([q[2], q[1], q[3]]).forEach((c) => vert(p, c[0], c[1], c[2] ?? c[0], c[3] ?? c[1], c[5] || tint, c[4] ?? o)); }
  function sprite(p, tint = NONE, o = 1) {
    const N = BEND[p.name] ? 12 : 1, M = p.name === 'hairBack' ? 12 : 1, w = (p.x1 - p.x0) / M, h = (p.y1 - p.y0) / N;
    for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const x = p.x0 + i * w, y = p.y0 + j * h; quad(p, [[x, y], [x + w, y], [x, y + h], [x + w, y + h]], tint, o); }
  }
  function lid([name, pts, dy, ink], k) {
    if (k < .02) return;
    const p = by[name], T = [...ink, 1], up = Math.min(1, k * 5);
    for (let i = 0; i < pts.length - 1; i++) {
      const [A, B] = [pts[i], pts[i + 1]].map(([x, top, open, shut]) => ({ x, top, open, edge: open + (shut - open) * k }));
      const v = (q, y, o, t) => [q.x, y, q.x, y + dy, o, t];
      quad(p, [v(A, A.top, 0), v(B, B.top, 0), v(A, A.open, up), v(B, B.open, up)], NONE, 1);
      quad(p, [v(A, A.open, up), v(B, B.open, up), v(A, A.edge, up), v(B, B.edge, up)], NONE, 1);
      const thick = (q, j) => (j === 0 || j === pts.length - 1 ? .8 : 2.4);
      quad(p, [v(A, A.edge - thick(A, i), up, T), v(B, B.edge - thick(B, i + 1), up, T), v(A, A.edge + thick(A, i), up, T), v(B, B.edge + thick(B, i + 1), up, T)], T, 1);
    }
  }

  /* ---- 動作：碎念 → 舉手 → 拍桌（字彈起來）→ 對方遞卡、遞紅包 ---- */
  const LOOP = 8, LIFT = 2.6, SLAM = 3.2;
  const sm = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const pulse = (x, a, b, c, d) => sm(x, a, b) * (1 - sm(x, c, d));
  const back = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; }; // 稍微過頭再回來
  /* 說話的節奏：[開始, 結束, 張多開]，張得快、合得慢 */
  const TALK = [[.25, .47, .7], [.47, .66, .45], [.72, 1.02, .9], [1.02, 1.2, .4], [1.5, 1.72, .75], [1.72, 1.9, .5], [1.94, 2.25, .85]];
  const mouse = { x: 0, y: 0, cx: 0, cy: 0 };
  const blinkAt = (t, off, every) => { const k = (t + off) % every; return k < .07 ? sm(k, 0, .07) : k < .11 ? 1 : 1 - sm(k, .11, .25); };
  let t = 0, c = 0, jawNow = 0;
  function step(dt) {
    t += dt; c = (c + dt) % LOOP;
    const f = 1 - Math.exp(-dt * 5), sin = Math.sin;
    mouse.cx += (mouse.x - mouse.cx) * f; mouse.cy += (mouse.y - mouse.cy) * f;
    const mx = mouse.cx, my = mouse.cy, s = c - SLAM;
    const lift = sm(c, LIFT, LIFT + .42) * (1 - sm(c, SLAM - .1, SLAM)), hit = s > 0 ? Math.exp(-s * 5) : 0, shake = hit * sin(s * 30);
    const lean = s > 0 ? pulse(s, 0, .12, 1.2, 1.9) : 0;
    const offer = back(c, 4.7, 5.3) * (1 - sm(c, 7.1, 7.8)), pay = back(c, 5.0, 5.7) * (1 - sm(c, 7.2, 7.9));
    const breath = sin(t * 1.6);

    // 嘴：平常閉著，說話一字一開，拍桌時大喊
    let open = 0;
    for (const [a, b, k] of TALK) { const l = b - a; open = Math.max(open, k * .5 * sm(c, a, a + l * .35) * (1 - sm(c, a + l * .45, b))); }
    if (s > 0) open = Math.max(open, pulse(s, -.02, .09, .55, .8), .6 * pulse(s, .8, .92, 1.15, 1.45));
    const want = open;
    jawNow += (want - jawNow) * (1 - Math.exp(-dt * 38));

    pose('crowBody', 0, 0, -lift * .008 + lean * .012, 1, 1 + breath * .003);
    pose('head', mx * 4 - lift * 5 + lean * 9, my * 3 - lift * 7 + lean * 5 + breath * 1.2, sin(t * .9) * .012 - lift * .055 + lean * .045 + shake * .012 - open * .018 + mx * .01);
    const shut = 1 - sm(jawNow, 0, .3), wide = jawNow * .27; // 閉嘴時下喙往上收進上喙後面
    pose('jaw', 0, -shut * 11, wide - shut * .085); pose('mouth', 0, 0, 0); pose('tongue', 0, -shut * 20, wide * .62 - shut * .07);
    pose('armNear', 0, 0, -lift * .15 + shake * .006); pose('armFar', 0, -lift * 3, -lift * .165 + shake * .006);
    pose('bearBody', 0, breath * .6 - shake * 1.5, 0, 1, 1 + sin(t * 1.3 + 1) * .0025);
    pose('bearHand', 0, 0, sin(t * 1.1) * .012 - shake * .01);
    pose('giveHand', -offer * 20, offer * 5 - shake * 2, offer * .035 + sin(t * 1.2) * .006);
    pose('whiteBody', 0, -shake * 1.5, 0, 1, 1 + sin(t * 1.2 + 2) * .003);
    pose('whiteHead', mx * 1.5, sin(t * 1.2 + 2) * .8, sin(t * .7) * .008 + pay * .012);
    pose('paw', -pay * 20, -pay * 5, -pay * .05 + sin(t * 1.4) * .01); pose('fur', 0, 0, 0);
    pose('blueHead', mx * 2, 0, sin(t * .8 + 1) * .008 - pulse(c, 3.5, 3.8, 6.8, 7.4) * .018 + shake * .004);
    const tw = (t + 1) % 5.2; pose('blueEar', 0, 0, tw < .5 ? sin(tw / .5 * Math.PI * 3) * .07 * (1 - tw / .5) : 0);
    ['word1', 'word2', 'word3', 'word4'].forEach((k, i) => { // 拍桌時字一個一個跳起來
      const q = s - i * .09, h = q > 0 ? Math.exp(-q * 4.5) * sin(q * 17 + .5) : 0;
      pose(k, 0, -h * 20 + sin(t * 2 + i) * 1.2, h * (i % 2 ? .05 : -.05), 1 + h * .09, 1 + h * .09);
    });

    for (const p of tree) {
      if (p.swing) {
        const [k, damp, inertia, amp, speed] = p.swing, [wx, wy] = joint(p), px = wx + wy * .6;
        if (p.wx === null) p.wx = px;
        const vx = dt ? (px - p.wx) / dt : 0, acc = dt ? Math.max(-6000, Math.min(6000, (vx - p.wvx) / dt)) : 0; p.wx = px; p.wvx = vx;
        const rest = amp * (sin(t * speed + p.px * .01) + .4 * sin(t * speed * 1.73 + p.py * .02));
        p.v += (-k * (p.a - rest) - damp * p.v + acc * inertia) * dt; p.a = Math.max(-.32, Math.min(.32, p.a + p.v * dt));
        if (BEND[p.name]) { p.r = p.a * .45; p.bend = p.a * 1.1 || 1e-6; } else p.r = p.a;
      }
      place(p);
    }
  }
  function render() {
    n = 0;
    const lift = -by.armNear.r / .15;
    for (const p of parts) {
      if (p.name === 'armFar' && lift > .02) for (const k of ['armFar', 'armNear']) { const q = by[k], m = q.m; q.m = by.crowBody.m; sprite(q, SHADE, .22 * Math.min(1, lift)); q.m = m; } // 手離開桌面時留下影子
      sprite(p);
      if (p.name === 'head') { const b = Math.max(blinkAt(t, 1.2, 3.7), .0); lid(LIDS[0], b); lid(LIDS[1], b); }
      if (p.name === 'blueHead') lid(LIDS[2], blinkAt(t, 2.9, 4.3));
      if (p.name === 'whiteHead') { const b = blinkAt(t, .4, 4.9); lid(LIDS[3], b); lid(LIDS[4], b); }
    }
    const verts = n / 9, B = { m: [1, 0, 0, 1, 0, 0], x0: 0, y0: 0, ax: 0, ay: 0 };
    const s = c - SLAM, hit = s > 0 ? Math.exp(-s * 5) : 0;
    gl.uniform3f(uCam, 0, hit * Math.sin(s * 30) * 2.5, 1.012 + hit * .004);
    quad(B, [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => [x, y, x / W * info.size[0], y / H * info.size[1]]), NONE, 1);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.DYNAMIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, texBg); gl.drawArrays(gl.TRIANGLES, verts, 6);
    gl.bindTexture(gl.TEXTURE_2D, texParts); gl.drawArrays(gl.TRIANGLES, 0, verts);
  }
  function advance(dt) { for (let k = Math.max(1, Math.round(dt * 120)), i = 0; i < k; i++) step(dt / k); }

  function size() {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.min(1600, Math.round(box.clientWidth * d));
    canvas.width = w; canvas.height = Math.round(w * H / W);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  let visible = false, running = false, last = 0, frozen = false;
  function frame(now) {
    if (!visible || frozen || document.hidden) { running = false; return; }
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (dt > 0) advance(dt);
    render(); requestAnimationFrame(frame);
  }
  function kick() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  box.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = box.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width - .5) * 2; mouse.y = ((e.clientY - r.top) / r.height - .5) * 2; });
  box.addEventListener('pointerleave', () => { mouse.x = mouse.y = 0; });
  box.addEventListener('click', () => { if (c < LIFT || c > SLAM) c = LIFT; }); // 點一下就拍桌
  new ResizeObserver(() => { size(); render(); }).observe(box);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); }).observe(box);
  document.addEventListener('visibilitychange', kick);
  size(); step(1e-3); render();
  box.classList.add('is-ready');
  box.nomoney = (at, blink) => { // 除錯用：從頭模擬到指定秒數
    frozen = true; t = 0; c = 0; for (let i = 0; i < at * 120; i++) step(1 / 120);
    if (blink !== undefined) t = 3.7 - 1.2 + blink; render(); return gl.getError();
  };
}
