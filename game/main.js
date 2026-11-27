// Alpine Gates — game state, input, loop and screens. A Falcon-style jet flies
// seven glowing gates over a snow valley and lands on the alpine airbase
// runway. Zero combat: the only rival is a translucent ghost time-trial jet.
import { drawTerrain, drawRunway, drawGroundVehicles, project, valleyCentre, terrainHeight, clamp, LAKE_Z0, LAKE_Z1, WATER_Y, RUNWAY_Z0, RUNWAY_Z1 } from './terrain.js';
import { LEGS, WEATHERS, CREW, UPGRADES, GHOST_TAUNT, drawSky, drawJet, drawGhostJet, drawRing, drawTraffic, ringWorld, drawHud, drawCockpit, drawTitle, drawBriefing, drawMap, drawHangar, drawResults, drawCrash, drawCrashOut, panel, label } from './render.js';
import { ensureAudio, setMuted, isMuted, playChime, playThud, setThrottleSound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const shot = params.get('shot'); // play | cockpit | landing | title | hangar

const s = {
  screen: 'title', phase: 'gates', leg: 0,
  camX: 0, camY: 120, camZ: 60, heading: 0, bank: 0,
  speed: 0, throttle: 62, fuel: 100, lives: 3,
  score: 0, points: 0, combo: 0, maxCombo: 0, crashes: 0,
  legTimes: [], legStart: 0, totalTime: 0, timeStr: '00:00',
  weather: 0, cockpit: false, saveSlot: 0,
  saves: ['', '', ''], upgrades: [], bestTime: '',
  crashCause: '', grade: 'C', landed: false, muted: false,
  vx: 0, vy: 0, legElapsed: 0, ringFlash: 0,
};

try {
  const saved = JSON.parse(localStorage.getItem('alpine-gates-saves') || 'null');
  if (saved && Array.isArray(saved.saves)) s.saves = saved.saves;
  if (saved && saved.bestTime) s.bestTime = saved.bestTime;
} catch (e) { /* fresh start */ }

function persist() {
  try {
    localStorage.setItem('alpine-gates-saves', JSON.stringify({ saves: s.saves, bestTime: s.bestTime }));
  } catch (e) { /* storage unavailable */ }
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60), ss = Math.floor(sec % 60);
  return String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
}

function cam() {
  return { x: s.camX, y: s.camY, z: s.camZ, yaw: s.heading * Math.PI / 180 * 0.12, pitch: -0.06 };
}

function resetLeg() {
  const ring = ringWorld(s.leg);
  s.camZ = Math.max(40, ring.z - 320);
  s.camX = valleyCentre(s.camZ);
  s.camY = 120;
  s.heading = 0; s.bank = 0; s.vx = 0; s.vy = 0;
  s.legStart = s.totalTime;
  s.legElapsed = 0;
  s.fuel = Math.max(s.fuel, 55);
  s.phase = 'gates';
}

function startRun() {
  s.leg = 0; s.score = 0; s.points = 0; s.combo = 0; s.maxCombo = 0;
  s.crashes = 0; s.lives = 3; s.fuel = 100; s.legTimes = [];
  s.totalTime = 0; s.landed = false; s.grade = 'C';
  s.weather = 0;
  resetLeg();
  s.screen = 'briefing';
}

function magnetRadius() {
  return s.upgrades.includes('magnet') ? 44 : 26;
}
function fuelDrain() {
  return s.upgrades.includes('tank') ? 0.30 : 0.45;
}

function passGate() {
  const ring = ringWorld(s.leg);
  const dx = s.camX - ring.x, dy = s.camY - ring.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const hit = dist < ring.r + magnetRadius();
  if (hit) {
    s.combo += 1;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    const mult = Math.min(4, s.combo + 1);
    s.score += 100 * mult;
    s.points += 100;
    s.fuel = Math.min(100, s.fuel + 12);
    s.ringFlash = 1;
    playChime();
  } else {
    s.combo = 0;
  }
  s.legTimes.push(s.legElapsed);
  s.legElapsed = 0;
  if (s.leg >= 6) {
    s.phase = 'landing';
    s.weather = 2;
  } else {
    s.leg += 1;
    s.weather = s.leg % 4;
    resetLeg();
    s.screen = 'map';
  }
}

function landRunway() {
  s.landed = true;
  s.legTimes.push(s.legElapsed);
  s.score += 300;
  s.points += 300;
  const parTotal = LEGS.reduce((a, l) => a + l.par, 0);
  const t = s.totalTime;
  s.grade = t <= parTotal * 0.95 ? 'S' : t <= parTotal * 1.1 ? 'A' : t <= parTotal * 1.35 ? 'B' : 'C';
  if (!s.bestTime || t < parseBest(s.bestTime)) s.bestTime = fmtTime(t);
  persist();
  s.screen = 'results';
}

