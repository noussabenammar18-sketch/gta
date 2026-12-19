// مدينة GTA: توليد العالم ورسمه (شوارع، مبانٍ، أحياء، حدائق، ماء، أشجار)
export const BLOCK = 720;
export const ROAD = 160;
export const HALF = ROAD / 2;
export const GRID = 8;
export const WORLD = BLOCK * GRID; // 5760

const TAU = Math.PI * 2;
const clampI = (v, a, b) => (v < a ? a : v > b ? b : v);

// نقاط مهمة على التقاطعات (أماكن يمكن الوصول إليها بالسيارة)
export const POI = {
  garage: { x: 4320, y: 3600, label: 'الكراج', cell: [6, 5], color: '#22d3ee' },
  bank: { x: 2880, y: 2880, label: 'البنك', cell: [4, 4], color: '#facc15' },
  gun: { x: 720, y: 3600, label: 'متجر الأسلحة', cell: [1, 5], color: '#4ade80' },
  hospital: { x: 1440, y: 720, label: 'المستشفى', cell: [2, 1], color: '#f87171' },
  hideout: { x: 5040, y: 720, label: 'المخبأ', cell: [7, 1], color: '#c084fc' },
  mall: { x: 1440, y: 4320, label: 'المول', cell: [2, 6], color: '#f472b6' },
  port: { x: 5040, y: 5040, label: 'الميناء', cell: [7, 7], color: '#38bdf8' },
  arena: { x: 3600, y: 1440, label: 'الاستاد', cell: [5, 2], color: '#fb923c' },
};

// خريطة الأحياء: كل حرف بلوك (الصف = y، الحرف = x)
const ZONES = [
  'RRRDDOOO',
  'RRRDOOOO',
  'RRDDDOOO',
  'RDDDDDOO',
  'DDDDDDII',
  'IIDDDIII',
  'IIRIIIPP',
  'IIRIIIPP',
];

// خصائص كل حي: الاسم، ارتفاع المباني (معامل)، الألوان، نسب أنواع البلوك
const ZONE_INFO = {
  D: { name: 'وسط المدينة', hf: [1.05, 1.75], pal: ['#3a3f55', '#2f3d55', '#443d5e', '#33474f', '#4a3b48', '#3b3f5c'], city: 0.9, park: 0.04, water: 0, lot: 0.06 },
  R: { name: 'الضواحي', hf: [0.6, 0.9], pal: ['#4d4134', '#3b4a3f', '#523a3c', '#5a4a3e', '#44403c', '#3f4a55'], city: 0.55, park: 0.28, water: 0, lot: 0.17 },
  O: { name: 'الحي القديم', hf: [0.5, 0.78], pal: ['#5a4038', '#6b4a3a', '#704b32', '#523a3c', '#5d4a3a', '#7a5540', '#4b3a2e'], city: 0.84, park: 0.1, water: 0.06, lot: 0 },
  I: { name: 'المنطقة الصناعية', hf: [0.45, 0.62], pal: ['#4b5563', '#57534e', '#646b78', '#705a44', '#52525b', '#5b6470'], city: 0.34, park: 0.08, water: 0, lot: 0.58 },
  P: { name: 'الميناء', hf: [0.45, 0.6], pal: ['#475569', '#3f4a5a', '#5b6472', '#4a5568', '#5f6b7a'], city: 0.14, park: 0.04, water: 0.5, lot: 0.32 },
};

