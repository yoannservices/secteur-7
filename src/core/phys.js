/* Monde en boîtes alignées sur les axes (AABB) : collisions du joueur et des robots, rayons des tirs. Sans three : testé par node. */
// y = bas de la boîte ; drapeaux : ghost (bloque le corps, pas les balles), norun (pas de course murale), walk (dessus praticable par les robots)
export const box = (x, y, z, w, h, d, m = 'beton', f = {}) => ({ x0: x - w / 2, y0: y, z0: z - d / 2, x1: x + w / 2, y1: y + h, z1: z + d / 2, m, ...f });
export const EPS = 1e-4;

export const overlaps = (b, x0, y0, z0, x1, y1, z1) => b.x0 < x1 - EPS && b.x1 > x0 + EPS && b.y0 < y1 - EPS && b.y1 > y0 + EPS && b.z0 < z1 - EPS && b.z1 > z0 + EPS;

// premier obstacle qui chevauche la boîte, ou null
export function hitAny(boxes, x0, y0, z0, x1, y1, z1) { for (const b of boxes) if (overlaps(b, x0, y0, z0, x1, y1, z1)) return b; return null; }

// rayon contre une boîte (méthode des dalles) : distance d'entrée et normale, ou null
export function rayBox(o, d, b, max = Infinity) {
  let t0 = 0, t1 = max, ax = -1, sg = 0;
  for (let i = 0; i < 3; i++) {
    const k = 'xyz'[i], lo = b[k + '0'], hi = b[k + '1'], oi = o[k], di = d[k];
    if (Math.abs(di) < 1e-12) { if (oi < lo || oi > hi) return null; continue; }
    let a = (lo - oi) / di, c = (hi - oi) / di, s = -1; if (a > c) { const t = a; a = c; c = t; s = 1; }
    if (a > t0) { t0 = a; ax = i; sg = s; } if (c < t1) t1 = c; if (t0 > t1) return null;
  }
  if (ax < 0) return null; // départ dans la boîte
  const n = { x: 0, y: 0, z: 0 }; n['xyz'[ax]] = sg; return { t: t0, n, b };
}

// rayon contre le monde : obstacle le plus proche (les boîtes ghost sont traversées)
export function ray(boxes, o, d, max = 500) {
  let best = null;
  for (const b of boxes) { if (b.ghost) continue; const h = rayBox(o, d, b, best ? best.t : max); if (h) best = h; }
  return best;
}
export const clear = (boxes, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1e-9; return !ray(boxes, a, { x: dx / L, y: dy / L, z: dz / L }, L); };

export function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, b = ox * d.x + oy * d.y + oz * d.z, q = ox * ox + oy * oy + oz * oz - r * r, h = b * b - q;
  if (h < 0) return null; const t = -b - Math.sqrt(h); return t >= 0 ? t : q < 0 ? 0 : null;
}

// sol sous un point : plus haut dessus de boîte à moins de `up` au-dessus de y (-Infinity si vide : les halls ont une boîte de sol)
export function groundAt(boxes, x, z, y, up = 0.46, floor = -Infinity) {
  let g = floor;
  for (const b of boxes) if (!b.ghost && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 <= y + up && b.y1 > g) g = b.y1;
  return g;
}
