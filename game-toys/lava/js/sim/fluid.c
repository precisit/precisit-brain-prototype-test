// The liquid itself, water and lava alike: shallow water with real momentum, on a net of half a metre. Compiled once with tools/build-fluid.sh to fluid.wasm.js; nothing has to be installed to play.
// Four spots at a time (SIMD). Only + - * / of single numbers, which every processor rounds alike: the same input gives the same run everywhere.
// After Stelling and Duinmeijer (2003): liquid stands in the spots, speed on the borders between them, and momentum is carried by the same flow that carries the mass. So bores, surges and wakes run at the right speed.
#include <wasm_simd128.h>
#ifndef W
#define W 512
#define D 832
#endif
#define T 16
#define NN (W*D)
// Arrays of one liquid from address B on, in this order (the same list stands in fluid.js)
#define STEP (NN*4+1152)  // the arrays don't lie exactly a round number apart, or they would push each other out of the fast memory of the processor
#define A(k,t) ((t*)(B+(k)*STEP))
#define M A(0,int)        // liquid, grains
#define K A(1,int)        // skin, grains
#define E A(2,int)        // warmth, grains x 0..1000
#define GR A(3,int)       // ground, grains
#define TOP A(4,int)      // surface, grains
#define U A(5,float)      // speed over the border to the east, m/s
#define V A(6,float)      // speed over the border to the south
#define U2 A(7,float)
#define V2 A(8,float)
#define QX A(9,float)     // what crosses it in this step, grains
#define QZ A(10,float)
#define NU A(11,float)    // friction
#define GO A(12,float)    // what is left of the push when the stiffness has taken its part
#define R A(13,float)
#define HOLE A(14,int)
#define BORN A(15,int)
#define H ((int*)65536)   // the earth's columns, two for each spot in both directions
#define LIST ((int*)1024)
#define MOST ((int*)16384)
typedef v128_t v; typedef float f;
#define F(x) wasm_f32x4_splat(x)
#define L(p) wasm_v128_load(p)
#define ST(p,x) wasm_v128_store(p,x)
#define add wasm_f32x4_add
#define sub wasm_f32x4_sub
#define mul wasm_f32x4_mul
#define dvd wasm_f32x4_div
#define mx wasm_f32x4_pmax
#define mn wasm_f32x4_pmin
#define gt wasm_f32x4_gt
#define lt wasm_f32x4_lt
#define ab wasm_f32x4_abs
#define or wasm_v128_or
#define and wasm_v128_and
#define any wasm_v128_any_true
#define sel(m,a,b) wasm_v128_bitselect(a,b,m)
#define fl wasm_f32x4_convert_i32x4
#define ia wasm_i32x4_add
#define is wasm_i32x4_sub
#define EXP(n) __attribute__((export_name(n)))
#define INL static inline __attribute__((always_inline))
#define TILES for (int k = 0; k < n; k++) { const int t = LIST[k], x0 = (t % (W/T))*T, z0 = (t/(W/T))*T; for (int z = z0; z < z0+T; z++) for (int x = 0; x < T; x += 4) { const int i = z*W+x0+x;
#define END } }
static const f Q = 1.f/4096.f;

// 1. The ground and the surface. over: address of another liquid that lies on the ground (water runs on top of lava), or 0
EXP("level") void level(char *B, int n, int hill, char *over) {
  for (int k = 0; k < n; k++) { const int t = LIST[k], x0 = (t % (W/T))*T, z0 = (t/(W/T))*T;
    for (int z = z0; z < z0+T; z++) { const int i = z*W+x0;
      if (z < hill) { const int *h = H + z*2*(W*2) + x0*2, *g = h + W*2; for (int x = 0; x < T; x += 4) { v s = ia(L(h+x*2),L(g+x*2)), u = ia(L(h+x*2+4),L(g+x*2+4)); ST(GR+i+x, wasm_i32x4_shr(ia(wasm_i32x4_shuffle(s,u,0,2,4,6), wasm_i32x4_shuffle(s,u,1,3,5,7)),2)); } }
      else if (over) for (int x = 0; x < T; x += 4) ST(GR+i+x, L((int*)(over+3*STEP)+i+x));
      if (over) for (int x = 0; x < T; x += 4) ST(GR+i+x, ia(L(GR+i+x), ia(L((int*)over+i+x), L((int*)(over+STEP)+i+x))));
      if (x0 == 0) GR[i] = GR[i+1] = 1<<22; if (x0 == W-T) GR[i+T-1] = GR[i+T-2] = 1<<22; if (z < 2 || z > D-3) for (int x = 0; x < T; x++) GR[i+x] = 1<<22;
      for (int x = 0; x < T; x += 4) ST(TOP+i+x, ia(L(GR+i+x), ia(L(M+i+x), L(K+i+x)))); } } }

