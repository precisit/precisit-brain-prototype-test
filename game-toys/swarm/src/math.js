// Vector / matrix / easing / noise helpers. Matrices are column-major Float32Array(16).
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, tau, dt) => b + (a - b) * Math.exp(-dt / tau);      // frame-rate independent approach
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const hypot2 = (x, y) => Math.sqrt(x * x + y * y);

export class Spring {                    // damped spring, semi-implicit with substeps
  constructor(freq = 6, zeta = 0.5) { this.x = 0; this.v = 0; this.to = 0; this.f = freq; this.z = zeta; }
  kick(v) { this.v += v; }
  step(dt) {
    const w = this.f * TAU, n = Math.max(1, Math.ceil(dt * this.f * 14)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (-w * w * (this.x - this.to) - 2 * this.z * w * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
}

export const m4 = {
  ident: () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]),
  mul(o, a, b) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c*4], b1 = b[c*4+1], b2 = b[c*4+2], b3 = b[c*4+3];
      TMP[c*4]   = a[0]*b0 + a[4]*b1 + a[8]*b2 + a[12]*b3;
      TMP[c*4+1] = a[1]*b0 + a[5]*b1 + a[9]*b2 + a[13]*b3;
      TMP[c*4+2] = a[2]*b0 + a[6]*b1 + a[10]*b2 + a[14]*b3;
      TMP[c*4+3] = a[3]*b0 + a[7]*b1 + a[11]*b2 + a[15]*b3;
    }
    o.set(TMP); return o;
  },
  persp(o, fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2); o.fill(0);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o;
  },
  ortho(o, l, r, b, t, n, f) {
    o.fill(0); o[0] = 2/(r-l); o[5] = 2/(t-b); o[10] = -2/(f-n);
    o[12] = -(r+l)/(r-l); o[13] = -(t+b)/(t-b); o[14] = -(f+n)/(f-n); o[15] = 1; return o;
  },
  look(o, e, c, up) {
    let zx = e[0]-c[0], zy = e[1]-c[1], zz = e[2]-c[2]; let l = 1/Math.hypot(zx,zy,zz); zx*=l; zy*=l; zz*=l;
    let xx = up[1]*zz-up[2]*zy, xy = up[2]*zx-up[0]*zz, xz = up[0]*zy-up[1]*zx; l = 1/Math.hypot(xx,xy,xz); xx*=l; xy*=l; xz*=l;
    const yx = zy*xz-zz*xy, yy = zz*xx-zx*xz, yz = zx*xy-zy*xx;
    o[0]=xx; o[1]=yx; o[2]=zx; o[3]=0; o[4]=xy; o[5]=yy; o[6]=zy; o[7]=0; o[8]=xz; o[9]=yz; o[10]=zz; o[11]=0;
    o[12]=-(xx*e[0]+xy*e[1]+xz*e[2]); o[13]=-(yx*e[0]+yy*e[1]+yz*e[2]); o[14]=-(zx*e[0]+zy*e[1]+zz*e[2]); o[15]=1; return o;
  },
  inv(o, m) {
    const a00=m[0],a01=m[1],a02=m[2],a03=m[3],a10=m[4],a11=m[5],a12=m[6],a13=m[7],a20=m[8],a21=m[9],a22=m[10],a23=m[11],a30=m[12],a31=m[13],a32=m[14],a33=m[15];
    const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12;
    const b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
    const d=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
    o[0]=(a11*b11-a12*b10+a13*b09)*d; o[1]=(a02*b10-a01*b11-a03*b09)*d; o[2]=(a31*b05-a32*b04+a33*b03)*d; o[3]=(a22*b04-a21*b05-a23*b03)*d;
    o[4]=(a12*b08-a10*b11-a13*b07)*d; o[5]=(a00*b11-a02*b08+a03*b07)*d; o[6]=(a32*b02-a30*b05-a33*b01)*d; o[7]=(a20*b05-a22*b02+a23*b01)*d;
    o[8]=(a10*b10-a11*b08+a13*b06)*d; o[9]=(a01*b08-a00*b10-a03*b06)*d; o[10]=(a30*b04-a31*b02+a33*b00)*d; o[11]=(a21*b02-a20*b04-a23*b00)*d;
    o[12]=(a11*b07-a10*b09-a12*b06)*d; o[13]=(a00*b09-a01*b07+a02*b06)*d; o[14]=(a31*b01-a30*b03-a32*b00)*d; o[15]=(a20*b03-a21*b01+a22*b00)*d;
    return o;
  },
};
const TMP = new Float32Array(16);

// value noise, 1D and 2D, for shake and wandering fields
const P = new Float32Array(1024); { let s = 12345; for (let i = 0; i < 1024; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; P[i] = (s / 0x7fffffff) * 2 - 1; } }
export function noise1(x, k = 0) { const i = Math.floor(x), f = x - i, u = f*f*(3-2*f); return lerp(P[(i + k*57) & 1023], P[(i + 1 + k*57) & 1023], u); }
export function noise2(x, y, k = 0) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx*fx*(3-2*fx), v = fy*fy*(3-2*fy);
  const h = (a, b) => P[(a * 73 + b * 151 + k * 57) & 1023];
  return lerp(lerp(h(i,j), h(i+1,j), u), lerp(h(i,j+1), h(i+1,j+1), u), v);
}
export function seeded(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
