// Runs PianoDSP on the audio thread (or on the main thread where worklets are refused) plus small workshop noises.
import { PianoDSP } from './dsp.js';

// Fetches one recorded piano and decodes it to 16-bit samples. `lite` takes the small mono set. The single-file copy carries the recordings inside itself.
export async function loadBank(name, lite, tell = () => {}) {
  const inside = globalThis.PIANO_AUDIO?.[name], get = async f => { const r = await fetch('audio/' + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
  const info = inside ? inside.info : await (await get(name + '.json')).json(), notes = info.notes.filter(s => !lite || s.l === 1), where = lite && !inside ? 'q' : 'p', rate = 44100, size = info.notes.reduce((a, s) => Math.max(a, s[where] ? s[where][0] + s[where][1] : 0), 0), out = []; let all, done = 0, next = 0;
  if (inside) all = await (await fetch('data:audio/mpeg;base64,' + inside.data)).arrayBuffer();
  else { // one file per piano; count the bytes as they come in
    const r = await get(name + (lite ? '-small' : '') + '.mp3'), rd = r.body?.getReader?.(), got = []; let n = 0;
    if (rd) { for (;;) { const { done: end, value } = await rd.read(); if (end) break; got.push(value); n += value.length; tell(Math.min(.8, .8 * n / size)); } all = await new Blob(got).arrayBuffer(); } else all = await r.arrayBuffer();
  }
  const extra = all.byteLength - size; if (extra < 0) throw new Error('recordings cut short'); // storage may put a tag in front, which moves every note along
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, dec = new C(1, 1, rate), one = async s => {
    const [a, n] = s[where], raw = all.slice(a ? a + extra : 0, a + n + extra);
    const b = await new Promise((ok, no) => { const p = dec.decodeAudioData(raw, ok, no); p?.catch?.(no); }), ch = [];
    for (let c = 0; c < Math.min(2, b.numberOfChannels); c++) { const x = b.getChannelData(c), y = new Int16Array(x.length); for (let i = 0; i < y.length; i++) y[i] = Math.max(-32768, Math.min(32767, x[i] * 32767)); ch.push(y); }
    let pk = 0; for (const v of ch[0]) pk = Math.max(pk, Math.abs(v)); let at = 0; while (Math.abs(ch[0][at]) < pk * .02) at++; // decoders add different amounts of silence, so find the hammer blow
    out.push({ ...s, at: Math.max(1, at - 66), ch }); tell(.8 + .2 * ++done / notes.length); };
  await Promise.all(Array.from({ length: 6 }, async () => { while (next < notes.length) await one(notes[next++]); }));
  return { rate, inharm: info.inharm, notes: out };
}

// The squeaky pedals: real ones, going down and coming back up.
export async function loadPedals() {
  const inside = globalThis.PIANO_AUDIO?.pedals, C = window.OfflineAudioContext || window.webkitOfflineAudioContext, dec = new C(1, 1, 44100), out = {};
  await Promise.all(['down', 'up'].map(async k => { const r = await fetch(inside ? 'data:audio/mpeg;base64,' + inside[k] : `audio/pedal-${k}.mp3`); if (!r.ok) throw new Error(`pedal-${k}: ${r.status}`);
    const raw = await r.arrayBuffer(); out[k] = await new Promise((ok, no) => { const p = dec.decodeAudioData(raw, ok, no); p?.catch?.(no); }); }));
  return out;
}

export class Audio {
  constructor() { this.ctx = null; this.ready = false; this.energy = new Float32Array(228); this.queue = []; this.mode = 'off'; this.onReady = []; }
  async start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; const ctx = this.ctx = new C({ latencyHint: 'interactive' }); ctx.resume();
    this.out = ctx.createGain(); this.out.gain.value = .85;
    const comp = this.comp = ctx.createDynamicsCompressor(); comp.threshold.value = -11; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; comp.knee.value = 10;
    // a small plaster-and-timber room
    const len = ctx.sampleRate * .55 | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate; lp += (.62 - t * .7) * ((Math.random() * 2 - 1) * Math.exp(-t * 11) - lp); d[i] = lp * (i < 200 ? i / 200 : 1); } }
    const rv = ctx.createConvolver(); rv.buffer = ir; const wet = this.wet = ctx.createGain(); wet.gain.value = .16; this.bus = ctx.createGain(); this.bus.gain.value = .9;
    this.bus.connect(comp); this.bus.connect(rv); rv.connect(wet); wet.connect(comp); comp.connect(this.out); this.out.connect(ctx.destination);
    this.an = ctx.createAnalyser(); this.an.fftSize = 4096; this.an.smoothingTimeConstant = .72; this.bus.connect(this.an);
    const src = `const PianoDSP = ${PianoDSP.toString()};
registerProcessor('piano', class extends AudioWorkletProcessor {
  constructor(){ super(); this.d=new PianoDSP(sampleRate); this.c=0; this.ok=false; this.port.onmessage=e=>{ for(const m of e.data){ this.d.message(m); if(m.t==='init') this.ok=true; } }; }
  process(_, out){ const o=out[0]; if(!this.ok) return true; this.d.now=currentTime; const r=o[1]||new Float32Array(o[0].length); this.d.render(o[0], r); for(let i=0;i<o[0].length;i++){ if(!(o[0][i]<4&&o[0][i]>-4)) o[0][i]=0; if(!(r[i]<4&&r[i]>-4)) r[i]=0; }
    if(++this.c%12===0){ const e=new Float32Array(this.d.str.length); for(let i=0;i<e.length;i++) e[i]=this.d.str[i].e; this.port.postMessage(e,[e.buffer]); } return true; } });`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), data = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(src);
    let node = null;
    if (ctx.audioWorklet) for (const u of [url, data]) { try { await ctx.audioWorklet.addModule(u); node = new AudioWorkletNode(ctx, 'piano', { numberOfInputs: 0, outputChannelCount: [2] }); break; } catch (e) { node = null; } }
    if (node) { this.mode = 'worklet'; node.port.onmessage = e => { this.energy = e.data; }; this.send = (m, tr) => node.port.postMessage(m, tr ?? []); }
    else { this.mode = 'main thread'; const d = new PianoDSP(ctx.sampleRate); const sp = ctx.createScriptProcessor(1024, 0, 2); let ok = false, L = new Float32Array(128), R = new Float32Array(128);
      this.send = ms => { for (const m of ms) { d.message(m); if (m.t === 'init') ok = true; } };
      sp.onaudioprocess = ev => { if (!ok) return; const a = ev.outputBuffer.getChannelData(0), b = ev.outputBuffer.getChannelData(1); for (let i = 0; i < a.length; i += 128) { d.now = ev.playbackTime + i / ctx.sampleRate; d.render(L, R); a.set(L, i); b.set(R, i); } for (let i = 0; i < d.str.length; i++) this.energy[i] = d.str[i].e; }; node = sp; this.keep = sp; }
    node.connect(this.bus); this.node = node; this.ready = true; this.onReady.forEach(f => f()); const now = performance.now(), late = this.queue.filter(([t, m]) => m.t !== 'strike' || now - t < 1500).map(([, m]) => m); this.queue = []; if (late.length) this.send(late);
  }
  msg(...m) { if (this.ready) this.send(m); else { const t = performance.now(); for (const x of m) this.queue.push([t, x]); if (this.queue.length > 4000) this.queue.splice(0, 1000); } }
  // hands the recordings to the piano; they carry some room of their own, so the shop's echo and the limiter ease off
  bank(b) { const go = () => { this.send([{ t: 'bank', b }], b.notes.flatMap(s => s.ch.map(c => c.buffer))); this.wet.gain.value = .07; this.comp.threshold.value = -7; this.comp.ratio.value = 3.5; this.sampled = true; }; if (this.ready) go(); else { this.pending = go; if (!this.waiting) { this.waiting = true; this.onReady.push(() => this.pending()); } } }
  wake() { if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume()?.catch?.(() => {}); } // phones pause sound for calls, locks and app switches
  volume(v) { if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, .02); }
  env(g, pts) { const t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(.0001, t); for (const [dt, v] of pts) g.gain.linearRampToValueAtTime(Math.max(.0001, v), t + dt); }
  noiseBuf() { if (!this.nb) { const b = this.nb = this.ctx.createBuffer(1, this.ctx.sampleRate * 1.5, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return this.nb; }
  burst(f, q, dur, vol, type = 'bandpass') { if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); g.connect(this.bus); this.env(g, [[.004, vol], [dur, 0]]); s.start(0, Math.random()); s.stop(c.currentTime + dur + .05); }
  squeak(dir = 1, amt = 1, pitch = 1) {
    if (!this.ctx || amt <= 0) return;
    if (this.pedals) { // no two presses alike: speed and level wander a little
      const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = dir > 0 ? this.pedals.down : this.pedals.up; s.playbackRate.value = pitch * (.95 + Math.random() * .1); g.gain.value = .22 * amt * (.85 + Math.random() * .3); s.connect(g); g.connect(this.bus); s.start(); return; }
    // until the recordings arrive: stick-slip of a dry hinge, calculated
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), m = c.createGain(), g = c.createGain(), b = c.createBiquadFilter(), d = .20 + Math.random() * .16, f = (dir > 0 ? 720 : 980) * (.9 + Math.random() * .25);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (dir > 0 ? 1.7 : .62), t + d); o2.type = 'square'; o2.frequency.value = 38 + Math.random() * 26; m.gain.value = f * .16; o2.connect(m); m.connect(o.frequency); b.type = 'bandpass'; b.frequency.value = 2300; b.Q.value = 3; o.connect(b); b.connect(g); g.connect(this.bus); this.env(g, [[.03, .16 * amt], [d * .5, .07 * amt], [d * .8, .13 * amt], [d, 0]]); o.start(); o2.start(); o.stop(t + d + .05); o2.stop(t + d + .05); this.burst(300, 1, .12, .06 * amt); }
  creak(v = 1) { this.burst(180 + Math.random() * 90, 9, .05, .22 * v); }
  tone(f, dur = 5) { // tuning fork
    if (!this.ctx) return; const c = this.ctx; for (const [k, a, d] of [[1, .22, dur], [6.27, .03, .35]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k; o.connect(g); g.connect(this.bus); this.env(g, [[.006, a], [d * .4, a * .45], [d, 0]]); o.start(); o.stop(c.currentTime + d + .1); } }
  snap() { this.burst(3200, 1.2, .22, .8); this.burst(500, 1, .4, .5); if (this.ctx) this.tone(212, .5); }
  work(kind) { const s = { file: () => { for (let i = 0; i < 4; i++) setTimeout(() => this.burst(3600, .7, .13, .16), i * 130); }, needle: () => { for (let i = 0; i < 3; i++) setTimeout(() => this.burst(900, 2, .05, .3), i * 110); }, wood: () => { this.burst(420, 6, .09, .5); setTimeout(() => this.burst(520, 6, .08, .4), 140); }, ease: () => this.burst(700, 3, .16, .22), oil: () => this.burst(1500, 5, .1, .12), cloth: () => this.burst(1400, .5, .25, .14), clamp: () => { for (let i = 0; i < 5; i++) setTimeout(() => this.burst(1100 + i * 90, 12, .05, .3), i * 90); } }[kind]; if (this.ctx) (s ?? (() => this.burst(600, 2, .1, .2)))(); }
  bellows(v = 1) { this.burst(420, .5, .34, .05 * v, 'lowpass'); }
}