// 2. New speeds over one kind of border. S = the step across the border, C = the step along it
INL void speeds(char *B, int n, const int S, const int C, const f *u, const f *qa, const f *qb, f *o, f dt, f dx, f side, f fast, f bed, const int lava, f nu, f holds, f sleeps) {
  const v g = F(9.81f*dt/dx), q = F(Q), zero = F(0.f), half = F(.5f), vdt = F(dt), cap = F(fast), ncap = F(-fast), vb = F(bed*dt);
  TILES if (z < 1 || z > D-3) { ST(o+i,zero); continue; }
    const v m0i = L(M+i), m1i = L(M+i+S); if (!any(or(m0i,m1i))) { ST(o+i,zero); continue; }
    const v m0 = mul(fl(m0i),q), m1 = mul(fl(m1i),q), g0 = mul(fl(L(GR+i)),q), g1 = mul(fl(L(GR+i+S)),q), bf = mx(g0,g1), s0 = lava ? mul(fl(L(TOP+i)),q) : add(g0,m0), s1 = lava ? mul(fl(L(TOP+i+S)),q) : add(g1,m1);
    const v de = sub(mx(s1,bf), mx(s0,bf)), right = lt(de,zero), hf = mx(zero, sub(sel(right, add(g0,m0), add(g1,m1)), bf)), u0 = L(u+i); // hf: depth over the border, from the side where it stands higher
    // momentum that the flow carries in from the neighbours
    const v qi = L(qa+i), qR = mul(half,add(qi,L(qa+i+S))), qL = mul(half,add(L(qa+i-S),qi)), qD = mul(half,add(L(qb+i),L(qb+i+S))), qU = mul(half,add(L(qb+i-C),L(qb+i-C+S)));
    const v uR = L(u+i+S), uL = L(u+i-S), uD = L(u+i+C), uU = L(u+i-C), hb = dvd(F(Q), mx(mul(half,add(m0,m1)),F(.05f))), c = F(.4f);
    v ad = mul(mn(mul(mx(sub(zero,qR),zero),hb),c), sub(uR,u0)); ad = add(ad, mul(mn(mul(mx(qL,zero),hb),c), sub(uL,u0))); ad = add(ad, mul(mn(mul(mx(sub(zero,qD),zero),hb),c), sub(uD,u0))); ad = add(ad, mul(mn(mul(mx(qU,zero),hb),c), sub(uU,u0)));
    // neighbours draw each other along: hardly when thin, more when thick
    const v up = lava ? sel(right, L(NU+i), L(NU+i+S)) : F(nu), lap = sub(add(add(uR,uL),add(uD,uU)), mul(F(4.f),u0)), vs = lava ? mn(mul(up,F(side)),F(.2f)) : F(side); ad = add(ad, mul(vs,lap));
    v push = mul(g,de), still = zero;
    if (lava) { const v go = sel(right, L(GO+i), L(GO+i+S)); push = mul(push,go); still = lt(go,F(.001f));
      // at an edge the skin holds back; over a crest, and through thick skin, it goes only where it has been opened
      const v dry = and(wasm_f32x4_eq(sel(right,m1,m0),zero), gt(hf,zero));
      if (any(dry)) { const v kk = mul(fl(sel(right,L(K+i),L(K+i+S))),q), open = wasm_i32x4_gt(sel(right,L(HOLE+i),L(HOLE+i+S)), wasm_i32x4_splat(0)), gd = sel(right,g1,g0);
        const v fa = mul(fl(sel(right,L(GR+i+3*S),L(GR+i-2*S))),q), ba = mul(fl(sel(right,L(GR+i-4*S),L(GR+i+5*S))),q), crest = and(lt(fa,sub(gd,F(.12f))), lt(ba,sub(gd,F(.5f))));
        const v shut = wasm_v128_andnot(or(gt(kk,F(sleeps)),crest), open), left = sel(shut, zero, mx(zero, sub(ab(de), sel(open,zero,mul(kk,F(holds)))))), pd = mul(mul(g,sel(right,sub(zero,left),left)),go);
        push = sel(dry,pd,push); const v un = add(u0,ad), into = sel(right,un,sub(zero,un)), stop = and(and(dry,wasm_f32x4_eq(left,zero)),gt(into,zero)); ad = sel(stop,sub(zero,u0),ad); } }
    const v hs = mx(hf,F(.03f)); v un = sub(add(u0,ad),push); un = dvd(un, add(F(1.f), add(mul(vdt,dvd(up,mul(hs,hs))), mul(vb,dvd(ab(un),hs))))); un = mx(mn(un,cap),ncap);
    if (lava) un = sel(and(still,lt(ab(un),F(.02f))),zero,un);
    ST(o+i, sel(gt(hf,F(.004f)),un,zero)); END }
