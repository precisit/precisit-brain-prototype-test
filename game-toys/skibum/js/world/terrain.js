// The ground as a picture: tiles that get finer towards the eye and melt into each other, one shader for skied snow, one for the country around.
import * as T from 'three';
import { BUMP } from './land.js'; import { DETAIL as D } from './look.js'; import { HEIGHT, HASH, LIGHT, CONST, swap } from './glsl.js'; import { SKY_GLSL, quad, pass } from './sky.js';
const FLOAT = (a, w, h) => { const t = new T.DataTexture(a, w, h, T.RedFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; };
const target = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type:T.HalfFloatType, depthBuffer:false, minFilter:T.LinearMipmapLinearFilter, magFilter:T.LinearFilter, generateMipmaps:true, anisotropy:8, ...o });

const WATER = /* glsl */`
// Northern light moves over the snow in soft bands
vec3 drape(vec2 p, vec3 n){ vec2 q = vec2(p.x*.5+p.y*.866, p.x*.866-p.y*.5); float a = textureLod(uNoise, vec2(q.x/1900.+uTime*.0045, q.y/620.-uTime*.013), 2.).r, b = textureLod(uNoise, vec2(q.x/900.-uTime*.006, q.y/330.+uTime*.017+a*.3), 2.).r; float m = smoothstep(.36,.62,a*.50+b*.52); return aurFall(n)*(m*2.1-.45); }
// Fog that lies on the fjord: thin banks between the water and about 130 m, looked at from above
uniform float uFog; const float FTOP = 135.;
// How much ground one pixel covers, measured before anything branches: at a shore half of a pixel block is water and half is land, and there the chip can't measure it itself (it drew black dashes)
vec2 gX, gY; vec4 noiseG(vec2 uv, mat2 m, float bias){ float k = exp2(bias); return textureGrad(uNoise, uv, m*gX*k, m*gY*k); } mat2 per(float s){ return mat2(1./s,0.,0.,1./s); }
const mat2 WINDWISE = mat2(.93,-.37*1.7,.37,.93*1.7);
float fogAt(vec2 p, float bias, float k){ vec2 q = WINDWISE*p; vec4 a = noiseG(q/14000.+vec2(uTime*.00004,.11), WINDWISE*(k/14000.), bias), b = noiseG(q/3700.+a.rg*.14-vec2(uTime*.0001,0.), WINDWISE*(k/3700.), bias); return smoothstep(.50,.80, a.r*.72+b.r*.34+(uFog-.75)*.35); }
vec3 bank(vec3 c, vec2 p, float y, vec3 V, float d){ if (uFog <= 0. || y > FTOP || uEye.y < FTOP) return c; float t = clamp((uEye.y-70.)/max(.004,V.y), 0., d), k = t/d; vec2 q = uEye.xz-V.xz*t; float f = fogAt(q, 0., k); if (f < .004) return c; vec2 s = normalize(uSunDir.xz); float e = fogAt(q+s*170., 1., k); float path = min(d, (FTOP-max(y,0.))/max(.03,V.y)); float al = 1.-exp(-f*f*path*.0075); float fw = pow(max(0.,dot(-V,uSunDir)),6.);
  vec3 lit = uSunE*(.105+.42*fw)*clamp(.75+(f-e)*2.6,.25,1.5)+uSh[0]*.105; return mix(c, air(lit, min(t,d), uEye.y, 70., -V), al*.93); }
vec3 water(vec2 p, vec3 V, float d, float sunny){ vec3 L = uSunDir; vec4 w1 = noiseG(p/23.+uTime*vec2(.021,.013), per(23.), 0.), w2 = noiseG(p/9.-uTime*vec2(.03,.022), per(9.), 0.); vec2 wq = vec2(dot(p,vec2(.93,.37))*.30, dot(p,vec2(-.37,.93))); vec4 w3 = noiseG(wq/2900.+uTime*.0002, mat2(.93*.30,-.37,.37*.30,.93)/2900., 2.2), w4 = noiseG(p/9000., per(9000.), 1.5); float near = 1.-smoothstep(200.,2500.,d), calm = smoothstep(.36,.66,w3.r*.6+w4.r*.42);
  vec3 N = normalize(vec3((w1.r-.5)*.25*near+(w2.r-.5)*.2*near,1.,(w1.g-.5)*.25*near+(w2.g-.5)*.2*near)); float rough = mix(.11,.19,calm); vec3 R = reflect(-V,N); R.y = abs(R.y)*.75+rough*.32; R = normalize(R); float F = .02+.98*pow(max(0.,1.-max(0.,dot(N,V)*.86+rough*.33)),5.);
  vec3 c = skyAt(R)*F*mix(1.10,.86,calm)+vec3(.006,.018,.026)*(uSunE*.12+uSh[0]*.4)/PI; vec3 H = normalize(L+V); float sg = rough*.95, hx = (1.-H.y*H.y)/(H.y*H.y); float D = exp(-hx/(sg*sg))/(PI*sg*sg*pow(H.y,4.)); float br = noiseG(p/310.+uTime*vec2(.004,.002), per(310.), 0.).g; c += uSunE*D*(.02+.98*pow(max(0.,1.-max(0.,dot(V,H))),5.))/(4.*max(.06,V.y+.05))*sunny*.42*smoothstep(.25,.75,br+.12); return bank(air(c,d,uEye.y,0.,-V), p, 0., V, d); }`;

// The country as one sees it from far away: rock where it is steep, woods as colour. S = slopes, how it stands out, height; B = sun, open sky; a, b = how fine the data is here
const BEYOND = /* glsl */`
vec3 beyond(vec2 p, vec4 S, vec4 B, float h, float a, float b, vec3 V, float d, vec4 n0, vec4 n1, vec4 n2, vec2 g1, vec2 g2){ vec3 L = uSunDir; float steep = length(S.xy);
  // slopes the data can't show: gullies and ribs that grow with steepness
  float fine = 1.-smoothstep(9000.,30000.,d); 
  float st = smoothstep(.15,.9,steep); vec2 sl = S.xy*mix(1.,1.18,b)+(g1*5.5+g2*2.6*fine)*(.10+.9*st); vec3 N = normalize(vec3(-sl.x,1.,-sl.y));
  float cover = steep-S.z*.055*(1.-a*.6)+(n1.g-.5)*.55+(n2.g-.5)*.45*fine+(n0.r-.5)*.25; float rock = smoothstep(.68,.94,cover)*smoothstep(30.,300.,h)*.94;
  float wood = (1.-smoothstep(280.,470.,h+(n1.r-.5)*240.+(n0.g-.5)*150.))*smoothstep(2.,14.,h)*smoothstep(.34,.60,n1.g*.5+n2.r*.28+n0.r*.34)*(1.-smoothstep(.8,1.2,steep)); float dark = smoothstep(.5,.66,n0.g*.6+n1.r*.42)*(1.-smoothstep(120.,260.,h));
  vec3 snow = vec3(.915,.935,.965), rc = mix(vec3(.105,.10,.105),vec3(.20,.185,.18),n2.r); vec3 al = mix(snow, rc, rock); vec3 tree = mix(vec3(.30,.255,.265),vec3(.075,.095,.09),dark); al = mix(al, tree, wood*mix(.62,.9,dark)*(.75+.5*n2.g));
  float nl = dot(N,L); vec3 lit = vec3(max(0.,nl)); lit = mix(lit, vec3(.10+.28*max(0.,nl)), wood*.6); vec3 col = al*(uSunE*lit*B.r+(skyLight(N)+(uAurora > 0. ? drape(p, N) : vec3(0.)))*B.g)/PI;
  vec3 H = normalize(L+V); float nv = max(.05,dot(N,V)), fr = pow(max(0.,1.-max(0.,dot(V,H))),5.); col += uSunE*B.r*(.03+.5*fr)*ggx(max(0.,dot(N,H)),.25)*smith(max(0.,nl),nv,.25)*max(0.,nl)*(1.-rock)*(1.-wood);
  return col; }`;

