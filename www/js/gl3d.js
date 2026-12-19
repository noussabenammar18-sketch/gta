// GTA: أساسيات الرسم ثلاثي الأبعاد (WebGL): ألوان، مصفوفات، وبناء الأشكال مع خامات
import { initTex, CELLS } from './tex.js';
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const frac = (x) => x - Math.floor(x);
export const SPECIAL_HEIGHT = 230; // ارتفاع مبانٍ الأماكن المهمة
export const bHeight = (b) => (b.special ? SPECIAL_HEIGHT : Math.round((150 + Math.floor(frac(b.win * 13.73) * 4) * 70) * (b.hf || 1)));

// ===== الألوان =====
export const FOG = [0.1, 0.16, 0.27];
const colCache = new Map();
export function col(hex) {
  let c = colCache.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    colCache.set(hex, c);
  }
  return c;
}
export const C_ASPHALT = col('#242830');
export const C_DASH = col('#d9b23a');
export const C_WALK = col('#565d72');
export const C_PARK = col('#286b45');
export const C_WATER = col('#10589c');
export const C_LOT = col('#3a3f4d');
export const C_WIN = col('#ffdf9a');
export const C_WINDARK = col('#141b2c');
export const C_TRUNK = col('#5a3d24');
export const C_LEAF1 = col('#1e6b3c');
export const C_LEAF2 = col('#278245');
export const C_LEAF3 = col('#32994f');
export const C_POLE = col('#2c3242');
export const C_LAMP = col('#ffe9a8');
export const C_GLASS = col('#1d2b40');
export const C_TIRE = col('#0b0e14');
export const C_HEAD = col('#fff7cc');
export const C_TAIL = col('#ef4444');
export const C_TAXI = col('#fde047');
export const C_RED = col('#ff3b3b');
export const C_BLUE = col('#3b82f6');
export const C_PANTS = col('#1c2333');
export const C_SKIN = col('#f0c39a');
export const C_GUN = col('#111827');
export const C_FLASH = col('#fef08a');
export const C_YELLOW = col('#facc15');
export const C_BULLET_P = col('#fde047');
export const C_BULLET_E = col('#f87171');
export const C_BARBG = col('#0b0f19');
export const C_BARHP = col('#ef4444');
export const C_HPGREEN = col('#22c55e');
export const C_POOL = col('#ffe08a');

// ===== حالة WebGL =====
let gl = null;
let prog = null;
let aPos = 0;
let aCol = 0;
let aUV = 0;
let uVP = null;
let uCam = null;
let uFog = null;
let vbo = null;
let T = null;
const STRIDE = 10; // pos3 + col4 + uv(tile,u,v)
const op = { b: new Float32Array(STRIDE * 40000), n: 0 };
const tr = { b: new Float32Array(STRIDE * 14000), n: 0 };
const P = new Float32Array(16);
const V = new Float32Array(16);
const VP = new Float32Array(16);
const camRight = [0, 0, 0];
const camUp = [0, 0, 0];
let curTile = -1;
let curScale = 1;

// اختيار الخامة: tile = رقم البلاطة (-1 بلا خامة)، scale = وحدات العالم لكل تكرار
export function mat(tile, scale) {
  curTile = tile;
  curScale = scale || 1;
}