EXP("speedLava") void speedLava(char *B, int n, f dt, f dx, f side, f fast, f bed, f holds, f sleeps) { speeds(B,n,1,W,U,QX,QZ,U2,dt,dx,side,fast,bed,1,0,holds,sleeps); speeds(B,n,W,1,V,QZ,QX,V2,dt,dx,side,fast,bed,1,0,holds,sleeps); TILES ST(U+i,L(U2+i)); ST(V+i,L(V2+i)); END }
EXP("speedWater") void speedWater(char *B, int n, f dt, f dx, f side, f fast, f bed, f nu) { speeds(B,n,1,W,U,QX,QZ,U2,dt,dx,side,fast,bed,0,nu,0,0); speeds(B,n,W,1,V,QZ,QX,V2,dt,dx,side,fast,bed,0,nu,0,0); TILES ST(U+i,L(U2+i)); ST(V+i,L(V2+i)); END }

// 3. The grains are handed over, never more than there are. Gives the number of spots that have become wet (their list is in BORN); MOST = the most that crossed one border, for each tile
INL void cross(char *B, int n, const int S, const f *u, f *qa, f kk) { const v q = F(Q), zero = F(0.f), kv = F(kk);
  TILES const v uu = L(u+i); if (z > D-3 || !any(uu)) { ST(qa+i,zero); continue; } const v g0 = mul(fl(L(GR+i)),q), g1 = mul(fl(L(GR+i+S)),q), bf = mx(g0,g1), hf = mx(zero, sub(sel(gt(uu,zero), add(g0,mul(fl(L(M+i)),q)), add(g1,mul(fl(L(M+i+S)),q))), bf)); ST(qa+i, mul(mul(uu,hf),kv)); END }
