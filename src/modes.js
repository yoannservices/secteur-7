/* Les quatre modes : stand de tir (5 exercices), match contre une équipe de robots, vagues, parcours chronométré.
   Chaque mode reçoit le jeu (g) et la feuille de séance (s) ; il pose ses cibles et ses robots et rend le bilan. */
import { rayBox, raySphere } from './core/phys.js';
import { save, record } from './core/save.js';
import { DIFF, DIFF_IDS } from './bots/ai.js';
import { RANGE, MEDALS } from './maps/maps.js';
import { makePlate, makePopup, makeRail } from './fx.js';
import { clock, EXERCISES } from './ui/ui.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const session = () => ({ shots: save.st.shots, hits: save.st.hits, heads: save.st.heads });
const accLine = (s0) => { const sh = save.st.shots - s0.shots, h = save.st.hits - s0.hits; return [['Précision', sh ? `${Math.round(h / sh * 100)} % (${h}/${sh})` : '—'], ['Tirs à la tête', String(save.st.heads - s0.heads)]]; };

/* ---------- cibles du stand ---------- */
function plate(g, x, z) {
  const m = makePlate(); m.position.set(x, 0, z); const t = { kind: 'plate', mesh: m, pos: { x, y: 1.4, z }, down: false, fall: 0, blast: true,
    hit(o, d, max) { if (t.down) return null; const h = rayBox(o, d, { x0: x - 0.3, x1: x + 0.3, y0: 1.1, y1: 1.7, z0: z - 0.03, z1: z + 0.03 }, max); if (!h) return null; const px = o.x + d.x * h.t - x, py = o.y + d.y * h.t - 1.4; return px * px + py * py < 0.09 ? { t: h.t, zone: 'body', n: h.n } : null; },
    update(dt) { t.fall = Math.max(0, Math.min(1, t.fall + (t.down ? dt : -dt) * 5)); m.userData.face.rotation.x = -t.fall * 1.45; },
  }; return g.addTarget(t);
}
function popup(g, x, z, opts = {}) {
  const m = makePopup(); m.position.set(x, 0, z); const t = { kind: 'popup', mesh: m, pos: { x, y: 1, z }, u: 0, up: false, life: 0, x0: x, ...opts,
    hit(o, d, max) { if (t.u < 0.8) return null; const X = m.position.x, th = raySphere(o, d, { x: X, y: 1.62, z }, 0.17); if (th !== null && th < max) return { t: th, zone: 'head', n: { x: 0, y: 0, z: 1 } }; const h = rayBox(o, d, { x0: X - 0.3, x1: X + 0.3, y0: 0, y1: 1.47, z0: z - 0.02, z1: z + 0.03 }, max); return h ? { t: h.t, zone: 'body', n: h.n } : null; },
    update(dt) { t.u = Math.max(0, Math.min(1, t.u + (t.up ? dt : -dt) * 7)); m.userData.arm.rotation.x = -(1 - t.u) * Math.PI / 2; t.pos.x = m.position.x; t.onUpdate?.(dt); },
  }; return g.addTarget(t);
}

