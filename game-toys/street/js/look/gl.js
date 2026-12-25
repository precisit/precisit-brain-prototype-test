// Small WebGL2 layer: programs with cached uniforms, buffers, render targets.
export let gl = null;

export function initGL(canvas) {
  gl = canvas.getContext('webgl2', {
    antialias: false, alpha: false, depth: false, stencil: false,
    powerPreference: 'high-performance', desynchronized: false, preserveDrawingBuffer: false,
  });
  if (!gl) throw new Error('WebGL2 is not available');
  gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  gl.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  return gl;
}

function compile(type, src, name) {
  const s = gl.createShader(type);
  gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n' + src);
  gl.compileShader(s);
  s._src = src; s._name = name;
  return s;
}

export class Program {
  constructor(name, vs, fs) {
    this.name = name;
    this.p = gl.createProgram();
    this.v = compile(gl.VERTEX_SHADER, vs, name + '.vs');
    this.f = compile(gl.FRAGMENT_SHADER, fs, name + '.fs');
    gl.attachShader(this.p, this.v); gl.attachShader(this.p, this.f);
    gl.linkProgram(this.p);
    this.u = null;
  }
  ready() {                      // checked lazily so all programs compile in parallel
    if (this.u) return;
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) {
      const log = [gl.getShaderInfoLog(this.v), gl.getShaderInfoLog(this.f), gl.getProgramInfoLog(this.p)].join('\n');
      throw new Error('Shader ' + this.name + '\n' + log);
    }
    this.u = {};
    const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS);
    let unit = 0;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(this.p, i);
      const nm = info.name.replace(/\[0\]$/, '');
      const e = { loc: gl.getUniformLocation(this.p, info.name), type: info.type, size: info.size, unit: -1 };
      if (info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_SHADOW) e.unit = unit++;
      this.u[nm] = e;
    }
  }
  use() { this.ready(); gl.useProgram(this.p); return this; }
  set(name, v) {
    const e = this.u[name]; if (!e) return this;
    const l = e.loc;
    switch (e.type) {
      case gl.FLOAT: (v.length !== undefined) ? gl.uniform1fv(l, v) : gl.uniform1f(l, v); break;
      case gl.INT: case gl.BOOL: gl.uniform1i(l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break;
      case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW:
        gl.activeTexture(gl.TEXTURE0 + e.unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, e.unit); break;
    }
    return this;
  }
  all(o) { for (const k in o) this.set(k, o[k]); return this; }
}

export function buffer(data, target = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) {
  gl.bindVertexArray(null); const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); return b;
}

// attribs: [{buf, loc, size, type, stride, offset, div, norm}]
export function vao(attribs, index) {
  const v = gl.createVertexArray(); gl.bindVertexArray(v);
  for (const a of attribs) {
    gl.bindBuffer(gl.ARRAY_BUFFER, a.buf);
    gl.enableVertexAttribArray(a.loc);
    gl.vertexAttribPointer(a.loc, a.size, a.type || gl.FLOAT, !!a.norm, a.stride || 0, a.offset || 0);
    if (a.div) gl.vertexAttribDivisor(a.loc, a.div);
  }
  if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bindVertexArray(null);
  return v;
}

export function texture(w, h, internal, format, type, o = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, o.data || null);
  const wrap = o.wrap || gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.min || o.filter || gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.filter || gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (o.compare) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  }
  if (o.aniso && gl.aniso) gl.texParameterf(gl.TEXTURE_2D, gl.aniso.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso);
  t.w = w; t.h = h;
  return t;
}

export function fbo(color, depth) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  if (color) (Array.isArray(color) ? color : [color]).forEach((c, i) =>
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0));
  if (Array.isArray(color) && color.length > 1) gl.drawBuffers(color.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  if (!color) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return f;
}

let emptyVao = null;
export function fullscreen() {           // one big triangle from gl_VertexID
  if (!emptyVao) emptyVao = gl.createVertexArray();
  gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
export const FS_VS = `out vec2 vUV; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUV=p; gl_Position=vec4(p*2.-1.,0.,1.);} `;
