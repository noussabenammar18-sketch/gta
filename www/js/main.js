// GTA: الواجهة، الإدخال، الحفظ، وحلقة اللعبة
import { Game } from './game.js';
import { Sfx } from './sfx.js';
import { projectPoint, SPECIAL_HEIGHT } from './render.js';
import { POI, BLOCK, HALF, ROAD } from './world.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const gl = canvas.getContext('webgl', { antialias: true, alpha: false }) || canvas.getContext('experimental-webgl');
const mm = $('minimap');
const mmCtx = mm.getContext('2d');
const SAVE_KEY = 'gta_save_v1';
const SETTINGS_KEY = 'gta_settings_v1';
const LAYOUT_KEY = 'gta_ctrl_layout_v1';
const sfx = new Sfx();
const input = { jx: 0, jy: 0, fire: false, sprint: false, keys: new Set(), kfire: false, ksprint: false };
const hudCache = {};
let settings = {};
let layout = {};
try { settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null') || {}; } catch (e) { settings = {}; }
settings = Object.assign({ controlMode: 'arrows', camDist: 0.55, buttonScale: 1, mirrored: false, customize: false }, settings);
try { layout = JSON.parse(localStorage.getItem(LAYOUT_KEY) || 'null') || {}; } catch (e) { layout = {}; }
let joyX = 0, joyY = 0;
const arrowState = { up: false, down: false, left: false, right: false };
let started = false;
let paused = true;
let dead = false;
let saveT = 0;
let W = 0;
let H = 0;
let DPR = 1;
let zoomBase = 1;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function recomputeInput() {
  const any = arrowState.up || arrowState.down || arrowState.left || arrowState.right;
  if (any) {
    let x = (arrowState.right ? 1 : 0) - (arrowState.left ? 1 : 0);
    let y = (arrowState.down ? 1 : 0) - (arrowState.up ? 1 : 0);
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    input.jx = x;
    input.jy = y;
  } else {
    input.jx = joyX;
    input.jy = joyY;
  }
}

function getSave() {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  } catch (e) {
    return null;
  }
}
function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(game.getSave()));
  } catch (e) {
    /* ignore */
  }
}
function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {
    /* ignore */
  }
}

const hooks = {
  toast,
  sfx,
  onWasted,
  onRespawn: endWasted,
  onSave: saveGame,
};
const game = new Game(hooks);
game.input = input;
game.camDist = settings.camDist;
window.__gta = game;
window.__gtaInput = input;
window.__gtaUi = { start, pause: togglePause };

function toast(msg, kind = 'info') {
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  box.appendChild(el);
  while (box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 350);
  }, 2400);
}

function setText(id, v) {
  if (hudCache[id] === v) return;
  hudCache[id] = v;
  $(id).textContent = v;
}

// ===== حجم الشاشة =====
function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  zoomBase = clamp(Math.min(W, H) / 500, 0.58, 1.42);
}

// ===== نصوص فوق العالم: أسماء الأماكن والأرقام الطائرة =====
const labelEls = {};
function initLabels() {
  const box = $('labels');
  for (const k of Object.keys(POI)) {
    const el = document.createElement('div');
    el.className = 'poi-label';
    el.textContent = POI[k].label;
    el.style.color = POI[k].color;
    box.appendChild(el);
    const cell = POI[k].cell;
    labelEls[k] = {
      el,
      x: cell[0] * BLOCK + HALF + (BLOCK - ROAD) / 2,
      z: cell[1] * BLOCK + HALF + (BLOCK - ROAD) / 2,
    };
  }
}
function updateLabels() {
  const p = game.player;
  const ent = p.inCar || p;
  for (const k in labelEls) {
    const L = labelEls[k];
    const dx = L.x - ent.x;
    const dz = L.z - ent.y;
    let show = started && dx * dx + dz * dz < 1250 * 1250;
    if (show) {
      const pr = projectPoint(game, L.x, SPECIAL_HEIGHT + 28, L.z);
      if (!pr.vis || pr.x < -60 || pr.x > W + 60 || pr.y < 0 || pr.y > H) show = false;
      else {
        L.el.style.left = pr.x + 'px';
        L.el.style.top = pr.y + 'px';
      }
    }
    const d = show ? 'block' : 'none';
    if (L.el.style.display !== d) L.el.style.display = d;
  }
}
const floatPool = [];
function updateFloats() {
  const ts = game.texts;
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i];
    let el = floatPool[i];
    if (!el) {
      el = document.createElement('div');
      el.className = 'float';
      $('floats').appendChild(el);
      floatPool[i] = el;
    }
    const pr = projectPoint(game, t.x, 42, t.y);
    if (pr.vis) {
      if (el.style.display !== 'block') el.style.display = 'block';
      el.style.left = pr.x + 'px';
      el.style.top = pr.y + 'px';
      el.style.opacity = String(clamp(t.life * 1.4, 0, 1));
      if (el._s !== t.str) {
        el._s = t.str;
        el.textContent = t.str;
      }
      if (el._c !== t.color) {
        el._c = t.color;
        el.style.color = t.color;
      }
    } else if (el.style.display !== 'none') el.style.display = 'none';
  }
  for (let i = ts.length; i < floatPool.length; i++) {
    if (floatPool[i].style.display !== 'none') floatPool[i].style.display = 'none';
  }
}
window.addEventListener('resize', resize);
resize();

