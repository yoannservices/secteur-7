// node test/logic.mjs : mouvement, collisions, maps, navigation, armes, robots, sauvegarde (sans navigateur)
import assert from 'node:assert/strict';
import { box, ray, rayBox, clear, hitAny } from '../src/core/phys.js';
import { makeBody, step, P } from '../src/player/controller.js';
import { MAPS, COURSE, MEDALS } from '../src/maps/maps.js';
import { WEAPONS, Gun, damage, PRIMARY, SECONDARY } from '../src/weapons/data.js';
import { buildNav, nearest, reachable, path, makeBot, think, hitBody, pickSpawn, DIFF } from '../src/bots/ai.js';
import { clean, record, buyMod, fitMod, owns } from '../src/core/save.js';
import { stats, SLOTS, SLOTS_OF, price, earn, bars } from '../src/weapons/mods.js';

const DT = 1 / 60, floor = [box(0, -1, 0, 400, 1, 400, 'sol')];
const run = (b, boxes, secs, inp) => { for (let t = 0; t < secs; t += DT) step(b, typeof inp === 'function' ? inp(t, b) : inp, DT, boxes); };
const I = (o = {}) => ({ mx: 0, my: 0, yaw: 0, jump: false, crouch: false, sprint: false, dash: false, ...o });
const settle = (b, boxes) => run(b, boxes, 0.3, I());