function initGL(glc) {
  gl = glc;
  const vs = `attribute vec3 aPos; attribute vec4 aCol; attribute vec3 aUV; uniform mat4 uVP; uniform vec3 uCam;
varying vec4 vCol; varying float vF; varying vec3 vUV; varying float vD;
void main() {
  gl_Position = uVP * vec4(aPos, 1.0);
  vCol = aCol;
  vUV = aUV;
  float d = distance(aPos, uCam);
  vD = d;
  vF = clamp(1.0 - (d - 620.0) / 1500.0, 0.0, 1.0);
}`;
  const fs = `precision mediump float; uniform vec3 uFog; uniform sampler2D uTex;
varying vec4 vCol; varying float vF; varying vec3 vUV; varying float vD;
void main() {
  vec3 tx = vec3(1.0);
  if (vUV.x >= 0.0) {
    float cx = mod(vUV.x, ${CELLS}.0);
    float cy = floor(vUV.x / ${CELLS}.0);
    vec2 l = fract(vUV.yz) * 0.96 + 0.02;
    tx = texture2D(uTex, (vec2(cx, cy) + l) / ${CELLS}.0).rgb;
    tx = mix(tx, vec3(1.0), smoothstep(600.0, 1500.0, vD));
  }
  vec3 c = mix(uFog, vCol.rgb * tx, vF);
  gl_FragColor = vec4(c, vCol.a);
}`;
  const mk = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  prog = gl.createProgram();
  gl.attachShader(prog, mk(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  aPos = gl.getAttribLocation(prog, 'aPos');
  aCol = gl.getAttribLocation(prog, 'aCol');
  aUV = gl.getAttribLocation(prog, 'aUV');
  uVP = gl.getUniformLocation(prog, 'uVP');
  uCam = gl.getUniformLocation(prog, 'uCam');
  uFog = gl.getUniformLocation(prog, 'uFog');
  gl.useProgram(prog);
  const tex = initTex(gl);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
  vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.enableVertexAttribArray(aPos);
  gl.enableVertexAttribArray(aCol);
  gl.enableVertexAttribArray(aUV);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.CULL_FACE);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
}

// ===== مصفوفات =====
function perspective(out, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  out[0] = f / aspect; out[1] = 0; out[2] = 0; out[3] = 0;
  out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
  out[8] = 0; out[9] = 0; out[10] = (far + near) * nf; out[11] = -1;
  out[12] = 0; out[13] = 0; out[14] = 2 * far * near * nf; out[15] = 0;
}
function lookAt(out, ex, ey, ez, cx, cy, cz) {
  let zx = ex - cx, zy = ey - cy, zz = ez - cz;
  const zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;
  // x = normalize(up × z), up = (0,1,0)
  let xx = zz, xy = 0, xz = -zx;
  const xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl; xy /= xl; xz /= xl;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = -(zx * ex + zy * ey + zz * ez);
  out[15] = 1;
}
function mul(out, a, b) {
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
}

// تجهيز الكاميرا وبدء الإطار
export function beginFrame(g, glc, w, h, ex, ey, ez, cx, cy, cz, vfov, aspect) {
  if (!gl || gl !== glc) initGL(glc);
  perspective(P, vfov, aspect, 4, 7000);
  lookAt(V, ex, ey, ez, cx, cy, cz);
  mul(VP, P, V);
  g._vp = VP;
  g._pw = w;
  g._ph = h;
  camRight[0] = V[0]; camRight[1] = V[4]; camRight[2] = V[8];
  camUp[0] = V[1]; camUp[1] = V[5]; camUp[2] = V[9];
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  gl.clearColor(FOG[0], FOG[1], FOG[2], 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(prog);
  gl.uniformMatrix4fv(uVP, false, VP);
  gl.uniform3f(uCam, ex, ey, ez);
  gl.uniform3f(uFog, FOG[0], FOG[1], FOG[2]);
}

// ===== إضافة الرؤوس =====
export function putV(x, y, z, r, g, b, a, u, v) {
  const B = T.b;
  let n = T.n;
  if (n + STRIDE > B.length) {
    const nb = new Float32Array(B.length * 2);
    nb.set(B);
    T.b = nb;
  }
  T.b[n] = x; T.b[n + 1] = y; T.b[n + 2] = z;
  T.b[n + 3] = r; T.b[n + 4] = g; T.b[n + 5] = b; T.b[n + 6] = a;
  T.b[n + 7] = curTile;
  T.b[n + 8] = (u || 0) / curScale;
  T.b[n + 9] = (v || 0) / curScale;
  T.n = n + STRIDE;
}
// مستطيل مسطح أفقي (أرضية)
export function hquad(x0, z0, x1, z1, y, c, k, a) {
  const r = Math.min(1, c[0] * k), g = Math.min(1, c[1] * k), b = Math.min(1, c[2] * k);
  putV(x0, y, z0, r, g, b, a, x0, z0); putV(x0, y, z1, r, g, b, a, x0, z1); putV(x1, y, z1, r, g, b, a, x1, z1);
  putV(x0, y, z0, r, g, b, a, x0, z0); putV(x1, y, z1, r, g, b, a, x1, z1); putV(x1, y, z0, r, g, b, a, x1, z0);
}
// وجه رباعي بأي اتجاه
export function face(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, c, k, a) {
  const r = Math.min(1, c[0] * k), g = Math.min(1, c[1] * k), b = Math.min(1, c[2] * k);
  let ux = bx - ax, uz = bz - az;
  let L = Math.hypot(ux, uz);
  if (L < 0.01) { ux = dx - ax; uz = dz - az; L = Math.hypot(ux, uz) || 1; }
  ux /= L; uz /= L;
  const ua = ax * ux + az * uz, ub = bx * ux + bz * uz, uc = cx * ux + cz * uz, ud = dx * ux + dz * uz;
  putV(ax, ay, az, r, g, b, a, ua, ay); putV(bx, by, bz, r, g, b, a, ub, by); putV(cx, cy, cz, r, g, b, a, uc, cy);
  putV(ax, ay, az, r, g, b, a, ua, ay); putV(cx, cy, cz, r, g, b, a, uc, cy); putV(dx, dy, dz, r, g, b, a, ud, dy);
}
// صندوق بمحاور العالم (مبانٍ، أشجار، أعمدة)
export function aabb(x0, z0, x1, z1, y0, y1, c, k, a) {
  hquad(x0, z0, x1, z1, y1, c, k * 0.98, a); // السطح
  face(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, c, k * 0.86, a); // الواجهة (+z)
  face(x1, y0, z0, x1, y0, z1, x1, y1, z1, x1, y1, z0, c, k * 0.52, a); // شرق
  face(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, c, k * 0.72, a); // غرب
}
// إضاءة الوجه حسب اتجاهه
const shadeN = (nx, ny, nz) => 0.5 + 0.62 * Math.max(0, nx * -0.35 + ny * 0.75 + nz * 0.56);
// صندوق دوّار: f = أمام/خلف، r = يمين/يسار
export function rbox(cx, cz, ang, f0, f1, r0, r1, y0, y1, c, k, a) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const x00 = cx + f0 * ca - r0 * sa, z00 = cz + f0 * sa + r0 * ca;
  const x01 = cx + f0 * ca - r1 * sa, z01 = cz + f0 * sa + r1 * ca;
  const x10 = cx + f1 * ca - r0 * sa, z10 = cz + f1 * sa + r0 * ca;
  const x11 = cx + f1 * ca - r1 * sa, z11 = cz + f1 * sa + r1 * ca;
  face(x00, y1, z00, x01, y1, z01, x11, y1, z11, x10, y1, z10, c, k * 0.98, a); // السطح
  face(x10, y0, z10, x11, y0, z11, x11, y1, z11, x10, y1, z10, c, k * shadeN(ca, 0, sa), a);
  face(x00, y0, z00, x01, y0, z01, x01, y1, z01, x00, y1, z00, c, k * shadeN(-ca, 0, -sa), a);
  face(x01, y0, z01, x11, y0, z11, x11, y1, z11, x01, y1, z01, c, k * shadeN(-sa, 0, ca), a);
  face(x00, y0, z00, x10, y0, z10, x10, y1, z10, x00, y1, z00, c, k * shadeN(sa, 0, -ca), a);
}
// عناصر بلا خامة (شفافة أو مسطحة)
export function bill(x, y, z, hw, hh, c, k, a) {
  const r = Math.min(1, c[0] * k), g = Math.min(1, c[1] * k), b = Math.min(1, c[2] * k);
  const rx = camRight[0] * hw, ry = camRight[1] * hw, rz = camRight[2] * hw;
  const ux = camUp[0] * hh, uy = camUp[1] * hh, uz = camUp[2] * hh;
  const t0 = curTile; curTile = -1;
  putV(x - rx - ux, y - ry - uy, z - rz - uz, r, g, b, a);
  putV(x + rx - ux, y + ry - uy, z + rz - uz, r, g, b, a);
  putV(x + rx + ux, y + ry + uy, z + rz + uz, r, g, b, a);
  putV(x - rx - ux, y - ry - uy, z - rz - uz, r, g, b, a);
  putV(x + rx + ux, y + ry + uy, z + rz + uz, r, g, b, a);
  putV(x - rx + ux, y - ry + uy, z - rz + uz, r, g, b, a);
  curTile = t0;
}
// عمود ضوء شفاف (علامة المهمة)
export function beam(x, z, hw, h, c, aBot, aTop) {
  const rx = camRight[0] * hw, rz = camRight[2] * hw;
  const r = c[0], g = c[1], b = c[2];
  const t0 = curTile; curTile = -1;
  putV(x - rx, 0, z - rz, r, g, b, aBot);
  putV(x + rx, 0, z + rz, r, g, b, aBot);
  putV(x + rx, h, z + rz, r, g, b, aTop);
  putV(x - rx, 0, z - rz, r, g, b, aBot);
  putV(x + rx, h, z + rz, r, g, b, aTop);
  putV(x - rx, h, z - rz, r, g, b, aTop);
  curTile = t0;
}
// حلقة على الأرض
export function ring(x, z, r0, r1, y, c, a, seg) {
  const r = c[0], g = c[1], b = c[2];
  const t0 = curTile; curTile = -1;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    putV(x + c0 * r0, y, z + s0 * r0, r, g, b, a, x + c0 * r1, z + s0 * r1);
    putV(x + c0 * r1, y, z + s0 * r1, r, g, b, a, x + c0 * r1, z + s0 * r1);
    putV(x + c1 * r1, y, z + s1 * r1, r, g, b, a, x + c1 * r1, z + s1 * r1);
    putV(x + c0 * r0, y, z + s0 * r0, r, g, b, a, x + c0 * r0, z + s0 * r0);
    putV(x + c1 * r1, y, z + s1 * r1, r, g, b, a, x + c1 * r1, z + s1 * r1);
    putV(x + c1 * r0, y, z + s1 * r0, r, g, b, a, x + c1 * r0, z + s1 * r0);
  }
  curTile = t0;
}

