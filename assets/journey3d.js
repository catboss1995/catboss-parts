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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const data = await fetch('data/software.json').then((r) => r.json());

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog(0x000000, 10, 30);
  const camera = new THREE.PerspectiveCamera(35, 2, 0.1, 90);

  const key = new THREE.DirectionalLight(0xffe2c4, 1.9);
  key.position.set(5, 7, 9);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff6a2a, 2.4);
  rim.position.set(-7, -2, -5);
  scene.add(rim);

  const mat = {
    orange: new THREE.MeshStandardMaterial({ color: 0xe8590c, metalness: 0.5, roughness: 0.34 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xe0b070, metalness: 0.85, roughness: 0.28 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb9b2aa, metalness: 0.9, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3a312b, metalness: 0.6, roughness: 0.45 })
  };

  /* ---------- 長角烏鴉頭（貓大的角色設定）：每個三角面做成一片有倒角的板子 ---------- */
  const R = 2;
  const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const newBuf = () => ({ P: [], C: [], CEN: [], RND: [] });
  let buf = newBuf();
  /* inside：零件內部的一點，用來判斷板子哪一面朝外 */
  function panel(a, b, c, color, h = 0.09, inside = null) {
    const cen = v().add(a).add(b).add(c).divideScalar(3);
    let n = v().crossVectors(v().subVectors(b, a), v().subVectors(c, a)).normalize();
    if (n.dot(v().subVectors(cen, inside || v())) < 0) { [b, c] = [c, b]; n.negate(); }
    const ring = (s, lift) => [a, b, c].map((q) => v().subVectors(q, cen).multiplyScalar(s).add(cen).addScaledVector(n, lift));
    const top = ring(0.86, h), mid = ring(0.965, h * 0.45), bot = ring(0.965, -h);
    const r = [rnd(), rnd(), rnd()], col = new THREE.Color(color).multiplyScalar(0.88 + r[0] * 0.24);
    const tri = (x, y, z, shade = 1) => [x, y, z].forEach((q) => {
      buf.P.push(q.x, q.y, q.z); buf.C.push(col.r * shade, col.g * shade, col.b * shade); buf.CEN.push(cen.x, cen.y, cen.z); buf.RND.push(...r);
    });
    tri(top[0], top[1], top[2]);
    tri(bot[0], bot[2], bot[1], 0.35);
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      tri(mid[i], mid[j], top[j]); tri(mid[i], top[j], top[i]);
      tri(bot[i], bot[j], mid[j], 0.5); tri(bot[i], mid[j], mid[i], 0.5);
    }
  }
  /* 沿著路徑放樣：角、喙、羽毛都用這個。rad = 每一節的 [寬, 厚]，side = 寬的方向，color(節) */
  function loft(path, rad, sides, side, color, h = 0.04, flat = 0) {
    const rings = path.map((c, i) => {
      const dir = v().subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize();
      const s = side.clone().addScaledVector(dir, -side.dot(dir)).normalize(), u = v().crossVectors(dir, s);
      return Array.from({ length: sides }, (_, k) => {
        const a = (k / sides) * Math.PI * 2, y = Math.sin(a);
        return c.clone().addScaledVector(s, Math.cos(a) * rad[i][0]).addScaledVector(u, (flat && y * flat < 0 ? y * 0.25 : y) * rad[i][1]);
      });
    });
    for (let i = 0; i < path.length - 1; i++) {
      const inside = v().lerpVectors(path[i], path[i + 1], 0.5);
      for (let k = 0; k < sides; k++) {
        const l = (k + 1) % sides, col = color(i, k);
        panel(rings[i][k], rings[i][l], rings[i + 1][l], col, h, inside);
        if (rad[i + 1][0] > 0.03) panel(rings[i][k], rings[i + 1][l], rings[i + 1][k], col, h, inside);
      }
    }
  }
  /* 羽毛：扁平、中段最寬、尖端是紫紅色 */
  function feather(base, bend, tip, w, side, tipCol = PLUM, col = FUR) {
    const at = (t) => v().lerpVectors(v().lerpVectors(base, bend, t), v().lerpVectors(bend, tip, t), t);
    loft([0, 0.3, 0.62, 1].map(at), [[w * 0.6, w * 0.16], [w, w * 0.2], [w * 0.74, w * 0.15], [0.01, 0.01]], 4, side, (i) => (i === 2 ? tipCol : col), 0.025);
  }
  const FUR = 0x4f3f8c, DEEP = 0x342a62, PLUM = 0xc94af0, BEAK = 0x2b2547, HORN = 0x9a6a68, HORN2 = 0x7a4c50;
  const shape = (q) => q.set(q.x * 1.03, q.y * 0.98, q.z * 0.98);
  {
    const ico = new THREE.IcosahedronGeometry(R, 3).attributes.position;
    for (let i = 0; i < ico.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => shape(v().fromBufferAttribute(ico, i + k)));
      const m = v().add(a).add(b).add(c).divideScalar(3 * R);
      let color = FUR;
      if (m.y > 0.62 || m.z < -0.35) color = DEEP; // 頭頂與後腦的髮色較深
      if (m.y > 0.4 && m.z > 0.1 && Math.abs(m.x - 0.34 - (0.95 - m.y) * 0.5) < 0.07) color = PLUM; // 紫色挑染
      panel(a, b, c, color);
    }
    const X = v(1, 0, 0);
    for (const s of [-1, 1]) {
      // 長角：一節一節的環紋，根部往外、尖端往上收
      const horn = [v(s * 0.72, 1.55, 0.35), v(s * 0.9, 1.95, 0.36), v(s * 1.05, 2.33, 0.3), v(s * 1.13, 2.72, 0.2), v(s * 1.12, 3.12, 0.08), v(s * 1.0, 3.62, -0.04)];
      for (let i = 0; i < 5; i++) {
        const r0 = [0.44, 0.38, 0.31, 0.24, 0.17][i];
        loft([horn[i], horn[i + 1]], [[r0, r0], i === 4 ? [0.01, 0.01] : [r0 * 0.8, r0 * 0.8]], 7, X, () => (i % 2 ? HORN2 : HORN), 0.03);
      }
      const Z = v(0, 0.35, 1), F = v(s * -0.5, 0.2, 1);
      // 頭側兩根長羽，往外往後甩
      feather(v(s * 1.2, 1.5, 0.35), v(s * 2.3, 2.3, 0.1), v(s * 3.5, 2.2, -0.6), 0.36, v(0, 1, 0.5));
      feather(v(s * 1.5, 1.2, 0), v(s * 2.6, 1.55, -0.2), v(s * 3.3, 0.95, -0.8), 0.42, v(0, 1, 0.5), FUR, DEEP);
      // 臉頰兩側層層疊疊的髮羽
      feather(v(s * 1.62, 1.0, 0.45), v(s * 2.35, 0.5, 0.35), v(s * 2.75, -0.55, 0.1), 0.52, Z, PLUM);
      feather(v(s * 1.75, 0.5, 0.2), v(s * 2.3, -0.3, 0.2), v(s * 2.45, -1.35, 0), 0.55, F, DEEP);
      feather(v(s * 1.8, 0.3, -0.5), v(s * 2.45, -0.4, -0.5), v(s * 2.85, -1.55, -0.7), 0.55, Z, PLUM, DEEP);
      feather(v(s * 1.3, 0.9, -1.2), v(s * 2.0, 0.1, -1.7), v(s * 2.2, -1.4, -1.9), 0.6, v(1, 0, s * 0.5), DEEP);
      // 額前瀏海
      feather(v(s * 0.2, 2.0, 0.75), v(s * 0.8, 1.95, 1.65), v(s * 1.75, 0.85, 1.5), 0.34, v(0.4 * s, 1, 0), s > 0 ? PLUM : FUR, s > 0 ? FUR : DEEP);
    }
    // 頭頂往後的冠羽
    for (const x of [-0.6, 0, 0.6]) feather(v(x, 1.9, -0.3), v(x * 1.3, 2.35, -1.5), v(x * 1.8, 1.7 + (x ? 0 : 0.4), -2.9), 0.45, X, x ? FUR : PLUM, DEEP);
    // 脖子兩層蓬毛，交錯重疊
    for (let i = 0; i < 28; i++) {
      const k = i % 2, a = (i / 28) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), o = k ? 0 : 0.14;
      feather(v(x * (1.35 + o), -1.2, z * (1.3 + o)), v(x * (1.75 + o), -1.6, z * (1.7 + o)), v(x * (1.85 + o), k ? -2.75 : -2.25, z * (1.8 + o)), 0.46, v(z, 0, -x), k ? DEEP : FUR, k ? DEEP : FUR);
    }
    // 上喙：往前伸、尖端下勾
    loft([v(0, 0, 1.4), v(0, 0.04, 2.15), v(0, 0, 2.9), v(0, -0.14, 3.6), v(0, -0.5, 4.3)],
      [[0.7, 0.66], [0.54, 0.58], [0.38, 0.46], [0.22, 0.29], [0.01, 0.01]], 10, X, (i, k) => (i < 1 ? DEEP : BEAK), 0.03, -1);
  }
  const upper = buf;
  // 下喙：以嘴角為原點，單獨成一組才能開合
  buf = newBuf();
  loft([v(0, 0, 0), v(0, -0.04, 0.8), v(0, -0.06, 1.55), v(0, -0.08, 2.25)], [[0.6, 0.36], [0.45, 0.32], [0.28, 0.2], [0.01, 0.01]], 10, v(1, 0, 0), () => 0x3d3a86, 0.03, 1);
  const lower = buf;

  const uExplode = { value: 0 };
  const shellMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.38, flatShading: true, side: THREE.DoubleSide });
  shellMat.onBeforeCompile = (sh) => {
    sh.uniforms.uExplode = uExplode;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aCen; attribute vec3 aRnd; uniform float uExplode;
        vec3 spin(vec3 q, vec3 k, float t) { return q * cos(t) + cross(k, q) * sin(t) + k * dot(k, q) * (1.0 - cos(t)); }`)
      .replace('#include <begin_vertex>', `
        float e = clamp(uExplode * 1.5 - aRnd.z * 0.5, 0.0, 1.0);
        e = e * e * (3.0 - 2.0 * e);
        vec3 k = normalize(aRnd - 0.5 + vec3(0.001));
        vec3 dir = normalize(aCen * vec3(1.0, 1.0, 0.4) + (aRnd - 0.5) * 0.9);
        vec3 transformed = spin((position - aCen) * (1.0 - 0.65 * e * step(1.7, aCen.z)), k, e * (3.0 + aRnd.x * 7.0)) + aCen + dir * e * (5.0 + aRnd.y * 7.0);`);
  };
  function shellMesh(b) {
    const g = new THREE.BufferGeometry();
    [['position', b.P], ['color', b.C], ['aCen', b.CEN], ['aRnd', b.RND]].forEach(([n, arr]) => g.setAttribute(n, new THREE.Float32BufferAttribute(arr, 3)));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, shellMat);
    m.frustumCulled = false;
    return m;
  }

  const crow = new THREE.Group();
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.16, 1.5);
  jaw.add(shellMesh(lower));
  crow.add(shellMesh(upper), jaw);
  scene.add(crow);

  /* 臉：琥珀色豎瞳（跟著滑鼠）、半垂的眼皮、白色額羽、臉頰的 X 疤、舌頭 */
  const face = new THREE.Group();
  crow.add(face);
  const plain = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...extra });
  const eyeMat = plain(0xf2b441, { emissive: 0xe08a1a, emissiveIntensity: 0.55, roughness: 0.2 });
  const black = plain(0x0b090f, { roughness: 0.2, metalness: 0.3 });
  const white = plain(0xf4eefc, { emissive: 0xb9a8e6, emissiveIntensity: 0.35 });
  const scar = plain(0xe25cff, { emissive: 0xc03cf0, emissiveIntensity: 0.9 });
  const lidMat = plain(0x3b2d72, { roughness: 0.5 });
  const ball = new THREE.SphereGeometry(1, 28, 20), dome = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const add = (parent, geo, m, pos, scale, rot = [0, 0, 0]) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...pos); o.scale.set(...scale); o.rotation.set(...rot); parent.add(o);
    return o;
  };
  /* 貼在頭部表面、朝外的群組 */
  const onHead = (x, y, lift) => {
    const g = new THREE.Group(), n = v(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)));
    g.position.set(n.x * R * 1.03, n.y * R * 0.98, n.z * R * 0.98).addScaledVector(n, lift);
    g.lookAt(g.position.clone().add(n));
    face.add(g);
    return g;
  };
  const eyes = [-1, 1].map((s) => {
    const g = onHead(s * 0.46, 0.22, 0.02);
    add(g, ball, black, [0, 0, 0], [0.47, 0.47, 0.2]);
    add(g, ball, eyeMat, [0, 0, 0.06], [0.39, 0.39, 0.2]);
    const pupil = add(g, ball, black, [0, 0, 0.225], [0.085, 0.24, 0.07]);
    add(g, ball, white, [-0.12, 0.13, 0.25], [0.055, 0.055, 0.03]);
    add(g, dome, lidMat, [0, 0.1, 0.02], [0.49, 0.42, 0.3], [0.1, 0, s * 0.2]); // 半垂的眼皮
    add(onHead(s * 0.42, 0.56, 0.13), ball, white, [0, 0, 0], [0.24, 0.1, 0.05], [0, 0, s * 0.3]); // 白眉點
    g.userData = { pupil, home: g.position.clone() };
    return g;
  });
  const spike = new THREE.ConeGeometry(1, 1, 5);
  for (let i = -2; i <= 2; i++) { // 喙根往上散開的白羽紋
    const g = onHead(i * 0.055, 0.39 - Math.abs(i) * 0.02, 0.13);
    add(g, spike, white, [0, 0, 0], [0.045, 0.5 - Math.abs(i) * 0.09, 0.045], [0, 0, -i * 0.3]);
  }
  const cheek = onHead(0.7, -0.17, 0.14); // X 疤在角色的左臉
  for (const s of [-1, 1]) for (const e of [-1, 1]) add(cheek, spike, scar, [s * e * 0.14, e * 0.14, 0], [0.065, 0.42, 0.045], [0, 0, e > 0 ? -s * 0.785 : Math.PI - s * 0.785]);
  const tongue = add(jaw, ball, plain(0xb556a8), [0, 0.02, 0.75], [0.24, 0.07, 0.85]);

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
  const ringMats = [mat.orange, mat.steel, mat.brass, mat.dark];
  for (let i = 0; i < 9; i++) {
    const g = ringGear(2.3, 34, 0.4, ringMats[i % 4]);
    g.position.z = -4.5 - i * 2;
    g.userData.dir = i % 2 ? -1 : 1;
    scene.add(g);
    tunnel.push(g);
  }

  /* 頭後面的天空圓盤（取自貓大插畫的圓形天空），炸開前縮掉 */
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.7, 72), new THREE.ShaderMaterial({
    fog: false,
    vertexShader: 'varying vec2 q; void main(){ q = position.xy / 3.7; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 q;
      void main(){ vec3 c = mix(vec3(.80,.70,.96), vec3(.30,.66,.93), smoothstep(-.9, .7, q.y + q.x * .3));
        c = mix(c, vec3(.90,.95,1.), .5 * smoothstep(.2, .9, sin(q.x * 3. + sin(q.y * 4.) * 1.4) * sin(q.y * 5. + 1.) + .3));
        float r = length(q); c = mix(c, vec3(1.), .85 * smoothstep(.945, .955, r));
        gl_FragColor = vec4(c * .82, 1.); #include <colorspace_fragment>
      }`.replace('; #include', ';\n#include')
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
    light: { a: 0x17101f, b: 0xf1e9df, hex: 0xfff8ef, hot: 0xff7a3a, rim: 0xff6a2a, exp: [1.05, 0.95] },
    dark: { a: 0x080816, b: 0x1d1840, hex: 0x4a4380, hot: 0xff6fa8, rim: 0x8d6bff, exp: [1.0, 1.05] }
  };
  let pal, colA = new THREE.Color(), colB = new THREE.Color();
  const tmpC = new THREE.Color(), hot = new THREE.Color();
  function applyTheme() {
    pal = PAL[root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'];
    colA.set(pal.a); colB.set(pal.b); rim.color.set(pal.rim);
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
  let t = 0;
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
    uExplode.value = boom;
    crow.visible = p < 0.64;
    const off = track(p, [[0, 1], [0.27, 0]]);
    crow.position.set(portrait ? 0 : off * 2.5, (portrait ? off * 1.35 : 0) - 0.55 * (1 - boom) + Math.sin(t * 0.9) * 0.1 * (1 - boom), 0);
    crow.rotation.set(mouse.cy * 0.14 * (1 - boom), track(p, [[0, -0.62], [0.29, Math.PI * 2 - 0.2], [0.4, Math.PI * 2]]) + mouse.cx * 0.28 * (1 - boom) + Math.sin(t * 0.5) * 0.06 * (1 - boom), Math.sin(t * 0.7) * 0.03 * (1 - boom));
    eyes.forEach((g, i) => {
      const s = i ? 1 : -1, blink = (t % 4.6) < 0.14 ? 0.08 : 1;
      g.position.copy(g.userData.home).multiplyScalar(1 + boom * 1.6);
      g.position.x += s * boom * 3.5;
      g.scale.y = blink;
      g.userData.pupil.position.x = mouse.cx * 0.12;
      g.userData.pupil.position.y = -mouse.cy * 0.07;
    });
    // 嘎嘎：每隔幾秒叫兩聲，轉到正面時也會叫
    const caw = t % 5.2, open = caw < 0.9 ? Math.abs(Math.sin(caw / 0.9 * Math.PI * 2)) : 0;
    jaw.rotation.x = 0.07 + Math.max(open, track(p, [[0.2, 0], [0.27, 1]])) * 0.42;
    tongue.visible = boom < 0.05;
    face.scale.setScalar(Math.max(0.001, 1 - track(p, [[0.4, 0], [0.5, 1]])));
    inner[0].rotation.set(lerp(0.9, 0, boom), lerp(0.7, 0, boom), t * 0.5 + p * 9);
    inner[1].rotation.set(lerp(-0.8, 0, boom), lerp(1.2, 0, boom), -t * 0.8 - p * 12);
    inner[0].scale.setScalar(lerp(0.85, 1.7, boom));
    inner[1].scale.setScalar(lerp(0.7, 1.9, boom));

    const sky = 1 - track(p, [[0.24, 0], [0.33, 1]]);
    disc.visible = sky > 0.01;
    disc.position.set(crow.position.x * 1.12, crow.position.y * 0.6 + 0.35, -3.6);
    disc.scale.setScalar(Math.max(0.01, sky));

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
    stage.classList.toggle('is-bright', mix > 0.5 && pal === PAL.light);
    beats.forEach(({ el, on: [a, b, c, d] }) => {
      const o = Math.min(a === b ? 1 : clamp((p - a) / (b - a)), c === d ? 1 : 1 - clamp((p - c) / (d - c)));
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      el.style.setProperty('--y', ((p < b ? 1 - o : o - 1) * 46).toFixed(1) + 'px');
      el.classList.toggle('is-on', o > 0.5);
    });
    bar.style.transform = `scaleX(${p.toFixed(4)})`;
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
  new ResizeObserver(() => { layout(); readScroll(); }).observe(stage);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; readScroll(); kick(); }).observe(stage);
  document.addEventListener('visibilitychange', kick);
}
