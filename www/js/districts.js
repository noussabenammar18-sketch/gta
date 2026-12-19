// GTA: إعلان اسم الحي عند دخوله
import { districtAt } from './world.js';

const g = window.__gta;
if (g) {
  let cur = '';
  let last = 0;
  let lastT = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    if (now - last < 700) return;
    last = now;
    const overlay = document.getElementById('overlay');
    if (!overlay || overlay.classList.contains('show')) return;
    if (g.time < lastT) cur = '';
    lastT = g.time;
    const p = g.player;
    if (p.dead) return;
    const ent = p.inCar || p;
    const d = districtAt(ent.x, ent.y);
    if (d !== cur) {
      cur = d;
      g.toast('📍 ' + d, 'info');
    }
  };
  requestAnimationFrame(tick);
}
