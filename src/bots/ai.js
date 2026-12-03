/* Robots : réseau de navigation (grille sur les sols praticables), A*, zones touchables, comportement par niveau. Sans three : testé par node. */
import { hitAny, groundAt, clear, rayBox, raySphere } from '../core/phys.js';
import { makeBody, step, P, height, eyeY } from '../player/controller.js';
import { Gun } from '../weapons/data.js';

export const DIFF = {
  recrue: { name: 'Recrue', hp: 80, react: 0.9, spread: 0.05, dmg: 0.4, burst: [2, 4], pause: [1.1, 1.9], strafe: 0, cover: 0, flank: 0, speed: 0.72, jump: 0, turn: 3, fov: 100, head: 0, visor: 0x7fd18b },
  soldat: { name: 'Soldat', hp: 100, react: 0.6, spread: 0.05, dmg: 0.4, burst: [3, 6], pause: [0.6, 1.2], strafe: 0.5, cover: 0.4, flank: 0.25, speed: 0.88, jump: 0, turn: 5, fov: 120, head: 0.1, visor: 0xe8d36a },
  veteran: { name: 'Vétéran', hp: 110, react: 0.38, spread: 0.04, dmg: 0.52, burst: [4, 8], pause: [0.4, 0.8], strafe: 1, cover: 0.7, flank: 0.5, speed: 1, jump: 0.12, turn: 8, fov: 140, head: 0.2, visor: 0xf08a3c },
  elite: { name: 'Élite', hp: 125, react: 0.22, spread: 0.032, dmg: 0.65, burst: [5, 10], pause: [0.25, 0.5], strafe: 1, cover: 0.9, flank: 0.8, speed: 1.05, jump: 0.3, turn: 12, fov: 160, head: 0.3, visor: 0xe0453a },
};
export const DIFF_IDS = Object.keys(DIFF);

/* ---------- navigation ---------- */
const bodyFree = (B, x, y, z, r = 0.32) => !hitAny(B, x - r, y + 0.47, z - r, x + r, y + P.h - 0.05, z + r); // au-dessus d'une marche franchissable
function walkable(B, a, b) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / 0.25); let y = a.y;
  for (let i = 1; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, g = groundAt(B, x, z, y, 0.47);
    if (!(g > y - 0.47) || hitAny(B, x - 0.3, g + 0.47, z - 0.3, x + 0.3, g + P.h - 0.05, z + 0.3)) return false; y = g; // marches de moins de 0,47 m : franchies par le contrôleur
  }
  return Math.abs(y - b.y) < 0.05;
}
export function buildNav(map, stepM = 2) {
  const B = map.boxes, nodes = [], cell = new Map(), surf = B.filter((b) => b.walk || b.m === 'sol');
  const xs = map.W / 2, zc = map.zc || 0, zs = map.D / 2;
  for (let i = 0, x = -xs + 1.25; x < xs - 0.5; i++, x += stepM) for (let j = 0, z = zc - zs + 1.25; z < zc + zs - 0.5; j++, z += stepM) {
    for (const s of surf) {
      if (x < s.x0 + 0.2 || x > s.x1 - 0.2 || z < s.z0 + 0.2 || z > s.z1 - 0.2) continue;
      const y = s.y1; if (groundAt(B, x, z, y + 0.01, 0.02) !== y || !bodyFree(B, x, y, z) || nodes.some((n) => n.i === i && n.j === j && Math.abs(n.y - y) < 0.1)) continue;
      const n = { id: nodes.length, x, y, z, i, j, nb: [] }; nodes.push(n); const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(n);
    }
  }
  for (const a of nodes) for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
    if (!di && !dj) continue; for (const b of cell.get(a.i + di + ',' + (a.j + dj)) || []) if (b.id > a.id && walkable(B, a, b) && walkable(B, b, a)) { a.nb.push(b.id); b.nb.push(a.id); }
  }
  return { nodes };
}
export function nearest(nav, p, B) {
  let best = null, bd = Infinity;
  for (const n of nav.nodes) { if (!n.nb.length) continue; const d = (n.x - p.x) ** 2 + ((n.y - p.y) * 3) ** 2 + (n.z - p.z) ** 2; if (d < bd && (!B || d > 30 || clear(B, { x: p.x, y: p.y + 0.8, z: p.z }, { x: n.x, y: n.y + 0.8, z: n.z }))) { bd = d; best = n; } }
  return best;
}
export function path(nav, a, b) { // A* : liste de nœuds de a à b, ou null
  if (!a || !b) return null; const N = nav.nodes, g = new Map([[a.id, 0]]), from = new Map(), open = [a.id], h = (n) => Math.hypot(n.x - b.x, n.y - b.y, n.z - b.z), f = new Map([[a.id, h(a)]]), closed = new Set();
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (f.get(open[i]) < f.get(open[bi])) bi = i;
    const cur = open.splice(bi, 1)[0]; if (cur === b.id) { const out = [N[cur]]; let c = cur; while (from.has(c)) { c = from.get(c); out.unshift(N[c]); } return out; }
    closed.add(cur); const cn = N[cur];
    for (const id of cn.nb) { if (closed.has(id)) continue; const n = N[id], s = g.get(cur) + Math.hypot(n.x - cn.x, n.y - cn.y, n.z - cn.z); if (s < (g.get(id) ?? Infinity)) { g.set(id, s); from.set(id, cur); f.set(id, s + h(n)); if (!open.includes(id)) open.push(id); } }
  }
  return null;
}
export function reachable(nav, a) { const seen = new Set([a.id]), st = [a.id]; while (st.length) for (const id of nav.nodes[st.pop()].nb) if (!seen.has(id)) { seen.add(id); st.push(id); } return seen; }

