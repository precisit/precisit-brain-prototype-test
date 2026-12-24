// What happens is told, not called. bus.on(name, f), bus.emit(name, plain object).
export class Bus { constructor(){ this.m = new Map(); }
  on(n, f){ (this.m.get(n) || this.m.set(n, []).get(n)).push(f); return f; }
  emit(n, o = {}){ for (const f of this.m.get(n) || []) f(o); for (const f of this.m.get('*') || []) f(o, n); } }