function parseBest(str) {
  const parts = str.split(':');
  return Number(parts[0]) * 60 + Number(parts[1] || 0);
}

function crash(cause) {
  s.crashes += 1;
  s.lives -= 1;
  s.crashCause = cause;
  s.combo = 0;
  playThud();
  if (s.lives <= 0) {
    s.screen = 'crashout';
  } else {
    s.screen = 'crash';
  }
}

function buyUpgrade(i) {
  const u = UPGRADES[i];
  if (!u || s.upgrades.includes(u.id)) return false;
  if (s.points < u.price) return false;
  s.points -= u.price;
  s.upgrades.push(u.id);
  playChime();
  return true;
}

function saveSlot(i) {
  s.saveSlot = i;
  s.saves[i] = 'Leg ' + (s.leg + 1) + ' · ' + s.score + ' pts';
  persist();
}

// ---- input -------------------------------------------------------------------
const keys = {};
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  ensureAudio();
  if (e.key === 'Enter') advance();
  if (e.key.toLowerCase() === 'm') toggleMute();
  if (e.key.toLowerCase() === 'c' && s.screen === 'flying') s.cockpit = !s.cockpit;
  if (e.key.toLowerCase() === 'h' && ['map', 'title', 'results'].includes(s.screen)) s.screen = 'hangar';
  if (e.key === 'Escape' && (s.screen === 'hangar' || s.screen === 'map')) s.screen = 'title';
  if (s.screen === 'hangar' && /^[1-8]$/.test(e.key)) buyUpgrade(Number(e.key) - 1);
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

function advance() {
  if (s.screen === 'title') startRun();
  else if (s.screen === 'briefing') { s.screen = 'flying'; }
  else if (s.screen === 'map') { s.screen = 'briefing'; }
  else if (s.screen === 'hangar') { s.screen = 'map'; }
  else if (s.screen === 'crash') { resetLeg(); s.screen = 'flying'; }
  else if (s.screen === 'crashout') { s.screen = 'title'; }
  else if (s.screen === 'results') startRun();
}

function toggleMute() {
  s.muted = !s.muted;
  setMuted(s.muted);
  const b = document.getElementById('muteBtn');
  if (b) b.textContent = s.muted ? 'Sound: OFF' : 'Sound: ON';
}
document.getElementById('muteBtn').addEventListener('click', () => { ensureAudio(); toggleMute(); });

canvas.addEventListener('click', (e) => {
  ensureAudio();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (W / r.width);
  const y = (e.clientY - r.top) * (H / r.height);
  if (s.screen === 'title') {
    for (let i = 0; i < 3; i++) {
      const sx = 62 + i * 172;
      if (x >= sx && x <= sx + 156 && y >= 530 && y <= 588) { saveSlot(i); return; }
    }
    advance();
  } else if (s.screen === 'hangar') {
    for (let i = 0; i < 8; i++) {
      const ux = 56 + (i % 4) * 300, uy = 116 + Math.floor(i / 4) * 150;
      if (x >= ux && x <= ux + 284 && y >= uy && y <= uy + 132) { buyUpgrade(i); return; }
    }
    advance();
  } else {
    advance();
  }
});

