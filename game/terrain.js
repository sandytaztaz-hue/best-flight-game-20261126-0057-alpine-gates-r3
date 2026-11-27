// Alpine Gates — software 3D terrain: a low-poly mountain valley with a lake,
// snow-capped layered ridges and an airbase runway, projected with a pinhole
// camera and painted back-to-front. Deterministic: every value comes from the
// height function and a small integer hash, never from Math.random.
export function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) % 10000) / 10000;
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Valley centre line wanders gently so the course curves.
export function valleyCentre(z) {
  return 70 * Math.sin(z * 0.0035) + 40 * Math.sin(z * 0.0013 + 1.7);
}

export const LAKE_Z0 = 1450;
export const LAKE_Z1 = 2150;
export const WATER_Y = 10;
export const RUNWAY_Z0 = 2400;
export const RUNWAY_Z1 = 2740;

export function terrainHeight(x, z) {
  const cx = valleyCentre(z);
  const d = Math.abs(x - cx);
  let h = 6 + Math.pow(Math.max(0, d - 70) / 230, 1.6) * 230;
  h += 26 * Math.sin(x * 0.021 + z * 0.013) + 14 * Math.sin(x * 0.047 - z * 0.029 + 2) + 8 * Math.sin(z * 0.05 + x * 0.011);
  h += 34 * Math.sin(z * 0.0019 + 0.6) * smooth(120, 260, d);
  // lake basin: valley floor dips below the water line
  const lake = smooth(LAKE_Z0 - 120, LAKE_Z0 + 60, z) * (1 - smooth(LAKE_Z1 - 60, LAKE_Z1 + 120, z));
  h -= 16 * lake * (1 - smooth(60, 160, d));
  // airbase plateau: flatten the valley floor for the runway
  const flat = smooth(RUNWAY_Z0 - 150, RUNWAY_Z0, z) * (1 - smooth(RUNWAY_Z1, RUNWAY_Z1 + 150, z));
  h = lerp(h, 4, flat * (1 - smooth(60, 130, d)));
  return h;
}

export function isWater(x, z) {
  return z > LAKE_Z0 && z < LAKE_Z1 && terrainHeight(x, z) < WATER_Y + 1;
}

// ---- camera ---------------------------------------------------------------
export function project(cam, x, y, z, w, h) {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const dz = z - cam.z;
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const x1 = dx * cy + dz * sy;
  const z1 = -dx * sy + dz * cy;
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const y2 = dy * cp - z1 * sp;
  const z2 = dy * sp + z1 * cp;
  if (z2 < 8) return null;
  const f = 620;
  return {
    x: w / 2 + (f * x1) / z2,
    y: h * 0.42 - (f * y2) / z2,
    d: z2,
  };
}

// ---- colour ----------------------------------------------------------------
function mix(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
function css(c, alpha) {
  return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (alpha === undefined ? 1 : alpha) + ')';
}
const SKY_HAZE = [188, 211, 234];

export function groundColour(x, z, hgt, weather) {
  const cx = valleyCentre(z);
  const d = Math.abs(x - cx);
  let c;
  if (z > LAKE_Z0 && z < LAKE_Z1 && hgt < WATER_Y + 1) {
    // lake water with a sky reflection tint
    const shimmer = 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.05);
    c = mix([38, 110, 160], [140, 190, 220], shimmer * 0.45);
  } else if (hgt > 168) {
    c = [238, 242, 248]; // snow
  } else if (hgt > 120) {
    c = mix([122, 116, 108], [238, 242, 248], smooth(120, 175, hgt) * 0.7); // rock into snow
  } else if (hgt > 78) {
    const f = hash2(Math.floor(x / 34), Math.floor(z / 34));
    c = f < 0.55 ? [52, 96, 58] : [66, 112, 62]; // forest patches
  } else if (d < 46) {
    c = [96, 138, 74]; // valley meadow
  } else {
    const f = hash2(Math.floor(x / 41), Math.floor(z / 41));
    c = f < 0.4 ? [58, 102, 60] : [88, 132, 72];
  }
  return c;
}

