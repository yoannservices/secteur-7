/* Robot humanoïde d'entraînement : coque blanche laquée, articulations sombres, visière de la couleur du niveau.
   Cotes calées sur les zones touchables de bots/ai.js (tête à 1,62 m, torse 0,92-1,47 m, jambes en dessous). */
import * as THREE from 'three';
import { worldGun } from './guns.js';

const joint = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.38, metalness: 0.85 });
const rubber = new THREE.MeshStandardMaterial({ color: 0x151617, roughness: 0.9 });
joint.userData.noLod = rubber.userData.noLod = true;
const lathe = (pts, seg = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); g.computeBoundingSphere(); o.castShadow = g.boundingSphere.radius > 0.12; return o; }; // petites pièces sans ombre : moitié moins d'appels
const piv = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };

export function makeRobot({ shell = 0xd7d9db, visor = 0x7fd18b, gun = 'fusil' } = {}) {
  const S = new THREE.MeshPhysicalMaterial({ color: shell, roughness: 0.42, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: 0xff3a1a, emissiveIntensity: 0 });
  const V = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: visor, emissiveIntensity: 1.8, roughness: 0.2 });
  const A = new THREE.MeshStandardMaterial({ color: visor, roughness: 0.6 }); for (const m of [S, V, A]) m.userData.noLod = true;
  const root = new THREE.Group(), hips = piv(0, 0.92, 0); root.add(hips);
  hips.add(mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.12, 14), joint, 0, 0.0, 0));
  const legs = [], arms = [];
  for (const s of [-1, 1]) { // jambes : cuisse, genou, tibia, pied
    const th = piv(s * 0.11, -0.02, 0); hips.add(th);
    th.add(mesh(lathe([[0.0, -0.4], [0.06, -0.39], [0.085, -0.25], [0.09, -0.08], [0.07, 0.0], [0, 0.02]]), S));
    th.add(mesh(new THREE.SphereGeometry(0.065, 12, 10), joint, 0, -0.42, 0));
    const sh = piv(0, -0.42, 0); th.add(sh);
    sh.add(mesh(lathe([[0.0, -0.43], [0.05, -0.42], [0.075, -0.2], [0.07, -0.05], [0.0, 0.0]]), S));
    sh.add(mesh(new THREE.BoxGeometry(0.11, 0.06, 0.22), rubber, 0, -0.45, -0.04));
    sh.add(mesh(new THREE.BoxGeometry(0.06, 0.08, 0.04), A, 0, -0.18, -0.07)); // plaque de tibia
    legs.push({ th, sh, s });
  }
  const torso = piv(0, 0.95, 0); root.add(torso);
  const chest = mesh(lathe([[0.0, 0.0], [0.17, 0.0], [0.2, 0.12], [0.27, 0.34], [0.26, 0.45], [0.18, 0.52], [0.0, 0.53]], 20), S); chest.scale.set(1, 1, 0.66); torso.add(chest);
  torso.add(mesh(new THREE.BoxGeometry(0.3, 0.26, 0.05), joint, 0, 0.3, -0.17)); // plastron
  torso.add(mesh(new THREE.BoxGeometry(0.22, 0.03, 0.052), A, 0, 0.36, -0.178));
  torso.add(mesh(new THREE.BoxGeometry(0.34, 0.32, 0.14), joint, 0, 0.3, 0.2)); // dos : batterie
  for (const x of [-0.08, 0.08]) torso.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 8), V, x, 0.47, 0.25));
  torso.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 12), joint, 0, 0.56, 0));
  const head = piv(0, 0.57, 0); torso.add(head);
  const helm = mesh(new THREE.SphereGeometry(0.17, 20, 14), S, 0, 0.11, 0); helm.scale.set(0.95, 1.05, 1.1); head.add(helm);
  const visorG = new THREE.CylinderGeometry(0.168, 0.168, 0.055, 20, 1, true, Math.PI * 0.62, Math.PI * 0.76); head.add(mesh(visorG, V, 0, 0.12, 0)); head.children.at(-1).scale.set(1, 1, 1.12);
  head.add(mesh(new THREE.BoxGeometry(0.02, 0.07, 0.07), joint, 0.16, 0.1, 0), mesh(new THREE.BoxGeometry(0.02, 0.07, 0.07), joint, -0.16, 0.1, 0));
  head.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 4), joint, 0.1, 0.3, 0.06));
  for (const s of [-1, 1]) { // bras en position de tir
    const up = piv(s * 0.3, 0.45, 0); torso.add(up); up.add(mesh(new THREE.SphereGeometry(0.085, 12, 10), S));
    up.add(mesh(lathe([[0, -0.3], [0.05, -0.29], [0.065, -0.15], [0.06, -0.02], [0, 0]]), S));
    const lo = piv(0, -0.3, 0); up.add(lo); lo.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), joint));
    lo.add(mesh(lathe([[0, -0.28], [0.04, -0.27], [0.055, -0.14], [0.05, -0.02], [0, 0]]), S));
    lo.add(mesh(new THREE.BoxGeometry(0.07, 0.08, 0.09), joint, 0, -0.3, 0));
    arms.push({ up, lo, s });
  }
  // pose de tir : bras droit plié sous la poignée, bras gauche tendu vers le garde-main
  arms[1].up.rotation.set(0.8, 0, -0.15); arms[1].lo.rotation.set(0.8, 0, 0);
  arms[0].up.rotation.set(1.2, 0, 0.5); arms[0].lo.rotation.set(0.3, 0, 0);
  let weapon = null; if (gun) { weapon = worldGun(gun); weapon.position.set(0.12, 0.32, -0.36); torso.add(weapon); }
  root.traverse((o) => { o.userData.noLod = true; });
  return { root, hips, torso, head, legs, arms, weapon, S, V, phase: 0, flash: 0, deadT: -1 };
}

