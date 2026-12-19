// تشغيل الموسيقى وصوت المحرك: يربط مشغّل الصوت بحلقة اللعبة
import { Music } from './music.js';

function boot() {
  const g = window.__gta;
  if (!g || !g.hooks || !g.hooks.sfx) {
    setTimeout(boot, 150);
    return;
  }
  const sfx = g.hooks.sfx;
  const music = new Music(sfx);
  window.__gtaAudio = { sfx, music };
  const overlay = document.getElementById('overlay');
  let prev = 0;
  const loop = (ts) => {
    prev = ts;
    const inGame = !overlay.classList.contains('show');
    const dead = !!(g.player && g.player.dead);
    music.tick(inGame, dead, g.player ? g.player.wanted : 0);
    sfx.engine(inGame && !dead ? g.player.inCar : null);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
boot();
