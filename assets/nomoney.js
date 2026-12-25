/* 「No Money, No Commission!」會動的插畫（WebGL）。
   原畫只有一張圖，用遮罩（assets/art/no-money-mask.webp）標出部位，著色器把每個部位各自位移、旋轉。
   座標都以原圖 2000×1221 為準。載入失敗時保留底下的靜態圖片。 */
const box = document.getElementById('nomoney-art');
const canvas = box && box.querySelector('canvas');
const W = 2000, H = 1221;
/* 每個部位的旋轉中心，順序和 scripts/nomoney-mask.py 相同 */
const PARTS = [[470, 480], [540, 440], [860, 760], [1330, 470], [1520, 730], [1660, 600], [300, 240], [1900, 330], [1950, 800],
  [300, 1110], [710, 1110], [1150, 1110], [1600, 1130], [1280, 120], [385, 420]];
const [HEAD, JAW, HANDS, CARDS, PALM, VISA, POM, WHITE, BLUE, T1, T2, T3, T4, GREEN, BRAID] = PARTS.keys();
/* 眼睛：x, y, 寬, 高 */
const EYES = [[585, 326, 50, 22], [702, 340, 34, 20], [1838, 178, 52, 24], [1712, 168, 26, 20], [1757, 642, 40, 24]];