/* ---------- zones touchables (mêmes cotes que le modèle) ---------- */
export function zones(body) {
  const k = height(body) / P.h, p = body.p;
  return { head: { c: { x: p.x, y: p.y + 1.62 * k, z: p.z }, r: 0.2 }, body: { x0: p.x - 0.27, x1: p.x + 0.27, y0: p.y + 0.92 * k, y1: p.y + 1.47 * k, z0: p.z - 0.27, z1: p.z + 0.27 }, legs: { x0: p.x - 0.22, x1: p.x + 0.22, y0: p.y, y1: p.y + 0.92 * k, z0: p.z - 0.22, z1: p.z + 0.22 } };
}
// rayon contre un corps : { t, zone } ou null
export function hitBody(body, o, d, max = Infinity) {
  const Z = zones(body); let best = null; const th = raySphere(o, d, Z.head.c, Z.head.r);
  if (th !== null && th < max) best = { t: th, zone: 'head' };
  for (const k of ['body', 'legs']) { const h = rayBox(o, d, Z[k], best ? best.t : max); if (h) best = { t: h.t, zone: k }; }
  return best;
}

/* ---------- comportement ---------- */
const R = (a, b, rnd) => a + (b - a) * rnd();
export function makeBot(id, diff, sp, opts = {}) {
  const d = DIFF[diff]; const b = makeBody(sp.x, sp.y, sp.z);
  return { id, diff, d, body: b, yaw: opts.yaw ?? Math.random() * 6.28, pitch: 0, hp: d.hp, gun: new Gun(opts.gun || 'fusil'), state: 'patrol', path: null, pi: 0, senseT: 0, see: false, seenT: 0, lostT: 9, last: null, strafe: 1, strafeT: 0, burst: 0, pauseT: 0.5, alert: 0, dead: false, deadT: 0, stuckT: 0, stuckP: { x: sp.x, z: sp.z }, repath: 0, coverT: 0, unarmed: !!opts.unarmed, home: { ...sp }, walk: 0, kills: 0 };
}
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283185; while (d < -Math.PI) d += 6.283185; return d; };
function goTo(bot, nav, B, target) { bot.path = path(nav, nearest(nav, bot.body.p, B), nearest(nav, target, B)); bot.pi = 1; bot.repath = 1.2 + Math.random(); }

