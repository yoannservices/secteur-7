/* Atelier : pièces à compromis par arme (un avantage, un défaut), achetées avec les crédits gagnés en séance. Pur (sans three) : testé par node.
   Effet = multiplicateurs sur les chiffres de WEAPONS ; `quiet` = silencieux. Option 'std' = pièce d'origine, gratuite. */
import { WEAPONS } from './data.js';

export const SLOTS = {
  canon: { name: 'Canon', opts: {
    std: { name: 'Canon d’origine', fx: {} },
    long: { name: 'Canon long', price: 300, fx: { f0: 1.35, f1: 1.35, hip: 0.85, ads: 0.85, adsT: 1.2, speed: 0.97 }, txt: '+35 % de portée, plus précis · visée plus lente, un peu plus lourd' },
    silencieux: { name: 'Silencieux', price: 400, fx: { f0: 0.9, f1: 0.9, dmg: 0.95, quiet: true }, txt: 'les robots t’entendent à 8 m au lieu de 28, pas de flamme · −5 % de dégâts, −10 % de portée' },
    compensateur: { name: 'Compensateur', price: 250, fx: { kick: 0.72, hip: 1.12 }, txt: '−28 % de recul · +12 % de dispersion à la hanche' },
  } },
  chargeur: { name: 'Chargeur', opts: {
    std: { name: 'Chargeur d’origine', fx: {} },
    grand: { name: 'Grand chargeur', price: 300, fx: { mag: 1.5, reload: 1.25, adsT: 1.08, speed: 0.98 }, txt: '+50 % de coups · rechargement +25 %, plus lourd' },
    couple: { name: 'Chargeurs couplés', price: 250, fx: { reload: 0.68, mag: 0.85 }, txt: 'rechargement −32 % · −15 % de coups' },
  } },
  crosse: { name: 'Crosse', opts: {
    std: { name: 'Crosse d’origine', fx: {} },
    legere: { name: 'Crosse légère', price: 200, fx: { adsT: 0.8, speed: 1.03, kick: 1.2 }, txt: 'visée −20 %, plus mobile · +20 % de recul' },
    lourde: { name: 'Crosse lourde', price: 250, fx: { kick: 0.7, adsT: 1.12, speed: 0.97 }, txt: '−30 % de recul · visée +12 %, moins mobile' },
  } },
  poignee: { name: 'Poignée', opts: {
    std: { name: 'Sans poignée', fx: {} },
    verticale: { name: 'Poignée verticale', price: 200, fx: { kick: 0.8, hip: 0.9, adsT: 1.06 }, txt: '−20 % de recul, −10 % de dispersion · visée +6 %' },
    angulee: { name: 'Poignée angulée', price: 200, fx: { adsT: 0.82, kick: 0.93, hip: 1.08 }, txt: 'visée −18 %, −7 % de recul · +8 % de dispersion à la hanche' },
  } },
  munitions: { name: 'Munitions', opts: {
    std: { name: 'Munitions d’origine', fx: {} },
    perforantes: { name: 'Perforantes', price: 300, fx: { dmg: 1.12, head: 0.9 }, txt: '+12 % de dégâts au corps · tête ×0,9' },
    expansives: { name: 'Expansives', price: 300, fx: { head: 1.25, f0: 0.8, f1: 0.8 }, txt: 'tête ×1,25 · −20 % de portée' },
  } },
};
// pièces montables sur chaque arme (pas de crosse ni de poignée sur le pistolet)
export const SLOTS_OF = { pistolet: ['canon', 'chargeur', 'munitions'], pm: ['canon', 'chargeur', 'crosse', 'poignee', 'munitions'], fusil: ['canon', 'chargeur', 'crosse', 'poignee', 'munitions'], sniper: ['canon', 'chargeur', 'crosse', 'munitions'], mitrailleuse: ['canon', 'chargeur', 'crosse', 'poignee', 'munitions'], pompe: ['canon', 'chargeur', 'crosse', 'munitions'] };
export const PRICE_K = { pistolet: 0.6, pm: 0.8, fusil: 1, sniper: 1.2, mitrailleuse: 1.2, pompe: 0.9 };
export const price = (gun, slot, opt) => Math.round((SLOTS[slot].opts[opt].price || 0) * PRICE_K[gun] / 10) * 10;
export const key = (gun, slot, opt) => `${gun}:${slot}:${opt}`;

// chiffres de l'arme avec ses pièces (copie : WEAPONS n'est jamais modifié)
export function stats(gun, mods = {}) {
  const w = { ...WEAPONS[gun], quiet: false };
  for (const slot of SLOTS_OF[gun]) {
    const fx = SLOTS[slot].opts[mods[slot]]?.fx || {};
    for (const [k, v] of Object.entries(fx)) { if (k === 'quiet') w.quiet = v; else if (k === 'mag') w.mag = Math.max(1, Math.round(w.mag * v)); else w[k] *= v; }
  }
  w.f1 = Math.max(w.f1, w.f0 + 1); return w;
}
// lecture d'une pièce : chiffres comparés pour l'atelier (0..1, plus = mieux)
export function bars(w) {
  const c = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  return [['Dégâts', c(w.dmg * (w.pellets || 1), 10, 130)], ['Cadence', c(w.rpm, 40, 950)], ['Portée', c(w.f1, 15, 320)], ['Précision', 1 - c(w.hip, 0.005, 0.1)], ['Recul', 1 - c(w.kick, 0.004, 0.08)], ['Maniement', 1 - c(w.adsT, 0.08, 0.4)], ['Mobilité', c(w.speed, 0.75, 1.1)], ['Chargeur', c(w.mag, 4, 150)], ['Rechargement', 1 - c(w.reload * (w.shell ? w.mag * 0.5 : 1), 0.8, 5.5)]];
}

// crédits d'une séance : neutralisations, tirs à la tête, plus un bonus de mode
export const earn = (kills, heads, bonus = 0) => Math.max(0, Math.round(kills * 10 + heads * 3 + bonus));