#define HEAT(nn,th) wasm_i32x4_trunc_sat_f32x4(mul(fl(nn),th))
INL int hand(char *B, int n, f dt, f dx, const int warm) { const v zero = F(0.f), z0i = wasm_i32x4_splat(0); cross(B,n,1,U,QX,dt/dx*4096.f); cross(B,n,W,V,QZ,dt/dx*4096.f); int *nx = (int*)U2, *nz = (int*)V2, born = 0;
  TILES if (z < 1) continue; const v o = add(add(mx(L(QX+i),zero), mx(sub(zero,L(QX+i-1)),zero)), add(mx(L(QZ+i),zero), mx(sub(zero,L(QZ+i-W)),zero))); ST(R+i, mn(F(1.f), dvd(mul(fl(L(M+i)),F(.995f)), mx(o,F(1.f))))); END
  TILES if (z > D-3) { ST(nx+i,zero); ST(nz+i,zero); continue; } v a = L(QX+i), b = L(QZ+i); a = mul(a, sel(gt(a,zero),L(R+i),L(R+i+1))); b = mul(b, sel(gt(b,zero),L(R+i),L(R+i+W))); ST(QX+i,a); ST(QZ+i,b); ST(nx+i,wasm_i32x4_trunc_sat_f32x4(a)); ST(nz+i,wasm_i32x4_trunc_sat_f32x4(b)); END
  if (warm) { TILES ST(R+i, dvd(fl(L(E+i)), mx(fl(L(M+i)),F(1.f)))); END }
  for (int k = 0; k < n; k++) { const int t = LIST[k], x0 = (t % (W/T))*T, z0 = (t/(W/T))*T; v big = z0i; for (int z = z0; z < z0+T; z++) { if (z < 1 || z > D-2) continue; for (int x = 0; x < T; x += 4) { const int i = z*W+x0+x; const v a = L(nx+i), b = L(nx+i-1), c = L(nz+i), d = L(nz+i-W); if (!any(or(or(a,b),or(c,d)))) continue;
        const v m = L(M+i), m2 = ia(is(m,a), is(b,is(c,d))), wet = wasm_i32x4_gt(m2,z0i);
        if (warm) { const v th = L(R+i), w1 = HEAT(a, sel(wasm_i32x4_gt(a,z0i),th,L(R+i+1))), w2 = HEAT(b, sel(wasm_i32x4_gt(b,z0i),L(R+i-1),th)), w3 = HEAT(c, sel(wasm_i32x4_gt(c,z0i),th,L(R+i+W))), w4 = HEAT(d, sel(wasm_i32x4_gt(d,z0i),L(R+i-W),th)); ST(E+i, and(wasm_i32x4_max(z0i, ia(is(L(E+i),w1), is(w2,is(w3,w4)))), wet)); }
        int bits = wasm_i32x4_bitmask(and(wasm_i32x4_eq(m,z0i),wet)); while (bits) { const int l = __builtin_ctz(bits); bits &= bits-1; BORN[born++] = i+l; }
        ST(M+i,m2); big = wasm_i32x4_max(big, wasm_i32x4_max(wasm_i32x4_abs(a), wasm_i32x4_abs(c))); } }
    int most = wasm_i32x4_extract_lane(big,0), e = wasm_i32x4_extract_lane(big,1); if (e > most) most = e; e = wasm_i32x4_extract_lane(big,2); if (e > most) most = e; e = wasm_i32x4_extract_lane(big,3); if (e > most) most = e; MOST[k] = most; }
  return born; }
EXP("moveLava") int moveLava(char *B, int n, f dt, f dx) { return hand(B,n,dt,dx,1); }
EXP("moveWater") int moveWater(char *B, int n, f dt, f dx) { return hand(B,n,dt,dx,0); }

// 4. Water soaks away, and what is thinner than a film is gone. Gives how much; MOST = is there any left in the tile
EXP("soak") int soak(char *B, int n, int each, int film) { int gone = 0; const v e = wasm_i32x4_splat(each), th = wasm_i32x4_splat(film), z0i = wasm_i32x4_splat(0);
  for (int k = 0; k < n; k++) { const int t = LIST[k], x0 = (t % (W/T))*T, z0 = (t/(W/T))*T; v sum = z0i, left = z0i; for (int z = z0; z < z0+T; z++) for (int x = 0; x < T; x += 4) { const int i = z*W+x0+x; const v m = L(M+i); if (!any(m)) continue; v r = is(m,e); r = and(r, wasm_i32x4_gt(r,th)); ST(M+i,r); sum = ia(sum,is(m,r)); left = or(left,r); }
    gone += wasm_i32x4_extract_lane(sum,0)+wasm_i32x4_extract_lane(sum,1)+wasm_i32x4_extract_lane(sum,2)+wasm_i32x4_extract_lane(sum,3); MOST[k] = any(left); } return gone; }
