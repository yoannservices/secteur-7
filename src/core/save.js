/* Sauvegarde locale : réglages, équipement, records, statistiques. Tout ce qui n'est pas attendu est ignoré à la relecture. */
import { PRIMARY, SECONDARY } from '../weapons/data.js';
import { SLOTS, SLOTS_OF, price, key } from '../weapons/mods.js';
const KEY = 'secteur7:v1';
const fresh = () => ({ opt: { sens: 1, fov: 80, vol: 0.7, invY: false, adsToggle: false }, kit: { pri: 'fusil', sec: 'pistolet' }, cr: 0, own: [], mods: {}, rec: {}, st: { shots: 0, hits: 0, heads: 0, kills: 0, deaths: 0, time: 0 } });
const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
export function clean(raw) {
  const s = fresh(); if (!raw || typeof raw !== 'object') return s;
  const o = raw.opt || {};
  if (num(o.sens, 0.1, 4)) s.opt.sens = o.sens; if (num(o.fov, 60, 110)) s.opt.fov = o.fov; if (num(o.vol, 0, 1)) s.opt.vol = o.vol; s.opt.invY = o.invY === true; s.opt.adsToggle = o.adsToggle === true;
  if (PRIMARY.includes(raw.kit?.pri)) s.kit.pri = raw.kit.pri; if (SECONDARY.includes(raw.kit?.sec)) s.kit.sec = raw.kit.sec;
  if (raw.rec && typeof raw.rec === 'object') for (const [k, v] of Object.entries(raw.rec)) if (/^[a-z0-9:]{3,40}$/.test(k) && num(v, 0, 1e7)) s.rec[k] = v;
  for (const k in s.st) if (num(raw.st?.[k], 0, 1e9)) s.st[k] = Math.floor(raw.st[k]);
  if (num(raw.cr, 0, 1e9)) s.cr = Math.floor(raw.cr);
  const valid = (g, sl, o) => SLOTS_OF[g]?.includes(sl) && Object.hasOwn(SLOTS[sl].opts, o);
  if (Array.isArray(raw.own)) s.own = [...new Set(raw.own.filter((k) => typeof k === 'string' && valid(...k.split(':')) && !k.endsWith(':std')))];
  for (const g in SLOTS_OF) for (const sl of SLOTS_OF[g]) { const o = raw.mods?.[g]?.[sl]; if (o && o !== 'std' && valid(g, sl, o) && s.own.includes(key(g, sl, o))) (s.mods[g] ||= {})[sl] = o; }
  return s;
}
let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* stockage absent ou illisible */ }
export const save = clean(raw);
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* stockage plein ou interdit */ } };
// record : lower = true pour un temps ; renvoie true si battu
export function record(s, key, v, lower) { const old = s.rec[key]; if (old === undefined || (lower ? v < old : v > old)) { s.rec[key] = Math.round(v * 100) / 100; return true; } return false; }
// atelier : acheter puis poser une pièce ('std' = pièce d'origine, toujours posable)
export const owns = (s, g, sl, o) => o === 'std' || s.own.includes(key(g, sl, o));
export function buyMod(s, g, sl, o) { if (owns(s, g, sl, o)) return false; const p = price(g, sl, o); if (s.cr < p) return false; s.cr -= p; s.own.push(key(g, sl, o)); return true; }
export function fitMod(s, g, sl, o) { if (!owns(s, g, sl, o)) return false; if (o === 'std') delete (s.mods[g] ||= {})[sl]; else (s.mods[g] ||= {})[sl] = o; return true; }
