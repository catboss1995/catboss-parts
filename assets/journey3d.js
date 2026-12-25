/* 首頁「拆開貓大」捲動 3D 動畫（three.js）。
   區塊高度固定、畫面釘住，捲動進度 p（0→1）控制鏡頭：
   長角烏鴉（貓大的角色設定）轉一圈逼近 → 外殼炸開 → 穿過齒輪隧道 → 飛進工作台，螢幕上是軟體截圖。
   載入失敗時移除 html.has-journey，整個區塊會收起來，不影響其他內容。 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const root = document.documentElement;
const section = document.getElementById('journey');
const stage = section && section.querySelector('.journey-stage');
const canvas = document.getElementById('journey-canvas');

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
/* 關鍵影格：[[進度, 值], ...]，中間平滑補間 */
function track(p, keys) {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (p <= keys[i][0]) {
      const [p0, v0] = keys[i - 1], [p1, v1] = keys[i];
      return lerp(v0, v1, smooth((p - p0) / (p1 - p0)));
    }
  }
  return keys[keys.length - 1][1];
}
/* 固定亂數，每次開啟的樣子都一樣 */
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

if (section && root.classList.contains('has-journey')) {
  init().catch((err) => {
    console.warn('捲動 3D 動畫停用：', err);
    root.classList.remove('has-journey');
  });
}

