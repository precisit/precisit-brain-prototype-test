// Puts the night on the screen. Reads the game, never writes to it.
import { gl, initGL } from './gl.js';
import { LOOK } from './look.js';
import { TUNE } from '../core/tune.js';
import { makePicture } from './picture.js';
import { makeTown } from './town.js';
import { makeStones, makeNoise } from './ground.js';
import { makeFields } from './fields.js';
import { makeCrowd } from './crowd.js';
import { makePerson } from './person.js';
import { makeProps } from './props.js';
import { makeFx, SHARD, PUFF, SPARK, GLINT, STEAM } from './fx.js';
import { makeCamera } from './camera.js';
import { loadModels } from './models.js';
import { mul, persp, view, norm, cross } from './mat.js';
const { sin, cos, PI, min, max, exp, tan, hypot, atan2 } = Math, wrap = a => a - Math.round(a / (2 * PI)) * 2 * PI;
export async function makeShow(canvas, g) {
  initGL(canvas); const models = await loadModels('assets/models.bin'), noise = makeNoise(), pic = makePicture(), town = makeTown(g.town, g.ground, models), stones = makeStones(g.town.half), fields = makeFields(g.ground, g.lamps), crowd = makeCrowd(models, TUNE.tide.max), you = makePerson(models), props = makeProps(g.lamps, models), fx = makeFx(), cam = makeCamera(g.ground);
  pic.moon(vp => { town.depth(vp); props.depth(vp); }); let puffs = 40, time = 0, cold = 0, dark = 0, flash = 0, blur = 0, burstNow = 0, hush = 0; const S = { samples: 4, scale: 1, flakes: LOOK.snow.flakes, lod: [9, 26], gear: 0, fixed: false, cam, fx, crowd, town, pic, you, fields, chain: 0, time: 0 };
  const W = [1, 0.96, 0.9], IC = [0.55, 0.75, 1.0], GO = LOOK.line.colour, r = () => fx.rnd() * 2 - 1;
  function burst(e, many) {
    const y = e.c + 0.35, w = e.d, few = many > 60 ? 0.35 : many > 25 ? 0.6 : 1, n = Math.round((3 + 4 * w) * few + fx.rnd()); fields.flash(e.x, e.z, [0.75 + 0.4 * (1 - w), 0.72, 0.62 + 0.45 * w], (1.1 + 1.6 * w) * few);
    for (let i = 0; i < n; i++) { const a = fx.rnd() * 2 * PI, s = 1.5 + fx.rnd() * 4.5; fx.put(SHARD, e.x + r() * 0.2, y + r() * 0.2, e.z + r() * 0.2, cos(a) * s + e.a * 0.5, 1.5 + fx.rnd() * 5, sin(a) * s + e.b * 0.5, 0.9 + fx.rnd() * 1.1, 0.022 + fx.rnd() * 0.045 * (1 + w * 0.5), time, fx.rnd() < 0.5 ? 1 : 0.2); }
    if (puffs >= 1 && fx.rnd() < few + 0.2 && (puffs -= 1, true)) fx.put(PUFF, e.x, y, e.z, r() * 0.9 + e.a * 0.2, 0.5 + fx.rnd() * 0.8, r() * 0.9 + e.b * 0.2, 0.8 + fx.rnd() * 0.8, 0.42 + fx.rnd() * 0.35, time, 0.8); if (fx.rnd() < 0.8 * few) fx.put(SPARK, e.x, y, e.z, r() * 4, 2 + fx.rnd() * 4, r() * 4, 0.35 + fx.rnd() * 0.35, 0.035, time); for (let i = 0; i < 2 * few; i++) fx.put(GLINT, e.x + r() * 0.5, y + r() * 0.4, e.z + r() * 0.5, r() * 0.8, 0.8 + fx.rnd(), r() * 0.8, 1.0 + fx.rnd() * 1.4, 0.03, time);
  }
  // what happened since the last look: turn it into things that fly, flash and shake
  function tell(events, y) {
    let many = 0; for (const e of events) if (e.kind === 'burst') many++; burstNow += many;
    for (const e of events) switch (e.kind) {
      case 'burst': burst(e, many); break;
      case 'slam': fields.flash(e.x, e.z, IC, 1.2); for (let i = 0; i < 5; i++) fx.put(SHARD, e.x, e.c + 0.4, e.z, e.a * (2 + fx.rnd() * 3) + r() * 2, 1 + fx.rnd() * 3, e.b * (2 + fx.rnd() * 3) + r() * 2, 1, 0.05, time, 0.3); break;
      case 'dash': cam.punch(LOOK.camera.dashFov * (0.8 + 0.5 * e.c)); cam.shake(0.18 + 0.35 * e.c); blur = 1; flash += 0.05 * e.c; for (let i = 0; i < 16; i++) fx.put(SPARK, e.x + r() * 0.3, 0.2 + fx.rnd() * 1.2, e.z + r() * 0.3, -e.a * 3 + r() * 5, 1 + fx.rnd() * 4, -e.b * 3 + r() * 5, 0.5, 0.05, time); for (let i = 0; i < 5; i++) fx.put(PUFF, e.x + r() * 0.4, 0.2, e.z + r() * 0.4, -e.a * 1.5 + r(), 0.4, -e.b * 1.5 + r(), 0.9, 0.5, time, 0.4); break;
      case 'land': cam.shake(min(0.5, 0.05 + e.c * 0.012)); for (let i = 0; i < 6; i++) fx.put(PUFF, e.x + r() * 0.3, 0.1, e.z + r() * 0.3, e.a * 2.5 + r() * 1.4, 0.3, e.b * 2.5 + r() * 1.4, 0.8, 0.45, time, 0.2); break;
      case 'fuse': for (let i = 0; i < 4; i++) fx.put(SPARK, e.x, 0.15, e.z, r() * 3, 1.5 + fx.rnd() * 3.5, r() * 3, 0.45, 0.04, time); break;
      case 'snap': fields.flash(e.x, e.z, GO, 5); cam.shake(0.12); for (let i = 0; i < 22; i++) fx.put(SPARK, e.x, 0.3, e.z, r() * 7, 1 + fx.rnd() * 6, r() * 7, 0.6, 0.05, time); break;
      case 'lit': fields.flash(e.x, e.z, GO, 14); cam.shake(0.10); for (let i = 0; i < 26; i++) fx.put(SPARK, e.x, 3.3, e.z, r() * 4, r() * 3 + 1, r() * 4, 0.9, 0.05, time); break;
      case 'doused': fields.flash(e.x, e.z, IC, 3); for (let i = 0; i < 10; i++) fx.put(STEAM, e.x + r() * 0.2, 3.7, e.z + r() * 0.2, r() * 0.8, 0.4 + fx.rnd(), r() * 0.8, 1.6, 0.4, time, 0); break;
      case 'match': flash += 0.35; cam.shake(0.8); fields.flash(e.x, e.z, GO, 60); for (let i = 0; i < 80; i++) { const a = fx.rnd() * 2 * PI, s = 5 + fx.rnd() * 9; fx.put(SPARK, e.x, 1, e.z, cos(a) * s, fx.rnd() * 5, sin(a) * s, 0.8, 0.06, time); } break;
      case 'bite': cam.shake(0.45); for (let i = 0; i < 10; i++) fx.put(SHARD, e.x, 1.1, e.z, r() * 4 - e.a * 0.2, 1 + fx.rnd() * 3, r() * 4 - e.b * 0.2, 0.9, 0.05, time, 0.2); break;
      case 'out': cam.shake(0.6); break;
    }
  }
  // five gears: when pictures come late the show asks for less, and takes it back calmly. The game itself never changes
  const GEARS = [[1, 4, [9, 26], 1, 34], [0.85, 4, [8, 22], 1, 28], [0.72, 2, [6, 17], 0.7, 20], [0.60, 1, [5, 13], 0.5, 12], [0.50, 1, [3.5, 9], 0.3, 6]]; let late = 0, good = 0, seen = 0, wait = 0;
  function gear(k) { S.gear = max(0, min(GEARS.length - 1, k)); const g = GEARS[S.gear]; [S.scale, S.samples, S.lod] = g; S.flakes = Math.round(LOOK.snow.flakes * g[3]); S.windows = g[4]; wait = 1.2; late = good = seen = 0; }
  function pace(real) { if (S.fixed) return; if (wait > 0) { wait -= real; return; } if (real > 0.09) return; seen += real; if (real > 0.0215) late += real; else good += real; if (seen > 1.6) { if (late > seen * 0.38) gear(S.gear + 1); else if (late < seen * 0.03) { S.easy = (S.easy || 0) + 1; if (S.easy > 4 && S.gear > 0) { S.easy = 0; gear(S.gear - 1); S.tried = (S.tried || 0) + 1; } } else S.easy = 0; late = good = seen = 0; } }
  function draw(al, dt, realDt) {
    const y = g.you; time += dt; puffs = min(60, puffs + dt * 130 * (1 - S.gear * 0.18)); S.time = time; const L = LOOK; S.chain += (burstNow - S.chain) * 0.3; if (burstNow > 9) cam.shake(min(0.30, burstNow * 0.006)); burstNow = 0;
    const X = y.px + (y.x - y.px) * al, Z = y.pz + (y.z - y.pz) * al, gaze = y.pgaze + wrap(y.gaze - y.pgaze) * al, beam = y.pbeam + wrap(y.beam - y.pbeam) * al, out = y.out > 0, v = { x: X, z: Z, vx: y.dashing ? y.dx * 12 : y.vx, vz: y.dashing ? y.dz * 12 : y.vz, gaze, beam, open: y.open, press: y.press, dashing: y.dashing, tilt: y.tilt, out, load: y.load, turnV: y.turnV, hurt: y.hurt };
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, rw = Math.round(w * S.scale), rh = Math.round(h * S.scale); pic.resize(rw, rh, S.samples); cam.step(realDt, v, w / h); you.update(dt, v);
    // your light: strong when you are well, dim and unsteady when they have been at you
    const lp = you.lampAt, ld = norm(you.lampDir), li = y.light, fl = out ? 0 : (0.30 + 0.70 * Math.sqrt(li)) * (li < 0.45 ? 1 - (0.45 - li) * (0.9 + 0.9 * sin(time * 41) * sin(time * 27.7)) : 1) * (1 + 0.22 * y.press + (y.dashing ? 0.5 : 0)), half = TUNE.beam.wide + (TUNE.beam.narrow - TUNE.beam.wide) * y.open, tw = tan(half * 1.04), th = tan(half * (0.62 + 0.30 * y.open)), dir = norm([cos(beam), ld[1] / Math.max(0.2, hypot(ld[0], ld[2])), sin(beam)]), rt = norm(cross(dir, [0, 1, 0])), up = cross(rt, dir), power = L.beam.light * fl * (0.62 + 1.05 * y.open);
    const bf = 2 * Math.atan(Math.max(tw, th) * 1.12), bvp = mul(persp(bf, 1, 0.25, 70), view(lp, dir)); const eye = cam.eye, cp = norm([X - eye[0], 1.0 - eye[1], Z - eye[2]]);
    const U = { uVP: cam.vp, uCam: eye, uTime: time, uMoonVP: pic.moonVP, uBeamVP: bvp, uMoonDir: norm(L.moon.dir), uMoonCol: L.moon.colour, uAmbUp: L.shade.up, uAmbDn: L.shade.down, uBeamP: lp, uBeamF: dir, uBeamR: rt, uBeamU: up, uBeamC: L.beam.colour, uLampC: L.lamp.colour, uZen: L.sky.zenith, uHor: L.sky.horizon, uSkyGlow: L.sky.glow, uFogC: L.fog.colour, uBeamK: [tw, th, power, 0.55 - 0.2 * y.open], uFog: [L.fog.thick, L.fog.low, L.fog.height, 0], uRings: L.beam.rings, uStars: L.sky.stars, uLampF: fields.lampT, uGlow: fields.glowT, uOpen: fields.openT, uCrowd: fields.crowdT, uNoise: noise, uMoonMap: pic.moonT, uBeamMap: pic.beamT, uLampS: fields.stateT, uCut: [cp[0], cp[1], cp[2], cam.cut > 0.02 ? (cam.toYou - 0.55) * min(1, cam.cut * 1.4) : 0.01], uInside: g.ground.wall(eye[0], eye[2]) < 0.03 ? 1 : 0, uRight: cam.right, uUp: cam.upv };
    const mark = S.mark || (() => {}); fields.frame(g, time, eye); crowd.gather(g.tide.b, al, cam.vp, bvp, S.lod, 60); mark('beam'); if (power > 0.5 && !pic.no.beam) pic.beam(bvp, vp => { town.depth(vp); crowd.depth(vp, time); props.depth(vp); }); fx.flush();
    cold += ((out ? 1 : max(0, 1 - li * 1.35) * 0.9 + y.hurt * 0.12) - cold) * (1 - exp(-realDt * 5)); dark += ((out ? 0.55 : 0) - dark) * (1 - exp(-realDt * 6)); flash *= exp(-realDt * 9); blur *= exp(-realDt * 9); const bs = [0.5, 0.47];
    mark('mirror'); pic.render(U, cam, {
      mark,
      scene(u, m) { you.draw(u, out ? 0.02 : L.beam.lens * fl * (0.7 + 0.5 * y.open)); if (!S.noCrowd) crowd.draw(u); props.draw(u); if (!S.noTown) town.draw(u, m ? 0 : S.windows ?? 34); if (!m && !S.noStones) stones(u); crowd.eyes(u, cam.pix * (m ? 0.4 : 1) * rh * 0.5); },
      after(u) { fx.lines(u, g.lines.K); fx.draw(u, S.flakes); },
      post: { uCold: cold, uDark: dark, uFlash: flash, uBlur: y.dashing || blur > 0.05 ? 0.065 * blur : 0, uBlurC: bs },
    }); mark(null); void realDt; void hush; void atan2;
  }
  return { S, draw, tell, pace, gear, tick: dt => fields.tick(g, dt), cam, reset() { fx.reset(); fields.reset(); you.reset(); cam.reset(); cold = dark = flash = 0; }, setGame(n) { g = n; } };
}