// ===== الشاشات =====
function helpHTML() {
  return `
    <div class="help">
      <div><b>📱 الهاتف:</b> أزرار الاتجاهات للحركة والقيادة · 🔥 إطلاق / فرامل يد · 🚗 استقلال ونزول · 🏃 جري · 🔁 تبديل السلاح · ⚙️ إعدادات</div>
      <div><b>⌨️ الكمبيوتر:</b> WASD حركة · F استقلال · مسافة إطلاق · Shift جري · Q تبديل السلاح · P إيقاف</div>
    </div>`;
}

function showStart() {
  started = false;
  paused = true;
  dead = false;
  const overlay = $('overlay');
  overlay.classList.add('show');
  const sv = getSave();
  const btn = sv
    ? `<button class="btn primary" id="continueBtn">▶ متابعة اللعب</button>
       <button class="btn" id="newBtn">🔄 لعبة جديدة</button>`
    : `<button class="btn primary" id="newBtn">▶ ابدأ اللعب</button>`;
  overlay.innerHTML = `
    <div class="screen">
      <div class="logo">GTA<small>مدينة الجريمة · عالم مفتوح</small></div>
      <p class="lead">سيارات · مهام · أسلحة · شرطة · مدينة كبيرة</p>
      <div class="menu">${btn}</div>
      ${helpHTML()}
      <div class="foot">الإصدار <span id="ver"></span></div>
    </div>`;
  $('ver').textContent = window.APP_VERSION || '1.0.0';
  if (sv) {
    $('continueBtn').addEventListener('click', () => start(getSave()));
    $('newBtn').addEventListener('click', () => {
      clearSave();
      start(null);
    });
  } else {
    $('newBtn').addEventListener('click', () => start(null));
  }
}

function start(saved) {
  $('overlay').classList.remove('show');
  started = true;
  paused = false;
  dead = false;
  saveT = 0;
  game.newGame(saved || null);
  sfx.ac();
  if (!saved) toast('💡 اتبع العلامة الصفراء لبدء المهام', 'info');
}

function togglePause() {
  if (!started || dead) return;
  paused = !paused;
  const overlay = $('overlay');
  if (!paused) {
    overlay.classList.remove('show');
    input.fire = false;
    input.kfire = false;
    input.keys.clear();
    return;
  }
  overlay.classList.add('show');
  overlay.innerHTML = `
    <div class="screen">
      <h2 class="ptitle">⏸ إيقاف مؤقت</h2>
      <p class="lead">${game.mission && game.mission.def ? '📋 ' + game.mission.def.title : ''}</p>
      <div class="menu">
        <button class="btn primary" id="resumeBtn">▶ متابعة</button>
        <button class="btn" id="restartBtn">🔄 بدء لعبة جديدة</button>
        <button class="btn" id="quitBtn">🏠 القائمة الرئيسية</button>
      </div>
      ${helpHTML()}
    </div>`;
  $('resumeBtn').addEventListener('click', togglePause);
  $('restartBtn').addEventListener('click', () => {
    clearSave();
    overlay.classList.remove('show');
    paused = false;
    dead = false;
    started = true;
    game.newGame(null);
  });
  $('quitBtn').addEventListener('click', () => {
    saveGame();
    showStart();
  });
}

function onWasted() {
  dead = true;
  input.fire = false;
  input.kfire = false;
  input.keys.clear();
  input.jx = 0;
  input.jy = 0;
  const overlay = $('overlay');
  overlay.classList.add('show');
  overlay.innerHTML = `
    <div class="screen wasted">
      <h2 class="wtitle">💀 لقد أُصبت!</h2>
      <p class="lead">سيتم نقلك إلى المستشفى... (تخسر 10% من مالك)</p>
      <div class="menu"><button class="btn primary" id="respawnBtn">🏥 النهوض الآن</button></div>
    </div>`;
  $('respawnBtn').addEventListener('click', () => game.respawnNow());
}

