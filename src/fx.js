/* Effets en réserves fixes : traçantes, étincelles, impacts au mur, flamme de bouche, explosions. Aucun objet créé pendant le jeu. */
import * as THREE from 'three';
import { glow, holeTex } from './world/tex.js';

export class FX {
  constructor() {
    this.G = new THREE.Group(); this.G.userData.noLod = true;
    // traçantes : segments qui s'effacent en 70 ms
    this.nT = 48; this.ti = 0; this.tl = new Float32Array(this.nT); this.tp = new Float32Array(this.nT * 6); this.tc = new Float32Array(this.nT * 6);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(this.tc, 3));
    this.tr = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.tr.frustumCulled = false; this.G.add(this.tr);
    // étincelles
    this.nS = 300; this.si = 0; this.sp = new Float32Array(this.nS * 3).fill(-999); this.sv = new Float32Array(this.nS * 3); this.sc = new Float32Array(this.nS * 3); this.sl = new Float32Array(this.nS);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(this.sc, 3));
    this.spk = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.09, map: glow, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.spk.frustumCulled = false; this.G.add(this.spk);
    // impacts : instances posées sur la normale
    this.nH = 120; this.hi = 0; this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), this.nH);
    this.holes.count = 0; this.holes.frustumCulled = false; this.G.add(this.holes);
    // explosions : sphère qui gonfle + lumière
    this.boomM = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0, depthWrite: false, fog: false })); this.boomM.visible = false; this.G.add(this.boomM);
    this.boomL = new THREE.PointLight(0xffa860, 0, 18, 1.6); this.G.add(this.boomL); this.boomT = 9;
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.z = new THREE.Vector3(0, 0, 1); this.n = new THREE.Vector3(); this.s1 = new THREE.Vector3(1, 1, 1); this.p = new THREE.Vector3();
  }
  tracer(a, b, color = 0xffd9a0) { const i = this.ti = (this.ti + 1) % this.nT, c = new THREE.Color(color); this.tp.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); this.tc.set([c.r * 0.2, c.g * 0.2, c.b * 0.2, c.r, c.g, c.b], i * 6); this.tl[i] = 0.07; }
  sparks(pos, n, color = 0xffc070, speed = 3) { const c = new THREE.Color(color); for (let k = 0; k < n; k++) { const i = this.si = (this.si + 1) % this.nS, a = Math.random() * 6.28, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), s = speed * (0.3 + Math.random()); this.sp.set([pos.x, pos.y, pos.z], i * 3); this.sv.set([Math.cos(a) * r * s, z * s + 1, Math.sin(a) * r * s], i * 3); this.sc.set([c.r, c.g, c.b], i * 3); this.sl[i] = 0.25 + Math.random() * 0.35; } }
  hole(pos, n) { this.n.set(n.x, n.y, n.z); this.q.setFromUnitVectors(this.z, this.n); this.p.set(pos.x + n.x * 0.003, pos.y + n.y * 0.003, pos.z + n.z * 0.003); this.m4.compose(this.p, this.q, this.s1); this.holes.setMatrixAt(this.hi, this.m4); this.hi = (this.hi + 1) % this.nH; this.holes.count = Math.min(this.nH, this.holes.count + 1); this.holes.instanceMatrix.needsUpdate = true; }
  clearHoles() { this.holes.count = 0; this.hi = 0; }
  boom(pos, r) { this.boomM.position.set(pos.x, pos.y, pos.z); this.boomT = 0; this.boomR = r; this.boomM.visible = true; this.boomL.position.copy(this.boomM.position); this.sparks(pos, 60, 0xffb060, 9); }
  update(dt) {
    for (let i = 0; i < this.nT; i++) if (this.tl[i] > 0) { this.tl[i] -= dt; const k = Math.max(0, this.tl[i] / 0.07); for (let j = 0; j < 6; j++) this.tc[i * 6 + j] *= k > 0 ? 0.82 : 0; }
    this.tr.geometry.attributes.color.needsUpdate = true; this.tr.geometry.attributes.position.needsUpdate = true;
    for (let i = 0; i < this.nS; i++) if (this.sl[i] > 0) { this.sl[i] -= dt; const k = i * 3; this.sv[k + 1] -= 9.8 * dt; for (let j = 0; j < 3; j++) { this.sp[k + j] += this.sv[k + j] * dt; this.sc[k + j] *= 1 - 3 * dt; } if (this.sl[i] <= 0) this.sp[k + 1] = -999; }
    this.spk.geometry.attributes.position.needsUpdate = this.spk.geometry.attributes.color.needsUpdate = true;
    if (this.boomT < 1) { this.boomT += dt; const k = Math.min(1, this.boomT / 0.35); this.boomM.scale.setScalar(0.3 + this.boomR * 0.6 * k); this.boomM.material.opacity = 0.8 * (1 - k); this.boomL.intensity = 60 * (1 - Math.min(1, this.boomT / 0.5)); if (this.boomT >= 1) { this.boomM.visible = false; this.boomL.intensity = 0; } }
  }
}

/* Cibles du stand : plaque d'acier ronde sur poteau, silhouette de robot qui se lève, chariot sur rail. */
const steel = new THREE.MeshStandardMaterial({ color: 0xc9c4b8, roughness: 0.5, metalness: 0.6 }), post = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.6, metalness: 0.5 }), paper = new THREE.MeshStandardMaterial({ color: 0x9b9486, roughness: 0.85 }), ring = new THREE.MeshStandardMaterial({ color: 0x2a2b2c, roughness: 0.8 }), hot = new THREE.MeshStandardMaterial({ color: 0xb8582a, roughness: 0.7 });
for (const m of [steel, post, paper, ring, hot]) m.userData.noLod = true;
export function makePlate() {
  const g = new THREE.Group(), face = new THREE.Group(); g.add(face);
  const d = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 28), steel); d.rotation.x = Math.PI / 2; d.castShadow = true; face.add(d);
  const r = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.11, 24), ring); r.position.z = 0.014; face.add(r);
  face.position.y = 1.4; const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.12, 0.05), post); p.position.y = 0.56; g.add(p);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.4), post); base.position.y = 0.03; g.add(base);
  g.userData = { noLod: true, face, mat: d }; return g;
}
export function makePopup() { // silhouette de robot en tôle, pivote autour de son pied
  const g = new THREE.Group(), arm = new THREE.Group(); g.add(arm);
  const s = new THREE.Shape(); s.moveTo(-0.22, 0); s.lineTo(0.22, 0); s.lineTo(0.2, 0.9); s.lineTo(0.3, 0.95); s.lineTo(0.3, 1.42); s.lineTo(0.12, 1.47); s.lineTo(0.08, 1.46); s.absarc(0, 1.62, 0.17, -Math.PI * 0.35, Math.PI * 1.35, false); s.lineTo(-0.12, 1.47); s.lineTo(-0.3, 1.42); s.lineTo(-0.3, 0.95); s.lineTo(-0.2, 0.9); s.lineTo(-0.22, 0);
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), paper); plate.castShadow = true; arm.add(plate);
  const h = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), hot); h.position.set(0, 1.62, 0.014); arm.add(h);
  const c = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.13, 24), ring); c.position.set(0, 1.18, 0.014); arm.add(c);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.3), post); foot.position.y = 0.06; g.add(foot);
  g.userData = { noLod: true, arm }; return g;
}
export function makeRail(len) { const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.16), post); m.position.y = 0.04; m.receiveShadow = true; m.userData.noLod = true; return m; }