// ---- snow close to the skis --------------------------------------------------------------------------------------
const CORE_FRAG = CONST + /* glsl */`
#include <common>
#ifdef NEAR
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
#else
float getShadowMask(){ return 1.; }
#endif
` + HASH + SKY_GLSL + LIGHT + /* glsl */`
varying vec3 vRel; varying vec2 vXZ; varying float vY;
uniform vec3 uEye; uniform vec3 uGc; uniform vec4 uRect, uRectC; uniform sampler2D uSlope, uKinds, uBumpS, uBumpH, uNoise, uNoiseG, uNoiseR, uBaked, uShade; uniform highp sampler2D uAcross; uniform vec4 uOldA[11], uOldB[11]; uniform float uTime, uWind; uniform vec2 uWindDir;
` + WATER + `
#ifdef RING
` + BEYOND + `
#endif

//TRACKS
vec4 cubic(sampler2D t, vec2 uv, vec2 size){ vec2 p = uv*size-.5, i = floor(p), f = p-i, s = 1.-f; vec2 w0 = s*s*s/6., w1 = (4.-6.*f*f+3.*f*f*f)/6., w3 = f*f*f/6., w2 = 1.-w0-w1-w3, g0 = w0+w1, g1 = w2+w3, a = (i-.5+w1/g0)/size, b = (i+1.5+w3/g1)/size;
  return (textureLod(t,vec2(a.x,a.y),0.)*g0.x+textureLod(t,vec2(b.x,a.y),0.)*g1.x)*g0.y+(textureLod(t,vec2(a.x,b.y),0.)*g0.x+textureLod(t,vec2(b.x,b.y),0.)*g1.x)*g1.y; }
vec3 glint(vec2 x, vec3 h, float px, float dens){                                     // single snow crystals that happen to be mirrors
  float l = max(0., log2(max(px*2.1,.0035)/.0035)), l0 = floor(l), f = l-l0; vec3 s = vec3(0.);
  for (int k=0;k<2;k++) { float z = l0+float(k), c = .0035*exp2(z); vec2 g = x/c; ivec2 i = ivec2(floor(g)); vec3 r = hash3(uvec2(i+ivec2(7919*(int(z)+1), 104729))); vec3 r2 = hash3(uvec2(i.yx+ivec2(31337, 7*(int(z)+3))));
    if (r.z < dens) { vec2 t = (r.xy-.5)*1.25; vec3 n = normalize(vec3(t.x,1.,t.y)); float a = max(0.,dot(n,h)); float q = smoothstep(.985,.9995,a); vec2 o = g-vec2(i)-.5-(r2.xy-.5)*.5; q *= smoothstep(.42,.05,length(o)); s += q*(k==0 ? 1.-f : f)*(.4+1.6*r2.z*r2.z)*(.72+.56*r2); } }
  return s; }
float cordMean(float a, float b){ float r = clamp(a/max(b,1e-4), -1., 1.); return abs(a) >= b ? max(a,0.) : (a*acos(-r)+sqrt(max(0.,b*b-a*a)))/PI; }   // mean light on ridges too fine to see
void main(){
#ifdef DISC
  { vec2 q = vXZ;
#ifdef RING
  if (all(greaterThanEqual(q,uRectC.xy)) && all(lessThanEqual(q,uRectC.xy+uRectC.zw))) discard;
#endif
  if (any(lessThan(q,uRect.xy)) || any(greaterThan(q,uRect.xy+uRect.zw))) discard; }
#endif
  float d = length(vRel); vec3 V = -vRel/d; vec2 p = vXZ, size = vec2(textureSize(uSlope,0)), uv = ((p-uGc.xy)*uGc.z+.5)/size; vec2 dx = dFdx(p), dy = dFdy(p); gX = dx; gY = dy; float dYx = dFdx(vY), dYy = dFdy(vY); float px = sqrt(abs(dx.x*dy.y-dx.y*dy.x)), pxl = max(length(dx),length(dy));
  vec4 nA = texture2D(uNoise, p/61.), nB = texture2D(uNoise, p/7.3), nC = texture2D(uNoise, p/1.13);                          // r: soft, g: finer, b: cells, a: grain
  vec2 jit = (vec2(nB.r,nB.g)-.5)*1.6*(1.-smoothstep(.15,.8,pxl))+(nA.rg-.5)*5.; vec4 K = texture2D(uKinds, uv+jit*uGc.z/size);
  float edgeN = (nB.g-.5)*.5+(nC.r-.5)*.35; vec3 k = smoothstep(vec3(.28),vec3(.72), K.rgb+edgeN*(1.-abs(K.rgb*2.-1.))); float sum = max(1.,k.r+k.g+k.b); k /= sum; float groom = k.r, ice = k.g, chop = k.b, powder = clamp(1.-groom-ice-chop,0.,1.);
  vec2 wd = uWindDir, wn = vec2(-wd.y,wd.x); float dust = 0.; if (ice > .01) { vec2 q = vec2(dot(p,wd)*.13, dot(p,wn)); float a = texture2D(uNoise,q/11.).r, b = texture2D(uNoise,q/2.9+.3).g; dust = smoothstep(.50,.74,a*.62+b*.30+nA.g*.14)*.92; dust = max(dust, (1.-smoothstep(.75,1.,k.g))*smoothstep(.35,.6,nB.g)); }
  vec4 S = mix(cubic(uSlope,uv,size), texture2D(uSlope,uv), smoothstep(1.2,3.,pxl)); vec2 sl = S.xy; float curve = S.z, steep = length(sl);
  vec4 baked = texture2D(uBaked, uv), shade = texture2D(uShade, (p-uRect.xy)/uRect.zw);
  // relief that the skis feel too
  vec4 bS = texture2D(uBumpS, p/TILE); vec2 bH = texture2D(uBumpH, p/TILE).rg; float wChop = K.b*CHOP, wWind = (K.g+max(0.,1.-K.r-K.g-K.b)*.35)*WIND; vec2 sBig = sl; sl += bS.xy*wChop + bS.zw*wWind; float hollow = -(bH.x*wChop*9.+bH.y*wWind*10.);
  // finer relief, only seen
  float n1 = 1.-smoothstep(4.,26.,d), n2 = 1.-smoothstep(25.,140.,d);
  vec2 gC = n1 > 0. ? texture2D(uNoiseG,p/1.13).ba : vec2(0.), gB = n2 > 0. ? texture2D(uNoiseG,p/7.3).rg*2. : vec2(0.);
  sl += MICRO*(gC*n1*(.95*powder+1.05*chop+.55*groom+.12*ice) + gB*n2*(.55*powder+2.7*chop+.35*groom+.5*ice));
  // wind ripples in the untouched snow
  float rip = 1.-smoothstep(60.,260.,d); if (rip > 0. && groom < .99) { vec2 q = vec2(dot(p,wd)*1., dot(p,wn)*.22); vec4 r0 = texture2D(uNoise, q/19.), r1 = texture2D(uNoise, q/19.+vec2(.004,0.)); float a = (r1.r-r0.r)*13.+(r1.g-r0.g)*4.; sl += wd*a*.42*(powder*mix(.22,.95,smoothstep(520.,900.,vY))+ice*.35)*rip*smoothstep(.2,.7,nA.g); if (powder > .02) sl += texture2D(uNoiseR,p/37.).rg*2.6*powder*rip*(1.-chop); }
  // corduroy: where across the slope, to the millimetre
  float cordR = 0., cordA = 0.; vec2 right = vec2(0); float swath = 0., seam = 0.;
  float old = 0.;
  
#ifndef RING
  if (d < 700.) { vec2 g = (p-uGc.xy)*uGc.z; ivec2 i = ivec2(floor(g)); vec2 f = g-vec2(i); vec2 a2 = texelFetch(uAcross,i,0).rg, b2 = texelFetch(uAcross,i+ivec2(1,0),0).rg, c2 = texelFetch(uAcross,i+ivec2(0,1),0).rg, e2 = texelFetch(uAcross,i+ivec2(1,1),0).rg; float a = a2.x, b = b2.x, c = c2.x, e = e2.x;
    if (max(max(abs(a),abs(b)),max(abs(c),abs(e))) < 200.) { vec2 us = mix(mix(a2,b2,f.x),mix(c2,e2,f.x),f.y); float u = us.x; right = normalize(vec2(mix(b-a,e-c,f.y), mix(c-a,e-b,f.x))+vec2(1e-5,0.)); vec2 fall = vec2(right.y,-right.x);
      // lines that others have drawn before you today
int mask = int(texelFetch(uAcross,i+ivec2(step(.5,f)),0).b+.5); if (mask != 0) { float seenW = max(.02,pxl); for (int q=0;q<11;q++) { if ((mask>>q & 1) == 0) continue; vec4 A = uOldA[q], B = uOldB[q]; bool deep = q > 6; float th = (us.y+7.*sin(us.y/57.+B.w))*A.z+A.w, uk = A.x+A.y*sin(th)+4.*sin(us.y/171.+B.w*2.2), du = A.y*A.z*cos(th), cs = 1./sqrt(1.+du*du), x = (u-uk)*cs, w2 = B.x*(deep ? 1. : .6+.4*abs(sin(th))); if (abs(x) > .9+pxl*2.) continue;
        vec2 nx = normalize(right-fall*du); float ax = abs(x)-B.y, cov = w2/(w2+pxl*.8), prof = exp(-ax*ax/(w2*w2+pxl*pxl*.5)), amt = B.z*cov*(deep ? powder : groom); sl += nx*sign(x)*ax/max(w2,.02)*prof*amt*(deep ? .85 : .75); old += prof*amt*(deep ? .5 : .75); } old = min(old,1.); hollow += old*.55; }
      float s = u/SWATH, lane = floor(s), fl = s-lane; vec3 lr = hash3(uvec2(ivec2(int(lane)+500,3))); swath = (mod(lane,2.)*2.-1.)*(.5+.5*lr.x); u += (nB.r-.5)*.022+lr.y*CORD; float ph = u*6.2831853/CORD+(nC.r-.5)*1.1, w = (abs(dot(dx,right))+abs(dot(dy,right)))*6.2831853/CORD, seen = 1.-smoothstep(1.15,2.5,w);
      // no comb is even: some teeth dig deeper, all the way down the hill. Fine grooves melt together after some metres; these uneven bands carry the lines on, each only as far as a pixel can show it
      vec2 along = vec2(u/2.6+lr.z*7.3, us.y/120.), band = texture2D(uNoise, along).rg-.5; float tooth = texture2D(uNoiseR, along).r, tooth2 = texture2D(uNoiseR, vec2(u/9.+lr.x*3.1, us.y/260.)).r;
      float worn = smoothstep(.30,.62,nA.r*.55+nB.r*.35+.12), am = groom*mix(.35,1.,worn)*(.45+1.1*nC.g)*(1.-old*.9)*clamp(1.+COMB*(band.x*1.5+band.y*2.2),.25,1.9); sl += right*COMB*groom*(1.-old*.9)*(tooth*2.9+tooth2*2.1); swath += band.x*1.5*COMB; cordA = am*CORDH*.5*6.2831853/CORD; cordR = seen; sl += right*sin(ph)*cordA*seen; hollow += cos(ph)*.35*am*seen;
      float sw = min(fl,1.-fl)*SWATH; float wu = max(.05,(abs(dot(dx,right))+abs(dot(dy,right)))*.7); seam = exp(-pow(sw/(.06+wu),2.))*(.06/(.06+wu))*groom*smoothstep(.25,.6,lr.z*.5+nA.g*.5); float crumb = groom*max(exp(-sw*sw*18.)*.8, smoothstep(.56,.74,nA.g*.7+nB.r*.32)); sl += MICRO*(gC*n1*2.6+gB*n2*1.3)*crumb; float sgn = fl < .5 ? 1. : -1.; sl += right*sgn*-.38*seam*(1.-smoothstep(.0,.5,wu)); } }
  
#endif
  float pressed = 0., loose = 0., under = 0., wall = 1.;
#ifdef TRACKS
  if (d < 40. && trackNear(p) > .0003) { vec4 tr = trackG(p); float te = max(mix(.014,.04,smoothstep(4.,14.,d)), pxl*.6); vec2 ts = vec2(trackG(p+vec2(te,0.)).r-trackG(p-vec2(te,0.)).r, trackG(p+vec2(0.,te)).r-trackG(p-vec2(0.,te)).r)/(2.*te); pressed = tr.g; loose = tr.b; under = tr.a; float keep = 1.-.85*pressed; sl = mix(sl, sBig, pressed*.8)+ts*TRACKBEND+MICRO*gC*n1*1.3*loose; hollow = hollow*keep+clamp(-tr.r*3.4,-.3,.8); cordA *= keep;
    // banks and walls throw their own small shadows
    vec2 ld = normalize(uSunDir.xz); float up = uSunDir.y/max(.05,length(uSunDir.xz))-dot(sBig,ld), lod = max(0., log2(pxl*80.)); for (int i=1;i<=6;i++) { float t = .018*float(i*i)+.012; wall = min(wall, 1.-smoothstep(0.,.012+.05*t, trackL(p+ld*t, lod+t*2.)-tr.r-t*up)); } }
#endif
  vec3 N = normalize(vec3(-sl.x,1.,-sl.y)), L = uSunDir; if (dot(N,V) < .02) N = normalize(N+V*(.02-dot(N,V)));
  float nl = dot(N,L), ribs = cordA*(1.-cordR)*abs(dot(right,L.xz))*N.y;
  // small bumps shade each other when the sun is low
  float self = 1.; float bump = wChop+wWind; if (bump > .006 && d < 120.) { float hh = bH.x*wChop+bH.y*wWind, tn = L.y/max(.05,length(L.xz)); vec2 ld = normalize(L.xz); for (int i=1;i<=3;i++) { float t = float(i*i)*.16; vec2 q = texture2D(uBumpH,(p+ld*t)/TILE).rg; self = min(self, 1.-smoothstep(0.,.022,q.x*wChop+q.y*wWind-hh-t*(tn+dot(sBig,ld)*-1.)*1.)); } self = mix(1.,self,(1.-smoothstep(60.,120.,d))*.85); }
  float sunny = baked.r*mix(1.,shade.r,smoothstep(0.,1.,1.))*self*wall*(1.-.30*under)*getShadowMask();
  vec3 wrap = vec3(.02,.05,.10)*(1.+powder); vec3 lit = pow(max(vec3(0),(vec3(nl)+wrap)/(1.+wrap)), vec3(1.)+wrap); if (ribs > .001) lit = mix(vec3(cordMean(nl,ribs)), lit, cordR);
  vec3 white = vec3(.925,.945,.965)*groom+vec3(.945,.96,.985)*powder+vec3(.90,.925,.955)*chop; vec3 blue = mix(vec3(.30,.47,.60),vec3(.55,.70,.80),smoothstep(.3,.7,nB.r*.6+nA.g*.5)); white += mix(blue,vec3(.92,.945,.97),dust)*ice; white *= vec3(.97,1.,1.04); white *= (1.+swath*.085*groom-seam*.05)*(.93+.14*smoothstep(.3,.7,nA.r*.6+nA.g*.4)); white *= (1.-.10*pressed*(1.-loose))*(1.-.09*old);
  float ao = clamp(1.-max(0.,hollow)*.55,.35,1.)*clamp(1.+min(0.,curve)*.0,.6,1.)*baked.g*(1.-.55*shade.g)*(1.-.62*under);
  vec3 E = uSunE*lit*sunny, A = skyLight(N)*ao; A = mix(A, A*vec3(.86,.98,1.16), BLUE*.6); if (uAurora > 0.) A += drape(p, N)*ao;
  vec3 col = white*(E+A)/PI;
  // light that comes through: crests and lumps between you and the sun
  float back = pow(clamp(dot(-V,L)*.5+.5,0.,1.),6.), crest = clamp(curve*.9,0.,1.)*.6+clamp(-hollow,0.,1.)*.5+clamp(1.-nl*3.,0.,1.)*.22*powder; col += GLOW*uSunE/PI*vec3(.95,.80,.62)*back*crest*.45*baked.r*shade.r*(1.-ice);
  // the sheen of snow against the light, and hard mirrors where the wind has polished it
  vec3 H = normalize(L+V); float nv = max(.03,dot(N,V)), nh = max(0.,dot(N,H)), vh = max(0.,dot(V,H)), snl = max(0.,nl); float fr = pow(max(0.,1.-vh),5.);
  float rs = mix(.72,.62,groom); col += uSunE*sunny*(.035+.32*fr)*ggx(nh,rs*rs)*smith(snl,nv,rs*rs)*snl*(1.-ice)*(1.-.6*loose);
  if (ice > .01) { vec3 Ni = normalize(mix(N, vec3(-sBig.x,1.,-sBig.y), .55)+vec3(gB.x,0.,gB.y)*.5); float ri = mix(.20,.40,smoothstep(.35,.7,nB.g)); float ni = max(0.,dot(Ni,H)), nli = max(0.,dot(Ni,L)), nvi = max(.03,dot(Ni,V)); vec3 R = reflect(-V,Ni); R.y = max(R.y,.03); float F = .035+.75*pow(max(0.,1.-nvi),5.);
    col = mix(col, col*(1.-F)+skyAt(normalize(R))*F*baked.g + uSunE*sunny*(.05+.95*fr)*ggx(ni,ri*ri)*smith(nli,nvi,ri*ri)*nli*.8, ice*(1.-dust)); }
  // glitter
  vec3 gl = glint(p, H, px, .22*powder+.13*groom+.12*chop+.04*ice)*(1.-smoothstep(120.,420.,d))*mix(1.,.38,smoothstep(12.,70.,d)); col += SPARKLE*dot(uSunE,vec3(.4,.4,.2))*mix(vec3(1),uSunE/max(uSunE.r,1e-3),.6)*gl*sunny*(.25+.75*snl)*2.6*(1.+2.*back);
  // rock where it is too steep for snow
  float rk = smoothstep(1.02,1.38,steep+(nA.g-.5)*.8+(nB.r-.5)*.5); if (rk > .001) {                 // looked at along the wall itself: from above, the pattern would smear down it
    float side = smoothstep(.35,.65,abs(sBig.x)/(abs(sBig.x)+abs(sBig.y)+1e-4)); vec2 w1 = vec2(p.x,vY), w2 = vec2(p.y,vY); vec2 yx = vec2(gX.x,dYx), yy = vec2(gY.x,dYy), zx = vec2(gX.y,dYx), zy = vec2(gY.y,dYy);
    vec4 r1 = mix(textureGrad(uNoise,w1/21.,yx/21.,yy/21.), textureGrad(uNoise,w2/21.+.3,zx/21.,zy/21.), side), r2 = mix(textureGrad(uNoise,w1/vec2(3.1,1.7),yx/vec2(3.1,1.7),yy/vec2(3.1,1.7)), textureGrad(uNoise,w2/vec2(3.1,1.7)+.6,zx/vec2(3.1,1.7),zy/vec2(3.1,1.7)), side);
    vec3 rc = mix(vec3(.095,.088,.088),vec3(.235,.215,.20),clamp(r1.g*.6+r2.g*.6-.1,0.,1.))*(.55+.95*smoothstep(.25,.75,r2.r)); float nearR = 1.-smoothstep(14.,60.,d); vec4 r3 = vec4(.5); if (nearR > 0.) { r3 = mix(textureGrad(uNoise,w1/vec2(.71,.43),yx/vec2(.71,.43),yy/vec2(.71,.43)), textureGrad(uNoise,w2/vec2(.71,.43)+.2,zx/vec2(.71,.43),zy/vec2(.71,.43)), side); r3 = mix(vec4(.5), r3, nearR); rc *= .62+.76*r3.g; rc = mix(rc, vec3(.20,.21,.13), smoothstep(.62,.74,r3.r*.55+r1.g*.5)*.4*nearR); }
    float crack = smoothstep(.035,.0,abs(r3.b-.5))*.5*nearR+smoothstep(.10,.0,abs(r1.r-.5))*.55+smoothstep(.07,.0,abs(r2.g-.52))*.35; rc *= 1.-crack*.75;
    float lw = mix(.075,.022,nearR), ledge = smoothstep(.625-lw,.625+lw,r1.g*.42+r2.r*.34+nA.r*.20+.10-(steep-1.2)*.05+(r3.g-.5)*.16+(r3.r-.5)*.08); vec3 Nr = normalize(N+vec3((r2.r-.5)*mix(.2,1.3,side),(r2.g-.5)*.8,(r2.r-.5)*mix(1.3,.2,side))*1.1+vec3((r3.r-.5)*mix(.2,1.,side),(r3.g-.5)*.8,(r3.r-.5)*mix(1.,.2,side))*1.5); rc = mix(rc, vec3(.84,.88,.94), ledge*.85); col = mix(col, rc*(uSunE*max(0.,dot(mix(Nr,N,ledge),L))*sunny+(skyLight(mix(Nr,N,ledge))+uBounce*.35)*ao)/PI, rk); }
  // under the trees: needles, twigs, less light
  col *= mix(vec3(1.), vec3(.93,.90,.87), shade.g);
#ifdef RING
  { vec4 m0 = texture2D(uNoise,p/1900.), m1 = texture2D(uNoise,p/410.), m2 = texture2D(uNoise,p/83.); vec2 q1 = texture2D(uNoiseR,p/410.).rg, q2 = texture2D(uNoiseR,p/83.).rg;
    float dark = smoothstep(.5,.66,m0.g*.6+m1.r*.42); vec3 tree = mix(vec3(.30,.255,.265),vec3(.075,.095,.09),dark)*(.75+.5*m2.g); col = mix(col, tree*(uSunE*(.10+.28*max(0.,nl))*baked.r+skyLight(N)*baked.g)/PI, K.a*mix(.62,.88,dark)*smoothstep(150.,700.,d));
    vec2 e = min(p-uRect.xy, uRect.xy+uRect.zw-p); float o = 1.-smoothstep(20.,620.,min(e.x,e.y)+(m1.g-.5)*260.); if (o > 0.) col = mix(col, beyond(p, S, baked, vY, 1., 0., V, d, m0, m1, m2, q1, q2), o); }
#endif
  // snow running over the snow
  { float hi = smoothstep(500.,1000.,vY)*.85+.15; vec2 q = vec2(dot(p,wd),dot(p,wn)); float s1 = texture2D(uNoise, vec2(q.x*.012-uTime*.115*uWind, q.y*.11+.03*sin(q.x*.05+uTime*.6))).r, s2 = texture2D(uNoise, vec2(q.x*.031-uTime*.30*uWind, q.y*.21+.2)).g; float dr = smoothstep(.50,.86,s1*.62+s2*.5)*hi*uWind*smoothstep(3.,14.,d)*(1.-smoothstep(150.,600.,d))*clamp(.10+.9*pow(max(0.,1.-max(0.,dot(V,vec3(0,1,0)))),2.),0.,1.); vec3 dc = (uSunE*(baked.r*shade.r*.55*(.5+2.2*back))+uSh[0]*.3)/PI; col = mix(col, dc, dr*.42); }
  gl_FragColor = vec4(vY < -.35 ? water(p, V, d, baked.r) : vY < FTOP ? bank(air(col, d, uEye.y, vY, -V), p, vY, V, d) : air(col, d, uEye.y, vY, -V), 1.);
}`;

