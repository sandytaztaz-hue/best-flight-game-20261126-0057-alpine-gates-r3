// Alpine Gates — 2D scene layer: dawn sky, the jet, rings, traffic, cockpit,
// HUD and every screen. Drawn from code only, no images, no emoji.
import { project, valleyCentre, terrainHeight, clamp, lerp } from './terrain.js';

export const LEGS = [
  { name: 'Valley Entry', par: 6, note: 'Ease into the valley, find the first gate.' },
  { name: 'Lake Crossing', par: 6, note: 'Over the blue water, watch the rescue helicopter.' },
  { name: 'Ridge Pass', par: 7, note: 'Thread the ridge gap, keep wings level.' },
  { name: 'Snow Peak', par: 7, note: 'Around the white summit, cold air bites.' },
  { name: 'Glacier Turn', par: 7, note: 'Bank over the glacier tongue, then climb.' },
  { name: 'Airbase Approach', par: 8, note: 'Line up on the approach lights, gear down.' },
  { name: 'Runway Landing', par: 10, note: 'Flare over the numbers and touch down soft.' },
];

export const WEATHERS = [
  { name: 'Clear Dawn', drift: 0, haze: 0 },
  { name: 'Light Fog', drift: 6, haze: 0.35 },
  { name: 'Crosswind', drift: 26, haze: 0.12 },
  { name: 'Golden Haze', drift: 10, haze: 0.55 },
];

export const CREW = [
  { name: 'Andra "Langit" Pratama', role: 'Pilot — you', colour: '#ffd166', quote: 'Seven gates, one runway. I have flown this valley a hundred times in my head.' },
  { name: 'Sinta "Menara" Wijaya', role: 'Tower Controller', colour: '#7fd4ff', quote: 'Alpine Tower, you are cleared for the dawn run. Wind calm, sky yours.' },
  { name: 'Ratna "Puncak" Sari', role: 'Base Commander', colour: '#9be28a', quote: 'The airbase is ready, the peaks are clear. Make the valley proud, pilot.' },
  { name: 'Dewi "Jangkar" Lestari', role: 'Mechanic', colour: '#ff9db1', quote: 'Engine hums true, fuel topped, brakes checked twice. Bring her home gentle.' },
];

export const UPGRADES = [
  { id: 'engine', name: 'Turbo Engine', desc: 'Faster climb, quicker gate closes', price: 120 },
  { id: 'tank', name: 'Long-Range Tank', desc: '+25 fuel, slower drain', price: 100 },
  { id: 'magnet', name: 'Ring Magnet', desc: 'Gates pull you in from wider', price: 140 },
  { id: 'stab', name: 'Stabiliser', desc: 'Less wobble in crosswind', price: 90 },
  { id: 'brakes', name: 'Soft Brakes', desc: 'Shorter, smoother landing roll', price: 80 },
  { id: 'nav', name: 'Nav Computer', desc: 'Next gate glows brighter, earlier', price: 110 },
  { id: 'livery', name: 'Dawn Livery', desc: 'Sunrise gold paint, +style points', price: 60 },
  { id: 'radio', name: 'Crew Radio', desc: 'Crew tips appear mid-flight', price: 70 },
];

export const GHOST_CALLSIGN = 'RAJAWALI';
export const GHOST_TAUNT = 'RAJAWALI: "Beat my line and the valley is yours."';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(6,14,28,' + (alpha === undefined ? 0.72 : alpha) + ')';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function label(ctx, text, x, y, size, fg, bg) {
  ctx.font = 'bold ' + size + 'px Verdana, sans-serif';
  const w = ctx.measureText(text).width;
  if (bg !== null) {
    ctx.fillStyle = bg || 'rgba(6,14,28,0.78)';
    roundRect(ctx, x - 6, y - size - 4, w + 12, size + 12, 5);
    ctx.fill();
  }
  ctx.fillStyle = fg || '#ffffff';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

