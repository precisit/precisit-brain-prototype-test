// Sound: short voices with limits, beds that follow the crowd, five layers of music that follow the fight.
import { clamp, lerp, rnd } from './math.js';

const BANK = { shot: 4, hotshot: 4, hit: 4, step: 3, splash: 3 };
const ONE = ['roar','dry','dash','needle','pluck','snap','snapdeep','refund','loopin','boom','pop','nova','clank','chirp','leap','waveup','wavego','wavecrash','armup','armlock','slam','armdown','hurt','heal','death','heart'];
const LOOPS = ['skitter','seethe','panic','wind','hum','m_bed','m_low','m_high','m_bass','m_top'];
//            gain  most at once  shortest gap (s)
const MIX = {
  shot: [0.27, 5, 0.03], hotshot: [0.26, 5, 0.03], hit: [0.15, 5, 0.034], step: [0.10, 2, 0.08], splash: [0.16, 2, 0.08], roar: [0.82, 2, 0.05], dry: [0.28, 1, 0.12], dash: [0.42, 3, 0.05], needle: [0.50, 1, 0.3], pluck: [0.26, 5, 0.035], snap: [0.52, 2, 0.05], snapdeep: [0.50, 1, 0.1], refund: [0.18, 1, 0.1], loopin: [0.52, 1, 0.1], boom: [0.90, 2, 0.1], pop: [0.23, 4, 0.04], nova: [0.58, 2, 0.05], clank: [0.20, 3, 0.05], chirp: [0.32, 5, 0.05], leap: [0.17, 4, 0.05], waveup: [0.50, 2, 0.2], wavego: [0.52, 2, 0.2], wavecrash: [0.60, 2, 0.1], armup: [0.52, 1, 0.5], armlock: [0.40, 2, 0.1], slam: [0.80, 2, 0.1], armdown: [0.72, 1, 0.5], hurt: [0.80, 1, 0.1], heal: [0.32, 1, 0.2], death: [0.85, 1, 0.5], heart: [0.42, 1, 0.5],
};
const NAT = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];         // the line sings in the music's own scale

