// How everything that is drawn reads the light of the lava (made in glow.js). No imports, because the shared light in glsl.js builds on it.
export const G = { n: 256, m: 416, size: 'vec2(256.,416.)' }, V = { n: 128, size: 512, x: -128, z: -96, k: 8 }; // the ground: 1 m; the air: 4 m, eight heights from .3 to 150 m above the ground
export const GLOW = /* glsl */`
uniform float uGlowOn, uThrow; uniform highp sampler3D uGlowV; uniform sampler2D uGlowG, uGlowH;
vec3 glowColour(float e){ return uThrow*vec3(1.,.185+.03*clamp(e*.1,0.,1.),.010); }
float glowBase(vec2 p){ return textureLod(uGlowH,(p-vec2(${V.x}.,${V.z}.))/${V.size}.,0.).r; }
// xyz = from where, with its strength as length; w = all of it
vec4 lavaGlow(vec3 P){ vec2 q = (P.xz-vec2(${V.x}.,${V.z}.))/${V.size}.; float h = P.y-glowBase(P.xz), k = log2(max(h-.3,0.)/1.2+1.); vec4 v = textureLod(uGlowV,vec3(q,(k+.5)/${V.k}.),0.); vec2 e = abs(P.xz/${G.size}-.5); float in_ = (1.-smoothstep(.47,.495,max(e.x,e.y)))*(1.-smoothstep(1.,4.,h)); if(in_>0.) v = mix(v,textureLod(uGlowG,P.xz/${G.size},0.),in_); return v; }
`;
