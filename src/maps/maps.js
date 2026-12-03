/* Les 4 halls du Secteur 7, en boîtes (sans three : collisions, balles, navigation et tests s'en servent).
   Matériaux : sol, beton, metal, acier, caisse, cont1-3, orange (panneaux de course), mousse, sable ; m: null = invisible. */
import { box } from '../core/phys.js';

const wallX = (x0, x1, z, h, t = 0.5, m = 'beton', f) => box((x0 + x1) / 2, 0, z, Math.abs(x1 - x0), h, t, m, f);
const wallZ = (z0, z1, x, h, t = 0.5, m = 'beton', f) => box(x, 0, (z0 + z1) / 2, t, h, Math.abs(z1 - z0), m, f);
function shell(W, D, H, out) { // sol + quatre murs
  out.push(box(0, -1, 0, W + 2, 1, D + 2, 'sol'));
  out.push(wallX(-W / 2 - 1, W / 2 + 1, -D / 2 - 0.5, H, 1), wallX(-W / 2 - 1, W / 2 + 1, D / 2 + 0.5, H, 1), wallZ(-D / 2, D / 2, -W / 2 - 0.5, H, 1), wallZ(-D / 2, D / 2, W / 2 + 0.5, H, 1));
}
// escalier plein : n marches de `rise` m (<= 0,46), montant dans la direction (dx, dz)
function stairs(out, x, z, dx, dz, n, rise, width, depth = 0.5, m = 'acier') {
  for (let i = 0; i < n; i++) { const c = (i + 0.5) * depth; out.push(dx ? box(x + dx * c, 0, z, depth, (i + 1) * rise, width, m, { norun: true, walk: true }) : box(x, 0, z + dz * c, width, (i + 1) * rise, depth, m, { norun: true, walk: true })); }
}
const crate = (x, z, s = 1.3, y = 0) => box(x, y, z, s, s, s, 'caisse', { norun: true, walk: true });
const cont = (x, z, alongX, k, y = 0) => box(x, y, z, alongX ? 6 : 2.6, 2.6, alongX ? 2.6 : 6, 'cont' + k, { walk: true });

function arene() {
  const b = []; shell(48, 48, 7, b);
  b.push(box(0, 0, 0, 6, 3, 6, 'beton', { walk: true })); stairs(b, 6.5, 0, -1, 0, 7, 3 / 7, 2); stairs(b, -6.5, 0, 1, 0, 7, 3 / 7, 2); // tour centrale : deux escaliers qui montent vers elle
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // abris en L
    b.push(wallX(sx * 9, sx * 15, sz * 12, 2.2, 0.4), wallZ(sz * 12, sz * 16.5, sx * 15, 2.2, 0.4));
    b.push(crate(sx * 6, sz * 17), crate(sx * 6, sz * 17, 1.3, 1.3), crate(sx * 7.4, sz * 17));
    b.push(box(sx * 8, 0, sz * 4, 1, 7, 1, 'metal', { norun: true })); // poteaux
  }
  b.push(wallZ(-8, 8, -18, 4.5, 0.5, 'orange'), wallZ(-8, 8, 18, 4.5, 0.5, 'orange')); // murs de course
  b.push(wallX(-4, 4, -10, 1.1, 0.5, 'beton', { walk: true }), wallX(-4, 4, 10, 1.1, 0.5, 'beton', { walk: true }));
  const spawns = [[0, 20], [0, -20], [20, 20], [-20, -20], [20, -20], [-20, 20], [21, 0], [-21, 0], [11, 6], [-11, -6]].map(([x, z]) => ({ x, y: 0, z }));
  return { id: 'arene', name: 'Arène B', sub: 'Hall compact, tour centrale', W: 48, D: 48, H: 7, boxes: b, spawns, player: { x: 0, y: 0, z: 20, yaw: 0 }, modes: ['match', 'vagues'] };
}

