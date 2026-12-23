// Renderer, lights, environment reflections, camera moves.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function buildScene(canvas, lite) {
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: false, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x14110e);
  const camera = new THREE.PerspectiveCamera(40, 1, .02, 40); camera.position.set(1.7, 1.75, 2.9);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: .09, minDistance: .07, maxDistance: 7, zoomToCursor: true, maxPolarAngle: Math.PI * .93, rotateSpeed: .7, zoomSpeed: .9 }); controls.target.set(0, .95, -.7);

  // a tiny room rendered once for reflections: bright window on the left, warm lamp above
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  { const b = (c, i, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); es.add(m); };
    const shell = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xa49a86).multiplyScalar(.42), side: THREE.BackSide })); es.add(shell);
    b(0xdfeeff, 9, .05, 1.3, 1.2, -2.9, .2, .1); b(0xffc987, 11, .3, .06, .3, 0, 1.0, .6); b(0x4a3524, .5, 6, .05, 3, 0, -1.28, 0); b(0xffd9a4, 5, .2, .2, .2, 2.4, .1, -.3); b(0x5d4a35, .5, 1.3, 1, .04, 1.7, .3, -1.45); }
  scene.environment = pm.fromScene(es, .03).texture; scene.environmentIntensity = .62;

  const sun = new THREE.DirectionalLight(0xfff0d6, 4.6); sun.position.set(-5.6, 4.0, 1.75); sun.target.position.set(.3, .5, -.55); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1024 : 4096); Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.2, bottom: -2.2, near: .5, far: 12 }); sun.shadow.bias = -.00025; sun.shadow.normalBias = .004; sun.shadow.radius = 3;
  const lamp = new THREE.SpotLight(0xffcf94, 15, 5, 1.12, .8, 1.8); lamp.position.set(.06, 2.08, .42); lamp.target.position.set(0, .6, -.75); scene.add(lamp, lamp.target);
  lamp.castShadow = true; lamp.shadow.mapSize.setScalar(lite ? 512 : 2048); lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .004; lamp.shadow.camera.near = .2; lamp.shadow.radius = 4;
  const sky = new THREE.HemisphereLight(0xdfe9f2, 0x6b5136, .75); scene.add(sky);
  const bench = new THREE.PointLight(0xffc88a, 1.6, 2.6, 2); bench.position.set(2.46, 1.32, -.18); scene.add(bench);
  const inspect = new THREE.PointLight(0xfff1dc, 0, 1.4, 1.6); scene.add(inspect); // follows the camera when it is inside the piano
  function setEvening(on) { sun.intensity = on ? .0 : 4.6; sky.intensity = on ? .22 : .75; lamp.intensity = on ? 22 : 15; bench.intensity = on ? 3.6 : 1.6; scene.environmentIntensity = on ? .3 : .62; renderer.toneMappingExposure = on ? 1.15 : 1.05; scene.traverse(o => { if (o.name === 'sky') o.material.color.setScalar(on ? .07 : 1); }); renderer.shadowMap.needsUpdate = true; }

  let composer = null, gtao = null, hq = false;
  function setQuality(on) {
    hq = on && !lite; if (hq && !composer) {
      const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType }); composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera)); gtao = new GTAOPass(scene, camera, 4, 4); gtao.updateGtaoMaterial({ radius: .09, distanceExponent: 1.4, thickness: .6, scale: 1.15, samples: 12 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 }); composer.addPass(gtao); composer.addPass(new OutputPass()); }
    resize();
  }
  let W = 2, H = 2, inset = { r: 0, b: 0 };
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; const dpr = Math.min(devicePixelRatio || 1, lite ? 1.5 : 2);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); composer?.setPixelRatio(dpr); composer?.setSize(W, H);
    // keep the subject centred in the area the panel leaves free
    camera.aspect = W / H; camera.setViewOffset(W, H, inset.r / 2, inset.b / 2, W, H); const free = (W - inset.r) / Math.max(1, H - inset.b); camera.fov = free < 1 ? Math.min(66, 40 / Math.pow(free, .55)) : 40; camera.updateProjectionMatrix();
  }
  let fly = null;
  function flyTo(pos, tgt, ms = 1100) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1; fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...tgt), t: 0, ms: ms / 1000 }; }
  controls.addEventListener('start', () => { fly = null; });
  function update(dt) {
    if (fly) { fly.t = Math.min(1, fly.t + dt / fly.ms); const e = fly.t < .5 ? 4 * fly.t ** 3 : 1 - Math.pow(-2 * fly.t + 2, 3) / 2; camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (fly.t >= 1) fly = null; }
    controls.target.clamp(new THREE.Vector3(-3, 0, -2.2), new THREE.Vector3(3, 2.5, 1.5)); controls.update();
    const d = camera.position.distanceTo(controls.target); inspect.position.copy(camera.position); { const bk = camera.position.z < -1.1; inspect.distance = bk ? 5 : 2.6; inspect.intensity = bk ? 3.2 : d < 1.9 ? .75 * (1 - d / 1.9) + .04 : 0; } camera.near = Math.max(.008, Math.min(.05, d * .05)); camera.updateProjectionMatrix();
  }
  const render = () => hq ? composer.render() : renderer.render(scene, camera);
  return { renderer, scene, camera, controls, sun, lamp, update, render, resize, flyTo, setEvening, setQuality, setInset: (r, b) => { inset = { r, b }; resize(); }, get hq() { return hq; }, size: () => [W, H] };
}
