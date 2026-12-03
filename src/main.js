/* Secteur 7 : FPS d'entraînement. Accueil (hangar en 3D), feuille de séance, partie (stand, match, vagues, parcours), bilan.
   Une scène par hall, construite à la première visite ; une seule rendue à la fois, la vue de l'arme est attachée à la caméra. */
import * as THREE from 'three';
import { Input } from './core/input.js';
import { Sound } from './core/audio.js';
import { save, persist, buyMod, fitMod, owns } from './core/save.js';
import { ray, rayBox, clear } from './core/phys.js';
import { makeBody, step, P, eyeY, height } from './player/controller.js';
import { MAPS } from './maps/maps.js';
import { WEAPONS, Gun, damage, spread, falloff, KNIFE, GRENADE } from './weapons/data.js';
import { buildNav, makeBot, think, hitBody, pickSpawn, DIFF } from './bots/ai.js';
import { makeTextures } from './world/tex.js';
import { buildMap } from './world/build.js';
import { viewModel, worldGun, benchGun } from './models/guns.js';
import { stats, earn, SLOTS_OF } from './weapons/mods.js';
import { makeRobot, poseRobot } from './models/robot.js';
import { FX } from './fx.js';
import { UI, MODES_INFO } from './ui/ui.js';
import { MODES } from './modes.js';

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v1 = V(), v2 = V(), q1 = new THREE.Quaternion();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TP = { right: 0.55, up: 0.25, back: 2.7 };

