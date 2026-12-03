/* Dessin d'un hall : boîtes fusionnées par matériau (UV en mètres, continues d'une boîte à l'autre), charpente ouverte sur le ciel,
   soleil à ombres, lampes, marquages au pochoir. Une scène par map, construite à la demande. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stencil } from './tex.js';

const TILE = { beton: 2.4, sol: 4, metal: 1.2, acier: 1, caisse: 1.3, cont1: 2, cont2: 2, cont3: 2, orange: 2, mousse: 1, sable: 4, poutre: 1 };
const LOOK = { beton: [0.9, 0], sol: [0.55, 0], metal: [0.45, 0.7], acier: [0.5, 0.75], caisse: [0.7, 0.2], cont1: [0.6, 0.4], cont2: [0.6, 0.4], cont3: [0.6, 0.4], orange: [0.75, 0.05], mousse: [1, 0], poutre: [0.5, 0.8] };
// faces : normale, axes u et v (u x v = normale)
const FACES = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
export function boxesGeometry(list, tile) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const b of list) {
    const c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], hs = [(b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, (b.z1 - b.z0) / 2];
    for (const [n, u, v] of FACES) {
      if (n[1] === -1 && b.y0 <= 0.001 && b.m !== 'sol') continue; // dessous posé au sol : jamais vu
      const base = pos.length / 3, hu = Math.abs(u[0]) * hs[0] + Math.abs(u[1]) * hs[1] + Math.abs(u[2]) * hs[2], hv = Math.abs(v[0]) * hs[0] + Math.abs(v[1]) * hs[1] + Math.abs(v[2]) * hs[2], hn = Math.abs(n[0]) * hs[0] + Math.abs(n[1]) * hs[1] + Math.abs(n[2]) * hs[2];
      for (const [a, bb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 1, 2].map((i) => c[i] + n[i] * hn + u[i] * a * hu + v[i] * bb * hv);
        pos.push(...p); nor.push(...n); uv.push((p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / tile, (p[0] * v[0] + p[1] * v[1] + p[2] * v[2]) / tile);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

export function buildMap(map, T) {
  const scene = new THREE.Scene(), G = new THREE.Group(); scene.add(G);
  scene.background = T.sky; scene.fog = new THREE.Fog(0xb9c2c7, 60, 260);
  const mats = {}; const mat = (k) => mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ map: T[k] || null, color: T[k] ? 0xffffff : 0x3b3f43, roughness: LOOK[k]?.[0] ?? 0.7, metalness: LOOK[k]?.[1] ?? 0 }));
  // boîtes du jeu, fusionnées par matériau
  const byMat = {}; for (const b of map.boxes) if (b.m) (byMat[b.m] ||= []).push(b);
  // charpente : poutres en I au-dessus des murs, ouvertes sur le ciel (ombres en bandes)
  const deco = [], H = map.H, W = map.W, D = map.D, zc = map.zc || 0;
  if (map.id !== 'parcours') {
    const along = D > W, L = along ? D : W, S = along ? W : D;
    for (let s = -L / 2 + 3; s <= L / 2 - 2; s += 6) {
      const at = (o) => (along ? { x: o.x, z: zc + s } : { x: s, z: o.x });
      const p = at({ x: 0 }); deco.push(along ? box3(p.x, H + 0.3, p.z, S + 2, 0.6, 0.18) : box3(p.x, H + 0.3, p.z, 0.18, 0.6, S + 2));
      deco.push(along ? box3(p.x, H + 0.6, p.z, S + 2, 0.06, 0.4) : box3(p.x, H + 0.6, p.z, 0.4, 0.06, S + 2), along ? box3(p.x, H, p.z, S + 2, 0.06, 0.4) : box3(p.x, H, p.z, 0.4, 0.06, S + 2));
    }
    for (const o of [-S / 2 + 4, 0, S / 2 - 4]) deco.push(along ? box3(o, H + 0.9, zc, 0.25, 0.25, L) : box3(0, H + 0.9, o, L, 0.25, 0.25)); // pannes
  } else { // tour de vol : pylônes et portiques au-dessus du vide
    for (const z of [0, -40, -80]) for (const x of [-12, 12]) deco.push(box3(x, -13, z, 1.2, 30, 1.2));
    for (const z of [0, -40, -80]) deco.push(box3(0, 16.5, z, 25, 0.8, 0.8));
  }
  (byMat.poutre ||= []).push(...deco);
  for (const [k, list] of Object.entries(byMat)) {
    const m = new THREE.Mesh(boxesGeometry(list, TILE[k] || 2), mat(k)); m.castShadow = k !== 'sol'; m.receiveShadow = true; G.add(m);
  }
  // lumière : ciel couvert + soleil rasant qui passe entre les poutres
  scene.add(new THREE.HemisphereLight(0xdfe7ee, 0x6b665e, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.2), ext = Math.max(W, D) * 0.6 + 6; sun.position.set(30, 55, 18 + zc); sun.target.position.set(0, 0, zc); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 160 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.mapSize.set(2048, 2048); scene.add(sun, sun.target);
  // lampes suspendues (émissives) et bandeaux lumineux aux murs
  const lampM = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff4de, emissiveIntensity: 1.6 }), housing = new THREE.MeshStandardMaterial({ color: 0x33373a, roughness: 0.4, metalness: 0.8 });
  if (map.id !== 'parcours') {
    const hs = [], ds = []; // lampes fusionnées : deux appels de dessin pour tout le hall
    for (let x = -W / 2 + 8; x < W / 2 - 4; x += 14) for (let z = zc - D / 2 + 8; z < zc + D / 2 - 4; z += 14) {
      hs.push(new THREE.CylinderGeometry(0.5, 0.7, 0.35, 16, 1, true).translate(x, H - 1.2, z), new THREE.CylinderGeometry(0.01, 0.01, 1.4, 4).translate(x, H - 0.35, z));
      ds.push(new THREE.CircleGeometry(0.48, 16).rotateX(Math.PI / 2).translate(x, H - 1.36, z));
    }
    if (hs.length) G.add(new THREE.Mesh(mergeGeometries(hs), housing), new THREE.Mesh(mergeGeometries(ds), lampM));
  }
  // marquages : nom du hall au mur, distances au stand, numéros de couloir
  const decal = (tex, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.rotation.y = ry; G.add(m); return m; };
  if (map.id === 'arene') { decal(stencil('B', 256, 256), 4, 4, 0, 4, -23.99, 0); decal(stencil('B', 256, 256), 4, 4, 0, 4, 23.99, Math.PI); decal(stencil('SECTEUR 7  ·  ARÈNE B', 1024, 96, { size: 70 }), 10, 0.94, -23.99, 5.4, 0, Math.PI / 2); }
  if (map.id === 'hangar') { decal(stencil('04', 512, 256), 6, 3, 0, 7, -21.99, 0); decal(stencil('04', 512, 256), 6, 3, 0, 7, 21.99, Math.PI); decal(stencil('HANGAR 4  ·  CHARGE MAX 12 T', 1024, 96, { size: 70 }), 12, 1.1, -35.99, 7.5, 0, Math.PI / 2); }
  if (map.id === 'stand') {
    for (const d of [10, 25, 50, 75, 100]) { decal(stencil(d + ' m', 256, 128), 1.6, 0.8, -11.99, 2.6, -d, Math.PI / 2); decal(stencil(d + ' m', 256, 128), 1.6, 0.8, 11.99, 2.6, -d, -Math.PI / 2); const line = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.08), new THREE.MeshBasicMaterial({ color: 0xd8d4c8, transparent: true, opacity: 0.35 })); line.rotation.x = -Math.PI / 2; line.position.set(0, 0.01, -d); G.add(line); }
    [-8, -4, 0, 4, 8].forEach((x, i) => decal(stencil(String(i + 1), 128, 128), 0.5, 0.5, x, 0.62, 0.61, 0));
    decal(stencil('STAND 1  ·  ARMES CHARGÉES AU COMPTOIR SEULEMENT', 1400, 96, { size: 62 }), 14, 0.96, 0, 6, 11.99, Math.PI);
  }
  if (map.id === 'parcours') { for (const cp of map.cps.slice(1)) { const t = decal(stencil(cp.name.toUpperCase(), 512, 96, { size: 70 }), 3.6, 0.68, 0, cp.y + 3.4, cp.sz + 1.2, 0); t.material.side = THREE.DoubleSide; } scene.fog.near = 80; scene.fog.far = 320; }
  return { scene, sun, mats };
}
const box3 = (x, y, z, w, h, d) => ({ x0: x - w / 2, y0: y, z0: z - d / 2, x1: x + w / 2, y1: y + h, z1: z + d / 2, m: 'poutre' });