function hangar() {
  const b = []; shell(72, 44, 10, b);
  for (const sz of [-1, 1]) {
    b.push(box(0, 4.2, sz * 19, 60, 0.3, 5, 'acier', { walk: true, norun: true })); // passerelle
    b.push(box(0, 4.5, sz * 16.55, 60, 1, 0.1, 'acier', { norun: true })); // garde-corps (coupé au pont)
    for (const sx of [-1, 1]) stairs(b, sx * 35, sz * 19, -sx, 0, 10, 0.45, 4.6, 0.5);
    for (const x of [-24, -12, 12, 24]) b.push(box(x, 0, sz * 16.8, 0.5, 4.2, 0.5, 'metal', { norun: true }));
  }
  // le garde-corps ne doit pas fermer le pont : on le refait en deux morceaux
  for (let i = b.length - 1; i >= 0; i--) if (b[i].m === 'acier' && b[i].y0 === 4.5 && b[i].x1 - b[i].x0 > 50) b.splice(i, 1);
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) b.push(box(sx * 16, 4.5, sz * 16.55, 28, 1, 0.1, 'acier', { norun: true }));
  b.push(box(0, 4.2, 0, 4, 0.3, 33, 'acier', { walk: true, norun: true }), box(-2.05, 4.5, 0, 0.1, 1, 33, 'acier', { norun: true }), box(2.05, 4.5, 0, 0.1, 1, 33, 'acier', { norun: true }));
  b.push(cont(-18, -6, true, 1), cont(-18, -3.3, true, 2), cont(-18, -6, true, 3, 2.6), crate(-14.2, -1.4), crate(-14.2, -1.4, 1.3, 1.3));
  b.push(cont(18, 6, true, 2), cont(18, 3.3, true, 1), cont(18, 6, true, 3, 2.6), crate(14.2, 1.4), crate(14.2, 1.4, 1.3, 1.3));
  b.push(cont(8, -9, false, 3), cont(-8, 9, false, 1), cont(-27, 8, false, 2), cont(27, -8, false, 3));
  b.push(crate(4, 4), crate(-4, -4), crate(-5.4, -4), crate(5.4, 4), crate(-30, -4), crate(30, 4));
  b.push(wallZ(-6, 6, -32, 5, 0.5, 'orange'), wallZ(-6, 6, 32, 5, 0.5, 'orange'), wallX(-4, 4, -11, 1.1, 0.5, 'beton', { walk: true }), wallX(-4, 4, 11, 1.1, 0.5, 'beton', { walk: true }));
  const spawns = [[0, 15], [0, -15], [-33, 12], [33, -12], [-33, -12], [33, 12], [-12, 19, 4.5], [12, -19, 4.5], [-24, 0], [24, 0], [0, 6, 4.5]].map(([x, z, y = 0]) => ({ x, y, z }));
  return { id: 'hangar', name: 'Hangar 4', sub: 'Passerelles, pont, conteneurs', W: 72, D: 44, H: 10, boxes: b, spawns, player: { x: -29, y: 0, z: -13, yaw: -Math.PI / 2 }, modes: ['match', 'vagues'] };
}