// saut : environ 1,1 m ; double saut une seule fois, total environ 2 m
{
  const b = makeBody(0, 0, 0); settle(b, floor); assert.ok(b.ground);
  let top = 0, jumps = 0; run(b, floor, 2, (t) => { top = Math.max(top, b.p.y); return I({ jump: t < DT }); });
  assert.ok(top > 1.0 && top < 1.2, 'saut ' + top);
  const c = makeBody(0, 0, 0); settle(c, floor); top = 0; c.events.length = 0;
  run(c, floor, 2.5, (t) => { top = Math.max(top, c.p.y); return I({ jump: t < DT || Math.abs(t - 0.3) < DT / 2 || Math.abs(t - 0.5) < DT / 2 }); });
  jumps = c.events.filter((e) => e === 'double').length; assert.equal(jumps, 1, 'un seul double saut'); assert.ok(top > 1.8 && top < 2.3, 'double ' + top);
}
// élan : rechargé en 1,6 s, seulement en l'air
{
  const b = makeBody(0, 0, 0); settle(b, floor); run(b, floor, 0.1, I({ dash: true })); assert.ok(!b.events.includes('dash'), 'pas d’élan au sol');
  run(b, floor, 0.2, (t) => I({ jump: t < DT })); run(b, floor, DT, I({ dash: true, my: 1 })); assert.ok(b.events.includes('dash'));
  b.events.length = 0; run(b, floor, DT, I({ dash: true, my: 1 })); assert.ok(!b.events.includes('dash'), 'recharge');
}
// pas de traversée : élan contre la boîte la plus fine (garde-corps de 10 cm), chute à pleine vitesse sur une passerelle de 30 cm
{
  const rail = [...floor, box(0, 0, -3, 10, 3, 0.1, 'acier')], b = makeBody(0, 1.5, 0); b.v.z = -P.dashV * 1.5; b.dashT = 9;
  run(b, rail, 1, (t) => I({ my: 1 })); assert.ok(b.p.z > -3, 'traversée du garde-corps ' + b.p.z);
  const cw = [box(0, 4.2, 0, 4, 0.3, 4, 'acier')], c = makeBody(0, 30, 0); c.v.y = -P.fall; run(c, cw, 2, I()); assert.ok(Math.abs(c.p.y - 4.5) < 0.01 && c.ground, 'passerelle ' + c.p.y);
}
// escalier : on monte des marches de 0,45 m en marchant
{
  const st = [...floor]; for (let i = 0; i < 6; i++) st.push(box(0, 0, -2 - i * 0.5, 2, (i + 1) * 0.45, 0.5));
  const b = makeBody(0, 0, 0); settle(b, st); let top = 0; run(b, st, 1.6, () => { top = Math.max(top, b.p.y); return I({ my: 1 }); }); assert.ok(top > 2.6, 'escalier ' + top);
}
// course murale : environ 1,4 s, perd de la hauteur ; pas deux fois le même mur ; saut mural pas deux fois du même mur
const wallRun = () => {
  const W = [box(0, -1, 4, 4, 1, 8), box(-1, -10, -30, 0.5, 20, 70)], b = makeBody(-0.4, 0, 7); settle(b, W); // plateforme puis vide le long du mur
  let t0 = -1, t1 = -1, y0 = 0, y1 = 0;
  run(b, W, 3, (t) => { if (b.wall && t0 < 0) { t0 = t; y0 = b.p.y; } if (!b.wall && t0 >= 0 && t1 < 0) { t1 = t; y1 = b.p.y; } return I({ my: 1, sprint: true, jump: b.ground && b.p.z < 0.4 }); });
  return { t: t1 - t0, dy: y1 - y0, b, W };
};
{
  const r = wallRun(); assert.ok(r.t > 1.2 && r.t < 1.6, 'durée ' + r.t); assert.ok(r.dy < 0, 'perd de la hauteur ' + r.dy);
  const n = r.b.events.filter((e) => e === 'wall').length; assert.equal(n, 1, 'pas de 2e course sur le même mur');
  const W = [...floor, box(-1.5, 0, 0, 0.5, 20, 20), box(1.5, 0, 0, 0.5, 20, 20)], b = makeBody(0, 0, 0); settle(b, W); // cheminée
  let top = 0; run(b, W, 4, (t) => { top = Math.max(top, b.p.y); return I({ jump: t % 0.3 < DT, mx: Math.sin(t * 10) }); });
  const wj = b.events.filter((e) => e === 'walljump').length; assert.ok(wj >= 3, 'sauts muraux ' + wj); assert.ok(top > 3.5, 'cheminée ' + top);
  const one = [...floor, box(-1.5, 0, 0, 0.5, 20, 20)], c = makeBody(-0.9, 0, 0); settle(c, one); run(c, one, 3, (t) => I({ jump: t % 0.12 < DT, mx: -1 }));
  const seq = c.events.filter((e) => e === 'walljump' || e === 'jump').join(' '); assert.ok(seq.includes('walljump') && !seq.includes('walljump walljump'), 'même mur deux fois sans retoucher le sol : ' + seq);
}
// capacités mesurées : portée des passages du parcours
const reach = (moves) => { // distance horizontale franchie avant de redescendre sous le niveau de départ - drop
  const b = makeBody(0, 0, 0), plat = [box(0, -1, 10, 2, 1, 20)]; settle(b, plat); let gone = 0;
  run(b, plat, 3.5, (t, bb) => { if (bb.p.y > -3) gone = -bb.p.z; return moves(t, bb); }); return { b, gone };
};
const sprintJump = (extra) => reach((t, b) => I({ my: 1, sprint: true, jump: (b.p.z < -0.2 && b.p.z > -0.4) || extra?.(t, b, 'jump'), dash: extra?.(t, b, 'dash') }));
{
  const plain = (() => { const b = makeBody(0, 0, 5), plat = [box(0, -1, 10, 2, 1, 20)]; settle(b, plat); let edge = 0, land = 0; run(b, plat, 3, (t) => { if (b.p.y >= 0) land = -b.p.z; return I({ my: 1, sprint: true, jump: b.p.z < 0.3 && b.p.z > 0 }); }); return land; })();
  console.log('portée saut simple', plain.toFixed(1), 'm');
  assert.ok(plain > 3.5 + 0.6, 'saut simple ' + plain);
}
// parcours : chaque passage franchi par une suite de touches simple
{
  const M = MAPS.parcours, B = M.boxes, times = []; let b;
  const goto = (cp) => { b = makeBody(cp.x, cp.y, cp.sz + 0.6); settle(b, B); };
  const onPad = (k) => Math.abs(b.p.y - M.cps[k].y) < 0.05 && b.p.z < M.cps[k].z && b.ground;
  const tryRun = (k, inp, secs = 4) => { goto(M.cps[k - 1]); b.p.z = M.cps[k - 1].sz + 1.2 - 0.5; for (let t = 0; t < secs; t += DT) { step(b, inp(t, b), DT, B); if (onPad(k)) { times.push(t); return true; } if (b.p.y < M.kill) return false; } return false; };
  const zEnd = (k) => B.find((o) => o.walk && Math.abs(o.y1 - M.cps[k - 1].y) < 0.01 && o.z1 > M.cps[k - 1].sz - 1 && o.z0 < M.cps[k - 1].sz).z0;
  const near = (k, m) => b.ground && b.p.z < zEnd(k) + m;
  assert.ok(tryRun(1, () => I({ my: 1, sprint: true, jump: near(1, 0.4) })), 'saut');
  assert.ok(tryRun(2, (t) => I({ my: 1, sprint: true, jump: near(2, 0.4) || (b.v.y < 1 && !b.ground && b.canDouble) })), 'double saut');
  assert.ok(tryRun(3, () => I({ my: 1, sprint: true, mx: b.wall ? 0 : -0.5, jump: near(3, 0.4) || (b.wall && b.wallT < 0.15) })), 'course murale');
  assert.ok(tryRun(4, () => I({ my: b.p.y > 4.5 ? 1 : b.p.z > -39.3 ? 0.4 : 0, mx: b.ground || b.p.y > 4.5 ? 0 : b.lastJumpWall.startsWith('x1') ? -1 : 1, jump: (!b.ground && b.p.y < 4.6) || (b.ground && b.p.z < -38.9 && b.p.y < 1) }), 6), 'cheminée');
  // glissade sous la barre puis élan
  assert.ok(tryRun(5, (t) => I({ my: 1, sprint: true, crouch: b.p.z > -48 && b.p.z < -45.5 && b.ground, jump: near(5, 0.4) || (!b.ground && b.v.y < 0.5 && b.canDouble && b.dashCD > 0), dash: !b.ground && b.v.y < 2 && b.dashCD <= 0 && b.p.z < -52 })), 'élan');
  assert.ok(tryRun(6, () => I({ my: 1, sprint: true, mx: b.wall ? 0 : 0.5, jump: near(6, 0.4) || (b.wall && b.wallT < 0.15) })), 'arrivée');
  assert.equal(M.cps.length, 7); const clean = times.reduce((x, y) => x + y, 0); console.log('parcours sans faute (suites de touches du test)', clean.toFixed(1), 's');
  assert.ok(MEDALS[0][2] > clean * 1.2, 'or atteignable');
}
// maps : points d'apparition au sol, hors des boîtes ; réseau de navigation relié à tous les points
for (const M of Object.values(MAPS)) {
  for (const s of [...M.spawns, M.player]) {
    const b = makeBody(s.x, s.y + 0.01, s.z); assert.ok(!hitAny(M.boxes, s.x - P.r, s.y + 0.02, s.z - P.r, s.x + P.r, s.y + P.h, s.z + P.r), `${M.id} apparition dans une boîte ${s.x},${s.z}`);
    settle(b, M.boxes); assert.ok(b.ground && Math.abs(b.p.y - s.y) < 0.05, `${M.id} apparition en l’air ${s.x},${s.z} ${b.p.y}`);
  }
  if (!M.modes.some((m) => m === 'match')) continue;
  const t = Date.now(), nav = M.nav = buildNav(M), all = reachable(nav, nearest(nav, M.spawns[0], M.boxes));
  console.log(M.id, 'navigation', nav.nodes.length, 'nœuds', Date.now() - t, 'ms');
  for (const s of M.spawns) assert.ok(all.has(nearest(nav, s, M.boxes).id), `${M.id} apparition ${s.x},${s.z} hors réseau`);
  assert.ok([...all].some((id) => nav.nodes[id].y > 2.5), `${M.id} : les hauteurs sont atteintes`);
}
// rayons : un mur arrête le regard d'un robot ; la vitre invisible du stand laisse passer les balles
{
  const W = [box(0, 0, -5, 10, 4, 0.5)]; assert.ok(!clear(W, { x: 0, y: 1.6, z: 0 }, { x: 0, y: 1.6, z: -10 })); assert.ok(clear(W, { x: 0, y: 4.5, z: 0 }, { x: 0, y: 4.5, z: -10 }));
  const S = MAPS.stand.boxes, h = ray(S, { x: 0, y: 1.5, z: 3 }, { x: 0, y: 0, z: -1 }); assert.ok(h && h.b.m === 'mousse', 'balle jusqu’à la butte');
}
// armes : tête x multiplicateur, cadence, chargeur, rechargement, pompe cartouche par cartouche
{
  const w = WEAPONS.fusil; assert.equal(damage(w, 'head', 10), w.dmg * w.head); assert.ok(damage(w, 'body', 200) < w.dmg); assert.ok(damage(WEAPONS.sniper, 'head', 100) >= 200);
  const g = new Gun('fusil'); let n = 0; for (let t = 0; t < 1; t += 0.001) { g.update(0.001); if (g.fire()) n++; } assert.ok(Math.abs(n - 640 / 60) <= 1, 'cadence ' + n);
  while (g.fire() || g.ammo > 0) g.update(0.1); assert.equal(g.ammo, 0); assert.ok(g.reload()); for (let t = 0; t < 2.2; t += 0.05) g.update(0.05); assert.equal(g.ammo, 30);
  const s = new Gun('pompe'); s.fire(); s.update(1); s.fire(); s.reload(); s.update(0.75); assert.equal(s.ammo, 5);
  for (const id of [...PRIMARY, ...SECONDARY]) assert.ok(WEAPONS[id], id);
}
// robots : zones touchées ; un robot voit le joueur, attend son temps de réaction, puis tire ; il ne tire pas à travers un mur
{
  const bb = makeBody(0, 0, -10), o = { x: 0, y: 1.62, z: 0 }; assert.equal(hitBody(bb, o, { x: 0, y: 0, z: -1 }).zone, 'head'); assert.equal(hitBody(bb, { x: 0, y: 1.2, z: 0 }, { x: 0, y: 0, z: -1 }).zone, 'body'); assert.equal(hitBody(bb, { x: 0, y: 0.5, z: 0 }, { x: 0, y: 0, z: -1 }).zone, 'legs');
  const M = MAPS.arene, nav = M.nav, mk = (pz, wall) => {
    const B = wall ? [...M.boxes, box(0, 0, 6, 8, 5, 0.5)] : M.boxes, bot = makeBot(1, 'soldat', { x: 0, y: 0, z: 12 }, { yaw: 0 }); const pl = { body: makeBody(0, 0, pz), alive: true, speed: 0 }; settle(pl.body, B); settle(bot.body, B);
    let first = -1; const ctx = { B, nav, rnd: Math.random, player: pl, shoot: () => { if (first < 0) first = t; } }; let t = 0; for (; t < 3; t += DT) think(bot, DT, ctx); return first;
  };
  const f = mk(2, false); assert.ok(f >= DIFF.soldat.react && f < DIFF.soldat.react + 0.5, 'réaction ' + f); assert.equal(mk(2, true), -1, 'tir à travers un mur');
  const sp = pickSpawn(M.spawns, M.boxes, makeBody(0, 0, 20), Math.random); assert.ok(Math.hypot(sp.x, sp.z - 20) > 12);
}
// échelle de difficulté : temps pour abattre un joueur immobile à 15 m, à découvert, par un robot seul (moyenne de 20 essais)
{
  const M = MAPS.arene, ttk = {};
  for (const lvl of Object.keys(DIFF)) {
    let sum = 0; for (let k = 0; k < 20; k++) {
      const pl = { body: makeBody(10, 0, -8), alive: true, speed: 0 }, bot = makeBot(1, lvl, { x: 10, y: 0, z: 7 }, { yaw: 0 }); settle(pl.body, M.boxes); settle(bot.body, M.boxes);
      let hp = 100, t = 0; const ctx = { B: M.boxes, nav: M.nav, rnd: Math.random, player: pl, shoot: (b, o, d) => { const p = pl.body.p, h = rayBox(o, d, { x0: p.x - P.r, x1: p.x + P.r, y0: p.y, y1: p.y + P.h, z0: p.z - P.r, z1: p.z + P.r }, 200); if (h && !ray(M.boxes, o, d, h.t)) hp -= b.gun.w.dmg * b.d.dmg * (o.y + d.y * h.t > p.y + P.h - 0.3 ? 1.5 : 1); } };
      for (; t < 20 && hp > 0; t += DT) { think(bot, DT, ctx); bot.body.p.x = 10; bot.body.p.z = 7; } sum += t;
    }
    ttk[lvl] = sum / 20;
  }
  console.log('temps pour abattre (s)', Object.entries(ttk).map(([k, v]) => k + ' ' + v.toFixed(1)).join(' · '));
  const v = Object.values(ttk); for (let i = 1; i < v.length; i++) assert.ok(v[i] < v[i - 1], 'niveaux de plus en plus durs'); assert.ok(ttk.elite > 1.6, 'élite trop rapide ' + ttk.elite); assert.ok(ttk.recrue > 6, 'recrue trop dure ' + ttk.recrue);
}
// sauvegarde : valeurs inattendues ignorées
{
  const s = clean({ opt: { sens: 99, fov: 90, vol: 'x' }, kit: { pri: 'bazooka', sec: 'pm' }, rec: { 'stand:precision': 12.3, '<script>': 5, x: -1 }, st: { kills: 4.7, hits: -3 } });
  assert.equal(s.opt.sens, 1); assert.equal(s.opt.fov, 90); assert.equal(s.kit.pri, 'fusil'); assert.equal(s.kit.sec, 'pm'); assert.deepEqual(Object.keys(s.rec), ['stand:precision']); assert.equal(s.st.kills, 4); assert.equal(s.st.hits, 0);
  assert.ok(record(s, 'parcours', 40, true)); assert.ok(!record(s, 'parcours', 41, true)); assert.ok(record(s, 'parcours', 39, true));
}
// atelier : chaque pièce a un avantage et un défaut ; achat, pose, sauvegarde nettoyée
{
  const base = stats('fusil'); assert.deepEqual({ ...base, quiet: undefined }, { ...WEAPONS.fusil, quiet: undefined }); assert.equal(WEAPONS.fusil.mag, 30);
  for (const g of Object.keys(SLOTS_OF)) for (const sl of SLOTS_OF[g]) for (const [o, d] of Object.entries(SLOTS[sl].opts)) {
    if (o === 'std') continue; const w = stats(g, { [sl]: o }), b0 = bars(stats(g)).map((x) => x[1]), b1 = bars(w).map((x) => x[1]);
    const up = b1.some((v, i) => v > b0[i] + 1e-9) || w.quiet || w.head > stats(g).head, down = b1.some((v, i) => v < b0[i] - 1e-9) || w.head < stats(g).head || w.dmg < stats(g).dmg;
    assert.ok(up && down, `${g} ${o} : un avantage et un défaut`); assert.ok(price(g, sl, o) > 0 && d.txt);
  }
  assert.equal(stats('fusil', { chargeur: 'grand' }).mag, 45); assert.ok(stats('fusil', { canon: 'silencieux' }).quiet); assert.equal(stats('pistolet', { crosse: 'lourde' }).kick, WEAPONS.pistolet.kick, 'pas de crosse sur le pistolet');
  const s = clean({ cr: 500 }); assert.ok(!fitMod(s, 'fusil', 'canon', 'long')); assert.ok(buyMod(s, 'fusil', 'canon', 'long')); assert.equal(s.cr, 200); assert.ok(!buyMod(s, 'fusil', 'canon', 'long')); assert.ok(fitMod(s, 'fusil', 'canon', 'long')); assert.equal(s.mods.fusil.canon, 'long');
  assert.ok(!buyMod(s, 'fusil', 'canon', 'silencieux'), 'pas assez de crédits'); assert.ok(fitMod(s, 'fusil', 'canon', 'std')); assert.equal(s.mods.fusil.canon, undefined);
  const r = clean({ cr: -5, own: ['fusil:canon:long', 'pistolet:crosse:lourde', 'x:y:z'], mods: { fusil: { canon: 'long', chargeur: 'grand' } } });
  assert.equal(r.cr, 0); assert.deepEqual(r.own, ['fusil:canon:long']); assert.deepEqual(r.mods, { fusil: { canon: 'long' } }); assert.ok(owns(r, 'pm', 'canon', 'std'));
  assert.equal(earn(10, 4, 100), 212);
}
console.log('logic : tout est bon');
