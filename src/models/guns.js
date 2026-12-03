/* Armes modélisées en code : profils latéraux extrudés (biseautés), canons au tour, pièces mobiles (culasse, pompe, chargeur).
   Repère : poignée à l'origine, canon vers -z, cotes en mètres. `muzzle` = bouche, `sightY` = hauteur de la ligne de visée, `lh` = main gauche. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const M = {
  poly: new THREE.MeshStandardMaterial({ color: 0x1d1e20, roughness: 0.62, metalness: 0.05 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x2b2e32, roughness: 0.34, metalness: 0.85 }),
  worn: new THREE.MeshStandardMaterial({ color: 0x70757a, roughness: 0.28, metalness: 0.9 }),
  tan: new THREE.MeshStandardMaterial({ color: 0x7d735f, roughness: 0.66, metalness: 0.05 }),
  lens: new THREE.MeshPhysicalMaterial({ color: 0x9fd4ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }),
  tube: new THREE.MeshStandardMaterial({ color: 0x2b2e32, roughness: 0.34, metalness: 0.85, side: THREE.DoubleSide }),
  dot: new THREE.MeshBasicMaterial({ color: 0xff3a1a, depthTest: false, transparent: true }),
  glove: new THREE.MeshStandardMaterial({ color: 0x222426, roughness: 0.8 }),
  sleeve: new THREE.MeshStandardMaterial({ color: 0x3c4043, roughness: 0.9 }),
  cuff: new THREE.MeshStandardMaterial({ color: 0x55595c, roughness: 0.8 }),
  blade: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.18, metalness: 1 }),
};
for (const m of Object.values(M)) m.userData.noLod = true;

// profil [[avant, haut], ...] extrudé sur `t` d'épaisseur, centré en x
function side(pts, t, mat, bevel = 0.003) {
  const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); const g = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -(t - bevel * 2) / 2); g.rotateY(Math.PI / 2); return new THREE.Mesh(g, mat);
}
function cyl(r, len, mat, x = 0, y = 0, z0 = 0, seg = 14, r2 = r) { const g = new THREE.CylinderGeometry(r2, r, len, seg); g.rotateX(-Math.PI / 2); g.translate(x, y, z0 - len / 2); return new THREE.Mesh(g, mat); } // de z0 vers -z
function bx(w, h, d, mat, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return new THREE.Mesh(g, mat); }
const tag = (o, name) => { o.name = name; return o; };

function rail(g, z0, z1, y, mat = M.metal) { g.add(bx(0.022, 0.008, z0 - z1, mat, 0, y, (z0 + z1) / 2)); for (let z = z0 - 0.01; z > z1; z -= 0.012) g.add(bx(0.026, 0.004, 0.005, mat, 0, y + 0.006, z)); }
// viseur point rouge : tube ouvert aux deux bouts et verre presque transparent, on voit la cible à travers
function redDot(g, z, y) {
  const h = new THREE.Group(), cy = y + 0.032, tube = new THREE.CylinderGeometry(0.024, 0.024, 0.045, 24, 1, true); tube.rotateX(Math.PI / 2); tube.translate(0, cy, z);
  h.add(bx(0.03, 0.01, 0.05, M.metal, 0, y + 0.005, z), new THREE.Mesh(tube, M.tube));
  for (const dz of [-0.0225, 0.0225]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0025, 6, 24), M.metal); r.position.set(0, cy, z + dz); h.add(r); }
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.0235, 24), M.lens); glass.position.set(0, cy, z - 0.012); glass.renderOrder = 2; h.add(glass);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0011, 10), M.dot); dot.position.set(0, cy, z - 0.013); dot.renderOrder = 3; h.add(dot);
  g.add(h); return cy;
}

const BUILD = {
  pistolet() {
    const g = new THREE.Group();
    g.add(tag(side([[-0.05, 0.022], [0.135, 0.022], [0.135, 0.056], [0.125, 0.066], [-0.035, 0.066], [-0.05, 0.056]], 0.028, M.metal), 'slide'));
    for (let i = 0; i < 6; i++) g.add(bx(0.03, 0.03, 0.003, M.worn, 0, 0.045, 0.035 + i * 0.006)); // stries
    g.add(side([[-0.045, 0.0], [0.12, 0.0], [0.125, 0.022], [-0.05, 0.022]], 0.03, M.poly));
    g.add(side([[-0.048, 0.02], [0.004, 0.02], [-0.004, -0.105], [-0.058, -0.105], [-0.066, -0.03]], 0.033, M.poly));
    g.add(side([[0.004, 0.0], [0.06, 0.0], [0.062, -0.006], [0.05, -0.034], [0.008, -0.034], [0.012, -0.026], [0.046, -0.026], [0.052, -0.006], [0.004, -0.006]], 0.01, M.poly, 0.001));
    g.add(bx(0.004, 0.02, 0.008, M.worn, 0, -0.012, -0.025)); // détente
    g.add(cyl(0.0075, 0.01, M.worn, 0, 0.04, -0.135)); g.add(bx(0.004, 0.014, 0.006, M.worn, 0, 0.073, -0.125)); g.add(bx(0.006, 0.01, 0.006, M.metal, -0.0055, 0.071, 0.04), bx(0.006, 0.01, 0.006, M.metal, 0.0055, 0.071, 0.04)); // guidon fin, cran de mire ouvert
    g.add(bx(0.034, 0.012, 0.05, M.metal, 0, -0.108, 0.032));
    return { g, muzzle: [0, 0.04, -0.15], sightY: 0.08, adsZ: 0.26, lh: null, kick: 1 };
  },
  pm() {
    const g = new THREE.Group();
    g.add(side([[-0.12, 0.0], [0.17, 0.0], [0.17, 0.05], [0.15, 0.065], [-0.1, 0.065], [-0.12, 0.05]], 0.042, M.poly));
    g.add(side([[0.17, 0.008], [0.29, 0.008], [0.3, 0.055], [0.17, 0.058]], 0.046, M.metal)); // carénage avant
    for (let i = 0; i < 4; i++) g.add(bx(0.048, 0.008, 0.02, M.poly, 0, 0.032, -0.19 - i * 0.025));
    g.add(cyl(0.012, 0.06, M.metal, 0, 0.032, -0.29)); g.add(cyl(0.016, 0.03, M.worn, 0, 0.032, -0.345));
    g.add(side([[-0.03, 0.0], [0.02, 0.0], [0.01, -0.1], [-0.035, -0.1], [-0.045, -0.02]], 0.036, M.poly));
    g.add(tag(side([[0.06, 0.0], [0.1, 0.0], [0.098, -0.2], [0.064, -0.2]], 0.026, M.metal), 'mag'));
    rail(g, 0.08, -0.15, 0.065); const sy = redDot(g, -0.02, 0.073);
    g.add(tag((() => { const st = new THREE.Group(); st.add(bx(0.008, 0.008, 0.18, M.metal, 0.018, 0.03, 0.2), bx(0.008, 0.008, 0.18, M.metal, -0.018, 0.03, 0.2), bx(0.045, 0.05, 0.012, M.poly, 0, 0.01, 0.29)); return st; })(), 'stock')); // crosse filaire
    g.add(bx(0.008, 0.03, 0.03, M.worn, 0.025, 0.04, 0.0)); // levier d'armement
    return { g, muzzle: [0, 0.032, -0.37], sightY: sy, lh: [-0.012, -0.0, -0.2], kick: 0.6 };
  },
  fusil() {
    const g = new THREE.Group();
    g.add(side([[-0.1, 0.0], [0.2, 0.0], [0.2, 0.06], [-0.1, 0.06]], 0.05, M.metal)); // carcasse
    g.add(side([[-0.1, -0.012], [0.1, -0.012], [0.12, 0.0], [-0.1, 0.0]], 0.044, M.metal));
    g.add(side([[0.2, 0.004], [0.5, 0.004], [0.5, 0.062], [0.2, 0.062]], 0.056, M.poly)); // garde-main
    for (let z = -0.23; z > -0.49; z -= 0.035) g.add(bx(0.058, 0.014, 0.018, M.metal, 0, 0.033, z));
    g.add(cyl(0.009, 0.12, M.metal, 0, 0.033, -0.5)); g.add(cyl(0.015, 0.05, M.worn, 0, 0.033, -0.6, 8)); // canon et cache-flamme
    g.add(side([[-0.04, 0.0], [0.02, 0.0], [0.0, -0.11], [-0.045, -0.11], [-0.058, -0.03]], 0.034, M.poly));
    g.add(tag(side([[0.05, -0.01], [0.115, -0.01], [0.135, -0.2], [0.075, -0.21]], 0.03, M.metal), 'mag'));
    g.add(tag(side([[-0.1, 0.012], [-0.17, 0.02], [-0.36, 0.0], [-0.37, 0.012], [-0.37, 0.07], [-0.33, 0.075], [-0.1, 0.055]], 0.04, M.poly), 'stock')); // crosse
    g.add(bx(0.044, 0.08, 0.012, M.tan, 0, 0.035, 0.37));
    rail(g, 0.1, -0.48, 0.062); const sy = redDot(g, 0.0, 0.07);
    g.add(bx(0.006, 0.02, 0.02, M.metal, 0, 0.075, -0.46));
    g.add(tag(bx(0.01, 0.012, 0.03, M.worn, 0.03, 0.045, -0.02), 'bolt'));
    return { g, muzzle: [0, 0.033, -0.63], sightY: sy, lh: [-0.01, 0.0, -0.36], kick: 0.8 };
  },
  sniper() {
    const g = new THREE.Group();
    g.add(side([[-0.12, 0.0], [0.22, 0.0], [0.22, 0.055], [-0.12, 0.055]], 0.046, M.metal));
    g.add(side([[0.22, -0.008], [0.52, 0.0], [0.52, 0.045], [0.22, 0.05]], 0.05, M.tan)); // fût
    g.add(cyl(0.011, 0.42, M.metal, 0, 0.03, -0.52, 16, 0.009)); g.add(cyl(0.017, 0.07, M.metal, 0, 0.03, -0.94, 10)); for (let i = 0; i < 3; i++) g.add(bx(0.036, 0.004, 0.012, M.poly, 0, 0.045, -0.96 - i * 0.018));
    g.add(side([[-0.04, 0.0], [0.03, 0.0], [0.0, -0.11], [-0.05, -0.11], [-0.07, -0.03]], 0.036, M.tan));
    g.add(tag(side([[-0.12, 0.005], [-0.2, -0.03], [-0.4, -0.03], [-0.42, -0.0], [-0.42, 0.075], [-0.38, 0.08], [-0.3, 0.05], [-0.12, 0.05]], 0.042, M.tan), 'stock'));
    g.add(side([[-0.18, 0.05], [-0.33, 0.05], [-0.33, 0.085], [-0.2, 0.085]], 0.03, M.poly)); g.add(bx(0.046, 0.1, 0.014, M.poly, 0, 0.022, 0.42));
    g.add(tag(side([[0.06, 0.0], [0.11, 0.0], [0.11, -0.05], [0.06, -0.05]], 0.03, M.metal), 'mag'));
    const sc = 0.105; // lunette : tube, cloche, oculaire, tourelles, colliers
    g.add(cyl(0.014, 0.24, M.metal, 0, sc, 0.1), cyl(0.014, 0.07, M.metal, 0, sc, -0.14, 18, 0.023), cyl(0.019, 0.06, M.metal, 0, sc, 0.16, 18, 0.014));
    g.add(cyl(0.021, 0.004, M.lens, 0, sc, -0.21, 18), cyl(0.017, 0.004, M.lens, 0, sc, 0.162, 18));
    g.add(bx(0.018, 0.02, 0.018, M.worn, 0, sc + 0.022, 0.01)); g.add(bx(0.03, 0.012, 0.012, M.worn, 0.022, sc, 0.0));
    for (const z of [0.06, -0.06]) g.add(bx(0.032, 0.05, 0.016, M.metal, 0, 0.078, z));
    g.add(tag((() => { const b = new THREE.Group(); b.add(bx(0.012, 0.012, 0.05, M.worn, 0.028, 0.045, 0.06)); b.add(new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), M.worn)); b.children[1].position.set(0.05, 0.03, 0.06); return b; })(), 'bolt'));
    g.add(bx(0.01, 0.01, 0.18, M.metal, 0.018, -0.01, -0.36), bx(0.01, 0.01, 0.18, M.metal, -0.018, -0.01, -0.36)); // bipied replié
    return { g, muzzle: [0, 0.03, -0.98], sightY: sc, lh: [-0.012, -0.01, -0.28], kick: 2.2 };
  },
  mitrailleuse() {
    const g = new THREE.Group();
    g.add(side([[-0.14, -0.01], [0.26, -0.01], [0.26, 0.08], [-0.12, 0.08], [-0.14, 0.06]], 0.07, M.metal));
    g.add(side([[0.26, 0.01], [0.48, 0.015], [0.48, 0.07], [0.26, 0.075]], 0.064, M.poly));
    for (let z = -0.28; z > -0.47; z -= 0.03) g.add(cyl(0.006, 0.066, M.metal, 0, 0.042, z, 6)); // fentes de refroidissement
    g.add(cyl(0.014, 0.24, M.metal, 0, 0.042, -0.48)); g.add(cyl(0.02, 0.06, M.worn, 0, 0.042, -0.72, 10));
    g.add(side([[0.07, 0.08], [0.24, 0.08], [0.22, 0.1], [0.09, 0.1]], 0.016, M.metal, 0.002)); // poignée de transport basse : rien au-dessus de la ligne de visée
    g.add(side([[-0.04, -0.01], [0.03, -0.01], [0.01, -0.12], [-0.045, -0.12], [-0.062, -0.04]], 0.038, M.poly));
    g.add(tag((() => { const b = new THREE.Group(); b.add(bx(0.11, 0.12, 0.14, M.tan, 0.055, -0.07, -0.12)); b.add(bx(0.115, 0.012, 0.145, M.metal, 0.055, -0.005, -0.12)); b.add(bx(0.08, 0.01, 0.03, M.worn, 0.055, -0.135, -0.12)); return b; })(), 'mag'));
    g.add(tag(side([[-0.14, 0.0], [-0.24, 0.0], [-0.42, -0.02], [-0.44, 0.0], [-0.44, 0.08], [-0.4, 0.085], [-0.14, 0.07]], 0.05, M.poly), 'stock'));
    rail(g, 0.12, -0.05, 0.08); const sy = redDot(g, 0.06, 0.088);
    g.add(bx(0.012, 0.012, 0.22, M.metal, 0.02, -0.0, -0.58), bx(0.012, 0.012, 0.22, M.metal, -0.02, -0.0, -0.58));
    return { g, muzzle: [0, 0.042, -0.76], sightY: sy, lh: [-0.012, 0.01, -0.36], kick: 0.9 };
  },
  pompe() {
    const g = new THREE.Group();
    g.add(side([[-0.1, 0.0], [0.2, 0.0], [0.2, 0.065], [-0.08, 0.065], [-0.1, 0.05]], 0.05, M.metal));
    g.add(cyl(0.013, 0.42, M.metal, 0, 0.045, -0.2)); g.add(cyl(0.012, 0.36, M.metal, 0, 0.012, -0.2)); g.add(bx(0.03, 0.04, 0.02, M.metal, 0, 0.028, -0.58));
    g.add(tag((() => { const p = new THREE.Group(); p.add(cyl(0.024, 0.15, M.poly, 0, 0.012, -0.27, 12)); for (let i = 0; i < 6; i++) p.add(cyl(0.025, 0.006, M.metal, 0, 0.012, -0.29 - i * 0.02, 12)); return p; })(), 'pump'));
    g.add(side([[-0.04, 0.0], [0.02, 0.0], [0.0, -0.1], [-0.045, -0.1], [-0.06, -0.025]], 0.034, M.poly));
    g.add(tag(side([[-0.1, 0.01], [-0.18, 0.0], [-0.38, -0.03], [-0.39, -0.01], [-0.39, 0.065], [-0.35, 0.07], [-0.1, 0.055]], 0.042, M.poly), 'stock'));
    g.add(bx(0.044, 0.1, 0.014, M.poly, 0, 0.02, 0.39)); g.add(bx(0.004, 0.026, 0.005, M.worn, 0, 0.07, -0.6)); g.add(new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), M.dot)); g.children.at(-1).position.set(0, 0.083, -0.6); g.add(bx(0.006, 0.014, 0.01, M.metal, -0.007, 0.072, 0.0), bx(0.006, 0.014, 0.01, M.metal, 0.007, 0.072, 0.0)); // guidon à bille, cran ouvert
    for (let i = 0; i < 4; i++) g.add(cyl(0.008, 0.025, M.cuff, 0.03, 0.03 - i * 0.0, 0.05 + i * 0.03, 8));
    return { g, muzzle: [0, 0.045, -0.62], sightY: 0.09, adsZ: 0.22, lh: [-0.012, 0.0, -0.27], kick: 1.8 };
  },
};

// pièces de l'atelier posées sur le modèle : bouche (canon long, silencieux, compensateur), chargeur, crosse, poignée
function build(id, mods = {}) {
  const d = BUILD[id](), g = d.g, mz = d.muzzle.slice(), find = (n) => g.getObjectByName(n);
  const c = mods.canon;
  if (c === 'long') { g.add(cyl(0.0105, 0.13, M.metal, 0, mz[1], mz[2]), cyl(0.015, 0.035, M.worn, 0, mz[1], mz[2] - 0.13, 8)); mz[2] -= 0.165; }
  if (c === 'silencieux') { g.add(cyl(0.021, 0.17, M.metal, 0, mz[1], mz[2], 20), cyl(0.0215, 0.012, M.worn, 0, mz[1], mz[2] - 0.165, 20), cyl(0.0215, 0.012, M.worn, 0, mz[1], mz[2], 20)); mz[2] -= 0.17; }
  if (c === 'compensateur') { g.add(cyl(0.016, 0.055, M.worn, 0, mz[1], mz[2], 10)); for (let i = 0; i < 3; i++) g.add(bx(0.034, 0.006, 0.008, M.poly, 0, mz[1] + 0.012, mz[2] - 0.012 - i * 0.014)); mz[2] -= 0.055; }
  const mag = find('mag');
  if (mods.chargeur === 'grand') { if (mag) mag.scale.y = 1.4; else g.add(bx(0.034, 0.035, 0.05, M.poly, 0, -0.12, 0.032)); }
  if (mods.chargeur === 'couple' && mag) { const m2 = mag.clone(); m2.position.set(0.034, 0, 0); m2.name = ''; mag.add(m2); g.add(bx(0.07, 0.012, 0.03, M.cuff, 0.017, -0.08, mag.position.z - 0.1)); }
  const st = find('stock');
  if (st && mods.crosse === 'legere') st.scale.set(0.7, 0.75, 0.82);
  if (st && mods.crosse === 'lourde') { st.scale.set(1.25, 1.12, 1.04); const bb = new THREE.Box3().setFromObject(st); g.add(bx(0.05, bb.max.y - bb.min.y, 0.03, M.glove, 0, (bb.max.y + bb.min.y) / 2, bb.max.z + 0.014)); }
  const lz = d.lh ? d.lh[2] : -0.3;
  if (mods.poignee === 'verticale') { g.add(cyl(0.015, 0.08, M.poly, 0, 0, 0).rotateX(-Math.PI / 2)); g.children.at(-1).position.set(0, -0.008, lz); g.add(bx(0.03, 0.01, 0.04, M.metal, 0, -0.002, lz)); }
  if (mods.poignee === 'angulee') { const w = bx(0.028, 0.03, 0.08, M.poly, 0, 0, 0); w.rotation.x = -0.45; w.position.set(0, -0.012, lz + 0.01); g.add(w); }
  d.muzzle = mz; return d;
}
const modKey = (id, mods) => id + JSON.stringify(mods || {});
const cache = {};
// arme seule (main du robot, vue 3e personne) : pièces fusionnées par matériau
export function worldGun(id, mods) {
  const ck = modKey(id, mods);
  if (!cache[ck]) {
    const d = build(id, mods); d.g.updateMatrixWorld(true); const groups = new Map();
    d.g.traverse((o) => { if (!o.isMesh) return; const gg = o.geometry.clone().applyMatrix4(o.matrixWorld); (groups.get(o.material) || groups.set(o.material, []).get(o.material)).push(gg.index ? gg.toNonIndexed() : gg); });
    cache[ck] = { list: [...groups].map(([m, gs]) => [m, mergeGeometries(gs.map((x) => { for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(k)) x.deleteAttribute(k); return x; }))]), muzzle: d.muzzle };
  }
  const g = new THREE.Group(); for (const [m, geo] of cache[ck].list) { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; g.add(mesh); } g.userData.muzzle = new THREE.Vector3(...cache[ck].muzzle); g.userData.noLod = true; return g;
}

// bras et mains gantés (vue 1re personne)
function arm(hand, side) {
  const a = new THREE.Group(), glove = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.05, 4, 10), M.glove); glove.rotation.x = Math.PI / 2; glove.scale.set(1.15, 1, 0.9); a.add(glove);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.03, 3, 6), M.glove); f.position.set(-side * 0.026, -0.012, -0.022 + i * 0.015); f.rotation.z = Math.PI / 2; a.add(f); }
  const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.34, 12), M.sleeve); fore.rotation.x = Math.PI / 2 - 0.25; fore.position.set(side * 0.02, -0.05, 0.19); a.add(fore);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12), M.cuff); cuff.rotation.copy(fore.rotation); cuff.position.set(side * 0.005, -0.012, 0.04); a.add(cuff);
  a.position.set(...hand); return a;
}
export function viewModel(id, mods) {
  if (id === 'couteau') { const g = new THREE.Group(), k = new THREE.Group(); k.add(side([[0, 0], [0.16, 0.004], [0.19, 0.022], [0.0, 0.03]], 0.004, M.blade, 0.0008)); k.add(side([[-0.11, -0.005], [0.0, -0.005], [0.0, 0.035], [-0.11, 0.03]], 0.024, M.poly)); k.add(bx(0.03, 0.05, 0.01, M.metal, 0, 0.012, 0)); k.rotation.x = 0.35; g.add(k, arm([0, -0.01, 0.03], 1)); return { g, muzzle: [0, 0, -0.2], sightY: 0, part: {} }; }
  if (id === 'grenade') { const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 14), M.tan); body.position.y = 0.02; g.add(body, bx(0.012, 0.075, 0.02, M.metal, 0.03, 0.04, 0), arm([0, -0.02, 0.03], 1)); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.002, 6, 16), M.worn); ring.position.set(-0.02, 0.08, 0); g.add(ring); return { g, muzzle: [0, 0.03, 0], sightY: 0, part: {} }; }
  const d = build(id, mods), part = {}; d.g.traverse((o) => { if (o.name) part[o.name] = o; o.userData.noLod = true; });
  for (const k in part) part[k].userData.rest = part[k].position.clone();
  d.g.add(arm([0, -0.035, 0.03], 1)); if (d.lh) d.g.add(arm([d.lh[0], d.lh[1] - 0.02, d.lh[2]], -1));
  return { ...d, part };
}
// arme seule, pièces séparées (établi de l'atelier)
export function benchGun(id, mods) { const d = build(id, mods); d.g.traverse((o) => { o.userData.noLod = true; if (o.isMesh) o.castShadow = true; }); return d; }
