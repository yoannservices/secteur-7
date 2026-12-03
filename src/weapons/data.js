/* Armes : chiffres seuls (sans three). Dispersion en radians (demi-angle), cadence en coups/min, portée : dégâts pleins jusqu'à f0, x fmin au-delà de f1. */
export const WEAPONS = {
  pistolet: { short: 'Pistolet', name: 'Pistolet P9', kind: 'Pistolet', slot: 'sec', dmg: 30, head: 2, rpm: 380, auto: false, mag: 12, reload: 1.3, hip: 0.014, ads: 0.003, move: 0.012, kick: 0.018, f0: 25, f1: 60, fmin: 0.6, speed: 1, adsFov: 0.8, adsT: 0.12, snd: 'pistol' },
  pm: { short: 'PM', name: 'PM Vespa', kind: 'Pistolet-mitrailleur', slot: 'sec', dmg: 17, head: 1.6, rpm: 900, auto: true, mag: 32, reload: 1.7, hip: 0.032, ads: 0.012, move: 0.01, kick: 0.007, f0: 14, f1: 40, fmin: 0.55, speed: 1.05, adsFov: 0.8, adsT: 0.14, snd: 'smg' },
  fusil: { short: 'Fusil', name: 'Fusil d’assaut K-4', kind: 'Fusil d’assaut', slot: 'pri', dmg: 25, head: 1.8, rpm: 640, auto: true, mag: 30, reload: 2.1, hip: 0.036, ads: 0.005, move: 0.02, kick: 0.01, f0: 40, f1: 90, fmin: 0.65, speed: 0.97, adsFov: 0.72, adsT: 0.18, snd: 'rifle' },
  sniper: { short: 'Précision', name: 'Précision L-12', kind: 'Fusil de précision', slot: 'pri', dmg: 95, head: 2.6, rpm: 46, auto: false, mag: 5, reload: 3, hip: 0.09, ads: 0, move: 0.06, kick: 0.07, f0: 200, f1: 300, fmin: 1, speed: 0.9, adsFov: 0.24, adsT: 0.3, scope: true, bolt: true, snd: 'sniper' },
  mitrailleuse: { short: 'Mitrailleuse', name: 'Mitrailleuse M-60R', kind: 'Mitrailleuse lourde', slot: 'pri', dmg: 27, head: 1.6, rpm: 720, auto: true, mag: 100, reload: 4.6, hip: 0.05, ads: 0.014, move: 0.03, kick: 0.009, f0: 35, f1: 80, fmin: 0.65, speed: 0.8, adsFov: 0.78, adsT: 0.32, snd: 'lmg' },
  pompe: { short: 'Pompe', name: 'Pompe R-8', kind: 'Fusil à pompe', slot: 'pri', dmg: 14, pellets: 9, head: 1.4, rpm: 72, auto: false, mag: 6, reload: 0.5, shell: true, hip: 0.075, ads: 0.06, move: 0.01, kick: 0.05, f0: 7, f1: 22, fmin: 0.2, speed: 0.95, adsFov: 0.85, adsT: 0.16, pump: true, snd: 'shotgun' },
};
export const PRIMARY = ['fusil', 'sniper', 'mitrailleuse', 'pompe'], SECONDARY = ['pistolet', 'pm'];
export const KNIFE = { dmg: 55, back: 150, reach: 2.1, cd: 0.55 };
export const GRENADE = { count: 2, fuse: 2.4, radius: 6.5, dmg: 130, throwV: 17, cd: 0.8 };

export const falloff = (w, d) => (d <= w.f0 ? 1 : d >= w.f1 ? w.fmin : 1 - (1 - w.fmin) * (d - w.f0) / (w.f1 - w.f0));
// dégâts d'une balle selon la zone touchée ('head', 'body', 'legs') et la distance
export const damage = (w, zone, d) => w.dmg * (zone === 'head' ? w.head : zone === 'legs' ? 0.75 : 1) * falloff(w, d);
// dispersion du moment : visée (0..1), vitesse horizontale (m/s), en l'air, rafale en cours (0..1)
export const spread = (w, ads, speed, air, heat) => (w.hip + (w.ads - w.hip) * ads) * (1 + heat * 0.8) + w.move * Math.min(1, speed / 6) * (1 - ads * 0.5) + (air ? w.hip * 0.8 : 0);

/* État d'une arme en main : chargeur, cadence, rechargement (pur, testé). */
export class Gun {
  constructor(id, w = WEAPONS[id]) { this.id = id; this.w = w; this.ammo = this.w.mag; this.cool = 0; this.reloading = 0; this.heat = 0; this.pumpT = 0; }
  update(dt) {
    this.cool -= dt; this.heat = Math.max(0, this.heat - dt * 2.2); this.pumpT -= dt;
    if (this.reloading > 0) { this.reloading -= dt; if (this.reloading <= 0) { if (this.w.shell) { this.ammo++; if (this.ammo < this.w.mag) this.reloading = this.w.reload; } else this.ammo = this.w.mag; } }
  }
  canFire() { return this.cool <= 0 && this.ammo > 0 && (this.reloading <= 0 || this.w.shell); }
  fire() { // renvoie true si un coup part
    if (!this.canFire()) return false;
    this.reloading = 0; this.ammo--; this.cool = 60 / this.w.rpm; this.heat = Math.min(1, this.heat + (this.w.auto ? 0.12 : 0.35)); if (this.w.bolt || this.w.pump) this.pumpT = this.cool * 0.8; return true;
  }
  reload() { if (this.reloading > 0 || this.ammo >= this.w.mag) return false; this.reloading = this.w.reload * (this.w.shell ? 1.4 : 1); return true; }
}
