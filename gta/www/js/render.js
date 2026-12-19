// GTA: Ù…Ø´Ù‡Ø¯ Ø§Ù„Ù„Ø¹Ø¨Ø© Ø«Ù„Ø§Ø«ÙŠ Ø§Ù„Ø£Ø¨Ø¹Ø§Ø¯ (Ø¹Ø§Ù„Ù…ØŒ Ø³ÙŠØ§Ø±Ø§ØªØŒ Ø´Ø®ØµÙŠØ§ØªØŒ Ù…Ø¤Ø«Ø±Ø§Øª) Ù…Ø¹ Ø®Ø§Ù…Ø§Øª
import { BLOCK, HALF, GRID, WORLD, POI } from './world.js';
import {
  col, SPECIAL_HEIGHT, bHeight, clamp, frac, mat, beginFrame, useOpaque, useTransparent, drawOpaque, drawTransparent,
  hquad, face, aabb, rbox, bill, beam, ring, projectPoint,
  C_ASPHALT, C_DASH, C_WALK, C_PARK, C_WATER, C_LOT, C_WIN, C_WINDARK, C_TRUNK, C_LEAF1, C_LEAF2, C_LEAF3,
  C_POLE, C_LAMP, C_YELLOW, C_BULLET_P, C_BULLET_E, C_BARBG, C_BARHP, C_HPGREEN, C_POOL, C_RED, C_BLUE, C_FLASH,
} from './gl3d.js';
import {
  T_PLAIN, T_ASPHALT, T_WALK, T_GRASS, T_WATER, T_WALL, T_BRICK, T_ROOF, T_LOT, T_LEAF,
} from './tex.js';
import { drawCar, drawPerson } from './models.js';
import { drawMinimap } from './minimap.js';

export { SPECIAL_HEIGHT, projectPoint, drawMinimap };

const C_UNIT = col('#8b94a6');
const C_TANK = col('#6b7280');