class Audio {
  constructor() { this.buf = {}; this.live = {}; this.last = {}; this.beds = {}; this.ready = false; this.duckTo = 0; this.duckT = 0; this.muf = 0; this.started = false; this.raw = {}; this.heartT = 0; }
  // fetch early, decode as soon as a context may exist
  preload() { const all = [...ONE, ...LOOPS]; for (const k in BANK) for (let i = 0; i < BANK[k]; i++) all.push(k + i); this.names = all; for (const n of all) this.raw[n] = fetch(`audio/${n}.flac`).then(r => r.arrayBuffer()).catch(() => null); }
  unlock() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' });
      this.lim = c.createDynamicsCompressor(); Object.assign(this.lim, {}); this.lim.threshold.value = -5; this.lim.knee.value = 5; this.lim.ratio.value = 14; this.lim.attack.value = 0.002; this.lim.release.value = 0.12;
      this.out = c.createGain(); this.out.gain.value = 0.86; this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 20000; this.low.Q.value = 0.4;
      this.sfx = c.createGain(); this.bed = c.createGain(); this.mus = c.createGain(); this.duckG = c.createGain(); this.mus.gain.value = 0.80; this.bed.gain.value = 0.62; this.bed.connect(this.duckG); this.mus.connect(this.duckG); this.duckG.connect(this.low); this.sfx.connect(this.low); this.pre = c.createGain(); this.pre.gain.value = 0.66; this.low.connect(this.pre); this.pre.connect(this.lim); this.lim.connect(this.out); this.out.connect(c.destination);
      const urgent = ['shot0','shot1','shot2','shot3','dash','roar','hit0','hit1','hit2','hit3']; const load = n => this.raw[n].then(b => b && c.decodeAudioData(b)).then(b => { if (b) this.buf[n] = b; }).catch(() => {});
      Promise.all(urgent.map(load)).then(() => Promise.all(this.names.filter(n => !urgent.includes(n)).map(load))).then(() => { this.ready = true; this.startBeds(); });
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  start() { this.unlock(); this.started = true; }
  startBeds() {
    const c = this.ctx, t = c.currentTime + 0.06; const loop = (n, id, bus, off = 0, pan) => { if (!this.buf[n]) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[n]; s.loop = true; g.gain.value = 0; s.connect(g); if (pan !== undefined) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus); } else g.connect(bus); s.start(t, off); this.beds[id] = { s, g }; };
    loop('skitter', 'skL', this.bed, 0, -0.85); loop('skitter', 'skC', this.bed, 1.3, 0); loop('skitter', 'skR', this.bed, 2.7, 0.85); loop('seethe', 'seL', this.bed, 0, -0.7); loop('seethe', 'seR', this.bed, 3.1, 0.7); loop('panic', 'panic', this.bed); loop('wind', 'wind', this.bed); loop('hum', 'hum', this.sfx);
    for (const m of ['m_bed','m_low','m_high','m_bass','m_top']) loop(m, m, this.mus);
  }
  play(name, o = {}) {
    const c = this.ctx; if (!c || c.state !== 'running') return; let key = name, m = MIX[name] || [0.5, 4, 0.03]; const t = c.currentTime;
    if (name === 'shot' && (o.heat || 0) > Math.random() * 0.7 + 0.25) { key = 'hotshot'; m = MIX.hotshot; }
    if (t - (this.last[name] || -9) < m[2]) return; const L = this.live[name] || (this.live[name] = []); if (L.length >= m[1]) { const old = L.shift(); try { old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, 0.012); old.s.stop(t + 0.08); } catch (e) { } }
    const n = BANK[key] ? key + (Math.random() * BANK[key] | 0) : key, b = this.buf[n]; if (!b) return; this.last[name] = t; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; let rate = o.rate || 1; if (name === 'pluck') { const k = clamp(Math.round(Math.log2(rate) * 12 / 1.8), 0, NAT.length - 1); rate = Math.pow(2, NAT[k] / 12); }
    s.playbackRate.value = rate * lerp(1, 0.62, name === 'needle' || name === 'dash' ? 0 : this.slow || 0); g.gain.value = m[0] * (o.vol === undefined ? 1 : o.vol); s.connect(g); if (o.pan) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx); s.start(); const v = { s, g }; L.push(v); s.onended = () => { const i = L.indexOf(v); if (i >= 0) L.splice(i, 1); g.disconnect(); };
  }
  duck(a, time) { if (a >= this.duckTo * 0.8) { this.duckTo = a; this.duckT = time; this.duckL = time; } }
  muffle(t) { this.muf = Math.max(this.muf, t); }
  pause(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  update(dt, m) {
    const c = this.ctx; if (!c || !this.ready) return; const t = c.currentTime, set = (id, v, tau = 0.12) => { const b = this.beds[id]; if (b) b.g.gain.setTargetAtTime(v, t, tau); };
    this.duckT -= dt; if (this.duckT <= 0) this.duckTo = 0; const d = this.duckTo * clamp(this.duckT / (this.duckL * 0.7 || 1)); this.duckG.gain.setTargetAtTime(1 - 0.85 * d, t, d > 0.3 ? 0.008 : 0.09); this.muf = Math.max(0, this.muf - dt); this.slow = m.slow;
    this.low.frequency.setTargetAtTime(m.slow > 0.15 ? 1500 : this.muf > 0 ? 620 : m.hp1 ? 5200 : 20000, t, this.muf > 0 || m.slow > 0.15 ? 0.02 : 0.16);
    set('skL', 0.55 * m.left); set('skC', 0.45 * m.mid); set('skR', 0.55 * m.right); set('seL', 0.75 * m.left + 0.1); set('seR', 0.75 * m.right + 0.1); set('panic', 0.42 * m.panic, 0.2); set('wind', 0.42 * (1 - m.tension * 0.7), 0.6); set('hum', m.firing ? 0.05 + 0.20 * m.heat * m.heat : 0, m.firing ? 0.05 : 0.12); if (this.beds.hum) this.beds.hum.s.playbackRate.setTargetAtTime(0.75 + 0.5 * m.heat, t, 0.2);
    const bedRate = lerp(1, 0.45, m.slow); for (const k of ['skL','skC','skR','seL','seR','panic']) if (this.beds[k]) this.beds[k].s.playbackRate.setTargetAtTime(bedRate, t, 0.03);
    // the music climbs with the fight and falls away when you do
    const e = m.energy, on = m.playing ? 1 : 0; set('m_bed', 0.55 * (m.playing ? 1 : 0.5), 0.8); set('m_low', on * 0.75 * clamp((e - 0.10) / 0.22), 0.5); set('m_bass', on * 0.50 * clamp((e - 0.30) / 0.25), 0.6); set('m_high', on * 0.55 * clamp((e - 0.46) / 0.25), 0.7); set('m_top', on * 0.55 * clamp((e - 0.68) / 0.25), 0.9);
    if (m.hp1) { this.heartT -= dt; if (this.heartT <= 0) { this.heartT = 0.78; this.play('heart'); } }
  }
}
export const audio = new Audio(); audio.preload();