// ---- flight scene ---------------------------------------------------------------
function drawFlight(t, cockpitView) {
  const weather = WEATHERS[s.weather];
  drawSky(ctx, W, H, weather, t);
  const c = cam();
  drawTerrain(ctx, c, W, H, t, weather);
  if (s.camZ > 1950 || s.phase === 'landing') drawRunway(ctx, c, W, H, t);
  drawGroundVehicles(ctx, c, W, H, t);
  // rings first, then traffic, so traffic labels are never covered by a ring
  if (s.phase === 'gates') {
    for (let k = 0; k < 3; k++) {
      const li = s.leg + k;
      if (li > 6) break;
      drawRing(ctx, c, W, H, ringWorld(li), k === 0 ? '#ffd21a' : '#37d67a', k === 0);
    }
    // ghost rival ahead of the player, near the next ring
    const ring = ringWorld(s.leg);
    const gp = project(c, ring.x + 44, ring.y + 26, ring.z - 60, W, H);
    if (gp && gp.d > 20) {
      const gs = clamp(320 / gp.d, 0.3, 0.9);
      drawGhostJet(ctx, gp.x, gp.y, gs, -0.08);
    }
  }
  drawTraffic(ctx, c, W, H, t);
  if (!cockpitView) {
    drawJet(ctx, W / 2, H * 0.60, 1.05, s.bank, 1, s.upgrades.includes('livery') ? 'gold' : 'silver', s.throttle > 55);
    // ring-pass flash
    if (s.ringFlash > 0.05) {
      ctx.globalAlpha = s.ringFlash * 0.5;
      ctx.fillStyle = '#ffd21a';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    drawHud(ctx, s, W, H);
  }
}

// ---- update -----------------------------------------------------------------------
function update(dt, t) {
  if (s.screen !== 'flying') return;
  const weather = WEATHERS[s.weather];
  const steer = (keys['arrowleft'] || keys['a'] ? -1 : 0) + (keys['arrowright'] || keys['d'] ? 1 : 0);
  const climb = (keys['arrowup'] || keys['w'] ? 1 : 0) + (keys['arrowdown'] || keys['s'] ? -1 : 0);
  if (keys['shift']) s.throttle = Math.min(100, s.throttle + 30 * dt);
  if (keys['control']) s.throttle = Math.max(20, s.throttle - 30 * dt);
  const stab = s.upgrades.includes('stab') ? 0.5 : 1;
  s.vx += steer * 160 * dt;
  s.vx -= s.vx * 1.2 * dt;
  s.vy += climb * 90 * dt;
  s.vy -= s.vy * 1.2 * dt;
  const engine = s.upgrades.includes('engine') ? 1.12 : 1;
  s.speed = (38 + s.throttle * 0.62) * engine;
  // auto-trim: the jet gently follows the valley centre and the next gate when
  // the pilot is not steering; while steering, the pilot's input wins so a
  // hard turn into a ridge really does crash.
  const trimX = steer === 0 ? 0.55 : 0.12;
  const trimY = climb === 0 ? 0.45 : 0.10;
  const target = s.phase === 'landing' ? valleyCentre(s.camZ + 120) : ringWorld(s.leg).x;
  const targetY = s.phase === 'landing' ? 26 : ringWorld(s.leg).y;
  s.camX += (s.vx + (target - s.camX) * trimX) * dt;
  s.camY += (s.vy + (targetY - s.camY) * trimY) * dt;
  s.camX += weather.drift * stab * dt * 0.35;
  s.camZ += s.speed * dt;
  s.heading += steer * 6 * dt;
  s.heading = clamp(s.heading, -38, 38);
  s.bank += (steer * 0.5 - s.bank) * 4 * dt;
  s.alt = s.camY * 7.4;
  s.vspeed = s.vy * 60;
  s.g = 1 + Math.abs(s.bank) * 1.6 + Math.abs(steer) * 0.4;
  s.fuel -= fuelDrain() * dt;
  s.totalTime += dt;
  s.legElapsed += dt;
  s.timeStr = fmtTime(s.totalTime);
  s.ringFlash = Math.max(0, s.ringFlash - dt * 2);
  setThrottleSound(s.throttle);
  if (s.fuel <= 0) { crash('OUT OF FUEL'); return; }
  // terrain collision
  const ground = terrainHeight(s.camX, s.camZ);
  if (s.camY <= ground + 4) {
    if (s.camZ > LAKE_Z0 && s.camZ < LAKE_Z1 && ground < WATER_Y + 1) crash('DITCHED IN SUMMIT LAKE');
    else crash('HIT THE MOUNTAIN — ' + LEGS[s.leg].name.toUpperCase());
    return;
  }
  if (s.phase === 'gates') {
    const ring = ringWorld(s.leg);
    if (s.camZ >= ring.z) passGate();
  } else {
    // landing: on the runway, low and centred
    if (s.camZ >= RUNWAY_Z0 + 320 && s.camY < 42 && Math.abs(s.camX - valleyCentre(s.camZ)) < 46) {
      landRunway();
    } else if (s.camZ >= RUNWAY_Z1 + 120) {
      // overshot: go around, restart the approach
      s.camZ = RUNWAY_Z0 - 320;
      s.camX = valleyCentre(s.camZ);
      s.camY = 120;
      s.combo = 0;
    }
  }
}

// ---- staging (deterministic screenshots) -------------------------------------------
function stageShot() {
  const t = 6.0;
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none';
  const muteBtn = document.getElementById('muteBtn');
  if (muteBtn) muteBtn.style.display = 'none';
  if (shot === 'play') {
    s.screen = 'flying'; s.leg = 1; s.phase = 'gates';
    s.camZ = 380; s.camX = valleyCentre(380); s.camY = 118;
    s.heading = 4; s.bank = 0.06; s.speed = 96; s.throttle = 78;
    s.fuel = 82; s.lives = 3; s.score = 1240; s.points = 240;
    s.combo = 3; s.maxCombo = 3; s.alt = 874; s.vspeed = 120; s.g = 1.4;
    s.totalTime = 74; s.timeStr = '01:14'; s.weather = 0;
    drawFlight(t, false);
  } else if (shot === 'cockpit') {
    s.screen = 'flying'; s.leg = 2; s.phase = 'gates';
    s.camZ = 700; s.camX = valleyCentre(700); s.camY = 132;
    s.heading = -3; s.bank = -0.05; s.speed = 104; s.throttle = 84;
    s.fuel = 76; s.lives = 3; s.score = 2180; s.points = 340;
    s.combo = 2; s.alt = 976; s.vspeed = -60; s.g = 1.2;
    s.totalTime = 132; s.timeStr = '02:12'; s.weather = 0;
    drawFlight(t, true);
    drawCockpit(ctx, s, W, H);
  } else if (shot === 'landing') {
    s.screen = 'flying'; s.leg = 6; s.phase = 'landing';
    s.camZ = 2280; s.camX = valleyCentre(2280); s.camY = 40;
    s.heading = 0; s.bank = 0; s.speed = 88; s.throttle = 42;
    s.fuel = 58; s.lives = 3; s.score = 4860; s.points = 720;
    s.combo = 4; s.maxCombo = 4; s.alt = 296; s.vspeed = -320; s.g = 1.0;
    s.totalTime = 248; s.timeStr = '04:08'; s.weather = 0;
    drawFlight(t, false);
  } else if (shot === 'title') {
    s.screen = 'title';
    s.camZ = 900; s.camX = valleyCentre(900); s.camY = 150;
    s.speed = 90; s.throttle = 70; s.bestTime = '04:31';
    s.alt = 1110; s.vspeed = 0; s.g = 1.0; s.heading = 2;
    s.saves = ['Leg 3 · 1240 pts', 'empty', 'empty'];
    drawFlight(t, false);
    // hide the jet + HUD under the title veil: redraw the scene cleanly
    drawSky(ctx, W, H, WEATHERS[0], t);
    drawTerrain(ctx, cam(), W, H, t, WEATHERS[0]);
    drawGroundVehicles(ctx, cam(), W, H, t);
    drawRing(ctx, cam(), W, H, ringWorld(2), '#ffd21a', true);
    drawJet(ctx, W * 0.72, H * 0.52, 0.9, 0.08, 1, 'silver', true);
    drawTitle(ctx, s, W, H, t);
  }
  window.GAME = s;
  document.title = 'Alpine Gates — shot:' + shot;
}

// ---- main loop -----------------------------------------------------------------------
let last = performance.now();
let tAcc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tAcc += dt;
  if (shot) return; // staged shot is drawn once below
  update(dt, tAcc);
  const weather = WEATHERS[s.weather];
  if (s.screen === 'flying') {
    drawFlight(tAcc, s.cockpit);
    if (s.cockpit) drawCockpit(ctx, s, W, H);
  } else if (s.screen === 'title') {
    // slow auto-fly behind the title
    s.camZ += 26 * dt;
    if (s.camZ > 2000) s.camZ = 200;
    s.camX = valleyCentre(s.camZ);
    s.camY = 150;
    drawSky(ctx, W, H, weather, tAcc);
    drawTerrain(ctx, cam(), W, H, tAcc, weather);
    drawGroundVehicles(ctx, cam(), W, H, tAcc);
    drawRing(ctx, cam(), W, H, ringWorld(2), '#ffd21a', true);
    drawJet(ctx, W * 0.72, H * 0.52, 0.9, 0.08, 1, 'silver', true);
    drawTitle(ctx, s, W, H, tAcc);
  } else if (s.screen === 'briefing') drawBriefing(ctx, s, W, H);
  else if (s.screen === 'map') drawMap(ctx, s, W, H);
  else if (s.screen === 'hangar') drawHangar(ctx, s, W, H);
  else if (s.screen === 'results') drawResults(ctx, s, W, H);
  else if (s.screen === 'crash') drawCrash(ctx, s, W, H);
  else if (s.screen === 'crashout') drawCrashOut(ctx, s, W, H);
  requestAnimationFrame(frame);
}

window.GAME = s;
if (shot) {
  stageShot();
} else {
  requestAnimationFrame(frame);
}
