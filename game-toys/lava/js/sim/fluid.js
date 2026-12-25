// The memory in which the liquids live, and the compiled steps that move them (fluid.c). Water and lava use the same steps with other numbers.
import code from './fluid.wasm.js'; import { N } from './earth.js';
export const LN = N / 2, LM = 832, LC = .5, LT = 16, LTN = LN / LT, LTM = LM / LT, TT = LTN * LTM, NN = LN * LM, HILL = LN * LN;
const bytes = Uint8Array.from(atob(code), c => c.charCodeAt(0)), compiled = await WebAssembly.compile(bytes), FIRST = 65536 + N * N * 4, STEP = NN * 4 + 1152, EACH = 16 * STEP + 384;
export class Vessel {
  constructor() { this.memory = new WebAssembly.Memory({ initial: Math.ceil((FIRST + 2 * EACH) / 65536) }); this.run = new WebAssembly.Instance(compiled, { env: { __linear_memory: this.memory, __indirect_function_table: new WebAssembly.Table({ initial: 0, element: 'anyfunc' }) } }).exports; this.H = new Int32Array(this.memory.buffer, 65536, N * N); this.list = new Int32Array(this.memory.buffer, 1024, TT); this.most = new Int32Array(this.memory.buffer, 16384, TT); this.count = 0; }
  // the arrays of one more liquid, in the order fluid.c knows
  add() { const at = FIRST + EACH * this.count++, o = { at }; ['M', 'K', 'W', 'ground', 'top', 'u', 'v', 'u2', 'v2', 'qx', 'qz', 'nu', 'go', 'r', 'hole', 'born'].forEach((n, k) => { o[n] = new (k < 5 || k > 13 ? Int32Array : Float32Array)(this.memory.buffer, at + k * STEP, NN); }); return o; }
}