// ===== الطبقات =====
export function useOpaque() {
  T = op;
  op.n = 0;
}
export function useTransparent() {
  T = tr;
  tr.n = 0;
}
function drawPass(arr) {
  if (!arr.n) return;
  gl.bufferData(gl.ARRAY_BUFFER, arr.b.subarray(0, arr.n), gl.DYNAMIC_DRAW);
  const sb = STRIDE * 4;
  gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, sb, 0);
  gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, sb, 12);
  gl.vertexAttribPointer(aUV, 3, gl.FLOAT, false, sb, 28);
  gl.drawArrays(gl.TRIANGLES, 0, arr.n / STRIDE);
}
export function drawOpaque() {
  drawPass(op);
}
export function drawTransparent() {
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  drawPass(tr);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
}

// تحويل نقطة في العالم إلى إحداثيات الشاشة (للنصوص فوق اللعبة)
export function projectPoint(g, x, y, z) {
  const m = g._vp;
  if (!m) return { vis: false, x: 0, y: 0 };
  const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (cw <= 0.01) return { vis: false, x: 0, y: 0 };
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const nx = cx / cw;
  const ny = cy / cw;
  return { vis: true, x: (nx * 0.5 + 0.5) * g._pw, y: (1 - (ny * 0.5 + 0.5)) * g._ph };
}
