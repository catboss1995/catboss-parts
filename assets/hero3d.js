/* 首頁主視覺：three.js 3D 零件場景（齒輪組、螺帽、墊圈、零件方塊）。
   載入失敗或不支援 WebGL 時，主視覺維持原本的漸層背景。 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const host = document.querySelector('.hero');
const canvas = document.getElementById('hero-canvas');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (host && canvas) {
  try { init(); } catch (err) { console.warn('3D 主視覺停用：', err); }
}

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 2, 0.1, 100);
  camera.position.set(0, 0, 16);

  scene.add(new THREE.HemisphereLight(0xfff1e0, 0x2b1a10, 0.6));
  const key = new THREE.DirectionalLight(0xffd9b0, 2.2);
  key.position.set(5, 6, 8);
  scene.add(key);
  const rim = new THREE.PointLight(0xff6a2a, 40, 30);
  rim.position.set(-4, -3, 4);
  scene.add(rim);

  const mat = {
    orange: new THREE.MeshStandardMaterial({ color: 0xe8590c, metalness: 0.55, roughness: 0.32 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xe0b070, metalness: 0.85, roughness: 0.28 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb9b2aa, metalness: 0.9, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3a312b, metalness: 0.6, roughness: 0.45 }),
    line: new THREE.LineBasicMaterial({ color: 0xffb48a, transparent: true, opacity: 0.55 })
  };

  /* ---- 零件幾何 ---- */
  const MOD = 0.2; // 齒輪模數：所有咬合齒輪共用
  function gear(teeth, hole, material, depth = 0.42) {
    const pitch = (MOD * teeth) / 2;
    const rOut = pitch + MOD, rRoot = pitch - 1.25 * MOD;
    const step = (Math.PI * 2) / teeth;
    const s = new THREE.Shape();
    for (let i = 0; i < teeth; i++) {
      const a = i * step;
      const pts = [[rRoot, a - step * 0.5], [rRoot, a - step * 0.28], [rOut, a - step * 0.16], [rOut, a + step * 0.16], [rRoot, a + step * 0.28]];
      pts.forEach(([r, t], j) => {
        const x = Math.cos(t) * r, y = Math.sin(t) * r;
        if (i === 0 && j === 0) s.moveTo(x, y); else s.lineTo(x, y);
      });
    }
    s.closePath();
    const h = new THREE.Path();
    h.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(h);
    // 輪輻減重孔
    if (teeth >= 16) {
      for (let k = 0; k < 5; k++) {
        const t = (k / 5) * Math.PI * 2, r = (hole + rRoot) / 2;
        const p = new THREE.Path();
        p.absarc(Math.cos(t) * r, Math.sin(t) * r, (rRoot - hole) * 0.28, 0, Math.PI * 2, true);
        s.holes.push(p);
      }
    }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2, curveSegments: 20 });
    g.center();
    const m = new THREE.Mesh(g, material);
    m.userData = { teeth, pitch };
    return m;
  }

  function hexNut(size, material) {
    const s = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2;
      if (i === 0) s.moveTo(Math.cos(t) * size, Math.sin(t) * size); else s.lineTo(Math.cos(t) * size, Math.sin(t) * size);
    }
    s.closePath();
    const h = new THREE.Path();
    h.absarc(0, 0, size * 0.48, 0, Math.PI * 2, true);
    s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth: size * 0.75, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 18 });
    g.center();
    return new THREE.Mesh(g, material);
  }

  function wireBox(size) {
    const g = new THREE.BoxGeometry(size, size, size);
    const group = new THREE.Group();
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), mat.line));
    const inner = new THREE.Mesh(new THREE.BoxGeometry(size * 0.55, size * 0.55, size * 0.55), mat.orange);
    group.add(inner);
    return group;
  }

  /* ---- 咬合齒輪組 ---- */
  const rig = new THREE.Group();
  scene.add(rig);
  const gears = new THREE.Group();
  rig.add(gears);

  const A = gear(20, 0.45, mat.orange);
  gears.add(A);
  const meshed = [
    { g: gear(11, 0.3, mat.brass), phi: -0.45 },
    { g: gear(14, 0.35, mat.dark), phi: 2.25 },
    { g: gear(8, 0.22, mat.steel), phi: 1.05 }
  ];
  meshed.forEach((m) => {
    const d = A.userData.pitch + m.g.userData.pitch;
    m.g.position.set(Math.cos(m.phi) * d, Math.sin(m.phi) * d, 0);
    gears.add(m.g);
  });
  // 軸心
  const axle = new THREE.CylinderGeometry(0.16, 0.16, 0.9, 20);
  [A, ...meshed.map((m) => m.g)].forEach((g) => {
    const a = new THREE.Mesh(axle, mat.steel);
    a.rotation.x = Math.PI / 2;
    a.position.copy(g.position);
    gears.add(a);
  });

  function turn(theta) {
    A.rotation.z = theta;
    for (const m of meshed) {
      const ratio = A.userData.teeth / m.g.userData.teeth;
      m.g.rotation.z = -ratio * (theta - m.phi) + m.phi + Math.PI - Math.PI / m.g.userData.teeth;
    }
  }

  /* ---- 漂浮零件 ---- */
  const floaters = [];
  function addFloater(obj, x, y, z, speed) {
    obj.position.set(x, y, z);
    obj.userData.base = obj.position.clone();
    obj.userData.speed = speed;
    obj.userData.phase = Math.random() * Math.PI * 2;
    obj.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    rig.add(obj);
    floaters.push(obj);
  }
  addFloater(hexNut(0.42, mat.steel), -3.4, 1.9, 0.8, 0.9);
  addFloater(hexNut(0.3, mat.brass), 3.6, -2.2, 1.4, 1.2);
  addFloater(new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.13, 16, 40), mat.brass), 3.3, 2.5, -0.6, 0.7);
  addFloater(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 16, 40), mat.steel), -2.9, -2.6, 0.4, 1.1);
  addFloater(wireBox(0.9), -4.3, -0.4, -1.2, 0.6);
  addFloater(wireBox(0.6), 4.4, 0.4, -1.5, 0.8);
  addFloater(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.6, 0)), mat.line), 0.6, 3.3, -2, 0.5);

  /* ---- 背景光點 ---- */
  const N = 220, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 26;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 12;
    pos[i * 3 + 2] = -3 - Math.random() * 8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffb48a, size: 0.05, transparent: true, opacity: 0.6, depthWrite: false }));
  scene.add(dust);

  /* ---- 版面：寬螢幕放右側，窄螢幕縮小置於文字後方 ---- */
  function layout() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const wide = camera.aspect > 1.25;
    rig.position.set(wide ? Math.min(camera.aspect * 2.2, 5.2) : 0, wide ? 0 : -0.6, 0);
    rig.scale.setScalar(wide ? 1 : 0.72);
    canvas.style.opacity = wide ? '1' : '0.45';
  }
  new ResizeObserver(layout).observe(host);
  layout();

  /* ---- 互動：滑鼠視差 ---- */
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    target.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    target.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  host.addEventListener('pointerleave', () => { target.x = 0; target.y = 0; });

  /* ---- 動畫迴圈：離開畫面或分頁隱藏時暫停 ---- */
  let visible = true, running = false, last = performance.now(), t = 0;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); }).observe(host);
  document.addEventListener('visibilitychange', kick);

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    cur.x += (target.x - cur.x) * 0.05;
    cur.y += (target.y - cur.y) * 0.05;

    turn(t * 0.35);
    gears.rotation.set(-0.35 + cur.y * 0.18, 0.45 + cur.x * 0.3, 0);
    for (const f of floaters) {
      const { base, speed, phase } = f.userData;
      f.position.y = base.y + Math.sin(t * speed + phase) * 0.25;
      f.position.x = base.x + cur.x * 0.3 * (1 + base.z * 0.3);
      f.rotation.x += dt * 0.3 * speed;
      f.rotation.y += dt * 0.45 * speed;
    }
    dust.rotation.y = t * 0.02 + cur.x * 0.05;
    dust.position.y = Math.sin(t * 0.2) * 0.2;

    renderer.render(scene, camera);
    if (visible && !document.hidden) requestAnimationFrame(frame);
    else running = false;
  }

  function kick() {
    if (reduceMotion || running || !visible || document.hidden) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  turn(0.6);
  gears.rotation.set(-0.35, 0.45, 0);
  renderer.render(scene, camera);
  host.classList.add('has-3d');
  kick();
}
