// Shows how the soundboard bends. Each pattern is a mode shape of a ribbed spruce panel; lines are where it stays still.
import * as THREE from 'three';
export function buildResonance(piano) {
  const modes = []; for (let m = 1; m < 8; m++) for (let n = 1; n < 7; n++) modes.push({ m, n, f: 40 * (.58 * m * m + .87 * n * n) }); modes.sort((a, b) => a.f - b.f);
  const u = { uT: { value: 0 }, uM: { value: Array.from({ length: 5 }, () => new THREE.Vector3(1, 1, 0)) }, uA: { value: 0 } };
  const g = new THREE.PlaneGeometry(1380, 1056, 138, 106); const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT; uniform vec3 uM[5]; uniform float uA; varying float vW; varying vec2 vU; const float PI=3.14159265;
      float shape(vec2 p){ float w=0.; for(int i=0;i<5;i++) w+=uM[i].z*sin(PI*uM[i].x*p.x)*sin(PI*uM[i].y*p.y); return w; }
      void main(){ vU=uv; vW=shape(uv); vec3 q=position; q.z+=vW*uA*16.*sin(uT*9.); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform float uT; uniform vec3 uM[5]; uniform float uA; varying float vW; varying vec2 vU; const float PI=3.14159265;
      float shape(vec2 p){ float w=0.; for(int i=0;i<5;i++) w+=uM[i].z*sin(PI*uM[i].x*p.x)*sin(PI*uM[i].y*p.y); return w; }
      void main(){ float w=shape(vU); float g=length(vec2(dFdx(w),dFdy(w)))+1e-4; float line=1.-smoothstep(1.2,2.6,abs(w)/g); float s=w*sin(uT*9.);
        vec3 a=mix(vec3(.80,.16,.14),vec3(.10,.38,.55),step(s,0.)); float k=clamp(abs(w)*1.15,0.,1.); vec3 c=mix(vec3(.93,.84,.62),a,k*(.45+.55*abs(sin(uT*9.)))); float ct=1.-smoothstep(.0,.12,abs(fract(abs(w)*5.)-.5)); c*=1.-.12*ct*k; c=mix(c,vec3(1.,.98,.9),line*.95);
        gl_FragColor=vec4(c,mix(.0,.93,clamp(uA*4.,0.,1.))); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.position.set(0, 632, -266); mesh.visible = false; mesh.renderOrder = 3; piano.root.add(mesh); mesh.raycast = () => {};
  const w = new Float32Array(modes.length); let f = 120, amp = 1;
  function drive(list, dt) { // list of [hz, strength]
    let tot = 0; const t = new Float32Array(modes.length); for (const [hz, s] of list) { tot += s; modes.forEach((m, i) => { const r = hz / m.f, d = (1 - r * r) ** 2 + (r * .13) ** 2; t[i] += s * r / Math.sqrt(d) * .13; }); }
    let mx = 1e-4; for (let i = 0; i < w.length; i++) { w[i] += (t[i] - w[i]) * Math.min(1, dt * 7); mx = Math.max(mx, w[i]); }
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 5); let sum = 0; for (const i of top) sum += w[i]; top.forEach((i, k) => u.uM.value[k].set(modes[i].m, modes[i].n, w[i] / sum * 1.25 * (k % 2 ? -1 : 1)));
    amp += (Math.min(1, tot) - amp) * Math.min(1, dt * 6); u.uA.value = amp; return modes[top[0]];
  }
  return { mesh, drive, tick: t => { u.uT.value = t; }, show(on) { mesh.visible = on; for (const m of piano.G.back.children) if (m.userData.part === 'backpost') m.visible = !on; }, get f() { return f; }, set f(v) { f = v; } };
}
