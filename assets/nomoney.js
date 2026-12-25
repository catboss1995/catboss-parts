/* 「No Money, No Commission!」會動的插畫（WebGL）。
   原稿的圖層各自是一張透明圖（assets/art/nomoney-*.webp，由 scripts/nomoney-layers.py 產生），由後往前疊。
   同一層裡要分開動的部位用遮罩標出來（PARTS）；座標都是 1600×977。載入失敗時保留底下的靜態圖片。 */
const box = document.getElementById('nomoney-art');
const canvas = box && box.querySelector('canvas');
const W = 1600, H = 977;
/* 每個部位的旋轉中心，順序和 scripts/nomoney-layers.py 的 PARTS 相同 */
const PARTS = [[400, 370], [690, 600], [262, 105], [560, 95], [312, 332], [1050, 450], [1190, 560], [1330, 490], [1560, 690],
  [240, 880], [590, 880], [940, 880], [1280, 900]];
const [HEAD, HANDS, COIN1, COIN2, BRAID, CARDS, MONEY, VISA, BLUE, T1, T2, T3, T4] = PARTS.keys();
/* 圖層：檔名、用到的部位範圍 [從, 到) */
const LAYERS = [['bg', 0, 0], ['blue', BLUE, BLUE + 1], ['white', VISA, VISA + 1], ['bear', CARDS, MONEY + 1], ['crow', HEAD, BRAID + 1], ['jaw', 0, 0], ['front', 0, 0], ['text', T1, T4 + 1]];
/* 眼睛：x, y, 寬, 高（藍狼、白狼） */
const EYES = [[1408, 512, 34, 17], [1470, 143, 40, 18], [1370, 133, 20, 15]];
const HINGE = [441, 337], JAWLINE = 0.285; // 嘴角位置、嘴線角度