async function init() {
  const small = matchMedia('(max-width: 760px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // 陰影每兩格更新一次，見 draw()
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const data = await fetch('data/software.json').then((r) => r.json());

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog(0x000000, 10, 30);
  const camera = new THREE.PerspectiveCamera(35, 2, 0.1, 90);

  const key = new THREE.DirectionalLight(0xfff1e2, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 26 });
  key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0xe9e4f4, 0x6d6258, 0.9));
  const rim = new THREE.DirectionalLight(0x9a8cd8, 1.5);
  rim.position.set(-7, -2, -5);
  scene.add(rim);

  const mat = {
    orange: new THREE.MeshStandardMaterial({ color: 0xa9623f, metalness: 0.25, roughness: 0.6 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xa58a60, metalness: 0.7, roughness: 0.5 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8d8a90, metalness: 0.7, roughness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x34313d, metalness: 0.4, roughness: 0.6 })
  };

  /* ---------- 長角烏鴉頭（貓大的角色設定） ----------
     身體是一片片羽毛（InstancedMesh），角與喙是平滑曲面；配色取自設定圖：灰褐底、墨藍、暗紫。 */
  const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const NAVY = 0x23264a, INK = 0x1a1c38, INDIGO = 0x37325f, SLATE = 0x454a68, VIOLET = 0x6a3fb0, PALE = 0xb3aec8;
  const EX = 2.02, EY = 1.95, EZ = 1.95; // 頭的橢球半徑
  const uExplode = { value: 0 }, uTime = { value: 0 };
  const colorOf = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

  /* 一片羽毛：根部在原點、往 +y 長，中間微微拱起 */
  const featherGeo = (() => {
    const rows = small ? 6 : 8, half = 2, pos = [], ft = [], idx = [], n = half * 2 + 1;
    for (let j = 0; j <= rows; j++) for (let i = -half; i <= half; i++) {
      const t = j / rows, u = i / half, w = 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(0.04 + t * 0.96, 0.72)), 0.8) || 0;
      pos.push(u * w, t - Math.abs(u) * 0.07 * (1 - t * 0.6), (1 - u * u) * w * 0.3);
      ft.push(t, u);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aFt', new THREE.Float32BufferAttribute(ft, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  })();
  const feats = [];
  function feather(at, flow, normal, len, wid, bend, col, tip = null, sway = 0.01) {
    const y = flow.clone().normalize(), z = normal.clone().addScaledVector(y, -normal.dot(y)).normalize(), x = v().crossVectors(y, z);
    const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(wid), y.multiplyScalar(len), z.multiplyScalar(len)).setPosition(at);
    const k = 0.86 + rnd() * 0.28;
    feats.push({ m, col: colorOf(col, k), tip: tip === null ? colorOf(col, k * 1.25) : colorOf(tip, k), bend, sway, r: [rnd(), rnd(), rnd()] });
  }
  const EYE = [0.47, 0.2]; // 眼睛在單位球上的位置
  {
    // 頭部：從喙根往後順著長，越往後越長
    const N = small ? 520 : 900, front = v(0, -0.05, 1).normalize();
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const n = v(Math.cos(a) * r, y, Math.sin(a) * r);
      if (n.z > 0 && Math.hypot(n.x / 0.27, (n.y + 0.03) / 0.27) < 1) continue; // 喙的位置
      const back = Math.acos(THREE.MathUtils.clamp(n.dot(front), -1, 1)) / Math.PI;
      const flow = n.clone().sub(front).addScaledVector(v(0, -1, 0), 0.25 + back * 0.6);
      flow.addScaledVector(n, -flow.dot(n)).normalize();
      const len = 0.3 + back * 0.75 + rnd() * 0.08, end = n.clone().addScaledVector(flow, len * 0.42);
      const eyeD = (q) => Math.hypot(Math.abs(q.x) - EYE[0], q.y - EYE[1]);
      if (n.z > 0 && (eyeD(n) < 0.15 || eyeD(end) < 0.15)) continue;
      let col = [NAVY, INDIGO, NAVY, INK][Math.floor(rnd() * 4)];
      if (n.y < 0.05 && n.z > 0.15) col = rnd() < 0.55 ? SLATE : INDIGO; // 臉頰偏灰藍
      if (n.y > 0.45) col = rnd() < 0.6 ? INK : NAVY; // 頭頂髮色最深
      feather(v(n.x * EX, n.y * EY, n.z * EZ), flow.clone().addScaledVector(n, 0.2), n, len, len * 0.55, -0.16, col, rnd() < 0.07 ? VIOLET : null);
    }
    const X = v(1, 0, 0);
    for (const s of [-1, 1]) {
      // 兩根招牌長羽，加上臉側垂下的髮羽
      const plume = (p, f, n, l, w, b, c, t) => feather(v(s * p[0], p[1], p[2]), v(s * f[0], f[1], f[2]), v(s * n[0], n[1], n[2]), l, w, b, c, t, 0.05);
      plume([1.3, 1.35, 0.1], [1, 0.62, -0.3], [-0.3, 1, 0.6], 2.5, 0.46, -0.28, NAVY, VIOLET);
      plume([1.5, 1.1, -0.1], [1, 0.3, -0.35], [-0.1, 1, 0.6], 2.2, 0.5, -0.32, INK, INDIGO);
      plume([1.6, 0.95, 0.25], [0.72, -0.5, -0.05], [0.7, 0.6, 0.6], 2.1, 0.55, -0.3, INDIGO, VIOLET);
      plume([1.75, 0.6, 0.05], [0.5, -0.85, -0.1], [0.9, 0.3, 0.5], 2.0, 0.6, -0.26, NAVY, null);
      plume([1.8, 0.4, -0.35], [0.55, -0.9, -0.3], [0.9, 0.3, 0.2], 2.2, 0.62, -0.24, INK, VIOLET);
      plume([1.6, 0.5, -0.9], [0.5, -0.9, -0.5], [0.8, 0.3, -0.4], 2.3, 0.7, -0.2, NAVY, null);
      // 瀏海：從頭頂中間往兩側撥
      for (let i = 0; i < 5; i++) {
        const k = i / 4;
        plume([0.12 + k * 0.32, 1.95 - k * 0.12, 0.75 - k * 0.45], [0.75 + k * 0.35, -0.02 - k * 0.12, 0.62 - k * 0.6], [0.25, 1, 0.55], 1.45 + k * 0.35, 0.5, -0.5, i % 2 ? INK : NAVY, s > 0 && i === 1 ? VIOLET : null);
      }
      // 白眉點
      for (let i = 0; i < 3; i++) plume([0.8 + i * 0.09, 1.28 + i * 0.03, 1.33 - i * 0.07], [1, 0.3 - i * 0.12, -0.35], [0.35, 0.5, 0.8], 0.36, 0.13, -0.1, PALE, 0xd8d4e6);
    }
    // 喙根往上散開的白羽紋、蓋住喙根的短鬚羽
    for (let i = -3; i <= 3; i++) feather(v(i * 0.1, 0.72 - Math.abs(i) * 0.03, 1.86), v(i * 0.3, 1, -0.22), v(0, 0.3, 1), 0.62 - Math.abs(i) * 0.08, 0.12, -0.12, PALE, 0xdad6e8);
    for (let i = 0; i < 26; i++) {
      const a = (i / 25) * Math.PI * 1.3 - Math.PI * 0.15, k = i % 2;
      feather(v(Math.cos(a) * 0.56, Math.sin(a) * 0.52 - 0.04, 1.72 + k * 0.05), v(Math.cos(a) * 0.12, Math.sin(a) * 0.08, 1), v(Math.cos(a), Math.sin(a), 0.1), 0.5 + k * 0.22, 0.2, -0.05, k ? INK : NAVY);
    }
    // 冠羽
    for (let i = 0; i < 7; i++) { const x = (i - 3) / 3; feather(v(x * 0.7, 1.85, -0.3), v(x * 0.35, 0.28, -1), v(0, 1, 0.3), 2.2 - Math.abs(x) * 0.4, 0.55, -0.22, i % 2 ? NAVY : INK, i === 3 ? VIOLET : null, 0.03); }
    // 脖子蓬毛：三層，越下面越長
    const M = small ? 22 : 30;
    for (let r = 0; r < 3; r++) for (let i = 0; i < M; i++) {
      const a = ((i + r * 0.33 + (rnd() - 0.5) * 0.5) / M) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), w = 1.32 + r * 0.14, out = 0.85 - r * 0.2 + rnd() * 0.25;
      feather(v(x * w, -0.95 - r * 0.38, z * w), v(x * out, -1, z * out), v(x, 0.5, z), 0.95 + r * 0.22 + rnd() * 0.45, 0.4 + rnd() * 0.12, -0.18, [SLATE, INDIGO, NAVY][(r + (rnd() < 0.3 ? 1 : 0)) % 3], r > 0 && rnd() < 0.16 ? VIOLET : null, 0.025);
    }
  }
  const FEATHER_VERT = `
    attribute vec2 aFt; attribute vec3 aCol, aTip, aRnd; attribute vec2 aBend;
    uniform float uExplode, uTime; varying vec2 vFt; varying vec3 vCol, vTip;
    vec3 spin(vec3 q, vec3 k, float t) { return q * cos(t) + cross(k, q) * sin(t) + k * dot(k, q) * (1.0 - cos(t)); }
    float fe() { float e = clamp(uExplode * 1.5 - aRnd.z * 0.5, 0.0, 1.0); return e * e * (3.0 - 2.0 * e); }
    vec3 fk() { return normalize(aRnd - 0.5 + vec3(0.001)); }
    float fa() { return fe() * (2.0 + aRnd.x * 5.0); }
    vec3 fpos(vec3 p) {
      p.z += aBend.x * aFt.x * aFt.x + sin(uTime * 1.5 + aRnd.x * 6.28 + aFt.x * 2.0) * aBend.y * aFt.x;
      vec3 c = instanceMatrix[3].xyz, q = mat3(instanceMatrix) * p;
      vec3 dir = normalize(c * vec3(1.0, 1.0, 0.35) + (aRnd - 0.5) * 1.4);
      return spin(q, fk(), fa()) + c + dir * fe() * (4.5 + aRnd.y * 8.0);
    }`;
  const featherPatch = (sh) => {
    sh.uniforms.uExplode = uExplode; sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + FEATHER_VERT)
      .replace('#include <defaultnormal_vertex>', `vec3 fs = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));
        vec3 transformedNormal = normalMatrix * spin(normalize(mat3(instanceMatrix) * (objectNormal / fs)), fk(), fa());`)
      .replace('#include <project_vertex>', `vFt = aFt; vCol = aCol; vTip = aTip;
        vec3 fq = fpos(transformed);
        vec4 mvPosition = modelViewMatrix * vec4(fq, 1.0);
        gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * vec4(fq, 1.0);');
  };
  const featherMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide });
  featherMat.onBeforeCompile = (sh) => {
    featherPatch(sh);
    // 根部壓暗（像被上一片蓋住的陰影），尖端帶色，加上羽軸與細細的羽枝
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFt; varying vec3 vCol, vTip;')
      .replace('#include <color_fragment>', `
        vec3 fc = mix(vCol, vTip, smoothstep(0.45, 0.95, vFt.x));
        fc *= mix(0.35, 1.0, smoothstep(0.05, 0.6, vFt.x));
        fc *= 1.0 - 0.28 * smoothstep(0.1, 0.0, abs(vFt.y)) * (1.0 - vFt.x);
        fc *= 0.95 + 0.05 * sin((vFt.x + abs(vFt.y) * 0.16) * 90.0);
        diffuseColor.rgb = fc;`);
  };
  const plumage = new THREE.InstancedMesh(featherGeo, featherMat, feats.length);
  feats.forEach((f, i) => plumage.setMatrixAt(i, f.m));
  const inst = (name, size, get) => featherGeo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(feats.flatMap(get)), size));
  inst('aCol', 3, (f) => f.col.toArray()); inst('aTip', 3, (f) => f.tip.toArray()); inst('aRnd', 3, (f) => f.r); inst('aBend', 2, (f) => [f.bend, f.sway]);
  plumage.frustumCulled = false; plumage.castShadow = plumage.receiveShadow = true;
  plumage.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  plumage.customDepthMaterial.onBeforeCompile = featherPatch;

  /* 平滑曲面：沿曲線掃出角與喙。rad(t) = [寬, 高]，prof 改變截面形狀 */
  function sweep(pts, rad, prof = (c, s) => [c, s], seg = 48, sides = 28) {
    const curve = new THREE.CatmullRomCurve3(pts), pos = [], idx = [], c = v(), d = v(), X = v(1, 0, 0);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg; curve.getPoint(t, c); curve.getTangent(t, d);
      const sx = X.clone().addScaledVector(d, -X.dot(d)).normalize(), up = v().crossVectors(d, sx), [rx, ry] = rad(t);
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2, [x, y] = prof(Math.cos(a), Math.sin(a));
        pos.push(c.x + sx.x * x * rx + up.x * y * ry, c.y + sx.y * x * rx + up.y * y * ry, c.z + sx.z * x * rx + up.z * y * ry);
        if (i < seg && k < sides) { const q = i * (sides + 1) + k, w = q + sides + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const shadowed = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; return o; };
  const beakMat = new THREE.MeshPhysicalMaterial({ color: 0x1b1d33, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.45, side: THREE.DoubleSide });
  const taper = (t) => Math.pow(Math.max(0, 1 - Math.pow(t, 1.7)), 0.75);
  const beak = shadowed(sweep([v(0, 0, 1.2), v(0, 0.12, 2.1), v(0, 0.05, 3.0), v(0, -0.18, 3.7), v(0, -0.62, 4.2)],
    (t) => [0.56 * taper(t), 0.56 * taper(t)], (c, s) => (s > 0 ? [c * (1 - s * 0.12), Math.pow(s, 0.92)] : [c, s * 0.12])), beakMat);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, 1.45);
  jaw.add(shadowed(sweep([v(0, 0, -0.2), v(0, -0.05, 0.8), v(0, -0.06, 1.6), v(0, -0.04, 2.25)], (t) => [0.49 * taper(t), 0.36 * taper(t)], (c, s) => (s < 0 ? [c, s] : [c, s * 0.1])),
    new THREE.MeshPhysicalMaterial({ color: 0x2b2f5c, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.5, side: THREE.DoubleSide })));
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x7d4f48, roughness: 0.66 });
  const horns = [-1, 1].map((s) => {
    const h = shadowed(sweep([v(s * 0.72, 1.35, 0.3), v(s * 0.92, 1.95, 0.32), v(s * 1.1, 2.5, 0.22), v(s * 1.12, 3.05, 0.02), v(s * 0.98, 3.55, -0.12)], (t) => {
      const ring = t * 8, saw = 1 + 0.13 * Math.pow(1 - (ring % 1), 1.5) * (1 - t);
      const r = 0.37 * Math.pow(1 - t, 0.72) * saw; return [r, r];
    }, undefined, 96, 26), hornMat);
    return h;
  });
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshStandardMaterial({ color: 0x14152b, roughness: 0.9 }));
  skull.scale.set(EX * 0.97, EY * 0.97, EZ * 0.97);

  const crow = new THREE.Group();
  crow.add(plumage, beak, jaw, ...horns, skull);
  scene.add(crow);

  /* 臉：琥珀色豎瞳（跟著滑鼠）、半垂的眼皮、臉頰的 X 疤、舌頭 */
  const face = new THREE.Group();
  crow.add(face);
  const ball = new THREE.SphereGeometry(1, 36, 24), dome = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const add = (parent, geo, m, pos, scale, rot = [0, 0, 0]) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...pos); o.scale.set(...scale); o.rotation.set(...rot); parent.add(o);
    return o;
  };
  const onHead = (x, y, lift) => {
    const g = new THREE.Group(), n = v(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)));
    g.position.set(n.x * EX, n.y * EY, n.z * EZ).addScaledVector(n, lift);
    g.lookAt(g.position.clone().add(n));
    face.add(g);
    return g;
  };
  const irisTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 12, 128, 128, 128);
    [[0, '#8a5a1c'], [0.35, '#c48a34'], [0.68, '#d9a94e'], [0.88, '#7a4c1c'], [1, '#1c1420']].forEach(([o, k]) => g.addColorStop(o, k));
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(70,38,12,.22)';
    for (let i = 0; i < 90; i++) { const a = (i / 90) * Math.PI * 2; x.beginPath(); x.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34); x.lineTo(128 + Math.cos(a) * (78 + (i * 37) % 26), 128 + Math.sin(a) * (78 + (i * 37) % 26)); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const irisGeo = ball.clone();
  for (let i = 0, q = irisGeo.attributes.position, uv = irisGeo.attributes.uv; i < q.count; i++) uv.setXY(i, q.getX(i) * 0.5 + 0.5, q.getY(i) * 0.5 + 0.5);
  const eyeMat = new THREE.MeshPhysicalMaterial({ map: irisTex, emissive: 0xffffff, emissiveMap: irisTex, emissiveIntensity: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x07060b, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x1d1e3a, roughness: 0.75 });
  const scarMat = new THREE.MeshStandardMaterial({ color: 0x9a5a86, roughness: 0.7 });
  const eyes = [-1, 1].map((s) => {
    const g = onHead(s * EYE[0], EYE[1], 0.0);
    add(g, ball, lidMat, [0, 0, -0.04], [0.43, 0.4, 0.2]);
    add(g, irisGeo, eyeMat, [0, 0, 0.05], [0.35, 0.35, 0.2]);
    const pupil = add(g, ball, black, [0, 0, 0.2], [0.07, 0.2, 0.06]);
    add(g, dome, lidMat, [0, 0.13, 0.03], [0.41, 0.3, 0.27], [-0.12, 0, s * 0.2]);
    add(g, dome, lidMat, [0, -0.27, 0.0], [0.38, 0.14, 0.24], [Math.PI - 0.1, 0, 0]);
    g.userData = { pupil, home: g.position.clone() };
    return g;
  });
  const cheek = onHead(0.72, -0.2, 0.2); // X 疤在角色的左臉
  for (const r of [0.7, -0.7]) add(cheek, ball, scarMat, [0, 0, 0], [0.035, 0.3, 0.03], [0, 0, r]);
  const tongue = add(jaw, ball, new THREE.MeshStandardMaterial({ color: 0x7d4a7e, roughness: 0.6 }), [0, 0.0, 0.85], [0.24, 0.06, 0.9]);

  /* ---------- 齒輪環：頭部內部與隧道 ---------- */
  function ringGear(rIn, teeth, depth, material) {
    const s = new THREE.Shape(), step = (Math.PI * 2) / teeth, r0 = rIn + 0.45, r1 = r0 + 0.3;
    for (let i = 0; i < teeth; i++) {
      [[r0, -0.5], [r0, -0.26], [r1, -0.15], [r1, 0.15], [r0, 0.26]].forEach(([r, o], j) => {
        const t = (i + o) * step;
        if (!i && !j) s.moveTo(Math.cos(t) * r, Math.sin(t) * r); else s.lineTo(Math.cos(t) * r, Math.sin(t) * r);
      });
    }
    s.closePath();
    const h = new THREE.Path(); h.absarc(0, 0, rIn, 0, Math.PI * 2, true); s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2, curveSegments: 48 });
    g.center();
    return new THREE.Mesh(g, material);
  }
  const inner = [
    ringGear(1.12, 26, 0.26, mat.brass),
    ringGear(0.72, 16, 0.24, mat.steel)
  ];
  inner.forEach((g) => crow.add(g));
  inner[1].scale.setScalar(0.72);

  const tunnel = [];
  const ringMats = [mat.dark, mat.steel, mat.dark, mat.brass];
  for (let i = 0; i < 9; i++) {
    const g = ringGear(2.3, 34, 0.4, ringMats[i % 4]);
    g.position.z = -4.5 - i * 2;
    g.userData.dir = i % 2 ? -1 : 1;
    scene.add(g);
    tunnel.push(g);
  }

  /* 頭後面一圈柔光，讓深色羽毛從背景浮出來 */
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.ShaderMaterial({
    fog: false, transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() }, k: { value: 1 } },
    vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; uniform vec3 c; uniform float k; void main(){ float r = clamp(1. - length(q), 0., 1.); gl_FragColor = vec4(c, r * r * (3. - 2. * r) * k);\n#include <colorspace_fragment>\n}'
  }));
  scene.add(disc);

  /* ---------- 漂浮零件（鏡頭往前時從旁邊掠過） ---------- */
  function hexNut(size, material) {
    const s = new THREE.Shape();
    for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](Math.cos(i * Math.PI / 3) * size, Math.sin(i * Math.PI / 3) * size);
    s.closePath();
    const h = new THREE.Path(); h.absarc(0, 0, size * 0.5, 0, Math.PI * 2, true); s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth: size * 0.75, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 20 });
    g.center();
    return new THREE.Mesh(g, material);
  }
  function bolt(size, material) {
    const g = new THREE.Group();
    const head = new THREE.Mesh(new THREE.CylinderGeometry(size, size, size * 0.7, 6), material);
    head.position.y = size * 1.3;
    g.add(head, new THREE.Mesh(new THREE.CylinderGeometry(size * 0.5, size * 0.5, size * 2.2, 18), material));
    for (let i = 0; i < 5; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(size * 0.5, size * 0.07, 6, 20), material);
      t.rotation.x = Math.PI / 2 + 0.12; t.position.y = -size * (0.95 - i * 0.3);
      g.add(t);
    }
    return g;
  }
  const floaters = [];
  [
    [hexNut(0.5, mat.steel), -4.6, 1.7, 2.6], [bolt(0.34, mat.brass), 4.9, 2.3, 1.4], [hexNut(0.62, mat.orange), 3.9, -2.2, 4],
    [ringGear(0.3, 12, 0.24, mat.brass), -3.6, -2.1, 3.4], [bolt(0.26, mat.steel), -1.9, 2.7, -1.5], [hexNut(0.3, mat.brass), 1.3, -2.8, 1],
    [new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 16, 40), mat.steel), 6.2, -0.4, -2], [ringGear(0.4, 14, 0.26, mat.dark), -2.2, -3.2, -3.4]
  ].forEach(([o, x, y, z]) => {
    if (o.isMesh && o.geometry.type === 'ExtrudeGeometry' && z === 3.4) o.scale.setScalar(0.62);
    o.position.set(x, y, z);
    o.scale.multiplyScalar(0.72);
    o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    o.userData = { base: o.position.clone(), speed: 0.5 + rnd() * 0.7, phase: rnd() * 6.28 };
    scene.add(o);
    floaters.push(o);
  });

  /* ---------- 工作台：六角柱地形 + 軟體螢幕 ---------- */
  const DESK = -40;
  const cols = small ? 17 : 27, rows = small ? 13 : 17, hexR = 0.62;
  const hexes = new THREE.InstancedMesh(new THREE.CylinderGeometry(hexR * 0.95, hexR * 0.95, 5, 6), new THREE.MeshStandardMaterial({ metalness: 0.15, roughness: 0.5 }), cols * rows);
  hexes.frustumCulled = false;
  hexes.position.z = DESK; hexes.rotation.y = 0.2; // 轉個角度，避免柱子邊緣正對鏡頭連成直線
  const hexPos = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    hexPos.push({ x: (c - (cols - 1) / 2 + (r % 2) * 0.5) * hexR * 1.76, z: 7 - r * hexR * 1.54, k: rnd(), pick: rnd() });
  }
  scene.add(hexes);

  const apps = data.software.filter((s) => (s.screenshots || []).some((x) => x.src))
    .sort((a, b) => String(b.updated).localeCompare(String(a.updated))).slice(0, 4);
  const smSrc = (src) => src.replace('assets/screenshots/', 'assets/screenshots/sm/').replace(/\.(png|jpe?g)$/i, '.webp');
  function roundRect(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  const SW = 2.95, SH = 1.85;
  const loader = new THREE.TextureLoader();
  const spots = document.getElementById('journey-spots');
  const list = document.getElementById('journey-list');
  spots.textContent = ''; list.textContent = '';
  const screens = apps.map((sw, i) => {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(roundRect(SW + 0.16, SH + 0.16, 0.2), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }), mat.dark);
    frame.position.z = -0.16;
    const geo = new THREE.ShapeGeometry(roundRect(SW, SH, 0.14), 10);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let k = 0; k < pos.count; k++) uv.setXY(k, pos.getX(k) / SW + 0.5, pos.getY(k) / SH + 0.5);
    const m = new THREE.MeshBasicMaterial({ color: 0x2a2320, toneMapped: false });
    const face2 = new THREE.Mesh(geo, m);
    loader.load(smSrc(sw.screenshots.find((x) => x.src).src), (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      // 等比例填滿，超出的部分從下方裁掉
      const ia = tex.image.width / tex.image.height, a = SW / SH;
      if (ia > a) { tex.repeat.set(a / ia, 1); tex.offset.set((1 - a / ia) / 2, 0); } else { tex.repeat.set(1, ia / a); tex.offset.set(0, 1 - ia / a); }
      m.map = tex; m.color.set(0xffffff); m.needsUpdate = true;
      once();
    });
    g.add(frame, face2);
    scene.add(g);

    const href = 'software-' + encodeURIComponent(sw.id);
    const a = document.createElement('a');
    a.className = 'journey-spot'; a.href = href; a.tabIndex = -1;
    a.append(document.createElement('i'), document.createTextNode(sw.name));
    spots.append(a);
    const li = document.createElement('a');
    li.href = href;
    const no = document.createElement('b'); no.textContent = '0' + (i + 1);
    const nm = document.createElement('span'); nm.textContent = sw.name;
    const ver = document.createElement('em'); ver.textContent = 'v' + sw.version;
    li.append(no, nm, ver);
    list.append(li);
    return { g, a, anchor: new THREE.Vector3() };
  });

  /* ---------- 版面 ---------- */
  let W = 1, H = 1, portrait = false;
  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    portrait = camera.aspect < 0.9;
    camera.fov = portrait ? 50 : 35;
    camera.updateProjectionMatrix();
    // 螢幕：寬版排成弧形，直式手機排成 2×2
    const fit = portrait ? Math.min(1, camera.aspect / 0.5) * 0.84 : clamp(camera.aspect / 2.02, 0.45, 0.98);
    screens.forEach((s, i) => {
      const n = screens.length;
      if (portrait) {
        s.home = new THREE.Vector3((i % 2 ? 1 : -1) * 1.6 * fit, 0.75 - Math.floor(i / 2) * 2.5 * fit, DESK);
        s.ry = (i % 2 ? -1 : 1) * 0.16;
      } else {
        const o = i - (n - 1) / 2;
        s.home = new THREE.Vector3(o * 3.3 * fit, 0.1 + Math.abs(o) * 0.12, DESK + Math.abs(o) * 0.75);
        s.ry = -o * 0.2;
      }
      s.g.scale.setScalar(fit);
    });
    once();
  }

  /* ---------- 亮色／星空兩套配色 ---------- */
  const PAL = {
    light: { a: 0xaaa399, b: 0xe9e2d8, hex: 0xd9d1c6, hot: 0xb88a6c, rim: 0xb9aee6, glow: 0xd8d1c6, exp: [0.92, 1.25] },
    dark: { a: 0x12121f, b: 0x1b1a2e, hex: 0x3b3a5a, hot: 0x6f5a94, rim: 0x9a8cff, glow: 0x5a5680, exp: [1.1, 1.2] }
  };
  let pal, colA = new THREE.Color(), colB = new THREE.Color();
  const tmpC = new THREE.Color(), hot = new THREE.Color();
  function applyTheme() {
    pal = PAL[root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'];
    colA.set(pal.a); colB.set(pal.b); rim.color.set(pal.rim); disc.material.uniforms.c.value.set(pal.glow);
    tmpC.set(pal.hex); hot.set(pal.hot);
    hexPos.forEach((h, i) => hexes.setColorAt(i, h.pick > 0.94 ? hot : tmpC));
    hexes.instanceColor.needsUpdate = true;
    once();
  }
  new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---------- 捲動、滑鼠 ---------- */
  const beats = [...stage.querySelectorAll('.journey-beat')].map((el) => ({ el, on: el.dataset.on.split(',').map(Number) }));
  const bar = stage.querySelector('.journey-bar i');
  let goal = 0, p = 0;
  function readScroll() {
    const r = section.getBoundingClientRect();
    // 最後一個畫面高度留給下一區蓋上來
    goal = clamp(-r.top / Math.max(1, section.offsetHeight - H * 2));
  }
  addEventListener('scroll', readScroll, { passive: true });
  const mouse = { x: 0, y: 0, cx: 0, cy: 0 };
  stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse.x = (e.clientX / W - 0.5) * 2; mouse.y = (e.clientY / H - 0.5) * 2; } });
  stage.addEventListener('pointerleave', () => { mouse.x = mouse.y = 0; });

  const look = new THREE.Vector3(), dummy = new THREE.Object3D(), proj = new THREE.Vector3();
  let t = 0, tick = 0;
  function draw(dt) {
    t += dt;
    p += (goal - p) * (1 - Math.exp(-dt * 6));
    if (Math.abs(goal - p) < 0.0002) p = goal;
    mouse.cx += (mouse.x - mouse.cx) * 0.06;
    mouse.cy += (mouse.y - mouse.cy) * 0.06;

    // 鏡頭
    const z = track(p, [[0, portrait ? 17 : 14], [0.3, portrait ? 12 : 9.6], [0.46, 6], [0.6, -2], [0.76, -21], [0.92, -26.8], [1, -27]]);
    const sway = track(p, [[0, 1], [0.45, 0.6], [0.6, 0.15], [0.8, 1]]);
    const dx = track(p, [[0.68, 0], [0.76, -2.4], [0.95, 0]]);
    camera.position.set(mouse.cx * 0.7 * sway + dx, -mouse.cy * 0.45 * sway + track(p, [[0.66, 0], [0.8, 1.3], [1, 0.9]]), z);
    look.set(dx * 0.5, track(p, [[0.66, 0], [0.8, portrait ? -0.4 : 0.35]]), z - 12);
    camera.lookAt(look);

    // 背景與霧：深色 → 穿過隧道 → 工作台
    const mix = track(p, [[0.52, 0], [0.7, 1]]);
    scene.background.lerpColors(colA, colB, mix);
    scene.fog.color.copy(scene.background);
    scene.fog.near = lerp(14, 9, mix); scene.fog.far = lerp(30, 25, mix);
    renderer.toneMappingExposure = lerp(pal.exp[0], pal.exp[1], mix);

    // 烏鴉頭
    const boom = track(p, [[0.27, 0], [0.56, 1]]);
    uExplode.value = boom; uTime.value = t;
    // 角、喙不碎開，整個往旁邊飄走，像零件拆解圖
    beak.position.set(-4.6 * boom, 3.0 * boom, -1.5 * boom); beak.rotation.set(-1.1 * boom, 0.9 * boom, 0.5 * boom);
    jaw.position.set(4.2 * boom, -0.12 - 3.2 * boom, 1.45 - 2 * boom); jaw.rotation.y = -1.2 * boom;
    horns.forEach((h, i) => { const q = i ? 1 : -1; h.position.set(q * 4.4 * boom, (i ? 1.0 : -3.4) * boom, -boom); h.rotation.z = -q * 1.1 * boom; });
    const core = Math.max(0.001, 1 - smooth(clamp(boom * 3)));
    skull.scale.set(EX * 0.97 * core, EY * 0.97 * core, EZ * 0.97 * core);
    key.shadow.intensity = 1 - boom;
    crow.visible = p < 0.64;
    const off = track(p, [[0, 1], [0.27, 0]]);
    crow.position.set(portrait ? 0 : off * 2.5, (portrait ? off * 1.35 : 0) - 0.55 * (1 - boom) + Math.sin(t * 0.9) * 0.1 * (1 - boom), 0);
    crow.rotation.set(mouse.cy * 0.14 * (1 - boom), track(p, [[0, -0.62], [0.29, Math.PI * 2 - 0.2], [0.4, Math.PI * 2]]) + mouse.cx * 0.28 * (1 - boom) + Math.sin(t * 0.5) * 0.06 * (1 - boom), Math.sin(t * 0.7) * 0.03 * (1 - boom));
    key.target.position.copy(crow.position);
    key.position.set(crow.position.x - 4.5, crow.position.y + 8, 10);
    eyes.forEach((g, i) => {
      const s = i ? 1 : -1, blink = (t % 4.6) < 0.14 ? 0.08 : 1;
      g.position.copy(g.userData.home).multiplyScalar(1 + boom * 1.6);
      g.position.x += s * boom * 3.5;
      g.scale.y = blink;
      g.userData.pupil.position.x = mouse.cx * 0.1;
      g.userData.pupil.position.y = -mouse.cy * 0.07;
    });
    // 嘎嘎：每隔幾秒叫兩聲，轉到正面時也會叫
    const caw = t % 5.2, open = caw < 0.9 ? Math.abs(Math.sin(caw / 0.9 * Math.PI * 2)) : 0;
    jaw.rotation.x = 0.07 + Math.max(open, track(p, [[0.2, 0], [0.27, 1]])) * 0.32;
    tongue.visible = boom < 0.05;
    face.scale.setScalar(Math.max(0.001, 1 - track(p, [[0.4, 0], [0.5, 1]])));
    inner[0].rotation.set(lerp(0.9, 0, boom), lerp(0.7, 0, boom), t * 0.5 + p * 9);
    inner[1].rotation.set(lerp(-0.8, 0, boom), lerp(1.2, 0, boom), -t * 0.8 - p * 12);
    inner[0].scale.setScalar(lerp(0.85, 1.7, boom));
    inner[1].scale.setScalar(lerp(0.7, 1.9, boom));

    const sky = 1 - track(p, [[0.24, 0], [0.33, 1]]);
    disc.visible = sky > 0.01;
    disc.position.set(crow.position.x * 1.12, crow.position.y * 0.6 + 0.35, -4.2);
    disc.material.uniforms.k.value = sky * 0.95;

    // 隧道
    tunnel.forEach((g, i) => {
      const s = track(p, [[0.36 + i * 0.012, 0], [0.5 + i * 0.012, 1]]);
      g.visible = s > 0.001 && p < 0.9;
      g.scale.setScalar(Math.max(0.001, s));
      g.rotation.z = g.userData.dir * (t * 0.25 + p * 7) + i * 0.3;
    });
    floaters.forEach((o) => {
      const { base, speed, phase } = o.userData;
      o.visible = p < 0.66;
      o.position.set(base.x * (1 + boom * 0.5) + mouse.cx * 0.12 * base.z, base.y + Math.sin(t * speed + phase) * 0.22, base.z);
      o.rotation.x += dt * 0.25 * speed; o.rotation.y += dt * 0.35 * speed;
    });

    // 工作台
    const desk = track(p, [[0.6, 0], [0.86, 1]]);
    hexes.visible = p > 0.55;
    if (hexes.visible) {
      hexPos.forEach((h, i) => {
        const wave = Math.sin(h.x * 0.55 + t * 0.7) * 0.22 + Math.cos(h.z * 0.6 - t * 0.5) * 0.22 + h.k * 0.35;
        const rise = Math.pow(Math.abs(h.x) / 9, 2) * 1.2;
        dummy.position.set(h.x, -5.6 + wave + rise - (1 - desk) * (2 + h.k * 3), h.z);
        dummy.updateMatrix();
        hexes.setMatrixAt(i, dummy.matrix);
      });
      hexes.instanceMatrix.needsUpdate = true;
    }
    const tag = track(p, [[0.86, 0], [0.94, 1]]);
    screens.forEach((s, i) => {
      const inn = track(p, [[0.64 + i * 0.03, 0], [0.84 + i * 0.03, 1]]);
      s.g.visible = p > 0.55;
      s.g.position.set(s.home.x, s.home.y - (1 - inn) * 3.2 + Math.sin(t * 0.8 + i * 1.4) * 0.05, s.home.z);
      s.g.rotation.set((1 - inn) * -0.9 + mouse.cy * 0.04, s.ry + mouse.cx * 0.06, 0);
      s.g.updateMatrixWorld();
      proj.set(0, -SH / 2 - 0.3, 0.1).applyMatrix4(s.g.matrixWorld).project(camera);
      s.a.style.transform = `translate(${((proj.x + 1) / 2 * W).toFixed(1)}px, ${((1 - proj.y) / 2 * H).toFixed(1)}px) translate(-50%, -50%)`;
    });
    spots.style.opacity = tag;
    spots.classList.toggle('is-on', tag > 0.5);

    // 文字
    stage.classList.toggle('is-pinned', p > 0.004);
    stage.classList.toggle('is-bright', pal === PAL.light);
    beats.forEach(({ el, on: [a, b, c, d] }) => {
      const o = Math.min(a === b ? 1 : clamp((p - a) / (b - a)), c === d ? 1 : 1 - clamp((p - c) / (d - c)));
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      el.style.setProperty('--y', ((p < b ? 1 - o : o - 1) * 46).toFixed(1) + 'px');
      el.classList.toggle('is-on', o > 0.5);
    });
    bar.style.transform = `scaleX(${p.toFixed(4)})`;
    renderer.shadowMap.needsUpdate = crow.visible && boom < 0.98 && (tick++ % 2 === 0 || dt === 0);
    renderer.render(scene, camera);
  }

  /* ---------- 迴圈：離開畫面或分頁隱藏時暫停；太慢就自動降低解析度 ---------- */
  let visible = false, running = false, last = 0, slow = 0, ready = false;
  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    const raw = (now - last) / 1000;
    last = now;
    draw(Math.min(raw, 0.05));
    slow = raw > 0.036 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && dpr > 0.9) { dpr = Math.max(0.85, dpr * 0.8); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); slow = 0; }
    requestAnimationFrame(frame);
  }
  function kick() {
    if (running || !visible || document.hidden) return;
    running = true; last = performance.now();
    requestAnimationFrame(frame);
  }
  function once() { if (ready && !running) draw(0); }

  layout(); applyTheme(); readScroll();
  p = goal; ready = true;
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  draw(0);
  stage.classList.add('is-ready');
  // 除錯用：stage.journey(進度) 直接畫出那一格，回傳繪圖毫秒數
  stage.journey = (at) => {
    p = goal = at; draw(0.016);
    const gl = renderer.getContext(), px = new Uint8Array(4), a = performance.now();
    for (let i = 0; i < 10; i++) { draw(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    return +((performance.now() - a) / 10).toFixed(1);
  };
  new ResizeObserver(() => { layout(); readScroll(); }).observe(stage);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; readScroll(); kick(); }).observe(stage);
  document.addEventListener('visibilitychange', kick);
}