// ---- sky --------------------------------------------------------------------
export function drawSky(ctx, w, h, weather, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.55);
  g.addColorStop(0, '#2f6fd0');
  g.addColorStop(0.45, '#6fa8e0');
  g.addColorStop(0.8, '#a8cdf0');
  g.addColorStop(1, '#d8eaf8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h * 0.55);
  // sun glow
  const sun = ctx.createRadialGradient(w * 0.72, h * 0.16, 6, w * 0.72, h * 0.16, 220);
  sun.addColorStop(0, 'rgba(255,244,200,0.95)');
  sun.addColorStop(0.4, 'rgba(255,220,140,0.45)');
  sun.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h * 0.55);
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath(); ctx.arc(w * 0.72, h * 0.16, 30, 0, Math.PI * 2); ctx.fill();
  // soft clouds at two depths
  drawClouds(ctx, w, h, t, 0.10, 'rgba(255,255,255,0.92)', 120);
  drawClouds(ctx, w, h, t, 0.24, 'rgba(255,255,255,0.75)', 70);
  // birds
  ctx.strokeStyle = 'rgba(40,30,50,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const bx = ((i * 211 + t * (10 + i * 3)) % (w + 80)) - 40;
    const by = 52 + (i % 4) * 24 + Math.sin(t * 0.7 + i) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by); ctx.quadraticCurveTo(bx - 3, by - 6, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 6, bx + 9, by);
    ctx.stroke();
  }
  if (weather.haze > 0) {
    ctx.fillStyle = 'rgba(255,226,170,' + weather.haze * 0.28 + ')';
    ctx.fillRect(0, 0, w, h * 0.55);
  }
}

