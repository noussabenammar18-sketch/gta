// GTA: خامات إجرائية — أطلس واحد (4×4) يُرسم على canvas وقت التشغيل ثم يُرفع إلى WebGL
export const ATLAS = 1024;
export const CELLS = 4;
export const TILE = ATLAS / CELLS;
export const T_PLAIN = 0, T_ASPHALT = 1, T_WALK = 2, T_GRASS = 3, T_WATER = 4;
export const T_WALL = 5, T_BRICK = 6, T_ROOF = 7, T_LOT = 8, T_LEAF = 9;

const TAU = Math.PI * 2;
const fract = (x) => x - Math.floor(x);
function hash(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 144665);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// ضجيج شبكي ناعم يتكرر داخل البلاطة (بلا حدود ظاهرة)
function vnoise(u, v, period, seed) {
  const x = u * period, y = v * period;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const w = (i) => ((i % period) + period) % period;
  const a = hash(w(ix), w(iy), seed), b = hash(w(ix + 1), w(iy), seed);
  const c = hash(w(ix), w(iy + 1), seed), d = hash(w(ix + 1), w(iy + 1), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

// دالة كل بلاطة: (u, v, px, py) → [r, g, b] بقيم 0..1 (تُضرب بلون الجسم الأساسي)
const TILES = {
  [T_PLAIN]: () => [1, 1, 1],
  [T_ASPHALT]: (u, v, x, y) => {
    const n = 0.55 * vnoise(u, v, 24, 41) + 0.45 * vnoise(u, v, 96, 42);
    const b = 0.84 + 0.2 * n + 0.1 * (hash(x, y, 43) - 0.5);
    return [b * 0.97, b * 0.98, b * 1.03];
  },
  [T_WALK]: (u, v) => {
    const su = u * 2, sv = v * 2;
    const joint = fract(su) < 0.035 || fract(sv) < 0.035;
    const tone = 0.9 + 0.14 * hash(Math.floor(su), Math.floor(sv), 31);
    const b = tone * (0.94 + 0.12 * vnoise(u, v, 64, 32)) * (joint ? 0.68 : 1);
    return [b, b, b * 1.02];
  },
  [T_GRASS]: (u, v) => {
    const n = 0.6 * vnoise(u, v, 16, 51) + 0.4 * vnoise(u, v, 64, 52);
    const b = 0.78 + 0.34 * n;
    return [b * 0.88, b * 1.08, b * 0.82];
  },
  [T_WATER]: (u, v) => {
    const wv = Math.sin((v * 6 + 0.12 * Math.sin(u * TAU * 2)) * TAU);
    const b = 0.9 + 0.09 * wv + 0.08 * (vnoise(u, v, 12, 61) - 0.5);
    return [b * 0.8, b * 0.96, b * 1.12];
  },
  [T_WALL]: (u, v) => {
    const s = 0.6 * vnoise(u, v, 4, 9) + 0.4 * vnoise(u, v, 16, 10);
    let b = 0.88 + 0.14 * s;
    if (fract(v * 2) < 0.03 || fract(u) < 0.018) b *= 0.72;
    return [b, b * 0.98, b * 0.94];
  },
  [T_BRICK]: (u, v) => {
    const rows = 8, cols = 4;
    const ry = v * rows, row = Math.floor(ry), fy = ry - row;
    const rx = u * cols + (row % 2) * 0.5, col = Math.floor(rx), fx = rx - col;
    const mortar = fy < 0.09 || fx < 0.045;
    const tone = 0.86 + 0.16 * hash(((col % cols) + cols) % cols, row % rows, 21);
    const b = mortar ? 0.68 : tone * (0.94 + 0.1 * vnoise(u, v, 48, 22));
    return [b, b * 0.97, b * 0.95];
  },
  [T_ROOF]: (u, v) => {
    const n = 0.6 * vnoise(u, v, 10, 71) + 0.4 * vnoise(u, v, 48, 72);
    const b = 0.8 + 0.26 * n;
    return [b, b * 0.99, b * 0.97];
  },
  [T_LOT]: (u, v) => {
    const n = 0.5 * vnoise(u, v, 20, 81) + 0.5 * vnoise(u, v, 80, 82);
    const b = 0.88 + 0.16 * n;
    return [b * 0.98, b, b * 1.02];
  },
  [T_LEAF]: (u, v) => {
    const n = 0.55 * vnoise(u, v, 14, 91) + 0.45 * vnoise(u, v, 56, 92);
    const b = 0.76 + 0.38 * n;
    return [b * 0.84, b * 1.06, b * 0.8];
  },
};

// إنشاء الأطلس على canvas
export function makeAtlas() {
  const cv = document.createElement('canvas');
  cv.width = ATLAS;
  cv.height = ATLAS;
  const ctx = cv.getContext('2d');
  for (let id = 0; id < CELLS * CELLS; id++) {
    const fn = TILES[id] || TILES[T_PLAIN];
    const x0 = (id % CELLS) * TILE, y0 = Math.floor(id / CELLS) * TILE;
    const img = ctx.createImageData(TILE, TILE);
    const d = img.data;
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const c = fn(x / TILE, y / TILE, x, y);
        const i = (y * TILE + x) * 4;
        d[i] = Math.max(0, Math.min(255, c[0] * 255));
        d[i + 1] = Math.max(0, Math.min(255, c[1] * 255));
        d[i + 2] = Math.max(0, Math.min(255, c[2] * 255));
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, x0, y0);
  }
  return cv;
}

// رفع الأطلس إلى WebGL
export function initTex(gl) {
  const cv = makeAtlas();
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}