// ctx : { B, nav, rnd, player: { body, alive, speed }, shoot(bot, o, d) }
export function think(bot, dt, ctx) {
  const b = bot.body, d = bot.d, pl = ctx.player, rnd = ctx.rnd, B = ctx.B, eye = { x: b.p.x, y: eyeY(b), z: b.p.z };
  bot.gun.update(dt); bot.alert -= dt; bot.repath -= dt; bot.coverT -= dt;
  const pe = { x: pl.body.p.x, y: eyeY(pl.body), z: pl.body.p.z }, pc = { x: pe.x, y: pl.body.p.y + 1.15 * height(pl.body) / P.h, z: pe.z };
  const dx = pe.x - eye.x, dz = pe.z - eye.z, dist = Math.hypot(dx, dz), toYaw = Math.atan2(-dx, -dz);
  // perception (toutes les 0,12 s)
  bot.senseT -= dt;
  if (bot.senseT <= 0) {
    bot.senseT = 0.12; const inFov = Math.abs(angDiff(toYaw, bot.yaw)) < d.fov * Math.PI / 360 || dist < 5 || bot.alert > 0;
    bot.see = pl.alive && !bot.unarmed && inFov && dist < 90 && (clear(B, eye, pe) || clear(B, eye, pc));
  }
  if (bot.see) { bot.last = { ...pl.body.p }; bot.seenT += dt; bot.lostT = 0; } else { bot.seenT = Math.max(0, bot.seenT - dt * 1.5); bot.lostT += dt; }
  let wantYaw = bot.yaw, mx = 0, my = 0, jump = false, crouch = false;
  const follow = () => { // suit le chemin, renvoie la direction monde
    if (!bot.path || bot.pi >= bot.path.length) return null; const n = bot.path[bot.pi], ex = n.x - b.p.x, ez = n.z - b.p.z;
    if (Math.hypot(ex, ez) < 0.7 && Math.abs(n.y - b.p.y) < 0.6) { bot.pi++; return follow(); } const L = Math.hypot(ex, ez) || 1; return { x: ex / L, z: ez / L };
  };
  // états
  if (bot.unarmed) { // robot d'esquive du stand : pas de tir, pas de suivi
    bot.strafeT -= dt; if (bot.strafeT <= 0) { bot.strafe = rnd() < 0.5 ? -1 : 1; bot.strafeT = R(0.4, 1.2, rnd); if (d.jump && rnd() < 0.3) jump = true; crouch = rnd() < 0.15; }
    const back = b.p.x - bot.home.x; if (Math.abs(back) > 4) bot.strafe = -Math.sign(back); wantYaw = toYaw; mx = bot.strafe;
  } else if (bot.see || (bot.state === 'engage' && bot.lostT < 1.2)) {
    if (bot.state !== 'cover' || bot.coverT <= 0) bot.state = 'engage';
    wantYaw = toYaw;
    if (bot.state === 'cover') { const w = follow(); if (w) { my = w.x * -Math.sin(bot.yaw) + w.z * -Math.cos(bot.yaw); mx = w.x * Math.cos(bot.yaw) - w.z * Math.sin(bot.yaw); } }
    else {
      bot.strafeT -= dt; if (bot.strafeT <= 0) { bot.strafe = rnd() < 0.5 ? -1 : 1; bot.strafeT = R(0.5, 1.4, rnd); if (rnd() < d.jump) jump = true; }
      mx = d.strafe > 0 ? bot.strafe * Math.min(1, d.strafe + 0.2) : 0; my = dist > 24 ? 1 : dist < 6 ? -0.7 : 0;
      if (!bot.see && bot.last && bot.repath <= 0) goTo(bot, ctx.nav, B, bot.last); // pas à chaque image : A* coûteux
      // tir : après le temps de réaction, par rafales, seulement si le regard est sur la cible
      const err = Math.abs(angDiff(toYaw, bot.yaw));
      if (bot.see && bot.seenT >= d.react && err < 0.2) {
        bot.pauseT -= dt;
        if (bot.burst <= 0 && bot.pauseT <= 0) bot.burst = Math.round(R(d.burst[0], d.burst[1], rnd));
        if (bot.burst > 0 && bot.gun.fire()) {
          bot.burst--; if (bot.burst <= 0) bot.pauseT = R(d.pause[0], d.pause[1], rnd);
          const aim = rnd() < d.head ? pe : pc, sp = d.spread * (1 + (pl.speed || 0) / 7) + bot.gun.w.hip * 0.25, tx = aim.x - eye.x, ty = aim.y - eye.y, tz = aim.z - eye.z, L = Math.hypot(tx, ty, tz);
          const a = rnd() * 6.283, r = sp * Math.sqrt(rnd()), ux = -tz / (Math.hypot(tx, tz) || 1), uz = tx / (Math.hypot(tx, tz) || 1);
          const dir = { x: tx / L + ux * Math.cos(a) * r, y: ty / L + Math.sin(a) * r, z: tz / L + uz * Math.cos(a) * r }, dl = Math.hypot(dir.x, dir.y, dir.z);
          ctx.shoot(bot, eye, { x: dir.x / dl, y: dir.y / dl, z: dir.z / dl });
        }
      }
      if (bot.gun.ammo === 0 && bot.gun.reload() && rnd() < d.cover) toCover(bot, ctx, pe);
      else if (bot.hp < d.hp * 0.35 && !bot.hurtCover && rnd() < d.cover) { bot.hurtCover = true; toCover(bot, ctx, pe); }
    }
  } else if (bot.state !== 'hunt' && (bot.state === 'engage' || bot.state === 'cover' || (bot.alert > 0 && bot.last))) {
    bot.state = 'hunt'; let tgt = bot.last || pl.body.p;
    if (rnd() < d.flank) { const s = rnd() < 0.5 ? -1 : 1, L = Math.max(1, dist); tgt = { x: tgt.x + (-dz / L) * 8 * s, y: tgt.y, z: tgt.z + (dx / L) * 8 * s }; }
    goTo(bot, ctx.nav, B, tgt);
  } else if (bot.state === 'hunt') {
    const w = follow(); if (!w) { bot.state = 'patrol'; bot.path = null; } else { wantYaw = Math.atan2(-w.x, -w.z); my = 1; }
  } else { // ronde
    const w = follow(); if (!w || bot.repath < -8) { const N = ctx.nav.nodes, n = N[(rnd() * N.length) | 0]; if (n.nb.length) goTo(bot, ctx.nav, B, n); } else { wantYaw = Math.atan2(-w.x, -w.z); my = 0.55; }
    if (bot.gun.ammo < bot.gun.w.mag) bot.gun.reload();
  }
  if (bot.gun.ammo === 0) bot.gun.reload();
  // rotation limitée, puis mouvement par le même contrôleur que le joueur
  const e = angDiff(wantYaw, bot.yaw), turn = d.turn * dt; bot.yaw += Math.max(-turn, Math.min(turn, e * Math.min(1, dt * 10)));
  if (bot.see) { const ty = pe.y - eye.y; bot.pitch = Math.atan2(ty, Math.max(0.1, dist)); }
  bot.stuckT += dt; if (bot.stuckT > 1) { if (Math.hypot(b.p.x - bot.stuckP.x, b.p.z - bot.stuckP.z) < 0.3 && (mx || my)) { jump = true; bot.repath = 0; if (bot.state === 'hunt' && bot.last) goTo(bot, ctx.nav, B, bot.last); } bot.stuckT = 0; bot.stuckP = { x: b.p.x, z: b.p.z }; }
  const sp = d.speed; step(b, { mx: mx * sp, my: my * sp, yaw: bot.yaw, jump, crouch, sprint: false, dash: false }, dt, B);
  b.events.length = 0; bot.walk += Math.hypot(b.v.x, b.v.z) * dt;
}
function toCover(bot, ctx, pe) { // nœud proche hors de vue du joueur
  const b = bot.body; let best = null, bd = Infinity;
  for (const n of ctx.nav.nodes) {
    const dd = Math.hypot(n.x - b.p.x, n.z - b.p.z); if (dd > 14 || dd < 2 || dd > bd || !n.nb.length) continue;
    if (!clear(ctx.B, { x: n.x, y: n.y + 1.5, z: n.z }, pe)) { bd = dd; best = n; }
  }
  if (best) { bot.path = path(ctx.nav, nearest(ctx.nav, b.p, ctx.B), best); bot.pi = 1; bot.state = 'cover'; bot.coverT = bot.gun.w.reload + 0.6; }
}

// point de réapparition : hors de vue du joueur et à plus de 12 m si possible
export function pickSpawn(spawns, B, playerBody, rnd, avoid = []) {
  const pe = { x: playerBody.p.x, y: eyeY(playerBody), z: playerBody.p.z };
  const ok = spawns.filter((s) => Math.hypot(s.x - pe.x, s.z - pe.z) > 12 && !clear(B, { x: s.x, y: s.y + 1.6, z: s.z }, pe) && !avoid.some((a) => Math.hypot(a.x - s.x, a.z - s.z) < 1.5));
  if (ok.length) return ok[(rnd() * ok.length) | 0];
  return spawns.reduce((a, s) => (Math.hypot(s.x - pe.x, s.z - pe.z) > Math.hypot(a.x - pe.x, a.z - pe.z) ? s : a));
}