const VERT = 'attribute vec2 a; varying vec2 v; void main(){ v = vec2(a.x, -a.y) * .5 + .5; gl_Position = vec4(a, 0., 1.); }';
const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D img, mask;
uniform int layer, from, to;
uniform vec4 part[${PARTS.length}];   // dx, dy, 旋轉, 縮放
uniform vec2 pivot[${PARTS.length}];
uniform vec4 eye[${EYES.length}];
uniform float shut[${EYES.length}];
uniform vec3 cam;
uniform vec2 sway;                    // 整層的微幅位移
uniform float glint, open;
const vec2 S = vec2(${W}., ${H}.);
float m(int i, vec2 p) {
  float f = float(i);
  return texture2D(mask, (vec2(mod(f, 4.), floor(f / 4. + .01)) + clamp(p / S, .004, .996)) / 4.).r;
}
vec2 back(vec2 p, vec4 t, vec2 o) {
  vec2 q = p - o - t.xy; float s = sin(-t.z), c = cos(t.z);
  return vec2(c * q.x - s * q.y, s * q.x + c * q.y) / (1. + t.w) + o;
}
void main() {
  vec2 p = (v * S - S * .5 - cam.xy) / cam.z + S * .5 - sway, d = vec2(0.);
  if (layer == 5) {                   // 下喙：先跟著頭動，再繞嘴角張開
    p = back(back(p, part[0], pivot[0]), vec4(0., 0., open, 0.), vec2(${HINGE.join('., ')}.));
  } else {
    for (int i = 0; i < ${PARTS.length}; i++) {
      if (i < from || i >= to) continue;
      float w = m(i, p);
      if (w > .004) d += w * (back(p, part[i], pivot[i]) - p);
    }
    p += d;
  }
  float seen = 1., e2 = 0.;
  if (layer == 1 || layer == 2) for (int i = 0; i < ${EYES.length}; i++) {
    if ((i == 0) != (layer == 1)) continue;
    vec2 e = (p - eye[i].xy) / eye[i].zw;
    p.y += (p.y - eye[i].y - eye[i].w * .35) * shut[i] * 3.2 * exp(-dot(e, e) * 1.1);
  }
  vec2 u = p / S;
  if (layer == 0) u = clamp(u, 0., 1.);
  vec4 c = texture2D(img, u) * step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.);
  if (layer == 4) {                   // 口腔：嘴線和下喙之間的扇形
    vec2 q = p - vec2(${HINGE.join('., ')}.);
    float r = length(q), a = atan(q.y, q.x) - ${JAWLINE};
    float k = smoothstep(-.012, .004, a) * smoothstep(open + .012, open - .004, a) * smoothstep(6., 16., r) * smoothstep(141., 134., r) * step(.004, open);
    vec3 inside = mix(vec3(.60, .40, .80), vec3(.17, .07, .27), smoothstep(-.05, .16, a) * .8 + smoothstep(90., 10., r) * .3);
    inside = mix(inside, vec3(.055, .045, .085), smoothstep(70., 128., r)); // 越靠近喙尖越暗
    c = mix(c, vec4(inside, 1.), k);
  }
  if (layer == 2) c.rgb += c.a * exp(-pow((p.x + p.y * .6 - glint) / 18., 2.)) * .35 * smoothstep(.75, .98, m(${VISA}, p)) * step(p.x, 1262.) * step(425., p.y);
  gl_FragColor = c;
}`;

const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
if (canvas) init().catch((e) => console.warn('插畫動畫停用：', e));

async function init() {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return;
  const imgs = await Promise.all(['mask', ...LAYERS.map((l) => l[0])].map((n) => loadImg(`assets/art/nomoney-${n}.webp`)));
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  imgs.forEach((im, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
  });
  const U = {};
  ['img', 'mask', 'layer', 'from', 'to', 'part', 'pivot', 'eye', 'shut', 'cam', 'sway', 'glint', 'open'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
  gl.uniform1i(U.mask, 0); gl.uniform2fv(U.pivot, PARTS.flat()); gl.uniform4fv(U.eye, EYES.flat());
  const part = new Float32Array(PARTS.length * 4), shut = new Float32Array(EYES.length);
  const set = (i, x = 0, y = 0, r = 0, s = 0) => part.set([x, y, r, s], i * 4);

  function size() {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.min(1600, Math.round(box.clientWidth * d));
    canvas.width = w; canvas.height = Math.round(w * H / W);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /* 一輪 LOOP 秒：碎念 → 舉手 → 拍桌（字彈起來）→ 對方遞卡、遞紅包 */
  const LOOP = 6.8, LIFT = 2.4, SLAM = 3.0;
  const sm = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const mouse = { x: 0, y: 0, cx: 0, cy: 0 };
  let t = 0, c = 0;
  function draw(dt) {
    t += dt; c = (c + dt) % LOOP;
    mouse.cx += (mouse.x - mouse.cx) * .07; mouse.cy += (mouse.y - mouse.cy) * .07;
    const mx = mouse.cx, my = mouse.cy, sin = Math.sin;
    const lift = sm(c, LIFT, LIFT + .45) * (1 - sm(c, SLAM - .09, SLAM));
    const since = c - SLAM, hit = since > 0 ? Math.exp(-since * 4.5) : 0, ring = hit * sin(since * 26);
    const talk = (1 - sm(c, 2, 2.3)) * Math.max(0, sin(c * 12) * .6 + sin(c * 7.1) * .5);
    const open = Math.max(talk * .1, lift * .06, since > 0 ? sm(since, 0, .1) * (1 - sm(since, 1, 1.45)) * .17 : 0);
    const offer = sm(c, 4.1, 4.7) * (1 - sm(c, 6.0, 6.7));

    set(HEAD, mx * 5 - lift * 7 + hit * 10, my * 3 - lift * 9 + hit * 8 + sin(t * 1.7) * 1.6, sin(t * 1.3) * .007 - lift * .03 + hit * .03 - open * .12);
    set(HANDS, -lift * 8, -lift * 46 + hit * 3, -lift * .06);
    set(COIN1, 0, 0, sin(t * 2.1) * .05 + ring * .2);
    set(COIN2, 0, 0, sin(t * 2.3 + 1) * .06 - ring * .22);
    set(BRAID, 0, 0, sin(t * 2.1 + 1) * .08 + ring * .2);
    set(CARDS, mx * 2, my * 2, sin(t * 1.1) * .018 + ring * .02);
    set(MONEY, -offer * 26, -offer * 6 + sin(t * 2.4) * 2, sin(t * 2.4 + .6) * .014 + offer * .05);
    set(VISA, mx * 3 - offer * 24, my * 2 - offer * 10 + sin(t * 3) * 2 * offer, sin(t * 4) * .03 * offer + ring * .03);
    set(BLUE, mx * 3 - offer * 5, my * 2 + sin(t * 1.5 + 1) * 2 - ring * 3, -offer * .012);
    // 字：拍桌時一個一個彈起來，平常小幅呼吸
    [T1, T2, T3, T4].forEach((k, i) => {
      const s = since - i * .09, h = s > 0 ? Math.exp(-s * 4.5) * sin(s * 17 + .5) : 0;
      set(k, 0, -h * 20 + sin(t * 2 + i) * 1.4, h * (i % 2 ? .05 : -.05), h * .09);
    });
    const blink = (off, every) => { const k = (t + off) % every; return k < .18 ? sin(k / .18 * Math.PI) : 0; };
    shut[0] = Math.max(blink(2.9, 4.3), offer * .2); shut[1] = shut[2] = blink(1.6, 4.9);

    gl.uniform4fv(U.part, part); gl.uniform1fv(U.shut, shut);
    gl.uniform3f(U.cam, 0, hit * sin(since * 30) * 2.5, 1.008 + hit * .005);
    gl.uniform1f(U.glint, 1350 + sm(c, 4.8, 5.6) * 400); gl.uniform1f(U.open, open);
    LAYERS.forEach(([name, from, to], i) => {
      const s = name === 'white' ? [mx * 1.5, sin(t * 1.2 + 2) * 1.5 - ring * 2 - 2] : name === 'bear' ? [0, sin(t * 1.4) * 1.5 - ring * 2 - 2] : [0, 0];
      gl.uniform1i(U.img, i + 1); gl.uniform1i(U.layer, i); gl.uniform1i(U.from, from); gl.uniform1i(U.to, to); gl.uniform2f(U.sway, s[0], s[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
  }

  let visible = false, running = false, last = 0;
  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    draw(Math.min((now - last) / 1000, .05)); last = now;
    requestAnimationFrame(frame);
  }
  function kick() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  box.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = box.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width - .5) * 2; mouse.y = ((e.clientY - r.top) / r.height - .5) * 2; });
  box.addEventListener('pointerleave', () => { mouse.x = mouse.y = 0; });
  box.addEventListener('click', () => { c = SLAM - .35; }); // 點一下就拍桌
  new ResizeObserver(() => { size(); draw(0); }).observe(box);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); }).observe(box);
  document.addEventListener('visibilitychange', kick);
  size(); draw(0);
  box.classList.add('is-ready');
  box.nomoney = (at) => { c = at; draw(0); }; // 除錯用：跳到指定秒數
}
