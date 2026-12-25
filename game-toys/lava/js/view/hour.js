// The hour of the night. One number from 0 (night) to 1 (the sun is up) turns moon, sky, haze and stars. Colours in look.js.
import { U } from './glsl.js'; import { LOOK as L } from './look.js';
const mix = (v, a, b, t) => v.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t), sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export class Hour {
  constructor() { this.k = 0; this.calm = 1; }
  draw(night, dt, fire) { const old = this.was === undefined ? 0 : this.k; this.k = night?.part === 'dawn' ? night.k : Math.max(0, old - dt / 10); /* after the morning the light goes down again in ten seconds */ this.calm += ((1 - Math.min(1, fire)) - this.calm) * (1 - Math.exp(-dt * .8)); if (this.k < .4) mix(U.uMoonC.value, L.moon.colour, L.moon.colour, 0).multiplyScalar(L.moon.strength * (1 + L.moon.calm * this.calm) * (1 - sm(.1, .4, this.k))); const k = this.k, D = L.dawn; if (k === this.was) return; this.was = k; const v = sm(0, .5, k), g = sm(.35, 1, k); // first violet, then gold
    const three = (u, a, b, c) => { mix(u.value, a, b, v); const s = u.value.toArray(); mix(u.value, s, c, g); }; three(U.uTop, L.sky.top, D.first.top, D.sun.top); three(U.uHor, L.sky.horizon, D.first.horizon, D.sun.horizon); three(U.uGnd, L.sky.ground, D.first.ground, D.sun.ground);
    // the moon goes out before the sun is lit: one light from above, one set of shadows
    if (k < .4) { mix(U.uMoon.value, L.moon.from, L.moon.from, 0).normalize(); } else { mix(U.uMoon.value, D.from, D.from, 0).normalize(); mix(U.uMoonC.value, D.colour, D.colour, 0).multiplyScalar(D.strength * sm(.4, .85, k)); }
    U.uDay.value = k; U.uAir.value.x = L.air.haze * (1 + 1.2 * v); }
}