// ---- terrain render ---------------------------------------------------------
export function drawTerrain(ctx, cam, w, h, t, weather) {
  const rows = 26;
  const zStep = 27;
  const cols = 21;
  const xStep = 30;
  const x0 = cam.x - 300;
  // precompute projected grid
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const z = cam.z + 18 + r * zStep;
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const x = x0 + c * xStep;
      const hg = terrainHeight(x, z);
      row.push({ p: project(cam, x, hg, z, w, h), h: hg, x, z });
    }
    grid.push(row);
  }
  // painter's algorithm: far rows first
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      const a = grid[r][c], b = grid[r][c + 1], cc = grid[r + 1][c], d = grid[r + 1][c + 1];
      if (!a.p || !b.p || !cc.p || !d.p) continue;
      const mh = (a.h + b.h + cc.h + d.h) / 4;
      const mx = (a.x + b.x + cc.x + d.x) / 4;
      const mz = (a.z + b.z + cc.z + d.z) / 4;
      let col = groundColour(mx, mz, mh, weather);
      const dist = mz - cam.z;
      const haze = clamp((dist - 260) / 480, 0, 0.72) + (weather.haze || 0) * 0.25;
      col = mix(col, SKY_HAZE, clamp(haze, 0, 0.85));
      ctx.fillStyle = css(col);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y);
      ctx.lineTo(cc.p.x, cc.p.y);
      ctx.closePath();
      ctx.fill();
      // low-poly facet edge
      ctx.strokeStyle = 'rgba(20,30,50,0.07)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  // valley road: a dark ribbon along the valley floor, right of centre
  ctx.strokeStyle = 'rgba(52,52,56,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  let started = false;
  for (let r = 0; r <= rows; r++) {
    const z = cam.z + 18 + r * zStep;
    const p = project(cam, valleyCentre(z) + 58, terrainHeight(valleyCentre(z) + 58, z) + 1.5, z, w, h);
    if (!p) continue;
    if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

// ---- runway + airbase --------------------------------------------------------
export function drawRunway(ctx, cam, w, h, t) {
  const cx0 = valleyCentre(RUNWAY_Z0), cx1 = valleyCentre(RUNWAY_Z1);
  const hw = 24;
  const corners = [
    project(cam, cx0 - hw, 5, RUNWAY_Z0, w, h),
    project(cam, cx0 + hw, 5, RUNWAY_Z0, w, h),
    project(cam, cx1 + hw, 5, RUNWAY_Z1, w, h),
    project(cam, cx1 - hw, 5, RUNWAY_Z1, w, h),
  ];
  if (corners.every(Boolean)) {
    ctx.fillStyle = '#33373f';
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath(); ctx.fill();
    // centre dashes
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (let z = RUNWAY_Z0 + 30; z < RUNWAY_Z1; z += 60) {
      const p1 = project(cam, valleyCentre(z), 5.4, z, w, h);
      const p2 = project(cam, valleyCentre(z + 30), 5.4, z + 30, w, h);
      if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
    }
    // threshold bars
    ctx.fillStyle = '#ffffff';
    for (const s of [-1, 1]) {
      for (let k = -2; k <= 2; k++) {
        const z = s < 0 ? RUNWAY_Z0 + 14 : RUNWAY_Z1 - 14;
        const p = project(cam, valleyCentre(z) + k * 8, 5.4, z, w, h);
        if (p) ctx.fillRect(p.x - 3, p.y - 2, 6, 4);
      }
    }
    // approach lights
    for (let i = 0; i < 6; i++) {
      const z = RUNWAY_Z0 - 26 - i * 22;
      for (const s of [-1, 1]) {
        const p = project(cam, valleyCentre(z) + s * 12, 6, z, w, h);
        if (p) {
          ctx.fillStyle = i % 2 ? '#ff5a4e' : '#ffffff';
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    // runway number
    const np = project(cam, valleyCentre(RUNWAY_Z0 + 60), 5.4, RUNWAY_Z0 + 60, w, h);
    if (np) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px Verdana, sans-serif';
      ctx.fillText('27', np.x - 9, np.y + 5);
    }
  }
  // control tower + terminal + parked aircraft, left of the runway
  const tx = valleyCentre(RUNWAY_Z0 + 120) - 78;
  const tp = project(cam, tx, terrainHeight(tx, RUNWAY_Z0 + 120), RUNWAY_Z0 + 120, w, h);
  if (tp) {
    const s = clamp(420 / Math.max(1, tp.d), 0.4, 2.2);
    ctx.fillStyle = '#c8ccd4';
    ctx.fillRect(tp.x - 7 * s, tp.y - 62 * s, 14 * s, 62 * s);
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath(); ctx.arc(tp.x, tp.y - 66 * s, 12 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22384f';
    ctx.beginPath(); ctx.arc(tp.x, tp.y - 66 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa3b5';
    ctx.fillRect(tp.x + 16 * s, tp.y - 14 * s, 64 * s, 14 * s);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(tp.x + 16 * s, tp.y - 17 * s, 64 * s, 3 * s);
  }
  // parked aircraft
  for (let i = 0; i < 2; i++) {
    const px = valleyCentre(RUNWAY_Z0 + 210 + i * 90) + 66;
    const pz = RUNWAY_Z0 + 210 + i * 90;
    const pp = project(cam, px, terrainHeight(px, pz) + 2, pz, w, h);
    if (pp) {
      const s = clamp(300 / Math.max(1, pp.d), 0.35, 1.6);
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath(); ctx.ellipse(pp.x, pp.y, 26 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fd4ff';
      ctx.beginPath(); ctx.ellipse(pp.x + 9 * s, pp.y - 2 * s, 8 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---- ground vehicles on the valley road ---------------------------------------
export function drawGroundVehicles(ctx, cam, w, h, t) {
  const cols = ['#ffd166', '#7fd4ff', '#ff6b6b', '#e8e8e8'];
  for (let i = 0; i < 4; i++) {
    const z = cam.z + 120 + ((i * 173 + t * 22) % 520);
    const x = valleyCentre(z) + 58;
    const p = project(cam, x, terrainHeight(x, z) + 3, z, w, h);
    if (!p) continue;
    const s = clamp(260 / Math.max(1, p.d), 0.4, 2);
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(p.x - 5 * s, p.y - 3 * s, 10 * s, 5 * s);
  }
}