export const RANGE = { line: 0, far: 122, lanes: [-8, -4, 0, 4, 8] };
function stand() {
  const b = [], W = 24, z0 = 12, z1 = -128, H = 8;
  b.push(box(0, -1, (z0 + z1) / 2, W + 2, 1, z0 - z1 + 2, 'sol'));
  b.push(wallX(-W / 2 - 1, W / 2 + 1, z0 + 0.5, H, 1), wallX(-W / 2 - 1, W / 2 + 1, z1 - 0.5, H, 1), wallZ(z1, z0, -W / 2 - 0.5, H, 1), wallZ(z1, z0, W / 2 + 0.5, H, 1));
  b.push(box(0, 0, 0.3, W, 1.05, 0.6, 'metal', { norun: true }), box(0, 1.05, 0.3, W, H - 1.05, 0.6, null, { ghost: true, norun: true })); // comptoir et vitre invisible
  for (const x of [-10, -6, -2, 2, 6, 10]) b.push(box(x, 0, 2.2, 0.08, 2.4, 3.2, 'metal', { norun: true }));
  b.push(box(0, 0, z1 + 3, W, 6, 4, 'mousse', { norun: true })); // butte
  b.push(box(0, 0, -45, W, 0.5, 0.6, 'beton', { norun: true }), box(0, 0, -85, W, 0.5, 0.6, 'beton', { norun: true }));
  return { id: 'stand', name: 'Stand 1', sub: 'Cinq couloirs, 10 à 120 m', W, D: z0 - z1, H, boxes: b, spawns: [{ x: 0, y: 0, z: 4 }], player: { x: 0, y: 0, z: 4, yaw: 0 }, modes: ['stand'], zc: (z0 + z1) / 2 };
}

// Parcours : plateformes au-dessus du vide (chute sous -6 m = retour au dernier point)
export const MEDALS = [['or', 'Médaille d’or', 22], ['argent', 'Médaille d’argent', 32], ['bronze', 'Médaille de bronze', 50]]; // secondes, calées sur le test (parcours sans faute x 1,2 pour l'or)
export const COURSE = []; // gardé pour les tests : [nom, besoin, largeur du vide, dénivelé]
function parcours() {
  const b = [], cps = [], pad = (z0, z1, top, name) => { b.push(box(0, top - 1.2, (z0 + z1) / 2, 6, 1.2, Math.abs(z1 - z0), 'beton', { walk: true })); cps.push({ name, z: z0 - 0.6, x: 0, y: top, sz: z0 - 1.2 }); };
  pad(5, -5, 0, 'Départ');
  pad(-8.5, -14.5, 0, 'Saut'); COURSE.push(['saut', 'jump', 3.5, 0]);
  pad(-19, -25, 1.4, 'Double saut'); COURSE.push(['double', 'double', 4.5, 1.4]);
  b.push(box(-3.3, 0, -28.5, 0.6, 5, 15, 'orange')); pad(-32.5, -38, 0.8, 'Course murale'); COURSE.push(['mur', 'wall', 7.5, -0.6]);
  b.push(box(-1.55, 0.8, -39.5, 0.5, 6.6, 3, 'beton'), box(1.55, 0.8, -39.5, 0.5, 6.6, 3, 'beton')); // cheminée : sauts muraux
  b.push(box(0, -1.2, -39.5, 2.6, 2, 3, 'beton', { walk: true }));
  b.push(box(0, -1.2, -41.3, 6, 5.6, 0.6, 'beton')); // fond de la cheminée
  pad(-41, -52, 4.4, 'Cheminée'); COURSE.push(['cheminee', 'chimney', 0, 3.6]);
  b.push(box(0, 5.6, -46.5, 6, 2.4, 0.8, 'metal', { norun: true })); // barre : glisser dessous
  pad(-62.5, -68.5, 4.4, 'Élan'); COURSE.push(['elan', 'dash', 10.5, 0]);
  b.push(box(3.3, 2, -74, 0.6, 5.5, 13, 'orange')); pad(-79, -90, 3, 'Arrivée'); COURSE.push(['mur2', 'wall', 10.5, -1.4]);
  b.push(box(0, -13, -40, 60, 1, 140, 'sol', { norun: true }));
  return { id: 'parcours', name: 'Tour de vol', sub: '6 passages : saut, double saut, mur, cheminée, glissade, élan', W: 60, D: 140, H: 12, boxes: b, spawns: [{ x: 0, y: 0, z: 3 }], player: { x: 0, y: 0, z: 3, yaw: 0 }, cps, kill: -6, modes: ['parcours'], zc: -40 };
}

export const MAPS = { arene: arene(), hangar: hangar(), stand: stand(), parcours: parcours() };