function stand(g, s) {
  const ex = s.ex, s0 = session(); let time = 0, run = false, count = 3.2, score = 0, done = false, hits = 0;
  const lanes = RANGE.lanes, dists = [10, 25, 50, 75, 100];
  const M = { name: EXERCISES[ex][0] };
  const finish = () => {
    if (done) return; done = true; run = false;
    const lower = ex === 'precision' || ex === 'esquive', v = lower ? time : score, rec = ex !== 'libre' && record(save, 'stand:' + ex, v, lower) ? true : false;
    g.snd.buzzer(); g.end({ bonus: ex === 'libre' ? 0 : 50 + (rec ? 50 : 0), title: `Stand · ${M.name}`, sub: lower ? `Temps : ${clock(time, true)}` : `${score} points`, rec, lines: [[lower ? 'Temps' : 'Score', lower ? clock(time, true) : score + ' pts'], ...accLine(s0), ['Record', save.rec['stand:' + ex] !== undefined ? (lower ? clock(save.rec['stand:' + ex], true) : save.rec['stand:' + ex] + ' pts') : '—']] });
  };
  let queue = [], cur = null, spawnT = 0, movers = [], bots = 0;
  M.start = () => {
    if (ex === 'precision') { for (let i = 0; i < 12; i++) queue.push([pick(lanes), -pick(dists)]); }
    if (ex === 'libre') for (const x of lanes) for (const d of dists) plate(g, x + (d % 50 ? 0.8 : -0.8), -d);
    if (ex === 'suivi') [[-20, 2.5], [-35, 4], [-55, 6]].forEach(([z, v]) => { g.addTarget({ mesh: makeRail(20), update() {} }).mesh.position.set(0, 0, z - 0.2); const t = popup(g, 0, z, { v, dir: 1, back: 0 }); t.up = true; t.onUpdate = (dt) => { t.back -= dt; if (t.back <= 0 && !t.up) t.up = true; if (Math.random() < dt * 0.25) t.dir *= -1; let x = t.mesh.position.x + t.dir * t.v * dt; if (Math.abs(x) > 9) { t.dir *= -1; x = Math.sign(x) * 9; } t.mesh.position.x = x; }; movers.push(t); });
    if (ex === 'esquive') { [[-6, -15], [3, -18], [-2, -22], [7, -26], [-8, -30], [1, -34]].forEach(([x, z]) => g.spawnBot('elite', { unarmed: true, yaw: 0 }, { x, y: 0, z })); bots = 6; }
    g.ui.toast(M.name, EXERCISES[ex][1]);
  };
  M.update = (dt) => {
    if (count > 0) { const c0 = Math.ceil(count); count -= dt; const c1 = Math.ceil(count); if (ex !== 'libre') { g.ui.big(count > 0 ? String(c1) : ''); if (c1 !== c0) g.snd.beep(c1 > 0 ? 660 : 990, 0.12); } if (count <= 0) { run = ex !== 'libre'; g.ui.big(''); } if (ex !== 'libre') return; }
    if (run) time += dt;
    if (ex === 'precision' && !cur && run && !done) { if (!queue.length) return finish(); const [x, z] = queue.shift(); cur = plate(g, x, z); }
    if (ex === 'reflexes' && run) {
      spawnT -= dt; if (spawnT <= 0 && g.targets.filter((t) => t.up).length < 3) { spawnT = 0.9 + Math.random() * 0.5; const t = popup(g, pick(lanes) + (Math.random() - 0.5) * 2, -(10 + Math.random() * 30)); t.up = true; t.life = 1.6; t.onUpdate = (d) => { t.life -= d; if (t.life <= 0) t.up = false; if (!t.up && t.u === 0) g.removeTarget(t); }; }
      if (time >= 45) finish();
    }
    if (ex === 'suivi' && run && time >= 45) finish();
    if (ex === 'libre' && g.targets.length && g.targets.every((t) => t.down) && !M.reset) { M.reset = 1.5; }
    if (M.reset) { M.reset -= dt; if (M.reset <= 0) { M.reset = 0; for (const t of g.targets) t.down = false; } }
  };
  M.hitTarget = (t, zone) => {
    if (count > 0 && ex !== 'libre') return;
    const pp = g.pan(t.pos);
    if (t.kind === 'plate') { if (t.down) return; t.down = true; hits++; g.snd.plate(pp.pan, pp.dist); if (t === cur) { setTimeout(() => { g.removeTarget(t); cur = null; }, 300); } }
    if (t.kind === 'popup') { if (t.u < 0.8) return; score += zone === 'head' ? 2 : 1; g.snd.plate(pp.pan, pp.dist); t.up = false; t.life = 0; if (t.v) t.back = 1; }
  };
  M.onKill = () => { if (--bots <= 0 && ex === 'esquive') finish(); };
  M.hud = () => ex === 'precision' ? [clock(time, true), `Plaque ${Math.min(12, 12 - queue.length)} / 12`] : ex === 'esquive' ? [clock(time, true), `Robots ${bots} / 6`] : ex === 'libre' ? ['Stand libre', `${hits} plaques tombées · Échap pour finir`] : [`${score} pts`, `${clock(Math.max(0, 45 - time))} restantes`];
  return M;
}

/* ---------- match : toi contre l'équipe de robots ---------- */
function match(g, s) {
  const s0 = session(); let k = 0, d = 0, time = 480, respawnT = 0; const M = {};
  M.start = () => { for (let i = 0; i < s.bots; i++) g.spawnBot(s.diff, { gun: i % 3 === 2 ? 'pm' : 'fusil' }); g.ui.toast('Match', `Premier camp à ${s.goal} · ${DIFF[s.diff].name}`); };
  const over = (win) => { const lead = Math.max(0, k - d), rec = record(save, `match:${s.map}:${s.diff}`, lead, false); g.snd.buzzer(); g.end({ bonus: (win ? 100 : 30) + (rec ? 30 : 0), title: win ? 'Victoire' : 'Défaite', sub: `Toi ${k} · ${d} Robots — ${DIFF[s.diff].name}, ${s.bots} robot${s.bots > 1 ? 's' : ''}`, rec, lines: [['Neutralisations', String(k)], ['Défaites', String(d)], ...accLine(s0), ['Temps', clock(480 - time)], ['Meilleur écart', String(save.rec[`match:${s.map}:${s.diff}`])]] }); };
  M.update = (dt) => {
    time -= dt; if (time <= 0) return over(k > d);
    for (const b of g.bots) if (b.dead && b.deadT > 3) g.respawnBot(b);
    if (!g.me.alive) { respawnT += dt; g.ui.big(respawnT < 3 ? `Retour dans ${Math.ceil(3 - respawnT)}` : ''); if (respawnT >= 3) { respawnT = 0; g.respawnPlayer(); g.ui.big(''); } }
  };
  M.onKill = () => { k++; if (k >= s.goal) over(true); };
  M.onDeath = () => { d++; g.ui.feed('Tu es touché hors de combat'); if (d >= s.goal) over(false); };
  M.hud = () => [`Toi ${k}  ·  ${d} Robots`, `Premier à ${s.goal} · ${clock(time)}`];
  return M;
}