class Game {
  constructor() {
    this.T = makeTextures(); this.worlds = {}; this.snd = new Sound(); this.snd.vol = save.opt.vol; this.input = new Input(canvas); this.input.onPause = () => this.pause(); this.ui = new UI(this); this.fx = new FX();
    this.cam = new THREE.PerspectiveCamera(save.opt.fov, 1, 0.03, 600); this.cam.rotation.order = 'YXZ';
    this.vmRoot = new THREE.Group(); this.cam.add(this.vmRoot); this.vms = {};
    this.flash = new THREE.PointLight(0xffc27a, 0, 6, 2); this.cam.add(this.flash); this.flash.position.set(0.1, -0.05, -0.6);
    this.flashS = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.35, 'rgba(255,190,90,.7)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    this.flashS.visible = false; this.flashS.renderOrder = 10; this.vmRoot.add(this.flashS);
    this.sel = { mode: 'match', map: 'arene', diff: 'soldat', bots: 4, goal: 15, ex: 'precision', pri: save.kit.pri, sec: save.kit.sec };
    this.state = 'title'; this.t = 0; this.bots = []; this.targets = []; this.nades = []; this.paused = false; this.view = 'fp';
    this.resize(); addEventListener('resize', () => this.resize());
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => this.snd.init());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    document.getElementById('pause-btn').addEventListener('click', () => this.pause());
    this.toTitle(); this.last = performance.now(); requestAnimationFrame((n) => this.loop(n));
  }
  resize() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }
  world(id) {
    if (!this.worlds[id]) { const M = MAPS[id], w = buildMap(M, this.T); w.map = M; w.nav = M.modes.some((m) => m === 'match') ? buildNav(M) : null; w.dyn = new THREE.Group(); w.scene.add(w.dyn); this.worlds[id] = w; }
    return this.worlds[id];
  }
  setScene(id) { this.w = this.world(id); this.M = this.w.map; this.B = this.M.boxes; this.w.scene.add(this.cam, this.fx.G); }

  /* ---------- menus ---------- */
  toTitle() {
    this.cam.clearViewOffset();
    this.clearPlay(); this.state = 'title'; this.input.stop(); this.setScene('hangar'); document.body.classList.add('home');
    if (!this.deco) { this.deco = []; [['recrue', -2.2, -14.4, 0.25], ['veteran', 0.4, -15.2, 0.05], ['elite', 3, -14.2, -0.2]].forEach(([d, x, z, yaw]) => { const r = makeRobot({ visor: DIFF[d].visor }); const b = makeBody(x, 0, z); b.ground = true; poseRobot(r, b, Math.PI + yaw, 0, 0); r.torso.rotation.x = -0.1; this.deco.push(r); }); }
    for (const r of this.deco) this.w.scene.add(r.root);
    this.ui.title();
  }
  title() { this.toTitle(); }
  toSelect() { if (this.state === 'play') this.clearPlay(); if (this.state !== 'title') this.toTitle(); this.state = 'select'; this.ui.select(this.sel); }
  /* ---------- atelier ---------- */
  toAtelier(back = 'title') {
    if (!this.benchW) { // établi : plateau d'acier, mur de béton, lumière de lampe d'atelier
      const scene = new THREE.Scene(), holder = new THREE.Group(); scene.background = new THREE.Color(0x15171a); scene.add(holder);
      const top = new THREE.Mesh(new THREE.BoxGeometry(3, 0.06, 1.4), new THREE.MeshStandardMaterial({ map: this.T.metal, color: 0x9aa0a5, roughness: 0.45, metalness: 0.6 })); top.position.y = -0.2; top.receiveShadow = true; scene.add(top);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardMaterial({ map: this.T.beton, roughness: 0.95 })); wall.position.set(0, 1, -0.9); scene.add(wall);
      scene.add(new THREE.HemisphereLight(0xdfe7ee, 0x3a3631, 1.2)); const sp = new THREE.SpotLight(0xfff0d8, 40, 6, 0.6, 0.5, 1.2); sp.position.set(0.4, 2.2, 0.8); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); scene.add(sp, sp.target);
      const rim = new THREE.DirectionalLight(0xb8c8ff, 1.2); rim.position.set(-2, 1, -1.5); scene.add(rim);
      const cv = document.getElementById('gl'); let drag = null; cv.addEventListener('pointerdown', (e) => { if (this.state === 'atelier') drag = e.clientX; }); addEventListener('pointerup', () => { drag = null; }); addEventListener('pointermove', (e) => { if (drag !== null && this.state === 'atelier') { this.benchA += (e.clientX - drag) * 0.008; drag = e.clientX; } });
      this.benchW = { scene, holder, dist: 1.6 }; this.benchA = 0;
    }
    this.clearPlay(); this.state = 'atelier'; this.atBack = back; this.w = this.benchW; this.benchW.scene.add(this.cam); this.atGun = this.atGun || this.sel.pri; this.atelierShow();
  }
  atelierShow() {
    const B = this.benchW, id = this.atGun; B.holder.clear(); const d = benchGun(id, save.mods[id]); d.g.rotation.y = -Math.PI / 2;
    const box = new THREE.Box3().setFromObject(d.g), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()); d.g.position.sub(c); B.holder.add(d.g);
    this.ui.atelier(id); const L = document.querySelector('.atelier .guns'), R = document.querySelector('.atelier .parts');
    const wide = innerWidth > 900 && L && R, frac = wide ? Math.max(0.25, (innerWidth - L.offsetWidth - R.offsetWidth) / innerWidth) : 1; // l'arme tient dans la bande libre entre les deux colonnes
    B.dist = Math.max(0.6, Math.max(sz.x, sz.z) * 1.2 / (2 * Math.tan(16 * Math.PI / 180) * (innerWidth / innerHeight) * frac));
    if (wide) this.cam.setViewOffset(innerWidth, innerHeight, (R.offsetWidth - L.offsetWidth) / 2, 0, innerWidth, innerHeight); else this.cam.clearViewOffset();
  }
  atelierGun(id) { this.atGun = id; this.atelierShow(); }
  atelierOpt(slot, opt) {
    const id = this.atGun; if (!owns(save, id, slot, opt)) { if (!buyMod(save, id, slot, opt)) { this.snd.dry(); return; } this.snd.beep(990, 0.1); this.snd.beep(1320, 0.12); } else this.snd.click(900, 0.14);
    fitMod(save, id, slot, opt); persist(); this.vms = {}; this.atelierShow();
  }
  atelierBack() { this.cam.clearViewOffset(); if (this.atBack === 'select') this.toSelect(); else this.toTitle(); }
  pick(k, v) { this.sel[k] = ['bots', 'goal'].includes(k) ? +v : v; if (k === 'mode') { const maps = Object.values(MAPS).filter((m) => m.modes.includes(v)); if (!maps.some((m) => m.id === this.sel.map)) this.sel.map = maps[0].id; } if (k === 'pri' || k === 'sec') { save.kit[k] = v; persist(); } this.ui.select(this.sel); }
  toSettings(back) { this.ui.settings(back); }
  toKeys(back) { this.ui.keys(back); }
  backPause() { this.ui.pause(MODES_INFO[this.sel.mode].name); }
  setOpt(k, v) { save.opt[k] = k === 'invY' || k === 'adsToggle' ? !!v : Number(v); persist(); if (k === 'vol') this.snd.setVolume(save.opt.vol); }
  pause() { if (this.state !== 'play' || this.paused || this.ending) return; this.paused = true; this.input.stop(); this.ui.pause(MODES_INFO[this.sel.mode].name); }
  resume() { this.paused = false; this.ui.close(); this.input.start(); }
  quit() { this.toTitle(); }
  restart() { this.startGame(); }

  /* ---------- partie ---------- */
  clearPlay() {
    for (const b of this.bots) b.r.root.removeFromParent(); for (const t of this.targets) t.mesh.removeFromParent(); for (const n of this.nades) n.mesh.removeFromParent();
    this.bots = []; this.targets = []; this.nades = []; this.fx.clearHoles(); this.mode = null; this.paused = false; this.ending = false; this.ui.big(''); this.ui.scope(false);
    if (this.me) this.me.r.root.removeFromParent(); for (const r of this.deco || []) r.root.removeFromParent(); this.ui.prompt('');
  }
  async startGame() {
    const s = this.sel, def = MODES[s.mode]; this.ui.fade(true); this.input.lock(); await sleep(260);
    this.clearPlay(); document.body.classList.remove('home');
    const mapId = s.mode === 'stand' ? 'stand' : s.mode === 'parcours' ? 'parcours' : s.map; this.setScene(mapId); this.snd.setRoom(mapId === 'hangar');
    const sp = this.M.player; this.me = { body: makeBody(sp.x, sp.y, sp.z), yaw: sp.yaw, pitch: 0, hp: 100, alive: true, hurtT: 9, rec: 0, recY: 0, ads: 0, lean: 0, eyeH: P.eye, switchT: 0, knifeT: 0, nadeT: 0, nades: GRENADE.count, step: 0, deadT: 0, r: makeRobot({ shell: 0x3a3e42, visor: 0xe2622b, gun: null }) };
    this.w.scene.add(this.me.r.root); this.me.r.root.visible = false;
    const kit = s.mode === 'stand' ? ['pistolet', 'pm', 'fusil', 'sniper', 'mitrailleuse', 'pompe'] : s.mode === 'parcours' ? [] : [s.pri, s.sec];
    this.guns = kit.map((id) => new Gun(id, stats(id, save.mods[id]))); this.s0 = { ...save.st }; this.cur = 0; this.equip(0, true);
    this.mode = def(this, s); this.state = 'play'; this.t = 0; this.mode.start();
    this.ui.close(); this.input.start(); this.view = this.view || 'fp'; this.step(0); renderer.render(this.w.scene, this.cam); await sleep(120); this.ui.fade(false);
  }
  equip(i, now) {
    if (!this.guns.length) { if (this.vm) this.vmRoot.remove(this.vm.g); this.vmRoot.visible = false; this.vm = null; this.ui.slots([], 0); return; }
    this.cur = (i + this.guns.length) % this.guns.length; const id = this.guns[this.cur].id;
    if (this.vm) this.vmRoot.remove(this.vm.g); this.vm = this.vms[id] || (this.vms[id] = viewModel(id, save.mods[id])); this.vmRoot.add(this.vm.g); this.vmRoot.visible = true;
    this.me.switchT = now ? 0 : 0.35; this.me.ads = 0; this.me.adsOn = false;
    const w = this.guns[this.cur].w; this.vm.g.add(this.flashS); this.flashS.position.set(...this.vm.muzzle); this.flashS.scale.setScalar((w.pellets ? 0.35 : 0.22) / 0.62);
    this.ui.slots(this.guns.map((g) => g.w.short), this.cur);
  }
  spawnBot(diff, opts = {}, at) {
    const sp = at || pickSpawn(this.M.spawns, this.B, this.me.body, Math.random, this.bots.filter((b) => !b.dead).map((b) => b.body.p));
    const bot = makeBot(this.bots.length, diff, sp, opts); bot.r = makeRobot({ visor: DIFF[diff].visor, gun: opts.unarmed ? null : opts.gun || 'fusil' });
    this.w.scene.add(bot.r.root); this.bots.push(bot); return bot;
  }
  respawnBot(bot, diff = bot.diff, opts = {}) {
    const sp = pickSpawn(this.M.spawns, this.B, this.me.body, Math.random, this.bots.filter((b) => !b.dead).map((b) => b.body.p));
    const nb = makeBot(bot.id, diff, sp, { gun: bot.gun.id, ...opts }); nb.r = bot.r; nb.r.deadT = -1; nb.r.root.rotation.set(0, 0, 0); nb.r.root.visible = true;
    if (diff !== bot.diff) { nb.r.V.emissive.setHex(DIFF[diff].visor); } Object.assign(bot, nb); return bot;
  }
  addTarget(t) { this.w.dyn.add(t.mesh); this.targets.push(t); return t; }
  removeTarget(t) { t.mesh.removeFromParent(); this.targets.splice(this.targets.indexOf(t), 1); }
  placePlayer(p, yaw) { const b = this.me.body; b.p = { x: p.x, y: p.y, z: p.z }; b.v = { x: 0, y: 0, z: 0 }; b.wall = null; b.slide = 0; if (yaw !== undefined) this.me.yaw = yaw; this.me.pitch = 0; }
  respawnPlayer() { // point le plus loin des robots vivants
    const live = this.bots.filter((b) => !b.dead), best = this.M.spawns.reduce((a, s) => { const d = Math.min(99, ...live.map((b) => Math.hypot(b.body.p.x - s.x, b.body.p.z - s.z))); return d > a.d ? { s, d } : a; }, { s: this.M.player, d: -1 }).s; this.placePlayer(best, Math.atan2(best.x, best.z)); Object.assign(this.me, { hp: 100, alive: true, deadT: 0, nades: GRENADE.count }); for (const g of this.guns) { g.ammo = g.w.mag; g.reloading = 0; } }
  refill() { this.me.hp = 100; this.me.nades = GRENADE.count; for (const g of this.guns) { g.ammo = g.w.mag; g.reloading = 0; } }
  end(r) { if (this.ending) return; this.ending = true; const cr = earn(save.st.kills - this.s0.kills, save.st.heads - this.s0.heads, r.bonus); save.cr += cr; r.lines = [...r.lines, ['Crédits gagnés', `+${cr} (total ${save.cr})`]]; persist(); setTimeout(() => { this.input.stop(); this.state = 'result'; this.ui.results(r); }, 900); }

  /* ---------- tir ---------- */
  aimRay(spreadRad) {
    this.cam.getWorldDirection(v1); const right = v2.set(1, 0, 0).applyQuaternion(this.cam.quaternion), up = V(0, 1, 0).applyQuaternion(this.cam.quaternion);
    const a = Math.random() * 6.283, r = spreadRad * Math.sqrt(Math.random()); const d = v1.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
    const o = this.cam.getWorldPosition(V()); if (this.view === 'tp') o.addScaledVector(d, TP.back - 0.3); return { o, d };
  }
  muzzleWorld() { if (this.view === 'tp') return v2.set(this.me.body.p.x, eyeY(this.me.body) - 0.3, this.me.body.p.z).clone(); return this.vm ? this.flashS.getWorldPosition(V()) : this.cam.getWorldPosition(V()); }
  // rayon du joueur : mur, robot ou cible le plus proche
  trace(o, d, max = 300) {
    const wh = ray(this.B, o, d, max); let best = wh ? { t: wh.t, n: wh.n, kind: 'wall' } : { t: max, kind: 'none' };
    for (const b of this.bots) { if (b.dead) continue; const h = hitBody(b.body, o, d, best.t); if (h) best = { t: h.t, kind: 'bot', bot: b, zone: h.zone }; }
    for (const t of this.targets) { if (!t.hit) continue; const h = t.hit(o, d, best.t); if (h) best = { t: h.t, kind: 'target', target: t, zone: h.zone, n: h.n }; }
    best.p = { x: o.x + d.x * best.t, y: o.y + d.y * best.t, z: o.z + d.z * best.t }; return best;
  }
  pan(p) { const right = v2.set(1, 0, 0).applyQuaternion(this.cam.quaternion), c = this.cam.position; const dx = p.x - c.x, dz = p.z - c.z, L = Math.hypot(dx, dz) || 1; return { pan: (dx * right.x + dz * right.z) / L, dist: L }; }
  fire() {
    const g = this.guns[this.cur], w = g.w, me = this.me, b = me.body; if (!g.fire()) { if (g.ammo === 0 && this.input.hit.fire) { this.snd.dry(); if (g.reload()) this.snd.reload(w.reload); } return; }
    const sp = spread(w, me.ads, Math.hypot(b.v.x, b.v.z), !b.ground && !b.wall, g.heat) * (b.crouch && b.ground ? 0.75 : 1) * (w.scope && me.ads > 0.9 ? 0 : 1);
    const mz = this.muzzleWorld(); let hitAny = false, head = false, kill = false;
    for (let i = 0; i < (w.pellets || 1); i++) {
      const { o, d } = this.aimRay(sp), h = this.trace(o, d);
      if (i < 3) this.fx.tracer(mz, h.p, 0xffd8a0);
      if (h.kind === 'bot') { const dmg = damage(w, h.zone, h.t); const r = this.hurtBot(h.bot, dmg, h.zone); hitAny = true; head ||= h.zone === 'head'; kill ||= r; this.fx.sparks(h.p, 4, 0xbfe8ff, 2); }
      else if (h.kind === 'target') { this.mode.hitTarget?.(h.target, h.zone, h.p); hitAny = true; head ||= h.zone === 'head'; this.fx.sparks(h.p, 5, 0xffe0b0, 2.5); }
      else if (h.kind === 'wall') { this.fx.hole(h.p, h.n); this.fx.sparks(h.p, 3, 0xffc070, 2.2); if (i === 0) { const pp = this.pan(h.p); this.snd.impact(pp.pan, pp.dist); } }
    }
    save.st.shots++; if (hitAny) { save.st.hits++; if (head) save.st.heads++; this.ui.hit(head, kill); this.snd.hit(head); }
    me.rec += w.kick * (0.65 + Math.random() * 0.35) * (1 - me.ads * 0.35) * (b.crouch ? 0.7 : 1); me.recY += (Math.random() - 0.5) * w.kick * 0.6; me.kick = 1;
    this.snd.shot(w.snd, 0, 0, w.quiet); this.flashT = w.quiet ? 0 : 0.05; this.alertBots(w.quiet ? 8 : 28);
    if (w.bolt) setTimeout(() => this.snd.click(1100, 0.12), 380); if (w.pump) setTimeout(() => this.snd.pump(), 250);
    if (g.ammo === 0 && g.reload()) this.snd.reload(w.reload);
  }
  alertBots(r) { const p = this.me.body.p; for (const b of this.bots) if (!b.dead && !b.unarmed && Math.hypot(b.body.p.x - p.x, b.body.p.z - p.z) < r) { b.alert = 2.5; b.last = { ...p }; } }
  hurtBot(bot, dmg, zone) {
    if (bot.dead) return false; bot.hp -= dmg; bot.r.flash = 1; bot.alert = 3; bot.last = { ...this.me.body.p };
    if (bot.hp > 0) return false;
    bot.dead = true; bot.deadT = 0; bot.r.deadT = 0; save.st.kills++; this.snd.kill(); this.ui.feed(`${DIFF[bot.diff].name} neutralisé${zone === 'head' ? ' · tête' : ''}`); this.mode.onKill?.(bot, zone); return true;
  }
  botShoot(bot, o, d) {
    const me = this.me, b = me.body, H = height(b), wh = ray(this.B, o, d, 120), tw = wh ? wh.t : 120;
    const ph = me.alive ? rayBox(o, d, { x0: b.p.x - P.r, x1: b.p.x + P.r, y0: b.p.y, y1: b.p.y + H, z0: b.p.z - P.r, z1: b.p.z + P.r }, tw) : null, t = ph ? ph.t : tw;
    const end = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, mz = bot.r.weapon ? bot.r.weapon.localToWorld(v1.copy(bot.r.weapon.userData.muzzle)) : o;
    this.fx.tracer(mz, end, 0xffb27a); const pp = this.pan(mz); this.snd.shot(bot.gun.w.snd, pp.pan, pp.dist);
    if (ph) { const head = end.y > b.p.y + H - 0.3; this.hurtMe(bot.gun.w.dmg * bot.d.dmg * falloff(bot.gun.w, t) * (head ? 1.5 : 1), o); }
    else if (wh) this.fx.sparks(end, 2, 0xffc070, 1.5);
  }
  hurtMe(dmg, from) {
    const me = this.me; if (!me.alive || this.ending) return; me.hp -= dmg; me.hurtT = 0; this.snd.hurt();
    const ang = Math.atan2(from.x - me.body.p.x, from.z - me.body.p.z) - Math.atan2(-Math.sin(me.yaw), -Math.cos(me.yaw)); this.ui.hurt(0.35 + dmg / 60, -ang);
    if (me.hp <= 0) { me.hp = 0; me.alive = false; me.deadT = 0; save.st.deaths++; this.mode.onDeath?.(); }
  }
  knife() {
    const me = this.me; if (me.knifeT > 0) return; me.knifeT = 0.45; this.snd.knife();
    setTimeout(() => { if (!this.mode) return; const { o, d } = this.aimRay(0); let hit = null; for (const b of this.bots) { if (b.dead) continue; const h = hitBody(b.body, o, d, KNIFE.reach) || (Math.hypot(b.body.p.x - o.x, b.body.p.z - o.z) < 1.3 ? { zone: 'body' } : null); if (h) { hit = b; break; } }
      if (hit) { const behind = Math.cos(hit.yaw - me.yaw) > 0.5; this.hurtBot(hit, behind ? KNIFE.back : KNIFE.dmg, 'body'); this.ui.hit(false, hit.dead); this.snd.hit(false); }
      else { const h = this.trace(o, d, KNIFE.reach); if (h.kind === 'target') this.mode.hitTarget?.(h.target, h.zone, h.p); } }, 130);
  }
  throwNade() {
    const me = this.me; if (me.nades <= 0 || me.nadeT > 0) return; me.nades--; me.nadeT = GRENADE.cd;
    this.cam.getWorldDirection(v1); const o = this.cam.getWorldPosition(V()).addScaledVector(v1, 0.5), m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5d5a48, roughness: 0.6 }));
    m.userData.noLod = true; m.castShadow = true; this.w.dyn.add(m); this.nades.push({ p: o, v: v1.clone().multiplyScalar(GRENADE.throwV).add(V(me.body.v.x * 0.5, 3, me.body.v.z * 0.5)), t: GRENADE.fuse, mesh: m }); this.snd.click(800, 0.1);
  }
  stepNades(dt) {
    for (const n of [...this.nades]) {
      n.t -= dt; n.v.y -= 20 * dt; const r = 0.07;
      for (const k of ['x', 'y', 'z']) { const old = n.p[k]; n.p[k] += n.v[k] * dt; if (this.B.some((b) => n.p.x + r > b.x0 && n.p.x - r < b.x1 && n.p.y + r > b.y0 && n.p.y - r < b.y1 && n.p.z + r > b.z0 && n.p.z - r < b.z1 && !b.ghost)) { n.p[k] = old; if (Math.abs(n.v[k]) > 2) this.snd.bounce(); n.v[k] *= -0.38; for (const j of ['x', 'y', 'z']) if (j !== k) n.v[j] *= 0.75; } }
      n.mesh.position.copy(n.p);
      if (n.t <= 0) {
        n.mesh.removeFromParent(); this.nades.splice(this.nades.indexOf(n), 1); this.fx.boom(n.p, GRENADE.radius); const pp = this.pan(n.p); this.snd.boom(pp.pan, pp.dist);
        const R = GRENADE.radius; for (const b of this.bots) { if (b.dead) continue; const c = { x: b.body.p.x, y: b.body.p.y + 1.1, z: b.body.p.z }, dd = Math.hypot(c.x - n.p.x, c.y - n.p.y, c.z - n.p.z); if (dd < R && clear(this.B, n.p, c)) { const k = this.hurtBot(b, GRENADE.dmg * (1 - dd / R), 'body'); this.ui.hit(false, k); } }
        for (const t of this.targets) if (t.blast && Math.hypot(t.pos.x - n.p.x, t.pos.z - n.p.z) < R * 0.6) this.mode.hitTarget?.(t, 'body', t.pos);
        const me = this.me.body, c = { x: me.p.x, y: me.p.y + 1, z: me.p.z }, dm = Math.hypot(c.x - n.p.x, c.y - n.p.y, c.z - n.p.z); if (dm < R && clear(this.B, n.p, c)) this.hurtMe(GRENADE.dmg * 0.5 * (1 - dm / R), n.p);
      }
    }
  }

  /* ---------- boucle ---------- */
  loop(now) { requestAnimationFrame((n) => this.loop(n)); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.step(dt); renderer.render(this.w.scene, this.cam); }
  step(real) {
    const I = this.input; I.poll(real); this.t += real;
    if (this.state === 'play') {
      const dt = this.paused ? 0 : real;
      if (dt > 0) { this.stepPlayer(dt); this.stepBots(dt); this.stepNades(dt); this.mode.update(dt); for (const t of this.targets) t.update?.(dt); this.fx.update(dt); }
      this.placeCamera(real); this.hud();
    } else if (this.state === 'atelier') { // établi : l'arme tourne doucement, glisser pour la tourner
      const B = this.benchW, a = this.benchA + Math.sin(this.t * 0.35) * 0.25 + 0.5, d = B.dist; this.cam.position.set(Math.sin(a) * d, d * 0.32, Math.cos(a) * d); this.cam.lookAt(0, 0, 0); this.vmRoot.visible = false;
      if (this.cam.fov !== 32) { this.cam.fov = 32; this.cam.updateProjectionMatrix(); }
    } else if (this.state !== 'result') { // accueil et menus : lent travelling dans le hangar (le bilan garde la dernière vue)
      const a = this.t * 0.06; this.cam.position.set(-4 + Math.sin(a) * 1, 1.65 + Math.sin(a * 0.7) * 0.1, -9 + Math.cos(a) * 0.4); this.cam.lookAt(-2.4, 1.35, -15); this.vmRoot.visible = false;
      if (this.cam.fov !== 55) { this.cam.fov = 55; this.cam.updateProjectionMatrix(); }
    }
    I.end();
  }
  stepPlayer(dt) {
    const I = this.input, me = this.me, b = me.body, g = this.guns[this.cur], w = g?.w;
    me.hurtT += dt; me.knifeT -= dt; me.nadeT -= dt; me.switchT -= dt; this.flashT -= dt;
    if (!me.alive) { me.deadT += dt; me.ads = 0; step(b, { mx: 0, my: 0, yaw: me.yaw, jump: false, crouch: true, sprint: false, dash: false }, dt, this.B); b.events.length = 0; return; }
    if (me.hurtT > 4 && me.hp < 100) me.hp = Math.min(100, me.hp + 25 * dt);
    // regard (sensibilité réduite à la visée)
    const zoom = w ? 1 - me.ads * (1 - w.adsFov) : 1, k = 0.0022 * save.opt.sens * zoom;
    me.yaw -= I.dx * k; me.pitch = clamp(me.pitch - I.dy * k * (save.opt.invY ? -1 : 1), -1.5, 1.5);
    // armes
    if (g) {
      for (let i = 0; i < 6; i++) if (I.hit['w' + (i + 1)] && i < this.guns.length && i !== this.cur) this.equip(i);
      if (I.wheel) this.equip(this.cur + Math.sign(I.wheel)); if (I.hit.next) this.equip(this.cur + 1);
      for (const x of this.guns) x.update(x === g ? dt : 0);
      if (I.hit.reload && g.reload()) this.snd.reload(w.reload * (w.shell ? 0.4 : 1));
      if (save.opt.adsToggle) { if (I.hit.ads) me.adsOn = !me.adsOn; } else me.adsOn = !!I.down.ads;
      if (g.reloading > 0 && save.opt.adsToggle) me.adsOn = false;
      me.ads = damp(me.ads, me.adsOn && me.switchT <= 0 && g.reloading <= 0 ? 1 : 0, 1 / Math.max(0.05, w.adsT) * 2.4, dt); // la visée prend le pas sur la course
      if (me.switchT <= 0 && me.knifeT <= 0 && (w.auto ? I.down.fire : I.hit.fire)) { if (w.shell && g.reloading > 0 && g.ammo > 0) g.reloading = 0; this.fire(); }
      if (I.hit.knife) this.knife(); if (I.hit.grenade) this.throwNade();
    } else if (this.mode.onReload && I.hit.reload) this.mode.onReload();
    me.rec = damp(me.rec, 0, 9, dt); me.recY = damp(me.recY, 0, 9, dt); me.kick = damp(me.kick || 0, 0, 14, dt);
    me.lean = damp(me.lean, (I.down.leanR ? 1 : 0) - (I.down.leanL ? 1 : 0), 10, dt);
    if (I.hit.view) { this.view = this.view === 'fp' ? 'tp' : 'fp'; this.ui.toast(this.view === 'fp' ? 'Vue 1re personne' : 'Vue 3e personne'); }
    if (I.hit.map) this.ui.plan = !this.ui.plan;
    // déplacement
    const slow = w ? w.speed : 1;
    step(b, { mx: I.mx * slow, my: I.my * slow * (me.ads > 0.5 ? 0.6 : 1), yaw: me.yaw, jump: !!I.hit.jump, crouch: !!I.down.crouch, sprint: !!I.down.sprint && me.ads < 0.5, dash: !!I.hit.sprint && !b.ground }, dt, this.B);
    for (const e of b.events) { if (e === 'jump' || e === 'double' || e === 'walljump') this.snd.jump(); if (e === 'land') this.snd.land(); if (e === 'dash') this.snd.dash(); if (e === 'slide') this.snd.slide(); }
    b.events.length = 0; const hs = Math.hypot(b.v.x, b.v.z); this.snd.speed(hs, !!b.wall);
    if (b.ground && hs > 1) { me.step += hs * dt; if (me.step > 2.1) { me.step = 0; this.snd.step(b.crouch ? 0.03 : 0.07); } }
    if (this.M.kill !== undefined && b.p.y < this.M.kill) this.mode.onFall?.();
  }
  stepBots(dt) {
    const me = this.me, ctx = { B: this.B, nav: this.w.nav, rnd: Math.random, player: { body: me.body, alive: me.alive, speed: Math.hypot(me.body.v.x, me.body.v.z) }, shoot: (bot, o, d) => this.botShoot(bot, o, d) };
    for (const bot of this.bots) {
      if (bot.dead) { bot.deadT += dt; poseRobot(bot.r, bot.body, bot.yaw, 0, dt); if (bot.deadT > 2.6) bot.r.root.visible = false; continue; }
      think(bot, dt, ctx); poseRobot(bot.r, bot.body, bot.yaw, bot.pitch, dt);
    }
  }
  placeCamera(dt) {
    const me = this.me, b = me.body, w = this.guns[this.cur]?.w;
    me.eyeH = damp(me.eyeH, b.crouch ? P.eyec : P.eye, 14, dt);
    // marches et réceptions : la caméra suit le corps avec un léger amorti, jamais plus de 0,3 m de retard
    if (me.camY === undefined || !b.ground) me.camY = b.p.y; else me.camY = clamp(damp(me.camY, b.p.y, 16, dt), b.p.y - 0.3, b.p.y + 0.3);
    if (b.ground && me.airT > 0.25) me.dip = Math.min(0.14, -(me.fallV || 0) * 0.012); me.airT = b.ground ? 0 : (me.airT || 0) + dt; if (!b.ground) me.fallV = b.v.y; me.dip = damp(me.dip || 0, 0, 9, dt);
    const hsC = Math.hypot(b.v.x, b.v.z); me.fovAdd = damp(me.fovAdd || 0, me.ads > 0.3 ? 0 : clamp((hsC - 6) / 6, 0, 1) * 7, 6, dt);
    const fov = (save.opt.fov + me.fovAdd) * (w ? 1 - me.ads * (1 - w.adsFov) : 1); if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    const sr = Math.cos(me.yaw), cr = -Math.sin(me.yaw), ln = me.lean * 0.38;
    v1.set(b.p.x + sr * ln, me.camY + me.eyeH - Math.abs(me.lean) * 0.08 - me.dip, b.p.z + cr * ln);
    if (!me.alive) v1.y = b.p.y + 0.5 + Math.max(0, 0.6 - me.deadT);
    const tilt = b.wall ? -0.12 * (b.wall.nx * sr + b.wall.nz * cr) : 0; this.roll = damp(this.roll || 0, tilt - me.lean * 0.12 + (b.slide > 0 ? 0.05 : 0), 8, dt);
    this.cam.rotation.set(me.pitch + me.rec, me.yaw + me.recY, this.roll);
    if (this.view === 'tp' && me.alive) { // caméra d'épaule, retenue par les murs
      const back = V(0, 0, 1).applyEuler(this.cam.rotation), right = V(1, 0, 0).applyEuler(this.cam.rotation), o = v1.clone().addScaledVector(right, TP.right).add(V(0, TP.up, 0));
      const dir = back.clone(), h = ray(this.B, v1, o.clone().sub(v1).normalize(), o.distanceTo(v1)); if (h) o.copy(v1).addScaledVector(o.clone().sub(v1).normalize(), Math.max(0, h.t - 0.2));
      const h2 = ray(this.B, o, dir, TP.back); this.cam.position.copy(o).addScaledVector(dir, h2 ? Math.max(0.3, h2.t - 0.25) : TP.back);
    } else this.cam.position.copy(v1);
    this.cam.updateMatrixWorld();
    // corps du joueur (3e personne) et vue de l'arme (1re personne)
    const tp = this.view === 'tp'; me.r.root.visible = tp; if (tp) { poseRobot(me.r, b, me.yaw, me.pitch, dt); if (this.guns.length && me.r.gunId !== this.guns[this.cur].id) { if (me.r.weapon) me.r.weapon.removeFromParent(); const wg = this.vms['w:' + this.guns[this.cur].id] || (this.vms['w:' + this.guns[this.cur].id] = (this.worldGunOf(this.guns[this.cur].id))); wg.position.set(0.12, 0.32, -0.36); me.r.torso.add(wg); me.r.weapon = wg; me.r.gunId = this.guns[this.cur].id; } }
    const scoped = w?.scope && me.ads > 0.85 && !tp; this.ui.scope(scoped);
    if (this.vm) {
      this.vmRoot.visible = !tp && me.alive && !scoped;
      const g = this.guns[this.cur], hs = Math.hypot(b.v.x, b.v.z), bob = b.ground ? Math.min(1, hs / 6) : 0; this.bobT = (this.bobT || 0) + hs * dt * 1.6;
      const ads = me.ads, sy = this.vm.sightY || 0.07; this.swX = damp(this.swX || 0, clamp(this.input.dx * 0.0004, -0.03, 0.03), 10, dt); this.swY = damp(this.swY || 0, clamp(this.input.dy * 0.0004, -0.03, 0.03), 10, dt); const sw = this.swX * (1 - ads * 0.85);
      const S = 0.62, x = 0.13 * (1 - ads) + Math.sin(this.bobT) * 0.01 * bob * (1 - ads * 0.8) - clamp(sw, -0.02, 0.02), y = -0.12 * (1 - ads) - sy * S * ads + Math.abs(Math.cos(this.bobT)) * -0.008 * bob * (1 - ads * 0.8) + this.swY * (1 - ads * 0.85) - (me.switchT > 0 ? me.switchT * 0.5 : 0) - (b.slide > 0 ? 0.02 : 0) - me.dip * 0.3, z = -0.3 * (1 - ads) - (this.vm.adsZ || 0.15) * ads + me.kick * 0.025 * (w?.pellets || w?.scope ? 2 : 1); this.vm.g.scale.setScalar(S); // arme réduite : elle ne remplit pas l'écran au champ de 80°
      const rl = g?.reloading > 0 ? Math.sin(Math.min(1, 1 - g.reloading / (g.w.reload * (g.w.shell ? 1.4 : 1))) * Math.PI) : 0;
      this.vm.g.position.set(x, y - rl * 0.08, z); this.vm.g.rotation.set(me.kick * 0.08 * (1 - ads * 0.85) + rl * 0.5 + (me.knifeT > 0 ? 0.3 : 0), (1 - ads) * 0.04 + this.swX * 0.6 * (1 - ads), (rl * 0.4 + (b.wall ? -0.15 : 0) + me.lean * -0.1) * (1 - ads * 0.9)); // en visée : le viseur reste dans l'axe
      if (this.vm.part.mag) this.vm.part.mag.position.y = this.vm.part.mag.userData.rest.y - rl * 0.12;
      const pm = this.vm.part.pump || this.vm.part.bolt; if (pm && g) pm.position.z = pm.userData.rest.z + Math.max(0, g.pumpT) * 0.25;
      if (this.vm.part.slide && g) this.vm.part.slide.position.z = this.vm.part.slide.userData.rest.z + Math.max(0, g.cool) * 0.3;
      this.flashS.visible = this.flashT > 0 && !tp; this.flash.intensity = this.flashT > 0 ? 6 : 0; this.flashS.material.rotation = Math.random() * 6;
    }
  }
  worldGunOf(id) { return worldGun(id, save.mods[id]); }
  hud() {
    const me = this.me, g = this.guns[this.cur], ui = this.ui, b = me.body;
    ui.hp(me.hp); const hs = Math.hypot(b.v.x, b.v.z);
    if (g) { const w = g.w, px = spread(w, me.ads, hs, !b.ground && !b.wall, g.heat) * innerHeight / (2 * Math.tan(this.cam.fov * Math.PI / 360)); ui.crosshair(px, me.ads < 0.5 && me.alive); ui.ammo(w.name, g.ammo, w.mag, g.reloading > 0 && !w.shell, `Grenades ${me.nades}`); }
    else { ui.crosshair(6, false); ui.ammo(''); }
    ui.move(clamp(1 - b.dashCD / P.dashCD, 0, 1), b.wall ? b.wallT / P.wallT : 0);
    ui.hurt(me.alive ? Math.max(0, (1 - me.hp / 100) * 0.5 - me.hurtT * 0.2) : 0.7);
    const top = this.mode.hud(); ui.top(top[0], top[1]);
    if (ui.plan) this.drawPlan(); document.getElementById('plan').hidden = !ui.plan;
  }
  drawPlan() { // plan du hall vu de dessus : boîtes, joueur, robots vus récemment
    const c = document.getElementById('plan'), M = this.M, n = Math.min(innerWidth, innerHeight) * 0.6, s = n / Math.max(M.W, M.D) * 0.92; if (c.width !== (n | 0)) c.width = c.height = n | 0;
    const g = c.getContext('2d'), zc = M.zc || 0, X = (x) => n / 2 + x * s, Z = (z) => n / 2 + (z - zc) * s; g.clearRect(0, 0, n, n); g.fillStyle = 'rgba(22,24,26,.86)'; g.fillRect(0, 0, n, n);
    for (const b of [...M.boxes].sort((a, b2) => a.y1 - b2.y1)) { if (!b.m || b.m === 'sol') continue; const h = Math.min(1, b.y1 / 6); g.fillStyle = b.m === 'orange' ? '#b8582a' : `rgba(${150 + h * 80},${152 + h * 80},${150 + h * 75},${0.25 + h * 0.5})`; g.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * s, (b.z1 - b.z0) * s); }
    for (const bot of this.bots) if (!bot.dead && (bot.see || this.sel.mode === 'stand')) { g.fillStyle = '#e0453a'; g.beginPath(); g.arc(X(bot.body.p.x), Z(bot.body.p.z), 4, 0, 7); g.fill(); }
    const p = this.me.body.p; g.save(); g.translate(X(p.x), Z(p.z)); g.rotate(-this.me.yaw); g.fillStyle = '#e2622b'; g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.restore();
  }
}

window.GameLoader?.stage('Ouverture des halls…');
await Promise.race([Promise.all(['700 40px "Barlow Condensed"', '400 16px "IBM Plex Mono"'].map((f) => document.fonts.load(f))).catch(() => {}), sleep(2500)]); // les marquages au pochoir utilisent ces polices
const game = new Game();
window.GameLoader?.ready();