// ---- everything beyond -------------------------------------------------------------------------------------------
const FAR_FRAG = CONST + '#define PI 3.14159265\n' + SKY_GLSL + LIGHT + /* glsl */`
varying vec3 vRel; varying vec2 vXZ; varying float vY; uniform vec3 uEye; uniform sampler2D uNoise, uNoiseR, uSm, uSw, uSz, uBm, uBw; uniform vec3 uGm, uGw, uGz; uniform float uTime;
` + WATER + BEYOND + `
vec2 at(vec2 p, vec3 g, sampler2D t){ return ((p-g.xy)*g.z+.5)/vec2(textureSize(t,0)); } float rim(vec2 u, float w){ vec2 e = min(u,1.-u); return smoothstep(0.,w,min(e.x,e.y)); }
void main(){
  float d = length(vRel); vec3 V = -vRel/d; vec2 p = vXZ; gX = dFdx(p); gY = dFdy(p); vec2 um = at(p,uGm,uSm), uw = at(p,uGw,uSw), uz = at(p,uGz,uSz); float a = rim(um,.06), b = rim(uw,.05); vec4 S = mix(mix(texture2D(uSz,uz),texture2D(uSw,uw),b),texture2D(uSm,um),a), B = mix(mix(vec4(1),texture2D(uBw,uw),b),texture2D(uBm,um),a);
  float h = S.w; vec4 n0 = texture2D(uNoise,p/1900.), n1 = texture2D(uNoise,p/410.), n2 = texture2D(uNoise,p/83.);
  vec2 g1 = texture2D(uNoiseR,p/410.).rg, g2 = texture2D(uNoiseR,p/83.).rg;
  if (h < .9) { gl_FragColor = vec4(water(p, V, d, B.r), 1.); return; }                                    // the fjord: open, dark water
  vec3 col = beyond(p, S, B, h, a, b, V, d, n0, n1, n2, g1, g2);
  gl_FragColor = vec4(bank(air(col, d, uEye.y, h, -V), p, h, V, d), 1.);
}`;