// ===== Ø§Ù„Ø±Ø³Ù… Ø§Ù„Ø±Ø¦ÙŠØ³ÙŠ =====
export function renderGame(g, glc, w, h, dpr, zoomBase) {
  const p = g.player;
  const cam = g.cam;
  g.vw = w;
  g.vh = h;
  const zb = zoomBase || 1;
  if (!g.zoom) g.zoom = zb;
  g.zoom += (zb - g.zoom) * Math.min(1, g.dt * 5);

  // Ø§Ù„ÙƒØ§Ù…ÙŠØ±Ø§: Ø®Ù„Ù Ø§Ù„Ù„Ø§Ø¹Ø¨ ÙˆÙ…Ø±ØªÙØ¹Ø©ØŒ ØªÙ†Ø¸Ø± Ø¥Ù„Ù‰ Ø§Ù„Ø£Ù…Ø§Ù… (Ø§Ù„Ø´Ù…Ø§Ù„)
  const zm = clamp(1 / g.zoom, 0.8, 1.45);
  const aspect = w / Math.max(1, h);
  const vfov = clamp(2 * Math.atan(Math.tan(0.62) / aspect), 0.9, 1.62);
  const camDist = clamp(g.camDist || 0.55, 0.35, 1.6);
  let back = 390 * zm * camDist;
  const eyeH = 295 * zm * camDist;
  // Ù…Ù†Ø¹ Ø§Ù„ÙƒØ§Ù…ÙŠØ±Ø§ Ù…Ù† Ø§Ù„Ø¯Ø®ÙˆÙ„ ÙÙŠ Ù…Ø¨Ù†Ù‰: Ù‚ØµÙ‘Ø± Ø§Ù„Ù…Ø³Ø§ÙØ© Ø­ØªÙ‰ Ø£ÙˆÙ„ Ù…Ø¨Ù†Ù‰ ÙÙŠ Ù…Ø³Ø§Ø±Ù‡Ø§
  const maxBack = back;
  for (let d = 30; d <= maxBack; d += 20) {
    const zz = cam.y + d;
    const f = d / maxBack;
    const sy = 30 + (eyeH - 30) * f;
    let hit = false;
    for (const b of g.city.buildings) {
      if (zz + 28 < b.y || zz - 28 > b.y + b.h) continue;
      if (cam.x + 28 < b.x || cam.x - 28 > b.x + b.w) continue;
      if (bHeight(b) > sy) {
        hit = true;
        break;
      }
    }
    if (hit) {
      back = Math.max(10, d - 26);
      break;
    }
  }
  const shx = (Math.random() - 0.5) * cam.shake * 2.2;
  const shz = (Math.random() - 0.5) * cam.shake * 2.2;
  const ex = cam.x + shx;
  const ey = eyeH;
  const ez = cam.y + back + shz;
  beginFrame(g, glc, w, h, ex, ey, ez, cam.x, 12, cam.y - 100, vfov, aspect);

  useOpaque();
  const t = g.time;
  const zMax = ez - 30;

  // ===== Ø§Ù„Ø£Ø±Ø¶ (Ø£Ø³ÙÙ„Øª Ø¨Ø®Ø§Ù…Ø©) =====
  mat(T_ASPHALT, 260);
  hquad(-2000, -2000, WORLD + 2000, WORLD + 2000, 0, C_ASPHALT, 1, 1);

  // Ø®Ø·ÙˆØ· Ù…Ù†ØªØµÙ Ø§Ù„Ø´ÙˆØ§Ø±Ø¹
  mat(-1);
  const yA = Math.max(0, Math.floor((cam.y - 1800) / 48) * 48);
  const yB = Math.min(WORLD, cam.y + back);
  for (let i = 0; i <= GRID; i++) {
    const c = i * BLOCK;
    if (Math.abs(c - cam.x) > 1900) continue;
    for (let yy = yA; yy < yB; yy += 48) {
      if (Math.abs(yy - Math.round(yy / BLOCK) * BLOCK) < HALF + 16) continue;
      hquad(c - 2, yy, c + 2, yy + 22, 0.35, C_DASH, 1, 1);
    }
  }
  const xA = Math.max(0, Math.floor((cam.x - 1900) / 48) * 48);
  const xB = Math.min(WORLD, cam.x + 1900);
  for (let j = 0; j <= GRID; j++) {
    const c = j * BLOCK;
    if (c < cam.y - 1800 || c > cam.y + back) continue;
    for (let xx = xA; xx < xB; xx += 48) {
      if (Math.abs(xx - Math.round(xx / BLOCK) * BLOCK) < HALF + 16) continue;
      hquad(xx, c - 2, xx + 22, c + 2, 0.35, C_DASH, 1, 1);
    }
  }

  // Ø§Ù„Ø£Ø­ÙŠØ§Ø¡: Ø£Ø±ØµÙØ©ØŒ Ø­Ø¯Ø§Ø¦Ù‚ØŒ Ù…Ø§Ø¡ØŒ Ù…ÙˆØ§Ù‚Ù
  for (const b of g.city.blocks) {
    if (b.y > zMax || b.y + b.h < cam.y - 1900) continue;
    if (b.x > cam.x + 2000 || b.x + b.w < cam.x - 2000) continue;
    if (b.type === 'park') {
      mat(T_GRASS, 110);
      hquad(b.x, b.y, b.x + b.w, b.y + b.h, 0.3, C_PARK, 1, 1);
      mat(T_WALK, 90);
      const m = b.w / 2;
      hquad(b.x + m - 9, b.y, b.x + m + 9, b.y + b.h, 0.55, C_WALK, 1, 1);
      hquad(b.x, b.y + m - 9, b.x + b.w, b.y + m + 9, 0.55, C_WALK, 1, 1);
    } else if (b.type === 'water') {
      mat(T_WALK, 90);
      hquad(b.x, b.y, b.x + b.w, b.y + b.h, 0.3, C_WALK, 1, 1);
      mat(T_WATER, 170);
      hquad(b.x + 16, b.y + 16, b.x + b.w - 16, b.y + b.h - 16, 0.45, C_WATER, 1, 1);
    } else if (b.type === 'lot') {
      mat(T_LOT, 150);
      hquad(b.x, b.y, b.x + b.w, b.y + b.h, 0.3, C_LOT, 1, 1);
      mat(-1);
      for (let k = 0; k < 8; k++) {
        const xx = b.x + 34 + k * 66;
        if (xx > b.x + b.w - 24) break;
        hquad(xx, b.y + 30, xx + 3, b.y + 130, 0.5, C_WALK, 1.1, 1);
        hquad(xx, b.y + b.h - 130, xx + 3, b.y + b.h - 30, 0.5, C_WALK, 1.1, 1);
      }
    } else {
      mat(T_WALK, 100);
      hquad(b.x, b.y, b.x + b.w, b.y + b.h, 0.3, C_WALK, 1, 1);
    }
  }

  // Ø­Ù„Ù‚Ø§Øª Ø§Ù„Ø£Ù…Ø§ÙƒÙ† Ø§Ù„Ù…Ù‡Ù…Ø©
  mat(-1);
  for (fffb¤(€½¹ÍÐ´€ôœ¹µ¥ÍÍ¥½¸ì(€¥˜€¡´¤ì(€€€¥˜€¡´¹Á½Ì¤ì(€€€€€½¹ÍÐÁÔ€ô€Ä€¬5…Ñ ¹Í¥¸¡Ð€¨€Ð¤€¨€À¸Äì(€€€€€É¥¹œ¡´¹Á½Ì¹à°´¹Á½Ì¹ä°€ÔØ€¨ÁÔ°€ÜÀ€¨ÁÔ°€Ä°}e11=\°€À¸ä°€ÈÈ¤ì(€€€€€É¥¹œ¡´¹Á½Ì¹à°´¹Á½Ì¹ä°€ÌÈ€¨ÁÔ°€ÐÀ€¨ÁÔ°€Ä¸ÀÔ°}e11=\°€À¸ÔÔ°€Äà¤ì(€€€€€‰•…´¡´¹Á½Ì¹à°´¹Á½Ì¹ä°€ÈØ°€ÄÜÀ°}e11=\°€À¸ÌÐ°€À¤ì(€€€ô(€€€¥˜€¡´¹¥Ñ•µÌ¤ì(€€€€€™½È€¡½¹ÍÐ¥Ð½˜´¹¥Ñ•µÌ¤ì(€€€€€€€¥˜€¡¥Ð¹½Ðñð¥Ð¹ä€øé5…à¤½¹Ñ¥¹Õ”ì(€€€€€€€¥˜€¡‘¥ÍÐÈ¡¥Ð¹à°¥Ð¹ä¤€ø€ÄÜÀÀ€¨€ÄÜÀÀ¤½¹Ñ¥¹Õ”ì(€€€€€€€½¹ÍÐ‰½ˆ€ô5…Ñ ¹Í¥¸¡Ð€¨€Ì¸È€¬¥Ð¹à€¨€À¸ÀÄ¤€¨€Ðì(€€€€€€€É‰½à¡¥Ð¹à°¥Ð¹ä°Ð€¨€Ä¸à°€´ä°€ä°€´ä°€ä°€ÈØ€¬‰½ˆ°€ÐÐ€¬‰½ˆ°}e11=\°€Ä¸ä°€Ä¤ì(€€€€€€€‰•…´¡¥Ð¹à°¥Ð¹ä°€ÄÐ°€äÀ°}e11=\°€À¸Èà°€À¤ì(€€€€€ô(€€€ô(€ô(€€¼¼ƒbbÓbçb¤ƒbŸffb¿bŸf+bœ(€™½È€¡½¹ÍÐ¥Ð½˜œ¹Á¥­ÕÁÌ¤ì(€€€¥˜€¡¥Ð¹É•ÍÁ…Ý¸€ø€Àñð¥Ð¹ä€øé5…à¤½¹Ñ¥¹Õ”ì(€€€¥˜€¡‘¥ÍÐÈ¡¥Ð¹à°¥Ð¹ä¤€ø€ÄÀÀÀ€¨€ÄÀÀÀ¤½¹Ñ¥¹Õ”ì(€€€‰•…´¡¥Ð¹à°¥Ð¹ä°€ÄÈ°€ØÀ°½°¡A%-}=1m¥Ð¹ÑåÁ•tñð€œŒÌá‰‘˜àœ¤°€À¸ÄØ°€À¤ì(€ô((€€¼¼ƒbŸfbÇb×bŸbÔ(€™½È€¡½¹ÍÐˆ½˜œ¹‰Õ±±•ÑÌ¤ì(€€€‰¥±°¡ˆ¹à°€ÈÈ°ˆ¹ä°€Ð¸Ô°€Ð¸Ô°ˆ¹½Ý¹•È€ôôô€Á±…å•Èœ€ü}	U11Q}@€è}	U11Q}°€Ä¸Ø°€Ä¤ì(€€€‰¥±°¡ˆ¹à€´ˆ¹Ùà€¨€À¸ÀÄÐ°€ÈÈ°ˆ¹ä€´ˆ¹Ùä€¨€À¸ÀÄÐ°€Ì°€Ì°ˆ¹½Ý¹•È€ôôô€Á±…å•Èœ€ü}	U11Q}@€è}	U11Q}°€Ä¸Ì°€À¸ÐÔ¤ì(€ô((€€¼¼ƒf#ff+bØƒb—bßfbŸfƒbŸffbŸbçb (€¥˜€ …À¹¥¹…È€˜˜À¹Í¡½½Ñ±…Í €ø€À¤ì(€€€‰¥±°¡À¹à€¬5…Ñ ¹½Ì¡À¹…¹±”¤€¨€Èà°€ÈÈ°À¹ä€¬5…Ñ ¹Í¥¸¡À¹…¹±”¤€¨€Èà°€ÄÌ°€ÄÌ°}1M °€Ä¸Ø°€À¸ÜÔ¤ì(€ô((€€¼¼ƒbŸfb³bËf+b›bŸb¨€£bŸffb³bŸbÇbŸb«b0ƒbÓbÇbŸbÇbŸb«b0ƒb¿b»bŸf¤(€™½È€¡½¹ÍÐÄ½˜œ¹Á…ÉÑÌ¤ì(€€€½¹ÍÐ…°€ô±…µÀ¡Ä¹±¥™”€¼Ä¹µ…à°€À°€Ä¤ì(€€€½¹ÍÐ„€ôÄ¹™±…Í €ü…°€è5…Ñ ¹µ¥¸ Ä°…°€¨€Ä¸Ô¤ì(€€€½¹ÍÐÍ¥é”€ôÄ¹Í¥é”€¨€¡Ä¹™±…Í €ü€Ä¸È€´…°€¨€À¸Ð€è€À¸Ô€¬…°€¨€À¸Ô¤ì(€€€‰¥±°¡Ä¹à°Ä¹™±…Í €ü€ÈÐ€è€ÄØ€¬Ä¹Í¥é”€¨€À¸Ì°Ä¹ä°Í¥é”°Í¥é”°½°¡Ä¹½±½È¤°€Ä¸È°„¤ì(€ô((€€¼¼ƒbbÓbÇbßb¤ƒbŸfb×b·b¤ƒffbÓbÇbßb¤ƒf#bŸfbçb×bŸb£bŸb¨(€™½È€¡½¹ÍÐ½À½˜œ¹½ÁÌ¤ì(€€€¥˜€¡½À¹¡À€øô€ØÔñð½À¹¡À€ðô€Àñð½À¹ä€øé5…à¤½¹Ñ¥¹Õ”ì(€€€¥˜€¡‘¥ÍÐÈ¡½À¹à°½À¹ä¤€ø€äÀÀ€¨€äÀÀ¤½¹Ñ¥¹Õ”ì(€€€½¹ÍÐ˜€ô±…µÀ¡½À¹¡À€¼€ØÔ°€À°€Ä¤ì(€€€‰¥±°¡½À¹à°€ÐØ°½À¹ä°€ÄÔ°€Ì¸Ð°}	I	°€Ä°€À¸ÜÔ¤ì(€€€‰¥±°¡½À¹à€´€ÄÔ€¬€ÄÔ€¨˜°€ÐØ°½À¹ä°€ÄÐ€¨˜°€È¸Ð°}	I!@°€Ä¸Ì°€Ä¤ì(€ô(€™½È€¡½¹ÍÐÈ½˜œ¹…¹Ì¤ì(€€€¥˜€¡È¹¡À€øô…¹5…àñðÈ¹¡À€ðô€ÀñðÈ¹ä€øé5…à¤½¹Ñ¥¹Õ”ì(€€€¥˜€¡‘¥ÍÐÈ¡È¹à°È¹ä¤€ø€äÀÀ€¨€äÀÀ¤½¹Ñ¥¹Õ”ì(€€€½¹ÍÐ˜€ô±…µÀ¡È¹¡À€¼…¹5…à°€À°€Ä¤ì(€€€‰¥±°¡È¹à°€ÐØ°È¹ä°€ÄÔ°€Ì¸Ð°}	I	°€Ä°€À¸ÜÔ¤ì(€€€‰¥±°¡È¹à€´€ÄÔ€¬€ÄÔ€¨˜°€ÐØ°È¹ä°€ÄÐ€¨˜°€È¸Ð°}!AI8°€Ä¸Ì°€Ä¤ì(€ô((€€¼¼ƒbÇbÏfƒbŸfbÓfbŸf(€‘É…ÝQÉ…¹ÍÁ…É•¹Ð ¤ì)ô