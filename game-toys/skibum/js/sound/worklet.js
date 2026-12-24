// The audio thread's side of it: takes the numbers of each picture, gives sound. It begins with an empty bank: wind, ridges and the mountain are made here, the recorded snow joins in when it has arrived.
import { Mountain } from './dsp.js'; import { SOUND } from './tuning.js';
registerProcessor('mountain', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.m = new Mountain(sampleRate, {}, 1 + Math.random() * 1e6 | 0); this.spare = new Float32Array(128); this.top = 0; this.n = 0;
    this.port.onmessage = ({ data:d }) => { const m = this.m; if (d.bank) Object.assign(m.bank, d.bank); if (d.e) for (const e of d.e) m.tell(e); if (d.p) m.set(d.p); if (d.g || d.ge) m.company(d.g, d.ge); if (d.vol !== undefined) m.volT = d.vol; if (d.tune) { Object.assign(SOUND, d.tune); m.mix(); } if (d.ask) { this.port.postMessage({ peak:this.top, blocks:this.n, has:Object.keys(m.bank).length }); this.top = 0; } };
  }
  process(_, [o]) { if (!o?.length) return true; this.m.process(o[0], o[1] || this.spare, o[0].length); if (this.m.peak > this.top) this.top = this.m.peak; this.n++; return true; }
});