const VERT = CONST + HEIGHT + /* glsl */`
attribute vec4 iN; uniform vec3 uEye; uniform float uReach[16]; varying vec3 vRel; varying vec2 vXZ; varying float vY;
#ifdef CORE
uniform sampler2D uBumpH, uKinds;
#include <common>
#endif
//SNOW
#ifdef NEAR
#include <shadowmap_pars_vertex>
#endif
void main(){
  vec2 g = position.xz; float cell = iN.z/QUADS; vec2 p = iN.xy+g*cell; int lv = int(iN.w+.5); float h0 = landLin(p), d = distance(uEye, vec3(p.x,h0,p.y)), R = uReach[lv]; float m = clamp((d/R-.70)/.27, 0., 1.);
  p -= fract(g*.5)*2.*cell*m; float h = landH(p);
#ifdef CORE
  if (cell <= 1.) { float f = 1.-smoothstep(50., 95., d); if (f > 0.) { vec4 k = texture2D(uKinds,((p-uGc.xy)*uGc.z+.5)/vec2(textureSize(uKinds,0))); vec2 b = texture2D(uBumpH,p/TILE).rg; h += f*(b.x*k.b*CHOP+b.y*(k.g+max(0.,1.-k.r-k.g-k.b)*.35)*WIND); } }
#else
  h = h < .9 ? -1. : h;
#endif
  vY = h; vXZ = p; h -= position.y*(cell*1.2+.02);
//DENT
  vRel = vec3(p.x, h-bow(d), p.y)-uEye; vec4 mv = vec4(mat3(viewMatrix)*vRel, 1.); gl_Position = projectionMatrix*mv;
#ifdef NEAR
  vec4 worldPosition = vec4(p.x,h,p.y,1.), mvPosition = mv; vec3 transformedNormal = vec3(0.);
  #include <shadowmap_vertex>
#endif
}`;

