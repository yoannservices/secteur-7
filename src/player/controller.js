/* Mouvement du joueur et des robots : course, saut, double saut, élan (Maj en l'air), glissade, course murale courte, saut mural.
   Pur (sans three) : testé par node test/logic.mjs. Sous-pas de 1/120 s : pas de traversée de boîte même à l'élan. */
import { overlaps, hitAny } from '../core/phys.js';

export const P = {
  r: 0.35, h: 1.8, hc: 1.1, eye: 1.62, eyec: 0.95, step: 0.46,
  walk: 5.6, sprint: 8.2, crouch: 2.8, accel: 70, air: 20, g: 20, fall: 40,
  jump: 6.6, dj: 6.0, buf: 0.12, coyote: 0.1,
  slideV: 11, slideT: 0.9, slideMin: 6.4, slideFric: 1.6,
  dashV: 13, dashCD: 1.6, dashT: 0.16,
  wallT: 1.4, wallG: 3.5, wallMin: 4.5, wallKeep: 6.5, wallUp: 1.5, wjUp: 6.4, wjOut: 6.5,
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function makeBody(x, y, z) {
  return { p: { x, y, z }, v: { x: 0, y: 0, z: 0 }, ground: false, crouch: false, slide: 0, dashCD: 0, dashT: 0, jumpBuf: 0, coyote: 0, canDouble: true, wall: null, wallT: 0, lastWall: '', lastJumpWall: '', crouchPrev: false, events: [] };
}
export const height = (b) => (b.crouch ? P.hc : P.h);
export const eyeY = (b) => b.p.y + (b.crouch ? P.eyec : P.eye);
const box6 = (p, h, dx = 0, dz = 0, y0 = 0, y1 = 0) => [p.x - P.r + dx, p.y + y0, p.z - P.r + dz, p.x + P.r + dx, p.y + h - y1, p.z + P.r + dz];
const free = (boxes, p, h) => !hitAny(boxes, ...box6(p, h));

function moveAxis(b, boxes, k, d, h, canStep) {
  if (!d) return null;
  const old = b.p[k]; b.p[k] += d; let hit = null, top = -Infinity;
  for (const o of boxes) if (overlaps(o, ...box6(b.p, h))) { hit = o; top = Math.max(top, o.y1); }
  if (!hit) return null;
  if (k !== 'y' && canStep && top > b.p.y && top - b.p.y <= P.step) { // marche d'escalier
    const y = b.p.y; b.p.y = top; if (free(boxes, b.p, h)) return null; b.p.y = y;
  }
  b.p[k] = old; // retour puis avance jusqu'au contact
  for (const o of boxes) {
    const a = box6(b.p, h); a[k === 'x' ? 0 : k === 'y' ? 1 : 2] += d; a[k === 'x' ? 3 : k === 'y' ? 4 : 5] += d;
    if (!overlaps(o, ...a)) continue;
    const lo = k === 'y' ? 0 : -P.r, hi = k === 'y' ? h : P.r;
    if (d > 0) d = Math.min(d, o[k + '0'] - (b.p[k] + hi)); else d = Math.max(d, o[k + '1'] - (b.p[k] + lo));
  }
  b.p[k] += d; return hit;
}

// mur touché sur le côté : normale (vers l'extérieur du mur) et clé du plan
function wallProbe(b, boxes, h, reach) {
  for (const [dx, dz] of DIRS) {
    const o = hitAny(boxes, ...box6(b.p, h, dx * reach, dz * reach, 0.3, 0.2));
    if (!o || o.norun || o.y1 - b.p.y < 1.2) continue;
    const plane = dx > 0 ? o.x0 : dx < 0 ? o.x1 : dz > 0 ? o.z0 : o.z1;
    return { nx: -dx, nz: -dz, key: (dx ? 'x' : 'z') + (dx + dz) + ':' + plane.toFixed(2) };
  }
  return null;
}

// I : { mx, my (-1..1, local), yaw, jump (appui), crouch (maintenu), sprint (maintenu), dash (appui) }
export function step(b, I, dt, boxes) {
  if (I.jump) b.jumpBuf = P.buf;
  const crouchHit = I.crouch && !b.crouchPrev; b.crouchPrev = !!I.crouch;
  const n = Math.max(1, Math.ceil(dt * 120 - 1e-9)), h = dt / n;
  for (let i = 0; i < n; i++) sub(b, I, h, boxes, i === 0 && crouchHit, i === 0 && I.dash);
}

function sub(b, I, h, boxes, crouchHit, dash) {
  const v = b.v, s = Math.sin(I.yaw), c = Math.cos(I.yaw);
  let wx = -s * I.my + c * I.mx, wz = -c * I.my - s * I.mx; const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
  b.dashCD -= h; b.dashT -= h; b.jumpBuf -= h; b.coyote -= h; b.slide -= h;
  const hs = Math.hypot(v.x, v.z), wasGround = b.ground;

  // glissade et accroupi
  if (crouchHit && b.ground && hs > P.slideMin) { const k = Math.max(hs, P.slideV) / hs; v.x *= k; v.z *= k; b.slide = P.slideT; b.events.push('slide'); }
  if (b.slide > 0 && (hs < 3.5 || !I.crouch)) b.slide = 0;
  if (I.crouch || b.slide > 0) b.crouch = true; else if (b.crouch && free(boxes, b.p, P.h)) b.crouch = false;
  const H = height(b);

  // course murale
  if (b.wall) {
    const w = wallProbe(b, boxes, H, 0.14);
    if (b.ground || !w || w.key !== b.wall.key || b.wallT <= 0 || I.my <= 0 || hs < 3) { b.lastWall = b.wall.key; b.wall = null; }
  } else if (!b.ground && !b.crouch && hs > P.wallMin && I.my > 0) {
    const w = wallProbe(b, boxes, H, 0.12);
    if (w && w.key !== b.lastWall && Math.abs((v.x * w.nx + v.z * w.nz) / hs) < 0.6) { b.wall = w; b.wallT = P.wallT; v.y = Math.max(Math.min(v.y, P.wallUp), -0.5); b.canDouble = true; b.events.push('wall'); }
  }

  // saut, saut mural, double saut
  if (b.jumpBuf > 0) {
    let wj = b.wall;
    if (b.ground || b.coyote > 0) { v.y = P.jump; b.ground = false; b.coyote = 0; b.jumpBuf = 0; b.slide = 0; b.events.push('jump'); }
    else if (wj || (wj = wallProbe(b, boxes, H, 0.3)) && wj.key !== b.lastJumpWall) {
      const vn = v.x * wj.nx + v.z * wj.nz; v.x += wj.nx * (P.wjOut - vn) + wx * 1.5; v.z += wj.nz * (P.wjOut - vn) + wz * 1.5; v.y = P.wjUp;
      b.lastJumpWall = b.lastWall = wj.key; b.wall = null; b.canDouble = true; b.jumpBuf = 0; b.events.push('walljump');
    } else if (b.canDouble) {
      const sp = Math.max(hs, P.walk); if (wl > 0.1) { v.x = v.x * 0.5 + wx * sp * 0.5; v.z = v.z * 0.5 + wz * sp * 0.5; }
      v.y = P.dj; b.canDouble = false; b.jumpBuf = 0; b.events.push('double');
    }
  }

  // élan (en l'air)
  if (dash && !b.ground && b.dashCD <= 0) {
    let dx = wx, dz = wz; if (wl < 0.1) { dx = -s; dz = -c; } const L = Math.hypot(dx, dz);
    v.x = dx / L * P.dashV; v.z = dz / L * P.dashV; v.y = Math.max(v.y, 0.8); b.dashCD = P.dashCD; b.dashT = P.dashT; b.wall = null; b.events.push('dash');
  }

  // vitesse horizontale
  if (b.wall) {
    const w = b.wall, vn = v.x * w.nx + v.z * w.nz; v.x -= w.nx * (vn + 0.5); v.z -= w.nz * (vn + 0.5); // collé au mur
    const ax = v.x + w.nx * 0.5, az = v.z + w.nz * 0.5, al = Math.hypot(ax, az); if (al > 0.01 && al < P.wallKeep) { v.x = ax * P.wallKeep / al - w.nx * 0.5; v.z = az * P.wallKeep / al - w.nz * 0.5; }
    v.y = Math.max(v.y - P.wallG * h, -2); b.wallT -= h;
  } else if (b.ground) {
    if (b.slide > 0) { const k = Math.max(0, 1 - P.slideFric * h); v.x *= k; v.z *= k; }
    else {
      const spd = b.crouch ? P.crouch : I.sprint && I.my > 0.3 ? P.sprint : P.walk, tx = wx * spd, tz = wz * spd, dx = tx - v.x, dz = tz - v.z, dl = Math.hypot(dx, dz), m = P.accel * h;
      if (dl <= m) { v.x = tx; v.z = tz; } else { v.x += dx / dl * m; v.z += dz / dl * m; }
    }
  } else if (wl > 0.01) {
    const cap = Math.max(Math.hypot(v.x, v.z), P.walk); v.x += wx * P.air * h; v.z += wz * P.air * h; const nh = Math.hypot(v.x, v.z); if (nh > cap) { v.x *= cap / nh; v.z *= cap / nh; }
  }
  if (!b.ground && !b.wall && b.dashT <= 0) v.y = Math.max(v.y - P.g * h, -P.fall);

  // déplacement et contacts
  if (moveAxis(b, boxes, 'x', v.x * h, H, wasGround)) v.x = 0;
  if (moveAxis(b, boxes, 'z', v.z * h, H, wasGround)) v.z = 0;
  const hy = moveAxis(b, boxes, 'y', v.y * h, H, false);
  b.ground = false;
  if (hy) { if (v.y < 0) { if (v.y < -9) b.events.push('land'); b.ground = true; } v.y = 0; }
  else if (wasGround && v.y <= 0 && moveAxis(b, boxes, 'y', -P.step, H, false)) b.ground = true; // descente de marche
  else if (wasGround && v.y <= 0) b.p.y += P.step;
  if (b.ground) { b.lastWall = b.lastJumpWall = ''; b.canDouble = true; b.wall = null; }
  else if (wasGround && v.y <= 0) b.coyote = P.coyote;
}