const VERT = 'attribute vec2 a; varying vec2 v; void main(){ v = vec2(a.x, -a.y) * .5 + .5; gl_Position = vec4(a, 0., 1.); }';
const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D img, mask;
uniform vec4 part[${PARTS.length}];   // dx, dy, 旋轉, 縮放
uniform vec2 pivot[${PARTS.length}];
uniform vec4 eye[${EYES.length}];
uniform float shut[${EYES.length}];
uniform vec3 cam;                     // 晃動 x, y, 放大
uniform float glint, flash;
const vec2 S = vec2(${W}., ${H}.);
float m(int i, vec2 p) {
  float f = float(i), c = mod(f, 4.);
  vec2 u = clamp(p / S, .004, .996);
  return texture2D(mask, (vec2(c, floor(f / 4. + .01)) + u) / 4.).r;
}
void main() {
  vec2 p = (v * S - S * .5 - cam.xy) / cam.z + S * .5, d = vec2(0.);
  for (int i = 0; i < ${PARTS.length}; i++) {
    float w = m(i, p);
    if (w < .004) continue;
    vec2 q = p - pivot[i] - part[i].xy;
    float s = sin(-part[i].z), c = cos(part[i].z);
    d += w * (vec2(c * q.x - s * q.y, s * q.x + c * q.y) / (1. + part[i].w) + pivot[i] - p);
  }
  p += d;
  for (int i = 0; i < ${EYES.length}; i++) {
    vec2 e = (p - eye[i].xy) / eye[i].zw;
    p.y += (p.y - eye[i].y - eye[i].w * .35) * shut[i] * 3.2 * exp(-dot(e, e) * 1.1);
  }
  vec3 col = texture2D(img, clamp(p / S, 0., 1.)).rgb;
  float band = exp(-pow((p.x + p.y * .6 - glint) / 26., 2.));
  col += band * .75 * smoothstep(.75, .98, m(${VISA}, p)) * step(p.x, 1560.);
  col += band * .3 * step(.6, col.r) * step(1010., p.y);
  col *= 1. + flash;
  gl_FragColor = vec4(col, 1.);
}`;

const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
if (canvas) init().catch((e) => console.warn('插畫動畫停用：', e));

async function init() {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return;
  const [img, mask] = await Promise.all([loadImg('assets/art/no-money.webp'), loadImg('assets/art/no-money-mask.webp')]);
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
  [img, mask].forEach((im, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
  });
  const U = (n) => gl.getUniformLocation(prog, n);
  gl.uniform1i(U('img'), 0); gl.uniform1i(U('mask'), 1);
  gl.uniform2fv(U('pivot'), PARTS.flat()); gl.uniform4fv(U('eye'), EYES.flat());
  const uPart = U('part'), uShut = U('shut'), uCam = U('cam'), uGlint = U('glint'), uFlash = U('flash');
  const part = new Float32Array(PARTS.length * 4), shut = new Float32Array(EYES.length);
  const set = (i, x = 0, y = 0, r = 0, s = 0) => part.set([x, y, r, s], i * 4);

  function size() {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.min(1600, Math.round(box.clientWidth * d));
    canvas.width = w; canvas.height = Math.round(w * H / W);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /* 一輪 LOOP 秒：碎念 → 舉手 → 拍桌（字彈起來）→ 對方遞卡 */
  const LOOP = 6.4, LIFT = 2.3, SLAM = 2.85;
  const sm = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const mouse = { x: 0, y: 0, cx: 0, cy: 0 };
  let t = 0, c = 0;
  function draw(dt) {
    t += dt; c = (c + dt) % LOOP;
    mouse.cx += (mouse.x - mouse.cx) * .07; mouse.cy += (mouse.y - mouse.cy) * .07;
    const mx = mouse.cx, my = mouse.cy, sin = Math.sin;
    const lift = sm(c, LIFT, LIFT + .4) * (1 - sm(c, SLAM - .09, SLAM));
    const since = c - SLAM, hit = since > 0 ? Math.exp(-since * 4.5) : 0, ring = hit * sin(since * 34);
    // 嘴巴：碎念時一開一合，拍桌時張大
    const talk = (1 - sm(c, 1.9, 2.2)) * Math.max(0, sin(c * 13) * .6 + sin(c * 7.3) * .5);
    const jaw = Math.max(talk, lift * .5, since > 0 ? sm(since, 0, .08) * (1 - sm(since, .9, 1.3)) * 1.25 : 0);
    const offer = sm(c, 3.9, 4.5) * (1 - sm(c, 5.7, 6.3));

    set(HEAD, mx * 9 + lift * -8 + hit * 16, my * 6 - lift * 14 + hit * 14 + sin(t * 1.7) * 3, sin(t * 1.3) * .008 - lift * .035 + hit * .04 + talk * .008);
    set(JAW, -jaw * 2, jaw * 17, jaw * .035);
    set(HANDS, -lift * 6, -lift * 46 + hit * 6, -lift * .05);
    set(POM, 0, sin(t * 2.1) * 4 - ring * 10, sin(t * 2.1) * .05 + ring * .15);
    set(BRAID, 0, 0, sin(t * 2.1 + 1) * .09 + ring * .22);
    set(CARDS, mx * 4, my * 3, sin(t * 1.1) * .025 + ring * .03);
    set(PALM, mx * 5, sin(t * 2.6) * 7 - hit * 10, sin(t * 2.6 + .6) * .03);
    set(VISA, mx * 5 - offer * 30, my * 4 - offer * 10 + sin(t * 3) * 3 * offer, sin(t * 5) * .04 * offer + ring * .05);
    set(WHITE, mx * 3, my * 2 + sin(t * 1.2 + 2) * 3 - ring * 4, sin(t * .8) * .006);
    set(BLUE, mx * 6 - offer * 6, my * 4 + sin(t * 1.5 + 1) * 3 - ring * 6, -offer * .012);
    set(GREEN, mx * 3, sin(t * 1.4) * 3 - ring * 5, sin(t * .9) * .01);
    // 字：拍桌時一個一個彈起來，平常小幅呼吸
    [T1, T2, T3, T4].forEach((k, i) => {
      const s = since - i * .09, h = s > 0 ? Math.exp(-s * 5) * sin(s * 20 + .6) : 0;
      set(k, 0, -h * 20 + sin(t * 2 + i) * 1.5, h * (i % 2 ? .05 : -.05), h * .1);
    });
    const blink = (off, every) => { const k = (t + off) % every; return k < .16 ? sin(k / .16 * Math.PI) : 0; };
    shut[0] = shut[1] = Math.max(blink(0, 3.7), lift * .35); shut[2] = shut[3] = blink(1.6, 4.9); shut[4] = Math.max(blink(2.9, 4.3), offer * .25);

    gl.uniform4fv(uPart, part); gl.uniform1fv(uShut, shut);
    gl.uniform3f(uCam, ring * 5, hit * sin(since * 41) * 9, 1.006 + hit * .012);
    gl.uniform1f(uGlint, 1300 + sm(c, 4.5, 5.3) * 1500 - (c < 4.5 ? 3000 : 0));
    gl.uniform1f(uFlash, hit * .16 + sin(t * 9) * sin(t * 3.7) * .012);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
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
  box.addEventListener('click', () => { c = SLAM - .25; }); // 點一下就拍桌
  new ResizeObserver(() => { size(); draw(0); }).observe(box);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); }).observe(box);
  document.addEventListener('visibilitychange', kick);
  size(); draw(0);
  box.classList.add('is-ready');
  box.nomoney = (at) => { c = at; draw(0); }; // 除錯用：跳到指定秒數
}