// pose du robot selon son corps (contrôleur) et sa visée
export function poseRobot(r, body, yaw, pitch, dt, crouchK = 1) {
  r.root.position.set(body.p.x, body.p.y, body.p.z);
  if (r.deadT >= 0) { // chute en arrière puis enfoncement
    r.deadT += dt; const k = Math.min(1, r.deadT / 0.45); r.root.rotation.set(-1.45 * k * k, yaw, 0); r.root.position.y -= Math.max(0, r.deadT - 1.6) * 0.6; r.legs.forEach((l) => { l.th.rotation.x = 0.4 * k; l.sh.rotation.x = 0.5 * k; }); return;
  }
  r.root.rotation.set(0, yaw, 0);
  const sp = Math.hypot(body.v.x, body.v.z), air = !body.ground && !body.wall, a = Math.min(1, sp / 5.5);
  r.phase += sp * dt * 2.3; const k = body.crouch ? 0.62 : 1;
  r.hips.position.y = 0.92 * k; r.torso.position.y = 0.95 * k - (k < 1 ? 0.02 : 0);
  r.legs.forEach((l, i) => {
    const ph = r.phase + i * Math.PI, sw = air ? 0.5 : Math.sin(ph) * 0.6 * a, bend = air ? 0.9 : Math.max(0, -Math.cos(ph)) * 0.9 * a;
    l.th.rotation.x = -sw - (k < 1 ? 1.0 : 0) - (body.slide > 0 ? 0.6 : 0); l.sh.rotation.x = bend + (k < 1 ? 1.5 : 0);
  });
  r.torso.rotation.x = Math.max(-0.6, Math.min(0.6, pitch * 0.7)) + (sp > 6 ? -0.08 : 0); r.torso.rotation.z = body.wall ? 0.25 * Math.sign(body.wall.nx || body.wall.nz) : 0;
  r.head.rotation.x = Math.max(-0.4, Math.min(0.4, pitch * 0.3));
  r.flash = Math.max(0, r.flash - dt * 6); r.S.emissiveIntensity = r.flash * 0.9;
}