function endWasted() {
  dead = false;
  $('overlay').classList.remove('show');
  paused = false;
}

// ===== الإدخال: عصا التحكم =====
const joy = $('joy');
const knob = $('knob');
let joyId = null;
function setJoy(e) {
  const r = joy.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  let dx = (e.clientX - cx) / (r.width / 2);
  let dy = (e.clientY - cy) / (r.height / 2);
  const m = Math.hypot(dx, dy);
  if (m > 1) {
    dx /= m;
    dy /= m;
  }
  joyX = dx;
  joyY = dy;
  recomputeInput();
  const k = (r.width / 2) * 0.42;
  knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
}
function endJoy(e) {
  if (joyId === null || (e && e.pointerId !== joyId)) return;
  joyId = null;
  joyX = 0;
  joyY = 0;
  recomputeInput();
  knob.style.transform = 'translate(0, 0)';
}
joy.addEventListener('pointerdown', (e) => {
  if (settings.customize) return;
  if (!started || paused || dead) return;
  e.preventDefault();
  joyId = e.pointerId;
  try {
    joy.setPointerCapture(e.pointerId);
  } catch (err) {
    /* ignore */
  }
  setJoy(e);
});
joy.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyId) setJoy(e);
});
joy.addEventListener('pointerup', endJoy);
joy.addEventListener('pointercancel', endJoy);
joy.addEventListener('lostpointercapture', endJoy);

// ===== أزرار اللمس =====
function bindHold(el, on, off) {
  el.addEventListener('pointerdown', (e) => {
    if (settings.customize) return;
    if (!started || paused || dead) return;
    e.preventDefault();
    try {
      el.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    el.classList.add('down');
    on();
  });
  const end = () => {
    el.classList.remove('down');
    off();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}
bindHold($('fireBtn'), () => (input.fire = true), () => (input.fire = false));
bindHold($('sprintBtn'), () => (input.sprint = true), () => (input.sprint = false));

function tap(el, fn) {
  el.addEventListener('pointerdown', (e) => {
    if (settings.customize) return;
    e.preventDefault();
    fn();
  });
}
tap($('carBtn'), () => {
  if (started && !paused && !dead) game.action();
});
tap($('wpnBtn'), () => {
  if (started && !paused && !dead) game.switchWeapon();
});

// ===== أزرار الاتجاهات =====
for (const btn of document.querySelectorAll('.dpad-btn')) {
  const dir = btn.getAttribute('data-dir');
  const set = (v) => { arrowState[dir] = v; recomputeInput(); };
  btn.addEventListener('pointerdown', (e) => {
    if (settings.customize) return;
    if (!started || paused || dead) return;
    e.preventDefault();
    try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    btn.classList.add('pressed');
    set(true);
  });
  const end = () => { btn.classList.remove('pressed'); set(false); };
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('lostpointercapture', end);
}
$('pauseBtn').addEventListener('click', togglePause);
$('muteBtn').addEventListener('click', () => {
  sfx.setMuted(!sfx.muted);
  $('muteBtn').textContent = sfx.muted ? '🔇' : '🔊';
});
$('muteBtn').textContent = sfx.muted ? '🔇' : '🔊';
$('buyKit').addEventListener('click', () => game.buy('kit'));
$('buySmg').addEventListener('click', () => game.buy('smg'));
$('settingsBtn').addEventListener('click', () => openSettings());

// ===== الإدخال: لوحة المفاتيح =====
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) {
    input.keys.add(KEYMAP[e.code]);
    e.preventDefault();
  }
  if (e.code === 'Space') {
    input.kfire = true;
    e.preventDefault();
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.ksprint = true;
  if (e.repeat) return;
  if (e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'Enter') {
    if (started && !paused && !dead) game.action();
  }
  if (e.code === 'KeyQ') {
    if (started && !paused && !dead) game.switchWeapon();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (started) togglePause();
  }
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) input.keys.delete(KEYMAP[e.code]);
  if (e.code === 'Space') input.kfire = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.ksprint = false;
});

window.addEventListener('pagehide', () => {
  if (started) saveGame();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && started && !paused && !dead) togglePause();
});