// اسم الحي عند نقطة في العالم
export function districtAt(x, y) {
  const i = clampI(Math.floor((x - HALF) / BLOCK), 0, GRID - 1);
  const j = clampI(Math.floor((y - HALF) / BLOCK), 0, ZONES.length - 1);
  const zi = ZONE_INFO[(ZONES[j] || '')[i]] || ZONE_INFO.R;
  return zi.name;
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCity() {
  const rnd = mulberry32(20261218);
  const special = new Map();
  for (const k in POI) special.set(POI[k].cell[0] + ',' + POI[k].cell[1], POI[k]);
  const buildings = [];
  const trees = [];
  const blocks = [];

  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const x = i * BLOCK + HALF;
      const y = j * BLOCK + HALF;
      const w = BLOCK - ROAD;
      const h = BLOCK - ROAD;
      const poi = special.get(i + ',' + j);
      const zc = (ZONES[j] || '')[i] || 'R';
      const zi = ZONE_INFO[zc] || ZONE_INFO.R;
      let type = 'city';
      if (!poi) {
        const r = rnd();
        if (r < zi.city) type = 'city';
        else if (r < zi.city + zi.park) type = 'park';
        else if (r < zi.city + zi.park + zi.water) type = 'water';
        else type = 'lot';
      }
      blocks.push({ i, j, x, y, w, h, type, zone: zc, district: zi.name, label: poi ? poi.label : null });

      if (poi) {
        buildings.push({ x: x + 26, y: y + 26, w: w - 52, h: h - 52, color: '#262c40', win: rnd(), label: poi.label, special: true, sign: poi.color });
      } else if (type === 'city') {
        let cols = rnd() < 0.6 ? 2 : 1;
        let rows = rnd() < 0.6 ? 2 : 1;
        if (zc === 'I') { cols = 1; rows = 1; }
        else if (zc === 'O') { cols = 2; rows = 2; }
        else if (zc === 'P') { cols = 2; rows = 1; }
        const gw = (w - 52) / cols;
        const gh = (h - 52) / rows;
        for (let a = 0; a < cols; a++) {
          for (let b = 0; b < rows; b++) {
            const bx = x + 26 + a * gw + 6;
            const by = y + 26 + b * gh + 6;
            const bw = gw - 12;
            const bh = gh - 12;
            if (bw > 40 && bh > 40) {
              const hf = zi.hf[0] + rnd() * (zi.hf[1] - zi.hf[0]);
              buildings.push({ x: bx, y: by, w: bw, h: bh, color: zi.pal[Math.floor(rnd() * zi.pal.length)], win: rnd(), hf });
            }
          }
        }
      } else if (type === 'park') {
        const n = zi === ZONE_INFO.R ? 11 : 8;
        for (let k = 0; k < n; k++) {
          trees.push({ x: x + 40 + rnd() * (w - 80), y: y + 40 + rnd() * (h - 80), r: 20 + rnd() * 14 });
        }
      } else if (type === 'lot') {
        for (let k = 0; k < 3; k++) trees.push({ x: x + 28, y: y + 70 + k * 190, r: 17 });
      }
    }
  }

  const solids = buildings.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }));
  for (const bl of blocks) {
    if (bl.type === 'water') solids.push({ x: bl.x + 6, y: bl.y + 6, w: bl.w - 12, h: bl.h - 12, water: true });
  }
  return { buildings, trees, blocks, solids };
}

// تقاطع دائرة مع مستطيل: يرجع اتجاه الدفع والعمق أو null
export function circleRect(cx, cy, r, rect) {
  const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  let dx = cx - nx;
  let dy = cy - ny;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  if (d2 < 0.0001) {
    const l = cx - rect.x;
    const rt = rect.x + rect.w - cx;
    const tp = cy - rect.y;
    const bt = rect.y + rect.h - cy;
    const m = Math.min(l, rt, tp, bt);
    if (m === l) return { nx: -1, ny: 0, depth: r + l };
    if (m === rt) return { nx: 1, ny: 0, depth: r + rt };
    if (m === tp) return { nx: 0, ny: -1, depth: r + tp };
    return { nx: 0, ny: 1, depth: r + bt };
  }
  const d = Math.sqrt(d2);
  return { nx: dx / d, ny: dy / d, depth: r - d };
}