/* ---------- vagues ---------- */
function waves(g, s) {
  const s0 = session(), base = DIFF_IDS.indexOf(s.diff); let wave = 0, left = 0, toSpawn = 0, maxAlive = 0, br = 3, spawnT = 0, kills = 0; const M = {};
  const diffOf = (n) => DIFF_IDS[Math.min(3, base + Math.floor((n - 1) / 3))];
  M.start = () => g.ui.toast('Vagues', `Départ : ${DIFF[s.diff].name}`);
  M.update = (dt) => {
    if (br > 0) { br -= dt; g.ui.big(br > 0 ? `Vague ${wave + 1} dans ${Math.ceil(br)}` : ''); if (br <= 0) { wave++; toSpawn = left = 3 + wave * 2; maxAlive = Math.min(6, 2 + wave); g.snd.beep(990, 0.25); g.ui.toast(`Vague ${wave}`, `${left} robots · ${DIFF[diffOf(wave)].name}`); } return; }
    spawnT -= dt; const alive = g.bots.filter((b) => !b.dead).length;
    if (toSpawn > 0 && alive < maxAlive && spawnT <= 0) { spawnT = 0.8; toSpawn--; const dead = g.bots.find((b) => b.dead && b.deadT > 2.7), opts = { gun: Math.random() < 0.3 ? 'pm' : 'fusil' }; if (dead) g.respawnBot(dead, diffOf(wave), opts); else g.spawnBot(diffOf(wave), opts); }
    if (left <= 0) { br = 6; g.refill(); g.ui.toast(`Vague ${wave} tenue`, 'Intégrité et munitions rétablies'); }
  };
  M.onKill = () => { left--; kills++; };
  M.onDeath = () => { const done = Math.max(0, wave - 1), rec = record(save, `vagues:${s.map}:${s.diff}`, done, false); g.snd.buzzer(); g.end({ bonus: 40 * done + (rec ? 30 : 0), title: `Vague ${Math.max(1, wave)}`, sub: `${done} vague${done > 1 ? 's' : ''} tenue${done > 1 ? 's' : ''} — départ ${DIFF[s.diff].name}`, rec, lines: [['Vagues tenues', String(done)], ['Neutralisations', String(kills)], ...accLine(s0), ['Record', String(save.rec[`vagues:${s.map}:${s.diff}`])]] }); };
  M.hud = () => [`Vague ${Math.max(1, wave)}`, br > 0 ? 'Préparation' : `${left} robot${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''} · ${DIFF[diffOf(Math.max(1, wave))].name}`];
  return M;
}

/* ---------- parcours ---------- */
function course(g) {
  const cps = g.M.cps; let cur = 0, time = 0, run = false, falls = 0, done = false; const M = {};
  M.start = () => g.ui.toast('Tour de vol', 'Le chrono part au premier pas hors du départ');
  M.update = (dt) => {
    const b = g.me.body; if (!run && !done && b.p.z < cps[0].z - 4.4) run = true; if (run) time += dt;
    const n = cps[cur + 1]; if (n && b.ground && Math.abs(b.p.y - n.y) < 0.06 && b.p.z < n.z) {
      cur++; if (cur === cps.length - 1) { run = false; done = true; const rec = record(save, 'parcours', time, true), m = MEDALS.find((x) => time <= x[2]); g.snd.buzzer(); g.end({ bonus: 60 + (m ? { or: 150, argent: 100, bronze: 60 }[m[0]] : 0) + (rec ? 50 : 0), title: 'Tour de vol', sub: `Arrivée en ${clock(time, true)}`, medal: m ? [m[0], m[1]] : null, rec, lines: [['Temps', clock(time, true)], ['Chutes', String(falls)], ['Record', clock(save.rec.parcours, true)], ['Or / argent / bronze', MEDALS.map((x) => clock(x[2])).join(' · ')]] }); }
      else { g.snd.beep(880 + cur * 60, 0.14); g.ui.toast(`Passage ${cur} / ${cps.length - 1}`, n.name); }
    }
  };
  M.onFall = () => { falls++; const c = cps[cur]; g.placePlayer({ x: c.x, y: c.y, z: c.sz }, 0); g.snd.beep(330, 0.2); };
  M.onReload = () => g.restart();
  M.hud = () => [clock(time, true), `Passage ${cur} / ${cps.length - 1} · R recommence`];
  return M;
}

export const MODES = { stand, match, vagues: waves, parcours: course };