// ===== واجهة HUD =====
function updateHud() {
  const p = game.player;
  setText('money', '$' + p.money);
  if (hudCache.hp !== p.hp) {
    hudCache.hp = p.hp;
    $('hpBar').style.width = clamp(p.hp, 0, 100) + '%';
  }
  if (hudCache.armor !== p.armor) {
    hudCache.armor = p.armor;
    $('armorBar').style.width = clamp(p.armor, 0, 100) + '%';
  }
  if (hudCache.wanted !== p.wanted) {
    hudCache.wanted = p.wanted;
    const spans = $('stars').children;
    for (let i = 0; i < spans.length; i++) spans[i].classList.toggle('on', i < p.wanted);
  }
  if (p.weapon === 'smg') {
    setText('wName', 'رشاش');
    setText('ammo', String(p.ammoSmg));
  } else {
    setText('wName', 'مسدس');
    setText('ammo', String(p.ammoPistol));
  }
  const m = game.mission;
  setText('mTitle', p.dead ? '💀 أُصبت' : m ? '📋 ' + m.def.title : '⏳ المهمة التالية');
  setText('mText', p.dead ? 'سيتم نقلك إلى المستشفى...' : game.missionText || '');
  $('missionBox').style.display = p.dead || !started ? 'none' : '';

  const c = p.inCar;
  if (c) {
    setText('speedo', Math.round(Math.abs(c.speed) * 0.22) + ' كم/س');
    if (hudCache.speedShown !== true) {
      hudCache.speedShown = true;
      $('speedo').style.display = 'block';
    }
  } else if (hudCache.speedShown !== false) {
    hudCache.speedShown = false;
    $('speedo').style.display = 'none';
  }

  const act = game.getAction();
  const icon = started && !paused && !dead ? act.icon : '✋';
  setText('carBtn', icon);
  $('carBtn').classList.toggle('dim', !started || paused || dead || act.type === 'none');

  // وميض الضرر على الشاشة
  let fa = 0;
  if (p.hpFlash > 0) fa = Math.min(0.35, p.hpFlash * 1.3);
  else if (!p.dead && p.hp < 30) fa = 0.06 + 0.04 * Math.sin(game.time * 5);
  fa = Math.round(fa * 100) / 100;
  if (hudCache.flash !== fa) {
    hudCache.flash = fa;
    $('dmgFlash').style.opacity = String(fa);
  }

  const shop = game.getShop();
  const showShop = shop.near && started && !paused && !dead;
  $('shopPanel').classList.toggle('show', showShop);
  $('buyKit').disabled = shop.money < 50;
  $('buySmg').style.display = shop.smgOwned ? 'none' : 'flex';
  $('buySmg').disabled = shop.money < 250;

  let hint = '';
  if (started && !paused && !dead) {
    if (showShop) hint = '🛒 متجر الأسلحة — اختر من اللوحة';
    else if (act.text) hint = act.text;
  }
  if (hudCache.hint !== hint) {
    hudCache.hint = hint;
    $('hint').textContent = hint;
    $('hint').style.display = hint ? 'block' : 'none';
  }
}

