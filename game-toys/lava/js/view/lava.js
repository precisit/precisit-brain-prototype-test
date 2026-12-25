// The lava as a body: a fine net laid over its surface, drawn before the ground so that nothing under it costs anything. What the skin does is worked out in skin.js, what it gives off in fire.js.
import * as T from 'three'; import { LOOK } from './look.js'; import { LIGHT, HASH, mat } from './glsl.js'; import { SKIN, TOP } from './skin.js'; import { DATA } from './ground.js'; import { LN, LM, TX, TZ } from './read.js';
const MOST = 900;
const VS = /* glsl */`
in vec4 aT; in vec2 aL; uniform vec2 uFocus; uniform float uTime, uMix; out vec3 vP; ${DATA} ${TOP}
void main(){ vec2 g = position.xy; float s = aT.z/16.; vec2 p = aT.xy+g*s; float d = distance(p,uFocus), k = clamp((d/aL.y-.72)/.27,0.,1.); p -= fract(g*.5)*2.*s*k; float y = max(lavaTop(p).r,hgt(p)-1.5); vP = vec3(p.x,y,p.y); gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FS = /* glsl */`
in vec3 vP; ${HASH} ${LIGHT} ${TOP} ${SKIN} uniform vec3 cCrust; uniform sampler2D uSk1;
void main(){ glowK = .07; vec2 p = vP.xz, uv = p/vec2(256.,416.); vec3 V = normalize(uCam-vP); float px = length(fwidth(p)); vec4 top = lavaTop(p);
  float e = clamp(px*.8,.3,4.); vec3 G = normalize(vec3(lavaTop(p-vec2(e,0.)).r-lavaTop(p+vec2(e,0.)).r,2.*e,lavaTop(p-vec2(0.,e)).r-lavaTop(p+vec2(0.,e)).r));
  vec3 m = 1.-exp(-texture(uMem,uv).rgb); float fine = 1.-smoothstep(.07,.35,px), near = 1.-smoothstep(.5,1.6,px); Skin s = skinAt(p,fine);
  // the foot of a front that still moves is always new: it rolls forward under its own skin
  float held = texture(uSk1,uv).a, rim = (1.-smoothstep(.10,.80,top.g))*max(1.-exp(-7.*m.y),smoothstep(.10,.45,held))*smoothstep(.5,.62,top.a); m = max(m,rim*vec3(.55,.8,.9));
  float age = skinAge(s.rank,m,900.), slow = 5.; age = exp(mix(log(age+.02),log(jerks(age,uClock+s.mood*slow*3.,slow)),.55)+(s.id-.5)*3.2*fine+(s.cell-.5)*.8); vec3 fire = near>0. ? fireAt(age) : vec3(0.); if(near<1.) fire = mix(fireMean(m),fire,near);
  // where it is held back above a wall the plates tip, each its own way
  float steep = length(G.xz)/max(G.y,.2); held = max(held,smoothstep(.22,.75,steep)*.75); /* and on the back of a wave */ if(held>.05){ vec2 tip = (h22(vec2(floor(s.cell*97.),floor(s.cell*31.)))-.5)*smoothstep(.05,.7,held)*1.3; s.slope += tip; }
  float hot = sat(fire.r/uFire*8.); vec3 N = normalize(G+vec3(s.slope.x,0.,s.slope.y)*1.7*(1.-smoothstep(.06,.4,px))*(1.-.6*hot));
  vec3 c = lit(cCrust*(.55+.9*s.id),N,G,vP,V,mix(.30,.46,s.id),0.,1.,0.)*(1.-hot)+fire;
#ifdef SHOW
  c = SHOW;
#endif
  o_ = vec4(air(c,vP),1.); }`;
export class LavaBody {
  constructor(ground, skin) { this.g = ground; const geo = this.geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', ground.P); geo.setIndex(ground.I); const at = (n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(k * MOST), k).setUsage(T.DynamicDrawUsage); geo.setAttribute(n, a); return a; }; this.aT = at('aT', 4); this.aL = at('aL', 2);
    this.uni = { ...skin.uni, uHt: ground.uni.uHt, uCountry: ground.uni.uCountry, uFocus: { value: new T.Vector2() }, cCrust: { value: new T.Vector3(...LOOK.lava.crust) } }; this.mesh = new T.Mesh(geo, mat(VS, FS, this.uni)); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; this.mesh.userData.sm = mat(VS, 'in vec3 vP; void main(){ o_ = vec4(1.); }', this.uni, { side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6 }); this.f = new T.Frustum(); this.s = new T.Sphere(); this.m = new T.Matrix4(); geo.instanceCount = 0; }
  // Pieces of the net where there is lava, cold or hot: finest near the eye's focus. flow.has: 1 where there is some; flow.wet: how many spots in each square of 8 m
  pick(focus, cam, flow, plain) { let n = 0; if (flow?.any) { const A = this.aT.array, B = this.aL.array, fx = focus.x, fz = focus.y, near = plain ? 8 : 12, R = l => near * 2 ** l, has = flow.has, wet = flow.wetT; this.uni.uFocus.value.set(fx, fz); this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.f.setFromProjectionMatrix(this.m);
      const any = (x, z, s) => { const a = Math.max(0, x - 2 >> 3), b = Math.max(0, z - 2 >> 3), c = Math.min(TX - 1, x + s + 2 >> 3), d = Math.min(TZ - 1, z + s + 2 >> 3); let w = 0; for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) w += wet[j * TX + i]; if (!w || s >= 8) return w > 0; const x0 = Math.max(0, x * 2 - 3 | 0), x1 = Math.min(LN - 1, (x + s) * 2 + 3 | 0), z1 = Math.min(LM - 1, (z + s) * 2 + 3 | 0); for (let j = Math.max(0, z * 2 - 3 | 0); j <= z1; j++) for (let i = x0; i <= x1; i++) if (has[j * LN + i]) return true; return false; };
      const go = (x, z, s, l) => { if (x >= 256 || z >= 416 || !any(x, z, s)) return; const dx = Math.max(x - fx, 0, fx - x - s), dz = Math.max(z - fz, 0, fz - z - s), d = Math.sqrt(dx * dx + dz * dz); if (s > 32 || (l > 0 && d < R(l - 1))) { const q = s / 2; for (let k = 0; k < 4; k++) go(x + (k & 1) * q, z + (k >> 1) * q, q, l - 1); return; } if (n >= MOST) return; this.s.center.set(x + s / 2, z < 250 ? this.g.heightAt(x + s / 2, z + s / 2) : Math.max(1, 16 - (z - 256) * .11), z + s / 2); this.s.radius = s * .75 + (z < 250 ? 4 : 9); if (!this.f.intersectsSphere(this.s)) return; A.set([x, z, s, l], n * 4); B[n * 2] = l; B[n * 2 + 1] = R(l); n++; }; go(0, 0, 512, 8);
      for (const a of [this.aT, this.aL]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } } this.geo.instanceCount = n; this.mesh.visible = n > 0; }
}
