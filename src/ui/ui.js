/* Menus et HUD du Secteur 7 : fiches de poste de contrôle (béton, acier, étiquettes techniques, un accent orange rare).
   Les textes viennent du jeu (aucune saisie libre) : innerHTML sans risque. */
import { Q, save as saveQ } from '../../../../assets/quality.js';
import { save } from '../core/save.js';
import { WEAPONS, PRIMARY, SECONDARY } from '../weapons/data.js';
import { SLOTS, SLOTS_OF, price, stats, bars } from '../weapons/mods.js';
import { owns } from '../core/save.js';
import { DIFF, DIFF_IDS } from '../bots/ai.js';
import { MAPS, MEDALS } from '../maps/maps.js';
const $ = (id) => document.getElementById(id);
export const clock = (s, cs) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${(cs ? r.toFixed(2) : Math.floor(r).toString()).padStart(cs ? 5 : 2, '0')}`.replace('.', ','); };
export const KEYS = [['Z Q S D', 'se déplacer'], ['Souris', 'viser'], ['Clic', 'tirer'], ['Clic droit', 'viser à l’épaule, lunette'], ['Espace', 'sauter, double saut, saut mural'], ['Maj', 'courir ; en l’air : élan'], ['Ctrl', 's’accroupir ; en courant : glissade'], ['R', 'recharger (parcours : recommencer)'], ['1 à 6, molette', 'changer d’arme'], ['F', 'couteau'], ['G', 'grenade'], ['A / E', 'se pencher'], ['C', 'vue 1re / 3e personne'], ['M', 'plan du hall'], ['Échap', 'pause']];
export const PAD = 'Manette : stick gauche bouger · stick droit viser · RT tirer · LT viser · A sauter · B accroupi/glissade · X recharger · Y arme suivante · LB grenade · RB couteau · L3 courir/élan · R3 vue · Back plan · Start pause';
export const MODES_INFO = {
  stand: { name: 'Stand de tir', code: 'ST', desc: 'Cibles d’acier, silhouettes, chariots et robots d’esquive, de 10 à 120 m. Toutes les armes au comptoir.' },
  match: { name: 'Match', code: 'MA', desc: 'Toi contre une équipe de robots armés. Le premier camp à atteindre l’objectif gagne.' },
  vagues: { name: 'Vagues', code: 'VA', desc: 'Des vagues de robots de plus en plus nombreuses et fortes. Soins et munitions entre deux vagues.' },
  parcours: { name: 'Parcours', code: 'PA', desc: 'La tour de vol : sauts, double saut, courses murales, cheminée, glissade et élan, au chrono.' },
};
export const EXERCISES = { precision: ['Précision', '12 plaques, une à la fois, de 10 à 100 m. Au temps.'], reflexes: ['Réflexes', 'Silhouettes qui se lèvent 1,6 s. 45 s, tête = 2 points.'], suivi: ['Suivi', 'Trois chariots en mouvement. 45 s, tête = 2 points.'], esquive: ['Esquive', 'Six robots qui esquivent. Au temps.'], libre: ['Libre', '25 plaques, sans chrono.'] };

export class UI {
  constructor(g) {
    this.g = g; this.scr = $('screen'); this.last = {};
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled && this.scr.contains(b)) { const [f, ...a] = b.dataset.do.split(':'); this.g.snd.click(1500, 0.08); this.g[f](...a); } });
    this.scr.addEventListener('input', (e) => { const t = e.target, k = t.dataset.opt; if (!k) return; if (k.startsWith('q.')) this.setQ(k.slice(2), t.value); else this.g.setOpt(k, t.type === 'checkbox' ? t.checked : t.value); const o = t.parentElement.querySelector('output'); if (o) o.textContent = t.value; });
    this.cross = [...$('h-cross').children];
  }
  setQ(k, v) { Q[k] = k === 'mode' || k === 'dist' ? v : v === '1'; saveQ(); dispatchEvent(new CustomEvent('gamesettings', { detail: { ...Q } })); }
  open(cls, html) { this.scr.hidden = false; this.scr.className = cls; this.scr.innerHTML = html; $('hud').hidden = true; $('scope').hidden = true; document.body.classList.add('menu'); (this.scr.querySelector('.go') || this.scr.querySelector('button'))?.focus({ preventScroll: true }); }
  close() { this.scr.hidden = true; this.scr.innerHTML = ''; $('hud').hidden = false; document.body.classList.remove('menu'); }
  head(code, title) { return `<header class="strip"><span>S7 / ${code}</span><h2>${title}</h2></header>`; }

  title() {
    const st = save.st, acc = st.shots ? Math.round(st.hits / st.shots * 100) : 0;
    this.open('title', `<div class="plate"><p class="kicker">Centre d’entraînement au tir</p><h1><small class="genre" style="display:block;font-size:max(14px,.32em);letter-spacing:.04em;line-height:1.6">Tir contre robots</small>Secteur 7</h1><p class="lede">Halls de béton, robots d’exercice, quatre manières de s’entraîner. Personne ne compte les douilles.</p>
      <button class="go" data-do="toSelect">Jouer</button>
      <dl class="mini"><div><dt>Crédits</dt><dd>${save.cr}</dd></div><div><dt>Robots neutralisés</dt><dd>${st.kills}</dd></div><div><dt>Précision</dt><dd>${acc} %</dd></div><div><dt>Parcours</dt><dd>${save.rec.parcours ? clock(save.rec.parcours, true) : '—'}</dd></div></dl>
      <nav class="row"><button class="ghost" data-do="toAtelier:title">Atelier</button><button class="ghost" data-do="toSettings:title">Réglages</button><button class="ghost" data-do="toKeys:title">Commandes</button></nav></div>`);
  }
  select(s) { // s : { mode, map, diff, bots, goal, ex, pri, sec }
    const radio = (name, list, cur) => list.map(([v, t, sub]) => `<button class="opt${String(cur) === String(v) ? ' on' : ''}" data-do="pick:${name}:${v}" aria-pressed="${String(cur) === String(v)}"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</button>`).join('');
    const m = s.mode, maps = Object.values(MAPS).filter((x) => x.modes.includes(m));
    let opts = '';
    if (m === 'match' || m === 'vagues') {
      opts += `<h3>Hall</h3><div class="opts">${radio('map', maps.map((x) => [x.id, x.name, x.sub]), s.map)}</div>`;
      opts += `<h3>${m === 'match' ? 'Niveau des robots' : 'Niveau de départ'}</h3><div class="opts four">${radio('diff', DIFF_IDS.map((d) => [d, DIFF[d].name]), s.diff)}</div>`;
      if (m === 'match') opts += `<h3>Robots</h3><div class="opts eight">${radio('bots', [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, n]), s.bots)}</div><h3>Objectif</h3><div class="opts four">${radio('goal', [[10, '10'], [15, '15'], [25, '25']], s.goal)}</div>`;
    } else if (m === 'stand') opts += `<h3>Exercice</h3><div class="opts list">${radio('ex', Object.entries(EXERCISES).map(([k, [t, d]]) => [k, t, d + (save.rec['stand:' + k] !== undefined ? ` Record : ${k === 'precision' || k === 'esquive' ? clock(save.rec['stand:' + k], true) : save.rec['stand:' + k] + ' pts'}` : '')]), s.ex)}</div>`;
    else opts += `<h3>Tour de vol</h3><p class="note">6 passages. Chute = retour au dernier passage, le chrono continue. R recommence.</p><p class="note">${MEDALS.map((x) => x[1].replace('Médaille d’', '').replace('Médaille de ', '') + ' ' + clock(x[2])).join(' · ')}${save.rec.parcours ? ` · Record ${clock(save.rec.parcours, true)}` : ''}</p>`;
    const kit = m === 'stand' ? '<p class="note">Au stand, les six armes sont posées sur le comptoir : touches 1 à 6.</p>' : m === 'parcours' ? '<p class="note">Mains libres : pas d’arme sur le parcours.</p>' : `<h3>Arme principale</h3><div class="opts list">${radio('pri', PRIMARY.map((k) => [k, WEAPONS[k].name, gunLine(k)]), s.pri)}</div><h3>Arme secondaire</h3><div class="opts list">${radio('sec', SECONDARY.map((k) => [k, WEAPONS[k].name, gunLine(k)]), s.sec)}</div><p class="note">Aussi : couteau (F) et 2 grenades (G).</p>`;
    const atelierBtn = m === 'parcours' ? '' : '<button class="ghost" data-do="toAtelier:select">Atelier</button>';
    this.open('select', `${this.head('SÉLECTION', 'Feuille de séance')}<div class="cols">
      <section class="modes"><h3>Mode</h3>${Object.entries(MODES_INFO).map(([k, o]) => `<button class="mode${k === m ? ' on' : ''}" data-do="pick:mode:${k}" aria-pressed="${k === m}"><span>${o.code}</span><b>${o.name}</b><small>${o.desc}</small></button>`).join('')}</section>
      <section class="params">${opts}</section><section class="kit">${kit}${atelierBtn}<button class="go" data-do="startGame">Démarrer</button><button class="ghost" data-do="title">Retour</button></section></div>`);
  }
  atelier(id) { // établi : armes à gauche, pièces à droite, l'arme en 3D au milieu
    const keep = this.scr.querySelector('.parts')?.scrollTop || 0, mods = save.mods[id] || {}, w = stats(id, mods), b0 = bars(stats(id)), b1 = bars(w);
    const guns = [...PRIMARY, ...SECONDARY].map((k) => { const n = Object.keys(save.mods[k] || {}).length; return `<button class="opt${k === id ? ' on' : ''}" data-do="atelierGun:${k}" aria-pressed="${k === id}"><b>${WEAPONS[k].name}</b><small>${WEAPONS[k].kind}${n ? ` · ${n} pièce${n > 1 ? 's' : ''}` : ''}</small></button>`; }).join('');
    const meter = b1.map(([t, v], i) => `<li><span>${t}</span><i><em style="width:${Math.round(v * 100)}%"></em><u style="left:${Math.round(b0[i][1] * 100)}%"></u></i></li>`).join('');
    const parts = SLOTS_OF[id].map((sl) => `<h3>${SLOTS[sl].name}</h3><div class="opts list">${Object.entries(SLOTS[sl].opts).map(([o, d]) => { const on = (mods[sl] || 'std') === o, own = owns(save, id, sl, o), p = price(id, sl, o);
      return `<button class="opt part${on ? ' on' : ''}" data-do="atelierOpt:${sl}:${o}" ${on || (!own && save.cr < p) ? 'disabled' : ''} aria-pressed="${on}"><b>${d.name}<span>${on ? 'posée' : own ? 'poser' : p + ' cr'}</span></b>${d.txt ? `<small>${d.txt}</small>` : ''}</button>`; }).join('')}</div>`).join('');
    this.open('atelier', `<section class="guns">${this.head('ATELIER', 'Établi')}<p class="credits"><b>${save.cr}</b> crédits</p>${guns}<h3>Fiche de l’arme</h3><ul class="meter">${meter}</ul><p class="note">Trait orange : arme d’origine. Glisser sur l’arme pour la tourner.</p><button class="ghost" data-do="atelierBack">Retour</button></section>
      <section class="parts"><h3 class="gunname">${w.name} · ${w.mag} coups${w.quiet ? ' · silencieuse' : ''}</h3>${parts}<p class="note">Les crédits se gagnent en séance : 10 par robot neutralisé, 3 par tir à la tête, plus un bonus de fin (victoire, vagues tenues, exercice fini, médaille, record).</p></section>`);
    this.scr.querySelector('.parts').scrollTop = keep;
  }
  pause(modeName) { this.open('pause', `<div class="plate small">${this.head('PAUSE', modeName)}<button class="go" data-do="resume">Retour au terrain</button><button class="ghost" data-do="restart">Recommencer</button><button class="ghost" data-do="toSettings:pause">Réglages</button><button class="ghost" data-do="toKeys:pause">Commandes</button><button class="ghost" data-do="quit">Quitter la séance</button></div>`); }
  settings(back) {
    const o = save.opt, pick = (k, t, cur, list) => `<div class="set"><span>${t}</span><div class="seg">${list.map(([v, l]) => `<label><input type="radio" name="${k}" data-opt="${k}" value="${v}" ${String(cur) === String(v) ? 'checked' : ''}><i>${l}</i></label>`).join('')}</div></div>`;
    const range = (k, t, v, a, b, s) => `<label class="set"><span>${t}</span><input type="range" data-opt="${k}" min="${a}" max="${b}" step="${s}" value="${v}"><output>${v}</output></label>`;
    this.open('pause', `<div class="plate wide">${this.head('RÉGLAGES', 'Poste de réglage')}<div class="sets">
      ${range('vol', 'Volume', o.vol, 0, 1, 0.05)}${range('sens', 'Sensibilité', o.sens, 0.1, 4, 0.05)}${range('fov', 'Champ de vision', o.fov, 60, 110, 1)}
      <label class="set"><span>Inverser la souris (haut/bas)</span><input type="checkbox" data-opt="invY" ${o.invY ? 'checked' : ''}></label>
      <label class="set"><span>Visée en bascule (un clic droit vise, un autre relâche)</span><input type="checkbox" data-opt="adsToggle" ${o.adsToggle ? 'checked' : ''}></label>
      ${pick('q.mode', 'Qualité', Q.mode, [['auto', 'Auto'], ['haut', 'Haute'], ['moyen', 'Moyenne'], ['bas', 'Basse']])}${pick('q.shadows', 'Ombres', +Q.shadows, [[1, 'Oui'], [0, 'Non']])}
      ${pick('q.dist', 'Distance d’affichage', Q.dist, [['court', 'Courte'], ['normal', 'Normale'], ['long', 'Longue']])}${pick('q.small', 'Petits objets au loin', +Q.small, [[1, 'Oui'], [0, 'Non']])}${pick('q.fps30', 'Images par seconde', +Q.fps30, [[0, '60'], [1, '30']])}
      </div><button class="go" data-do="${back === 'pause' ? 'backPause' : 'title'}">Fermer</button></div>`);
  }
  keys(back) { this.open('pause', `<div class="plate wide">${this.head('COMMANDES', 'Clavier AZERTY')}<ul class="keys">${KEYS.map(([k, t]) => `<li><kbd>${k}</kbd><span>${t}</span></li>`).join('')}</ul><p class="note">${PAD}</p><button class="go" data-do="${back === 'pause' ? 'backPause' : 'title'}">Fermer</button></div>`); }
  results(r) { // r : { title, sub, lines: [[label, value]], rec, medal }
    this.open('pause', `<div class="plate wide">${this.head('BILAN', r.title)}<p class="lede">${r.sub}</p>${r.medal ? `<p class="medal ${r.medal[0]}">${r.medal[1]}</p>` : ''}<table>${r.lines.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>${r.rec ? '<p class="rec">Nouveau record</p>' : ''}
      <nav class="row"><button class="go" data-do="restart">Rejouer</button><button class="ghost" data-do="toSelect">Changer de séance</button><button class="ghost" data-do="title">Accueil</button></nav></div>`);
  }

  /* ---------- HUD ---------- */
  set(id, html) { if (this.last[id] !== html) { this.last[id] = html; $(id).innerHTML = html; } }
  top(main, sub) { this.set('h-top', main ? `<b>${main}</b>${sub ? `<small>${sub}</small>` : ''}` : ''); }
  hp(v) { const k = Math.max(0, Math.round(v)); this.set('h-hp', `<small>Intégrité</small><b>${k}</b><span><i style="width:${k}%"></i></span>`); $('h-hp').classList.toggle('low', k < 35); }
  ammo(name, a, mag, reloading, extra) { this.set('h-ammo', name ? `<small>${name}</small><b>${reloading ? '<em>recharge</em>' : a}<span>/ ${mag}</span></b>${extra ? `<small>${extra}</small>` : ''}` : ''); }
  slots(list, cur) { this.set('h-slots', list.map((s, i) => `<span class="${i === cur ? 'on' : ''}">${i + 1} ${s}</span>`).join('')); }
  crosshair(px, show) { $('h-cross').hidden = !show; if (!show) return; const d = Math.round(Math.max(4, px)); this.cross.forEach((e, i) => { e.style.transform = ['translate(-50%,' + (-d - 10) + 'px)', 'translate(-50%,' + d + 'px)', 'translate(' + (-d - 10) + 'px,-50%)', 'translate(' + d + 'px,-50%)'][i]; }); }
  hit(head, kill) { const e = $('h-hit'); e.className = ''; void e.offsetWidth; e.className = 'on' + (head ? ' head' : '') + (kill ? ' kill' : ''); }
  feed(text) { const e = document.createElement('p'); e.textContent = text; $('h-feed').prepend(e); setTimeout(() => e.remove(), 4000); while ($('h-feed').children.length > 5) $('h-feed').lastChild.remove(); }
  toast(t, sub = '') { this.set('h-toast', `${t}${sub ? `<small>${sub}</small>` : ''}`); const e = $('h-toast'); e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), 2200); }
  big(t) { this.set('h-big', t || ''); }
  hurt(k, ang) { $('h-dmg').style.opacity = Math.min(0.85, k); if (ang !== undefined) { const e = document.createElement('i'); e.style.transform = `rotate(${ang}rad)`; $('h-dir').append(e); setTimeout(() => e.remove(), 900); } }
  move(dash, wall) { $('h-dash').style.setProperty('--k', dash); $('h-wall').style.setProperty('--k', wall); $('h-wall').hidden = wall <= 0; }
  scope(on) { $('scope').hidden = !on; }
  prompt(t) { this.set('h-prompt', t || ''); $('h-prompt').classList.toggle('on', !!t); }
  fade(on) { $('fade').classList.toggle('on', on); }
}
const gunLine = (k) => { const w = WEAPONS[k]; return `${w.kind} · ${w.mag} coups · ${w.pellets ? w.pellets + ' plombs de ' + w.dmg : w.dmg + ' dégâts'}`; };