// ===== الإعدادات وتخصيص الأزرار =====
function saveSettingsNow() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
}
function saveLayoutNow() {
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch (e) {}
}
function applyControlMode() {
  const joyEl = $('joy');
  const dpadEl = $('dpad');
  const mode = settings.controlMode;
  if (joyEl) joyEl.style.display = (mode === 'joystick' || mode === 'both') ? '' : 'none';
  if (dpadEl) dpadEl.style.display = (mode === 'arrows' || mode === 'both') ? '' : 'none';
}
function applyLayout() {
  const scale = settings.buttonScale || 1;
  const ids = ['joy', 'dpad', 'carBtn', 'sprintBtn', 'wpnBtn', 'fireBtn'];
  for (const id of ids) {
    const el = $(id);
    if (!el) continue;
    const off = layout[id] || { x: 0, y: 0 };
    el.style.transform = 'translate(' + off.x + 'px, ' + off.y + 'px) scale(' + scale + ')';
    el.style.transformOrigin = 'center';
  }
}
function makeDraggable(el) {
  if (!el) return;
  el.addEventListener('pointerdown', (e) => {
    if (!settings.customize) return;
    e.preventDefault();
    e.stopPropagation();
    const id = el.id;
    const startOff = layout[id] ? { x: layout[id].x, y: layout[id].y } : { x: 0, y: 0 };
    const startX = e.clientX;
    const startY = e.clientY;
    const move = (ev) => {
      layout[id] = { x: startOff.x + (ev.clientX - startX), y: startOff.y + (ev.clientY - startY) };
      applyLayout();
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      saveLayoutNow();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
  });
}
function renderSettings() {
  const s = settings;
  $('settingsScreen').innerHTML = `
    <h2 class="ptitle">⚙️ إعدادات التحكم</h2>
    <div class="setting-row">
      <label>نمط التحكم</label>
      <select id="setControlMode">
        <option value="arrows" ${s.controlMode === 'arrows' ? 'selected' : ''}>أزرار اتجاهات</option>
        <option value="joystick" ${s.controlMode === 'joystick' ? 'selected' : ''}>عصا تحكم (analogue)</option>
        <option value="both" ${s.controlMode === 'both' ? 'selected' : ''}>كلاهما</option>
      </select>
    </div>
    <div class="setting-row">
      <label>قرب الكاميرا: <span id="setCamDistVal">${Math.round(s.camDist * 100)}%</span></label>
      <input type="range" id="setCamDist" min="35" max="160" value="${Math.round(s.camDist * 100)}">
    </div>
    <div class="setting-row">
      <label>حجم الأزرار: <span id="setBtnScaleVal">${Math.round(s.buttonScale * 100)}%</span></label>
      <input type="range" id="setBtnScale" min="70" max="140" value="${Math.round(s.buttonScale * 100)}">
    </div>
    <div class="setting-row">
      <label><input type="checkbox" id="setMirror" ${s.mirrored ? 'checked' : ''}> عكس مواقع الأزرار (يمين/يسار)</label>
    </div>
    <div class="setting-row">
      <button class="btn" id="toggleCustomize">${settings.customize ? 'إنهاء التخصيص' : 'تخصيص مواقع الأزرار (سحب)'}</button>
    </div>
    <div class="setting-row">
      <button class="btn" id="resetLayout">إعادة تعيين مواقع الأزرار</button>
    </div>
    <div class="menu">
      <button class="btn primary" id="closeSettings">تم</button>
    </div>
  `;
  $('setControlMode').addEventListener('change', (e) => { settings.controlMode = e.target.value; applyControlMode(); saveSettingsNow(); });
  $('setCamDist').addEventListener('input', (e) => { settings.camDist = parseInt(e.target.value) / 100; game.camDist = settings.camDist; $('setCamDistVal').textContent = Math.round(settings.camDist * 100) + '%'; saveSettingsNow(); });
  $('setBtnScale').addEventListener('input', (e) => { settings.buttonScale = parseInt(e.target.value) / 100; $('setBtnScaleVal').textContent = Math.round(settings.buttonScale * 100) + '%'; applyLayout(); saveSettingsNow(); });
  $('setMirror').addEventListener('change', (e) => { settings.mirrored = e.target.checked; document.body.classList.toggle('mirror', settings.mirrored); saveSettingsNow(); });
  $('toggleCustomize').addEventListener('click', () => { settings.customize = !settings.customize; document.body.classList.toggle('customizing', settings.customize); saveSettingsNow(); renderSettings(); });
  $('resetLayout').addEventListener('click', () => { for (const k in layout) delete layout[k]; saveLayoutNow(); applyLayout(); toast('تم إعادة التعيين', 'ok'); });
  $('closeSettings').addEventListener('click', closeSettings);
}
function openSettings() {
  $('settingsOverlay').classList.add('show');
  renderSettings();
}
function closeSettings() {
  $('settingsOverlay').classList.remove('show');
  settings.customize = false;
  document.body.classList.remove('customizing');
  applyControlMode();
  applyLayout();
  saveSettingsNow();
}

// ===== حلقة اللعبة =====
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.035, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (started && !paused) game.step(dt);
  if (gl) game.render(gl, W, H, DPR, zoomBase);
  game.drawMinimap(mmCtx, 264);
  updateHud();
  updateFloats();
  updateLabels();
  if (started && !paused && !dead) {
    saveT += dt;
    if (saveT > 5) {
      saveT = 0;
      saveGame();
    }
  }
}

// عامل الخدمة للمتصفح فقط (التطبيق المثبت يعمل دون إنترنت)
const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
if (isNative) {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((r) => r.unregister()))
      .catch(() => {});
  }
  if ('caches' in window) {
    caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
  }
} else if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

initLabels();
document.body.classList.toggle('mirror', settings.mirrored);
applyControlMode();
applyLayout();
for (const el of [$('joy'), $('dpad'), $('carBtn'), $('sprintBtn'), $('wpnBtn'), $('fireBtn')]) makeDraggable(el);
if (!gl) {
  const overlay = $('overlay');
  overlay.classList.add('show');
  overlay.innerHTML =
    '<div class="screen"><h2 class="ptitle">⚠️ الرسم ثلاثي الأبعاد غير مدعوم</h2><p class="lead">هذا الجهاز أو المتصفح لا يدعم WebGL. جرّب تحديث المتصفح أو تثبيت التطبيق على الهاتف.</p></div>';
}
showStart();
requestAnimationFrame((ts) => {
  lastTs = ts;
  requestAnimationFrame(frame);
});