function drawClouds(ctx, w, h, t, yFrac, colour, speed) {
  ctx.fillStyle = colour;
  for (let i = 0; i < 8; i++) {
    const seed = i * 137.5 + yFrac * 911;
    const cx = (((seed * 7.3) % (w + 420)) + t * speed * (0.5 + (i % 3) * 0.3)) % (w + 420) - 210;
    const cy = h * yFrac + (seed % 43);
    const cw = 130 + (seed % 150);
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.22, cy - 9, cw / 3.4, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.24, cy - 5, cw / 3.8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- jet ----------------------------------------------------------------------
export function drawJet(ctx, x, y, s, bank, alpha, livery, afterburner) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank);
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  // afterburner glow
  if (afterburner) {
    const fg = ctx.createRadialGradient(0, 52 * s, 2, 0, 52 * s, 44 * s);
    fg.addColorStop(0, 'rgba(255,240,160,0.95)');
    fg.addColorStop(0.4, 'rgba(255,140,40,0.75)');
    fg.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(0, 62 * s, 16 * s, 42 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath(); ctx.ellipse(0, 52 * s, 7 * s, 26 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
  const body = livery === 'gold' ? '#e8a13d' : '#8fa8c8';
  const dark = livery === 'gold' ? '#b57a1e' : '#4a5f86';
  const accent = livery === 'gold' ? '#ffd166' : '#d94f3d';
  // swept wings
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-8 * s, -6 * s); ctx.lineTo(-78 * s, 34 * s); ctx.lineTo(-70 * s, 44 * s); ctx.lineTo(-6 * s, 18 * s);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8 * s, -6 * s); ctx.lineTo(78 * s, 34 * s); ctx.lineTo(70 * s, 44 * s); ctx.lineTo(6 * s, 18 * s);
  ctx.closePath(); ctx.fill();
  // tail fins
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(-10 * s, 26 * s); ctx.lineTo(-22 * s, 52 * s); ctx.lineTo(-8 * s, 50 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(10 * s, 26 * s); ctx.lineTo(22 * s, 52 * s); ctx.lineTo(8 * s, 50 * s); ctx.closePath(); ctx.fill();
  // fuselage
  const fg2 = ctx.createLinearGradient(-10 * s, 0, 10 * s, 0);
  fg2.addColorStop(0, dark); fg2.addColorStop(0.5, body); fg2.addColorStop(1, dark);
  ctx.fillStyle = fg2;
  ctx.beginPath();
  ctx.moveTo(0, -52 * s);
  ctx.quadraticCurveTo(11 * s, -20 * s, 10 * s, 34 * s);
  ctx.quadraticCurveTo(9 * s, 52 * s, 0, 54 * s);
  ctx.quadraticCurveTo(-9 * s, 52 * s, -10 * s, 34 * s);
  ctx.quadraticCurveTo(-11 * s, -20 * s, 0, -52 * s);
  ctx.fill();
  // canopy
  ctx.fillStyle = '#9fd8ff';
  ctx.beginPath(); ctx.ellipse(0, -18 * s, 6.5 * s, 16 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-2 * s, -24 * s, 2.5 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
  // spine stripe + roundel
  ctx.fillStyle = accent;
  ctx.fillRect(-1.5 * s, -2 * s, 3 * s, 34 * s);
  ctx.beginPath(); ctx.arc(0, 22 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 22 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
  // wingtip lights
  ctx.fillStyle = '#ff5a4e'; ctx.beginPath(); ctx.arc(-76 * s, 38 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#37d67a'; ctx.beginPath(); ctx.arc(76 * s, 38 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawGhostJet(ctx, x, y, s, bank) {
  drawJet(ctx, x, y, s, bank, 0.38, 'silver', false);
  label(ctx, 'GHOST · RAJAWALI', x - 52, y - 62 * s, 11, '#e8f2ff');
}

// ---- rings ---------------------------------------------------------------------
export function ringWorld(legIndex) {
  const z = 380 + legIndex * 300;
  const x = valleyCentre(z) + (legIndex % 2 === 0 ? -34 : 38);
  const y = 118 + 18 * Math.sin(legIndex * 1.3);
  return { x, y, z, r: 56 };
}

export function drawRing(ctx, cam, w, h, ring, colour, glow) {
  const c = project(cam, ring.x, ring.y, ring.z, w, h);
  if (!c) return null;
  const edge = project(cam, ring.x + ring.r, ring.y, ring.z, w, h);
  if (!edge) return null;
  const r = Math.abs(edge.x - c.x);
  if (r < 4) return null;
  if (glow) {
    ctx.strokeStyle = colour;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = r * 0.24;
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(3, r * 0.09);
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, Math.max(2, r * 0.03), 0, Math.PI * 2); ctx.fill();
  }
  return { x: c.x, y: c.y, r, d: c.d };
}

// ---- traffic --------------------------------------------------------------------
export function drawTraffic(ctx, cam, w, h, t) {
  // two civilian aircraft on their own paths
  for (let i = 0; i < 2; i++) {
    const z = cam.z + 260 + ((i * 331 + t * 26) % 560);
    const x = valleyCentre(z) + (i === 0 ? -120 : 130) + Math.sin(t * 0.4 + i * 2) * 18;
    const y = 150 + i * 34;
    const p = project(cam, x, y, z, w, h);
    if (!p) continue;
    const s = clamp(300 / Math.max(1, p.d), 0.3, 1.4);
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 22 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8ccd4';
    ctx.fillRect(p.x - 4 * s, p.y + 2 * s, 5 * s, 16 * s);
    ctx.fillRect(p.x, p.y + 2 * s, 5 * s, 16 * s);
    ctx.fillStyle = '#3d7ad9';
    ctx.fillRect(p.x - 20 * s, p.y - 4 * s, 8 * s, 3 * s);
  }
  // rescue helicopter hovering near the lake
  const hz = 1750;
  const hx = valleyCentre(hz) - 60;
  const hy = 92 + Math.sin(t * 1.2) * 4;
  const hp = project(cam, hx, hy, hz, w, h);
  if (hp) {
    const s = clamp(320 / Math.max(1, hp.d), 0.35, 1.5);
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath(); ctx.ellipse(hp.x, hp.y, 16 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hp.x - 16 * s, hp.y + 6 * s, 10 * s, 5 * s);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2 * s;
    const ra = t * 9;
    ctx.beginPath();
    ctx.moveTo(hp.x - Math.cos(ra) * 26 * s, hp.y - 12 * s - Math.sin(ra) * 3 * s);
    ctx.lineTo(hp.x + Math.cos(ra) * 26 * s, hp.y - 12 * s + Math.sin(ra) * 3 * s);
    ctx.stroke();
    label(ctx, 'RESCUE HELI', hp.x - 44 * s, hp.y - 24 * s, 10, '#ffffff');
  }
}

// ---- HUD ------------------------------------------------------------------------
export function drawHud(ctx, s, w, h) {
  const weather = WEATHERS[s.weather];
  const leg = LEGS[s.leg];
  const distNm = Math.max(0, (ringWorld(s.leg).z - s.camZ) / 1852 * 6.1).toFixed(1);
  // top-left mission block
  panel(ctx, 14, 12, 300, 118, 0.74);
  label(ctx, 'ALPINE GATES', 26, 38, 17, '#ffd166', null);
  label(ctx, 'GATE ' + (s.leg + 1) + '/7 · ' + leg.name.toUpperCase(), 26, 62, 13, '#ffffff', null);
  label(ctx, 'DIST ' + distNm + ' NM   ·   SCORE ' + s.score, 26, 86, 13, '#bfe3ff', null);
  const urg = s.fuel < 25 ? 'FUEL LOW' : (s.combo >= 3 ? 'COMBO x' + s.combo + ' HOT' : 'ON COURSE');
  label(ctx, urg, 26, 110, 13, s.fuel < 25 ? '#ff8a7a' : '#9be28a', null);
  label(ctx, weather.name.toUpperCase() + '  ·  WIND ' + (weather.drift * 2) + ' KT', 26, 128, 11, '#dfe9f5', null);
  // top-centre compass strip
  panel(ctx, w / 2 - 190, 12, 380, 52, 0.74);
  const hdg = Math.round(((s.heading % 360) + 360) % 360);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HDG ' + String(hdg).padStart(3, '0'), w / 2, 36);
  ctx.textAlign = 'left';
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  for (let d = -60; d <= 60; d += 10) {
    const x = w / 2 + d * 2.6;
    const deg = ((hdg + d) % 360 + 360) % 360;
    ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, d % 30 === 0 ? 54 : 49); ctx.stroke();
    if (d % 30 === 0) {
      ctx.fillStyle = '#dfe9f5';
      ctx.font = '10px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(deg).padStart(3, '0'), x, 62);
      ctx.textAlign = 'left';
    }
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(w / 2 - 6, 40); ctx.lineTo(w / 2 + 6, 40); ctx.lineTo(w / 2, 48); ctx.closePath(); ctx.fill();
  // top-right fuel bars (below the mute button)
  panel(ctx, w - 214, 60, 200, 86, 0.74);
  label(ctx, 'FUEL', w - 202, 84, 13, '#ffffff', null);
  for (let i = 0; i < 5; i++) {
    const filled = s.fuel > i * 20;
    ctx.fillStyle = filled ? (s.fuel < 25 ? '#ff5a4e' : '#37d67a') : 'rgba(255,255,255,0.22)';
    roundRect(ctx, w - 202 + i * 38, 94, 32, 16, 3);
    ctx.fill();
  }
  label(ctx, Math.round(s.fuel) + '%   LIVES ' + s.lives + '/3', w - 202, 134, 13, '#ffffff', null);
  // bottom instrument strip
  panel(ctx, 14, h - 78, w - 28, 64, 0.74);
  const items = [
    ['AIRSPEED', Math.round(s.speed) + ' KTS'],
    ['ALTITUDE', Math.round(s.alt) + ' FT'],
    ['THROTTLE', Math.round(s.throttle) + '%'],
    ['G-FORCE', s.g.toFixed(1) + ' G'],
    ['VERT SPEED', (s.vspeed >= 0 ? '+' : '') + Math.round(s.vspeed) + ' FPM'],
    ['TIME', s.timeStr],
    ['LEG PAR', LEGS[s.leg].par + 's'],
  ];
  let ix = 30;
  for (const [k, v] of items) {
    ctx.fillStyle = '#8fb8d8';
    ctx.font = '10px Verdana, sans-serif';
    ctx.fillText(k, ix, h - 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.fillText(v, ix, h - 32);
    ix += (w - 60) / items.length;
  }
  // circular gauge bottom-right
  const gx = w - 92, gy = h - 148, gr = 52;
  panel(ctx, gx - gr - 14, gy - gr - 14, gr * 2 + 28, gr * 2 + 28, 0.6);
  ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2);
  ctx.fillStyle = '#0b1526'; ctx.fill();
  ctx.strokeStyle = '#37d67a'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(gx, gy, gr - 6, -Math.PI * 0.75, -Math.PI * 0.75 + (Math.PI * 1.5 * s.throttle) / 100); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(gx, gy, gr - 6, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(Math.round(s.throttle), gx, gy + 2);
  ctx.font = '10px Verdana, sans-serif';
  ctx.fillStyle = '#8fb8d8';
  ctx.fillText('THR %', gx, gy + 18);
  ctx.textAlign = 'left';
  // combo badge
  if (s.combo >= 2) {
    panel(ctx, w / 2 - 70, 76, 140, 34, 0.8);
    label(ctx, 'COMBO x' + s.combo, w / 2 - 52, 100, 16, '#ffd166', null);
  }
  // leg progress dots
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i < s.leg ? '#37d67a' : i === s.leg ? '#ffd21a' : 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.arc(w / 2 - 90 + i * 30, h - 92, 7, 0, Math.PI * 2); ctx.fill();
  }
}

// ---- cockpit ---------------------------------------------------------------------
export function drawCockpit(ctx, s, w, h) {
  // the flight scene is already drawn behind; this adds the canopy frame and
  // the lit instrument panel over it.
  // canopy frame
  ctx.strokeStyle = '#2a2f38';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(60, 40); ctx.lineTo(w - 60, 40); ctx.lineTo(w - 30, h * 0.62); ctx.lineTo(30, h * 0.62);
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a5568';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(w / 2, 40); ctx.lineTo(w / 2, h * 0.62); ctx.stroke();
  // glare streak on the canopy
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(180, 60); ctx.lineTo(420, h * 0.5); ctx.stroke();
  // instrument panel — a real panel, not a flat bar
  const py = h * 0.62;
  const pg = ctx.createLinearGradient(0, py, 0, h);
  pg.addColorStop(0, '#232a35'); pg.addColorStop(1, '#12161e');
  ctx.fillStyle = pg;
  ctx.fillRect(0, py, w, h - py);
  ctx.strokeStyle = '#3a4556'; ctx.lineWidth = 2;
  ctx.strokeRect(4, py + 4, w - 8, h - py - 8);
  // glowing gauges
  const gauges = [
    { x: 150, label: 'AIRSPEED', val: Math.round(s.speed), unit: 'KTS', frac: s.speed / 320 },
    { x: 330, label: 'ALTITUDE', val: Math.round(s.alt), unit: 'FT', frac: s.alt / 900 },
    { x: 510, label: 'HEADING', val: Math.round(((s.heading % 360) + 360) % 360), unit: 'DEG', frac: (((s.heading % 360) + 360) % 360) / 360 },
    { x: 690, label: 'FUEL', val: Math.round(s.fuel), unit: '%', frac: s.fuel / 100 },
    { x: 870, label: 'VERT SPEED', val: Math.round(s.vspeed), unit: 'FPM', frac: clamp((s.vspeed + 800) / 1600, 0, 1) },
  ];
  for (const g of gauges) {
    const cy = py + 92;
    ctx.beginPath(); ctx.arc(g.x, cy, 62, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0f18'; ctx.fill();
    ctx.strokeStyle = '#5a6b80'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = '#37d67a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(g.x, cy, 52, -Math.PI * 0.75, -Math.PI * 0.75 + Math.PI * 1.5 * clamp(g.frac, 0, 1)); ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      ctx.strokeStyle = '#c8d4e0'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.x + Math.cos(a) * 46, cy + Math.sin(a) * 46);
      ctx.lineTo(g.x + Math.cos(a) * 52, cy + Math.sin(a) * 52);
      ctx.stroke();
    }
    const na = -Math.PI * 0.75 + Math.PI * 1.5 * clamp(g.frac, 0, 1);
    ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(g.x, cy); ctx.lineTo(g.x + Math.cos(na) * 44, cy + Math.sin(na) * 44); ctx.stroke();
    ctx.fillStyle = '#7fd4ff';
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(g.val), g.x, cy + 8);
    ctx.fillStyle = '#8fb8d8';
    ctx.font = '11px Verdana, sans-serif';
    ctx.fillText(g.label + ' ' + g.unit, g.x, cy + 82);
    ctx.textAlign = 'left';
  }
  // centre stick with a gloved hand
  ctx.fillStyle = '#1c222c';
  ctx.beginPath(); ctx.ellipse(1090, h - 60, 26, 60, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a4556';
  ctx.fillRect(1082, py + 60, 16, 90);
  // glove: palm + fingers wrapped on the stick
  ctx.fillStyle = '#5a4632';
  ctx.beginPath(); ctx.ellipse(1090, py + 118, 34, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b563e';
  for (let f = 0; f < 4; f++) {
    roundRect(ctx, 1062 + f * 15, py + 96, 12, 34, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#5a4632';
  ctx.beginPath(); ctx.ellipse(1052, py + 122, 14, 22, 0.5, 0, Math.PI * 2); ctx.fill();
  // warning lights row
  const lights = [['GEAR', '#37d67a'], ['FLAPS', '#ffd166'], ['FUEL', s.fuel < 25 ? '#ff5a4e' : '#37d67a'], ['NAV', '#37d67a']];
  lights.forEach(([t, c], i) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(1140 + i * 30, py + 26, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8fb8d8';
    ctx.font = '9px Verdana, sans-serif';
    ctx.fillText(t, 1130 + i * 30, py + 46);
  });
  label(ctx, 'COCKPIT · GATE ' + (s.leg + 1) + '/7', 30, 92, 14, '#ffffff');
}

// ---- screens ----------------------------------------------------------------------
export function drawTitle(ctx, s, w, h, t) {
  // dark gradient veil over the live valley scene
  const vg = ctx.createLinearGradient(0, 0, 0, h);
  vg.addColorStop(0, 'rgba(6,14,28,0.55)');
  vg.addColorStop(0.5, 'rgba(6,14,28,0.25)');
  vg.addColorStop(1, 'rgba(6,14,28,0.72)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  panel(ctx, 40, 36, 560, 150, 0.78);
  label(ctx, 'ALPINE GATES', 62, 92, 44, '#ffd166', null);
  label(ctx, 'Seven Gates Over the Snow Valley — a Dawn Ring Run', 62, 126, 15, '#ffffff', null);
  label(ctx, 'A Falcon-style jet · one valley · seven glowing gates · one runway', 62, 154, 13, '#bfe3ff', null);
  // legs list
  panel(ctx, 40, 204, 560, 268, 0.78);
  label(ctx, 'THE SEVEN LEGS', 62, 234, 15, '#7fd4ff', null);
  LEGS.forEach((leg, i) => {
    const y = 262 + i * 30;
    ctx.fillStyle = i === 0 ? '#ffd21a' : '#37d67a';
    ctx.beginPath(); ctx.arc(74, y - 5, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText((i + 1) + '  ' + leg.name, 92, y);
    ctx.fillStyle = '#8fb8d8';
    ctx.font = '12px Verdana, sans-serif';
    ctx.fillText('par ' + leg.par + 's', 480, y);
  });
  // save slots
  panel(ctx, 40, 488, 560, 120, 0.78);
  label(ctx, 'SAVE SLOTS  —  click a slot to save your run', 62, 516, 13, '#7fd4ff', null);
  for (let i = 0; i < 3; i++) {
    const x = 62 + i * 172;
    ctx.fillStyle = s.saveSlot === i ? '#ffd166' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, x, 530, 156, 58, 8);
    ctx.fill();
    ctx.fillStyle = s.saveSlot === i ? '#0b1526' : '#ffffff';
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText('SLOT ' + (i + 1), x + 14, 556);
    ctx.font = '12px Verdana, sans-serif';
    ctx.fillText(s.saves[i] || 'empty', x + 14, 576);
  }
  // right column: crew + controls + best time
  panel(ctx, 640, 36, 600, 330, 0.78);
  label(ctx, 'YOUR CREW', 662, 66, 15, '#7fd4ff', null);
  CREW.forEach((c, i) => {
    const y = 92 + i * 58;
    ctx.fillStyle = c.colour;
    ctx.beginPath(); ctx.arc(682, y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0b1526';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.name[0], 682, y + 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.fillText(c.name + ' — ' + c.role, 706, y - 2);
    ctx.fillStyle = '#bfe3ff';
    ctx.font = 'italic 12px Verdana, sans-serif';
    ctx.fillText('"' + c.quote + '"', 706, y + 16);
  });
  panel(ctx, 640, 382, 600, 226, 0.78);
  label(ctx, 'CONTROLS', 662, 412, 15, '#7fd4ff', null);
  const controls = [
    'Arrows / WASD — steer the jet',
    'Shift / Ctrl — throttle up / down',
    'C — cockpit view    M — mute sound',
    'H — hangar shop    Enter — start / continue',
    'Fly through each yellow gate in order.',
    'Miss a gate: lose time, not a life.',
  ];
  controls.forEach((c, i) => {
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillText(c, 662, 438 + i * 24);
  });
  label(ctx, 'BEST TIME: ' + (s.bestTime || '— no run yet —') + '    ·    RIVAL GHOST: RAJAWALI', 662, 590, 12, '#ffd166', null);
  panel(ctx, 40, 624, 1200, 56, 0.85);
  label(ctx, 'PRESS ENTER TO FLY  —  or click a save slot, then Enter', 62, 660, 16, '#ffd166', null);
}

export function drawBriefing(ctx, s, w, h) {
  ctx.fillStyle = 'rgba(6,14,28,0.82)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, 240, 120, 800, 420, 0.92);
  label(ctx, 'BRIEFING — LEG ' + (s.leg + 1) + ': ' + LEGS[s.leg].name.toUpperCase(), 270, 168, 22, '#ffd166', null);
  label(ctx, LEGS[s.leg].note, 270, 200, 15, '#ffffff', null);
  label(ctx, GHOST_TAUNT, 270, 240, 14, '#e8f2ff', null);
  label(ctx, 'TOWER: ' + CREW[1].quote, 270, 276, 14, '#bfe3ff', null);
  label(ctx, 'COMMANDER: ' + CREW[2].quote, 270, 312, 14, '#bfe3ff', null);
  label(ctx, 'MECHANIC: ' + CREW[3].quote, 270, 348, 14, '#bfe3ff', null);
  label(ctx, 'Par time ' + LEGS[s.leg].par + 's  ·  Fuel refills a little at each gate  ·  3 lives', 270, 396, 14, '#9be28a', null);
  label(ctx, 'PRESS ENTER TO TAKE OFF', 270, 470, 18, '#ffd166', null);
}

export function drawMap(ctx, s, w, h) {
  ctx.fillStyle = 'rgba(6,14,28,0.82)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, 190, 60, 900, 560, 0.92);
  label(ctx, 'ROUTE MAP — ALPINE VALLEY', 220, 108, 22, '#ffd166', null);
  // stylised valley map
  ctx.fillStyle = '#1d3a2a';
  roundRect(ctx, 230, 140, 820, 300, 10); ctx.fill();
  ctx.strokeStyle = '#5a8fd0'; ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(260, 380); ctx.bezierCurveTo(450, 300, 600, 420, 780, 320); ctx.bezierCurveTo(880, 280, 960, 340, 1020, 300);
  ctx.stroke();
  ctx.fillStyle = '#5a8fd0';
  ctx.beginPath(); ctx.ellipse(560, 350, 90, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dfe9f5';
  ctx.font = '12px Verdana, sans-serif';
  ctx.fillText('SUMMIT LAKE', 520, 354);
  // snow peaks
  for (let i = 0; i < 5; i++) {
    const px = 300 + i * 160;
    ctx.fillStyle = '#8fa8c8';
    ctx.beginPath(); ctx.moveTo(px - 60, 200); ctx.lineTo(px, 140 + (i % 2) * 14); ctx.lineTo(px + 60, 200); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(px - 16, 172); ctx.lineTo(px, 140 + (i % 2) * 14); ctx.lineTo(px + 16, 172); ctx.closePath(); ctx.fill();
  }
  LEGS.forEach((leg, i) => {
    const x = 280 + i * 118;
    const y = 380 - Math.sin(i * 0.9) * 60;
    ctx.fillStyle = i < s.leg ? '#37d67a' : i === s.leg ? '#ffd21a' : 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(x, y, i === s.leg ? 16 : 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0b1526';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x, y + 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = i === s.leg ? '#ffd166' : '#dfe9f5';
    ctx.font = '11px Verdana, sans-serif';
    ctx.fillText(leg.name, x - 34, y + 30);
  });
  label(ctx, 'NEXT: LEG ' + (s.leg + 1) + ' — ' + LEGS[s.leg].name + '   ·   SCORE ' + s.score + '   ·   POINTS ' + s.points, 230, 486, 15, '#ffffff', null);
  label(ctx, 'PRESS ENTER FOR THE NEXT LEG  ·  H FOR THE HANGAR SHOP', 230, 540, 16, '#ffd166', null);
}

export function drawHangar(ctx, s, w, h) {
  ctx.fillStyle = 'rgba(6,14,28,0.9)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, 30, 24, 1220, 672, 0.94);
  label(ctx, 'HANGAR SHOP — ALPINE AIRBASE', 56, 66, 22, '#ffd166', null);
  label(ctx, 'POINTS: ' + s.points + '   ·   Click an upgrade to buy it (1-8 keys work too)', 56, 94, 14, '#ffffff', null);
  UPGRADES.forEach((u, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 56 + col * 300, y = 116 + row * 150;
    const owned = s.upgrades.includes(u.id);
    ctx.fillStyle = owned ? 'rgba(55,214,122,0.25)' : 'rgba(255,255,255,0.09)';
    roundRect(ctx, x, y, 284, 132, 10); ctx.fill();
    ctx.strokeStyle = owned ? '#37d67a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText((i + 1) + '. ' + u.name, x + 14, y + 30);
    ctx.fillStyle = '#dfe9f5';
    ctx.font = '12px Verdana, sans-serif';
    ctx.fillText(u.desc, x + 14, y + 56);
    ctx.fillStyle = owned ? '#37d67a' : '#ffffff';
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText(owned ? 'INSTALLED' : u.price + ' PTS — BUY', x + 14, y + 92);
  });
  label(ctx, 'CREW ON DUTY', 56, 452, 15, '#7fd4ff', null);
  CREW.forEach((c, i) => {
    const x = 56 + i * 300;
    ctx.fillStyle = c.colour;
    ctx.beginPath(); ctx.arc(x + 16, 480, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0b1526';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.name[0], x + 16, 484);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.fillText(c.name, x + 40, 478);
    ctx.fillStyle = '#bfe3ff';
    ctx.font = 'italic 11px Verdana, sans-serif';
    ctx.fillText('"' + c.quote.slice(0, 42) + '…"', x + 40, 496);
  });
  label(ctx, 'PRESS ENTER TO RETURN TO THE ROUTE MAP  ·  ESC TO TITLE', 56, 560, 15, '#ffd166', null);
}

export function drawResults(ctx, s, w, h) {
  ctx.fillStyle = 'rgba(6,14,28,0.86)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, 240, 70, 800, 540, 0.94);
  label(ctx, 'RUN COMPLETE — ALPINE GATES', 270, 118, 24, '#ffd166', null);
  label(ctx, 'GRADE ' + s.grade + '   ·   TOTAL TIME ' + s.timeStr + '   ·   SCORE ' + s.score, 270, 156, 16, '#ffffff', null);
  label(ctx, 'POINTS EARNED: ' + s.points + '   ·   BEST TIME: ' + (s.bestTime || s.timeStr), 270, 186, 14, '#9be28a', null);
  label(ctx, 'PER-LEG TIMES', 270, 226, 14, '#7fd4ff', null);
  s.legTimes.forEach((lt, i) => {
    if (i >= 7) return;
    const y = 252 + i * 30;
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillText((i + 1) + '. ' + LEGS[i].name, 270, y);
    const bw = clamp((lt / 60) * 320, 30, 320);
    ctx.fillStyle = lt <= LEGS[i].par ? '#37d67a' : '#ffd166';
    ctx.fillRect(480, y - 12, bw, 14);
    ctx.fillStyle = '#dfe9f5';
    ctx.fillText(lt.toFixed(1) + 's  (par ' + LEGS[i].par + 's)', 480 + bw + 10, y);
  });
  label(ctx, 'FEATS', 270, 492, 14, '#7fd4ff', null);
  const feats = [
    ['All 7 gates flown', s.legTimes.length >= 7],
    ['No crash this run', s.crashes === 0],
    ['Combo x4 reached', s.maxCombo >= 4],
    ['Landed on the runway', s.landed],
    ['Beat the ghost RAJAWALI', s.score >= 1400],
  ];
  feats.forEach(([f, done], i) => {
    ctx.fillStyle = done ? '#37d67a' : 'rgba(255,255,255,0.4)';
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillText((done ? '✓ ' : '○ ') + f, 270 + (i % 2) * 380, 518 + Math.floor(i / 2) * 26);
  });
  label(ctx, 'PRESS ENTER TO FLY AGAIN  ·  H FOR THE HANGAR', 270, 580, 15, '#ffd166', null);
}

export function drawCrash(ctx, s, w, h) {
  ctx.fillStyle = 'rgba(40,8,8,0.82)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, 300, 200, 680, 260, 0.94);
  label(ctx, 'CRASH — ' + s.crashCause, 330, 252, 24, '#ff8a7a', null);
  label(ctx, 'The jet is down, but the pilot walked away. The valley waits.', 330, 292, 15, '#ffffff', null);
  label(ctx, 'MECHANIC: ' + CREW[3].quote, 330, 328, 14, '#bfe3ff', null);
  label(ctx, 'LIVES LEFT: ' + s.lives + '   ·   LEG ' + (s.leg + 1) + ' RESTARTS', 330, 366, 14, '#ffd166', null);
  label(ctx, 'PRESS ENTER TO RETRY THE LEG', 330, 420, 17, '#ffd166', null);
}

export function drawCrashOut(ctx, s, w, h) {
  ctx.fillStyle = 'rgba(40,8,8,0.88)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, 300, 220, 680, 220, 0.94);
  label(ctx, 'OUT OF LIVES', 330, 272, 26, '#ff8a7a', null);
  label(ctx, 'Three crashes, one valley. Rest, refuel, and come back at dawn.', 330, 312, 15, '#ffffff', null);
  label(ctx, 'PRESS ENTER TO RETURN TO THE TITLE SCREEN', 330, 380, 16, '#ffd166', null);
}