// رسم المدينة: v = حدود الكاميرا في إحداثيات العالم
export function drawWorld(ctx, city, v, t) {
  // ما وراء حدود المدينة
  ctx.fillStyle = '#08131f';
  ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  // أسفلت المدينة
  ctx.fillStyle = '#121419';
  ctx.fillRect(Math.max(v.x0, 0), Math.max(v.y0, 0), Math.min(v.x1, WORLD) - Math.max(v.x0, 0), Math.min(v.y1, WORLD) - Math.max(v.y0, 0));

  // خطوط منتصف الشوارع
  ctx.fillStyle = 'rgba(250, 204, 21, .5)';
  for (let i = 0; i <= GRID; i++) {
    const c = i * BLOCK;
    if (c + HALF > v.x0 && c - HALF < v.x1) {
      const y0 = Math.max(v.y0, 0);
      const y1 = Math.min(v.y1, WORLD);
      for (let y = Math.floor(y0 / 48) * 48; y < y1; y += 48) {
        if (Math.abs(y - Math.round(y / BLOCK) * BLOCK) < HALF + 16) continue;
        ctx.fillRect(c - 2, y, 4, 22);
      }
    }
    if (c + HALF > v.y0 && c - HALF < v.y1) {
      const x0 = Math.max(v.x0, 0);
      const x1 = Math.min(v.x1, WORLD);
      for (let x = Math.floor(x0 / 48) * 48; x < x1; x += 48) {
        if (Math.abs(x - Math.round(x / BLOCK) * BLOCK) < HALF + 16) continue;
        ctx.fillRect(x, c - 2, 22, 4);
      }
    }
  }

  // الأرصفة والحدائق والماء
  for (const b of city.blocks) {
    if (b.x > v.x1 || b.x + b.w < v.x0 || b.y > v.y1 || b.y + b.h < v.y0) continue;
    if (b.type === 'park') {
      ctx.fillStyle = '#173524';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = 'rgba(74, 222, 128, .07)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(255,255,255,.08)';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + b.h / 2);
      ctx.lineTo(b.x + b.w, b.y + b.h / 2);
      ctx.moveTo(b.x + b.w / 2, b.y);
      ctx.lineTo(b.x + b.w / 2, b.y + b.h);
      ctx.stroke();
    } else if (b.type === 'water') {
      ctx.fillStyle = '#3a4152';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = '#0d3a66';
      ctx.fillRect(b.x + 6, b.y + 6, b.w - 12, b.h - 12);
      ctx.strokeStyle = 'rgba(125, 211, 252, .22)';
      ctx.lineWidth = 3;
      for (let k = 0; k < 5; k++) {
        const yy = b.y + 50 + k * 105;
        const off = Math.sin(t * 1.1 + k) * 14;
        ctx.beginPath();
        ctx.moveTo(b.x + 50 + off, yy);
        ctx.lineTo(b.x + b.w - 50, yy + 6);
        ctx.stroke();
      }
    } else if (b.type === 'lot') {
      ctx.fillStyle = '#2a2e39';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(255,255,255,.13)';
      ctx.lineWidth = 3;
      for (let k = 0; k < 8; k++) {
        const xx = b.x + 34 + k * 66;
        ctx.beginPath();
        ctx.moveTo(xx, b.y + 30);
        ctx.lineTo(xx, b.y + 130);
        ctx.moveTo(xx, b.y + b.h - 130);
        ctx.lineTo(xx, b.y + b.h - 30);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#3a4050';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = 'rgba(255,255,255,.04)';
      ctx.fillRect(b.x, b.y, b.w, 5);
      ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.fillRect(b.x, b.y + b.h - 6, b.w, 6);
    }
  }

  // المباني
  for (const b of city.buildings) {
    if (b.x > v.x1 + 20 || b.x + b.w < v.x0 - 20 || b.y > v.y1 + 20 || b.y + b.h < v.y0 - 20) continue;
    ctx.fillStyle = 'rgba(0,0,0,.38)';
    ctx.fillRect(b.x + 10, b.y + 12, b.w, b.h);
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    ctx.fillRect(b.x, b.y, b.w, 7);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fillRect(b.x + 14, b.y + 14, b.w - 28, b.h - 28);
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.lineWidth = 3;
    ctx.strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);

    // نوافذ مضيئة
    for (let wx = b.x + 24; wx < b.x + b.w - 30; wx += 36) {
      for (let wy = b.y + 24; wy < b.y + b.h - 30; wy += 36) {
        const lit = Math.sin(wx * 12.9898 + wy * 78.233 + b.win * 19) > 0.1;
        ctx.fillStyle = lit ? 'rgba(255,214,120,.72)' : 'rgba(10,14,24,.55)';
        ctx.fillRect(wx, wy, 13, 15);
      }
    }

    // لافتة الأماكن المهمة
    if (b.label) {
      ctx.fillStyle = b.sign || '#facc15';
      ctx.fillRect(b.x + b.w / 2 - 70, b.y + b.h - 56, 140, 60);
      ctx.fillStyle = '#fff';
      ctx.fillRect(b.x + b.w / 2 - 70, b.y + b.h - 56, 140, 6);
      ctx.fillStyle = 'rgba(8,12,24,.92)';
      ctx.fillRect(b.x + b.w / 2 - 66, b.y + b.h - 50, 132, 50);
      ctx.fillStyle = b.sign || '#fde047';
      ctx.font = 'bold 24px system-ui, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h - 24);
    }
  }

  // الأشجار
  for (const tr of city.trees) {
    if (tr.x < v.x0 - 40 || tr.x > v.x1 + 40 || tr.y < v.y0 - 40 || tr.y > v.y1 + 40) continue;
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.beginPath();
    ctx.ellipse(tr.x + 6, tr.y + 8, tr.r, tr.r * 0.8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.arc(tr.x, tr.y, tr.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.arc(tr.x - tr.r * 0.2, tr.y - tr.r * 0.2, tr.r * 0.68, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(tr.x - tr.r * 0.3, tr.y - tr.r * 0.3, tr.r * 0.32, 0, TAU);
    ctx.fill();
  }

  // أعمدة إنارة عند التقاطعات
  for (let i = 0; i <= GRID; i++) {
    for (let j = 0; j <= GRID; j++) {
      if ((i + j) % 2) continue;
      const cx = i * BLOCK;
      const cy = j * BLOCK;
      if (cx < v.x0 - 120 || cx > v.x1 + 120 || cy < v.y0 - 120 || cy > v.y1 + 120) continue;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const lx = cx + sx * (HALF + 17);
          const ly = cy + sy * (HALF + 17);
          ctx.fillStyle = 'rgba(253, 224, 71, .055)';
          ctx.beginPath();
          ctx.arc(lx, ly, 70, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(253, 224, 71, .09)';
          ctx.beginPath();
          ctx.arc(lx, ly, 26, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(lx, ly, 4, 0, TAU);
          ctx.fill();
        }
      }
    }
  }
}