export function makeTerrain(renderer, land, sky, noise){
  const slopeSheet = pick => { const t = target(512, 512, { wrapS:T.RepeatWrapping, wrapT:T.RepeatWrapping, anisotropy:4 }); pass(renderer, quad({ t:{ value:noise } }, `uniform sampler2D t; vec4 f(ivec2 o){ return texelFetch(t, (ivec2(gl_FragCoord.xy)+o) & 511, 0); } void main(){ vec4 a = f(ivec2(1,0))-f(ivec2(-1,0)), b = f(ivec2(0,1))-f(ivec2(0,-1)); gl_FragColor = ${pick}; }`), t); return { value:t.texture }; };
  const { core, ring, mid, wide, horizon, bumps } = land.data, G = g => ({ value:new T.Vector3(g.x0, g.z0, 1/g.step) });
  const V4 = r => ({ value:new T.Vector4(...r) }), H = { uHc:{ value:FLOAT(core.a, core.w, core.h) }, uHr:{ value:FLOAT(ring.a, ring.w, ring.h) }, uGr:G(ring), uRectC:V4(core.rect), uRectR:V4(ring.rect), uHm:{ value:FLOAT(mid.a, mid.w, mid.h) }, uHw:{ value:FLOAT(wide.a, wide.w, wide.h) }, uHz:{ value:FLOAT(horizon.a, horizon.w, horizon.h) }, uGc:G(core), uGm:G(mid), uGw:G(wide), uGz:G(horizon) };
  // slopes (x, z), how much a place stands out from its surroundings, height: one sheet each, softened with distance by the graphics chip
  const slopeOf = (tex, g, wide_) => { const t = target(g.w, g.h), m = quad({ ...H, t:{ value:tex.value }, inv:{ value:1/g.step }, k:{ value:wide_ } }, HEIGHT + `uniform highp sampler2D t; uniform float inv, k; void main(){ vec2 g = gl_FragCoord.xy-.5; vec3 h = spld(t, g, inv); float s = 0.; for (int i=0;i<8;i++) { float a = float(i)*.7854; s += lin(t, g+vec2(cos(a),sin(a))*k); } gl_FragColor = vec4(h.yz, h.x-s*.125, h.x); }`); pass(renderer, m, t); m.dispose(); return { value:t.texture }; };
  const uSlope = slopeOf(H.uHc, core, 3), uSlopeR = slopeOf(H.uHr, ring, 1.2), uSm = slopeOf(H.uHm, mid, 3), uSw = slopeOf(H.uHw, wide, 2), uSz = slopeOf(H.uHz, horizon, 1.5);
  // relief of bumps: heights and slopes, finer than the numbers so that the curve is round
  const N = BUMP.tile, bt = new T.DataTexture(Float32Array.from({ length:N*N*2 }, (_, i) => bumps[i&1][i>>1]), N, N, T.RGFormat, T.FloatType); bt.minFilter = bt.magFilter = T.NearestFilter; bt.needsUpdate = true; const rep = { anisotropy:4, wrapS:T.RepeatWrapping, wrapT:T.RepeatWrapping }, bH = target(N*2, N*2, rep), bS = target(N*2, N*2, rep);
  const bump = s => quad({ ...H, t:{ value:bt } }, HEIGHT + `uniform highp sampler2D t; void main(){ vec2 g = gl_FragCoord.xy*.5; ivec2 i = ivec2(floor(g)); vec2 q = g-vec2(i); vec4 a = bs(q.x), b = bs(q.y), c = bd(q.x), d = bd(q.y); vec2 h = vec2(0), x = vec2(0), z = vec2(0); for (int j=0;j<4;j++) for (int k=0;k<4;k++) { vec2 v = texelFetch(t, (i+ivec2(k-1,j-1)) & ${N-1}, 0).rg; h += v*a[k]*b[j]; x += v*c[k]*b[j]; z += v*a[k]*d[j]; } gl_FragColor = ${s ? `vec4(x.x,z.x,x.y,z.y)*${(1/BUMP.cell).toFixed(3)}` : 'vec4(h,0.,1.)'}; }`); pass(renderer, bump(0), bH); pass(renderer, bump(1), bS);
  const kindSheet = g => { const kt = new T.DataTexture(g.kinds, g.w, g.h, T.RGBAFormat, T.UnsignedByteType); kt.minFilter = T.LinearMipmapLinearFilter; kt.magFilter = T.LinearFilter; kt.generateMipmaps = true; kt.anisotropy = 8; kt.needsUpdate = true; return { value:kt }; };
  // metres to the right of the middle of the run, for the lines the groomer leaves
  const oA = [], oB = []; { const r = (() => { let q = 77; return () => (q = q*16807 % 2147483647)/2147483647; })(); for (let q = 0; q < 11; q++) { const deep = q > 6, side = q < 9 ? -1 : 1, a = r(), b = r(), c = r(); oA.push(new T.Vector4(deep ? side*(47+(q-7&1)*5.5+c*2) : (c-.5)*26, deep ? 2.1+b : 3+b*9, 2*Math.PI/(deep ? 13+a*5 : 24+a*30), b*40)); oB.push(new T.Vector4(deep ? .20 : .035+.05*a, deep ? .19 : .17, deep ? .75 : .55+.3*b, a*9)); } }
  const lineAt = (q, s) => { const A = oA[q], B = oB[q]; return A.x+A.y*Math.sin((s+7*Math.sin(s/57+B.w))*A.z+A.w)+4*Math.sin(s/171+B.w*2.2); };
  const ac = new Float32Array(core.w*core.h*4).fill(999); { const L = land.run.line, P = []; for (let s = 0; s < land.run.length; s += 1) { const f = s/10, i = Math.min(L.length-2, f|0), t = f-i, a = L[Math.max(0,i-1)], b = L[i], c = L[i+1], e = L[Math.min(L.length-1,i+2)], q = (k) => { const A = a[k], B = b[k], C = c[k], E = e[k]; return .5*(2*B+(C-A)*t+(2*A-5*B+4*C-E)*t*t+(3*B-A-3*C+E)*t*t*t); }; P.push(q('x'), q('z')); }
    const n = P.length/2, best = new Float32Array(core.w*core.h).fill(1e9), R = 64; for (let k = 1; k < n-1; k++) { const x = P[2*k], z = P[2*k+1], tx = P[2*k+2]-P[2*k-2], tz = P[2*k+3]-P[2*k-1], l = Math.hypot(tx,tz), rx = -tz/l, rz = tx/l; for (let u = -R; u <= R; u += 1) { const gi = Math.round((x+rx*u-core.x0)/2), gj = Math.round((z+rz*u-core.z0)/2); if (gi < 0 || gj < 0 || gi >= core.w || gj >= core.h) continue; const c = gj*core.w+gi, X = gi*2+core.x0-x, Z = gj*2+core.z0-z, al = Math.abs((X*tx+Z*tz)/l); if (al < best[c]) { best[c] = al; ac[4*c] = X*rx+Z*rz; ac[4*c+1] = k+(X*tx+Z*tz)/l; } } } }
  for (let c = 0; c < core.w*core.h; c++) { const u = ac[4*c], s = ac[4*c+1]; let m = 0; if (Math.abs(u) < 200 && s > land.run.start+30 && s < 3990) for (let q = 0; q < 11; q++) { if (Math.abs(u-oA[q].x) > oA[q].y+8) continue; for (const e of [-2.5, 0, 2.5]) if (Math.abs(u-lineAt(q, s+e)) < 3.6) { m |= 1 << q; break; } } ac[4*c+2] = m; }
  // light that doesn't change while you ski: who sees the sun, how much sky. Worked out once for each height of the sun
  const bake = { core:target(core.w, core.h, { type:T.UnsignedByteType, anisotropy:4 }), ring:target(ring.w, ring.h, { type:T.UnsignedByteType, anisotropy:4 }), mid:target(mid.w, mid.h, { type:T.UnsignedByteType }), wide:target(wide.w, wide.h, { type:T.UnsignedByteType }) }, uB = { value:null }, uDir = { value:new T.Vector3() }, uFirst = { value:2 };
  const mBake = quad({ ...H, uB, uDir, uFirst }, HEIGHT + /* glsl */`uniform vec3 uB, uDir; uniform float uFirst; void main(){ vec2 p = uB.xy+(gl_FragCoord.xy-.5)*uB.z; float h = landLin(p)+uFirst*.12; vec2 ld = normalize(uDir.xz); float tn = uDir.y/length(uDir.xz), lo = 1., t = uFirst*1.2; for (int i=0;i<84;i++) { float q = h+t*tn-landLin(p+ld*t); lo = min(lo, q/(t*.012+.25)); if (lo < -1.) break; t *= 1.10; if (t > 26000. || h+t*tn > 2100.) break; }
    float sky = 0.; for (int a=0;a<8;a++) { float an = float(a)*.7854+.2, m = 0.; vec2 v = vec2(cos(an),sin(an)); for (int i=0;i<6;i++) { float r = uFirst*1.7*pow(2.3,float(i)); m = max(m, (landLin(p+v*r)-h)/r); } sky += 1./(1.+m*m); } gl_FragColor = vec4(smoothstep(-.9,.9,lo), sky*.125, 0., 1.); }`);
  // the shade of trees and houses: r = sun that gets past them, g = under the branches. 1 m samples, in the ring 2 m
  const RG = { type:T.UnsignedByteType, format:T.RGFormat, anisotropy:4 }, shade = target(core.rect[2], core.rect[3], RG), shadeRing = target(ring.rect[2]/2, ring.rect[3]/2, RG);
  const grid = (() => { const Q = D.quads, v = [], ix = [], id = (i, j) => j*(Q+3)+i; for (let j = -1; j <= Q+1; j++) for (let i = -1; i <= Q+1; i++) { const s = i < 0 || j < 0 || i > Q || j > Q; v.push(Math.min(Q, Math.max(0, i)), s ? 1 : 0, Math.min(Q, Math.max(0, j))); } for (let j = 0; j < Q+2; j++) for (let i = 0; i < Q+2; i++) { const a = id(i,j), b = id(i+1,j), c = id(i,j+1), d = id(i+1,j+1); (i+j) & 1 ? ix.push(a,c,d,a,d,b) : ix.push(a,c,b,b,c,d); } return { v:new T.BufferAttribute(new Float32Array(v), 3), ix:new T.BufferAttribute(new Uint16Array(ix), 1) }; })();
  const LV = 15, reach = Array.from({ length:16 }, (_, l) => D.leaf*2**l*(l < 5 ? D.near : D.far)), common = { ...H, ...sky.uniforms, uEye:{ value:new T.Vector3() }, uReach:{ value:reach }, uNoise:{ value:noise }, uNoiseG:slopeSheet('vec4(a.g,b.g,a.a,b.a)'), uNoiseR:slopeSheet('vec4(a.r,b.r,0.,1.)'), uTime:{ value:0 }, uWind:{ value:1 }, uWindDir:{ value:new T.Vector2(.93, .37) }, uKinds:kindSheet(core), uRect:V4(core.rect), uBakedR:{ value:bake.ring.texture }, uBumpH:{ value:bH.texture }, uBumpS:{ value:bS.texture }, uSlope, uSm, uSw, uSz, uBaked:{ value:bake.core.texture }, uBm:{ value:bake.mid.texture }, uBw:{ value:bake.wide.texture }, uAcross:{ value:(() => { const t = new T.DataTexture(ac, core.w, core.h, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })() }, uShade:{ value:shade.texture }, uOldA:{ value:oA }, uOldB:{ value:oB } };
  const ofRing = { uHc:H.uHr, uGc:H.uGr, uRect:H.uRectR, uSlope:uSlopeR, uKinds:kindSheet(ring), uBaked:{ value:bake.ring.texture }, uShade:{ value:shadeRing.texture } };
  const def = { QUADS:D.quads.toFixed(1) }, coreMat = new T.ShaderMaterial({ defines:{ ...def, CORE:1, NEAR:1 }, uniforms:{ ...T.UniformsUtils.clone(T.UniformsLib.lights), ...common }, vertexShader:VERT, fragmentShader:CORE_FRAG, lights:true, toneMapped:false }), ringMat = new T.ShaderMaterial({ defines:{ ...def, CORE:1, NEAR:1, RING:1 }, uniforms:{ ...T.UniformsUtils.clone(T.UniformsLib.lights), ...common, ...ofRing }, vertexShader:VERT, fragmentShader:CORE_FRAG, lights:true, toneMapped:false }), ringFar = new T.ShaderMaterial({ defines:{ ...def, CORE:1, RING:1 }, uniforms:{ ...common, ...ofRing }, vertexShader:VERT, fragmentShader:CORE_FRAG, toneMapped:false }), coreFar = new T.ShaderMaterial({ defines:{ ...def, CORE:1 }, uniforms:common, vertexShader:VERT, fragmentShader:CORE_FRAG, toneMapped:false }), farMat = new T.ShaderMaterial({ defines:def, uniforms:common, vertexShader:VERT, fragmentShader:FAR_FRAG, toneMapped:false });
  const MAX = 700, mats = [coreMat, ringMat, farMat, coreFar, ringFar, farMat], sets = ['coreNear','ringNear','outNear','coreFar','ringFar','outFar'].map((name, i) => { const g = new T.InstancedBufferGeometry(); g.setIndex(grid.ix); g.setAttribute('position', grid.v); const a = new T.InstancedBufferAttribute(new Float32Array(MAX*4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute('iN', a); g.instanceCount = 0; const m = new T.Mesh(g, mats[i]); m.name = name; m.frustumCulled = false; m.receiveShadow = i < 2; m.layers.set(i < 3 ? 0 : 1); m.renderOrder = -10; m.matrixAutoUpdate = false; return { m, a, n:0 }; });
  const span = new Map(), bound = (x, z, s, l) => { const k = l + ':' + x + ':' + z; let b = span.get(k); if (!b) { let lo = 1e9, hi = -1e9; const n = 8; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const y = land.smooth(Math.max(-119000, Math.min(119000, x+s*i/n)), Math.max(-119000, Math.min(119000, z+s*j/n)), T0).y; if (y < lo) lo = y; if (y > hi) hi = y; } const pad = Math.min(400, s*.18)+1; if (s > 4000) { hi += 500; lo = 0; } b = [lo-pad, hi+pad]; span.set(k, b); } return b; }, T0 = {};
  const fr = new T.Frustum(), M = new T.Matrix4(), box = new T.Box3(), eye = common.uEye.value;
  const on = (r, x, z, s) => x >= r[0] && z >= r[1] && x+s <= r[0]+r[2] && z+s <= r[1]+r[3] ? 1 : x+s <= r[0] || z+s <= r[1] || x >= r[0]+r[2] || z >= r[1]+r[3] ? 0 : .5;      // wholly on it, wholly off it, or across its edge
  function visit(x, z, l){ const s = D.leaf*2**l, b = bound(x, z, s, l), dx = Math.max(x-eye.x, 0, eye.x-x-s), dz = Math.max(z-eye.z, 0, eye.z-z-s), dy = Math.max(b[0]-eye.y, 0, eye.y-b[1]), d = Math.hypot(dx, dy, dz); const drop = d > 4000 ? (d-4000)**2/14.6e6 : 0; box.min.set(x, b[0]-drop-40*(l>7), z); box.max.set(x+s, b[1], z+s); if (!fr.intersectsBox(box)) return;
    // a tile lies wholly on one sheet, or it is divided
    const C = on(core.rect, x, z, s), Q = on(ring.rect, x, z, s), i = C === 1 ? 0 : C === 0 && Q === 1 ? 1 : Q === 0 ? 2 : -1, clean = i >= 0;
    if (l > 0 && (d < reach[l-1] || !clean)) { const h = s/2; visit(x, z, l-1); visit(x+h, z, l-1); visit(x, z+h, l-1); visit(x+h, z+h, l-1); return; }
    const far = Math.hypot(Math.max(Math.abs(x+s/2-eye.x)+s/2), Math.abs(z+s/2-eye.z)+s/2); const put = o => { if (o.n < MAX) { o.a.array.set([x, z, s, l], o.n*4); o.n++; } }; if (d < D.split) put(sets[i]); if (far > D.split-150) put(sets[i+3]); }
  return { uniforms:common, material:coreMat, sets, bake, H, shade, shadeRing,
    // the skier's worker keeps a small map of what the skis have done; from here on the snow itself bends to it
    track(t, scene){ this.tracked = true; common.uTracks = { value:t.map }; common.uTracksAt = { value:t.rect }; for (const m of [coreMat, ringMat]) { m.uniforms.uTracks = common.uTracks; m.uniforms.uTracksAt = common.uTracksAt; m.fragmentShader = swap(m.fragmentShader, '//TRACKS', '#define TRACKS\n#define TRACKBEND 1.\n'+t.glsl); m.needsUpdate = true; } t.lines = 'far';
      // t.surface: a finer piece of this ground round the people (skier/snow.js); it writes itself into //SNOW and //DENT above. It is made for one sheet, so here it gets a twin for the ring; at the border each draws only its own side
      if (!t.surface) return; const before = new Set(scene.children); t.surface(coreMat, scene); ringMat.vertexShader = coreMat.vertexShader; ringMat.uniforms.uHole = coreMat.uniforms.uHole; ringMat.needsUpdate = true;
      const fine = scene.children.find(o => !before.has(o) && o.isMesh); if (!fine) { console.error('SHADER: no fine snow round the skier'); return; } const m = fine.material, general = swap(m.vertexShader, '(p+vec2(2048.,1536.)+1.)/vec2(4098.,3074.)', '((p-uGc.xy)*uGc.z+.5)/vec2(textureSize(uKinds,0))'); m.vertexShader = general; m.defines = { ...m.defines, DISC:1 }; m.needsUpdate = true;
      const twin = new T.Mesh(fine.geometry, new T.ShaderMaterial({ defines:{ ...ringMat.defines, DISC:1 }, uniforms:ringMat.uniforms, vertexShader:general, fragmentShader:ringMat.fragmentShader, lights:true, toneMapped:false })); twin.name = 'snow'; twin.frustumCulled = false; twin.receiveShadow = true; twin.renderOrder = fine.renderOrder; twin.matrixAutoUpdate = false; scene.add(twin); this.fine = [fine, twin]; },
    relight(dir){ uDir.value.copy(dir); for (const [n, g] of [['core',core],['ring',ring],['mid',mid],['wide',wide]]) { uB.value = new T.Vector3(g.x0, g.z0, g.step); uFirst.value = g.step; pass(renderer, mBake, bake[n]); } },
    frame(cam, wide_){ cam.updateMatrixWorld(); eye.copy(cam.position); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(M); fr.planes[4].constant = 1e9; fr.planes[5].constant = 1e9; if (this.fine) { const [a, b] = this.fine, r = core.rect, x = eye.x, z = eye.z, dx = Math.min(x-r[0], r[0]+r[2]-x), dz = Math.min(z-r[1], r[1]+r[3]-z), in_ = Math.min(dx, dz); b.visible = a.visible && in_ < 40; b.geometry = a.geometry; a.layers.set(in_ > -40 ? 0 : 7); } for (const o of sets) o.n = 0; const R = D.leaf*2**(LV-1)/2; visit(-R, -R, LV-2); visit(0, -R, LV-2); visit(-R, 0, LV-2); visit(0, 0, LV-2); for (const o of sets) { o.m.geometry.instanceCount = o.n; o.a.clearUpdateRanges(); o.a.addUpdateRange(0, o.n*4); o.a.needsUpdate = true; o.m.visible = o.n > 0; } } };
}
