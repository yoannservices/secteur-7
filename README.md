# Tir contre robots – Secteur 7

FPS solo d'entraînement, en 3D dans le navigateur. Un centre de tir en béton et acier : un stand de 120 m, deux halls de combat, une tour de parcours au-dessus du vide. Les adversaires et les cibles sont des robots humanoïdes d'exercice (aucune cible humaine). Jeu original.

Lancer : servir `web/` (`npx --yes http-server . -p 5180 -c-1 -o`, entrée `site` de `.claude/launch.json`) puis ouvrir http://localhost:5180/loisirs/tir-robots-secteur-7/.

État : jouable, créé le 2026-12-03, **publié le 2026-12-03** : dépôt `yoannservices/secteur-7`, en ligne sur https://yoannservices.github.io/secteur-7/ (statut « Terminé » au hub).

## Contenu

- **Stand de tir** (Stand 1, 5 couloirs, 10 à 120 m, les 6 armes au comptoir, touches 1 à 6) : Précision (12 plaques d'acier une à une, au temps), Réflexes (silhouettes qui se lèvent 1,6 s, 45 s, tête = 2 points), Suivi (3 chariots sur rail, 45 s), Esquive (6 robots Élite non armés qui esquivent, au temps), Libre (25 plaques).
- **Match** (Arène B ou Hangar 4) : toi contre 1 à 8 robots armés ; premier camp à 10, 15 ou 25 neutralisations, 8 min au plus. Réapparition 3 s.
- **Vagues** (Arène B ou Hangar 4) : vague n = 3 + 2n robots, 2 + n en même temps (6 au plus), niveau qui monte toutes les 3 vagues ; soins et munitions entre deux vagues ; fin à la première défaite.
- **Parcours** (Tour de vol) : 6 passages (saut, double saut, course murale, cheminée en sauts muraux, glissade sous une barre puis élan, course murale d'arrivée). Chute = retour au dernier passage, chrono continu, R recommence. Médailles : or 0:22, argent 0:32, bronze 0:50 (parcours sans faute du test : 14,7 s).
- **Robots** : 4 niveaux (Recrue, Soldat, Vétéran, Élite ; couleur de visière vert, jaune, orange, rouge) : temps de réaction 0,9 à 0,22 s, dispersion 0,05 à 0,032 rad, dégâts x0,4 à x0,65, pas de côté, mise à couvert pour recharger, contournement, sauts. Ils ne tirent qu'après leur temps de réaction sur une vraie ligne de vue, réapparaissent hors de ta vue.
- **Armes** : pistolet P9, PM Vespa (secondaires) ; fusil d'assaut K-4, précision L-12 (lunette), mitrailleuse M-60R, pompe R-8 (principales) ; couteau (F, dans le dos = 150) et 2 grenades (G). Dispersion selon la visée, la vitesse, le saut, la rafale ; recul ; chute des dégâts avec la distance.
- **Mouvement** : course, sprint, accroupi, glissade, saut, double saut, élan en l'air (rechargé en 1,6 s), course murale (1,4 s, perd de la hauteur, pas deux fois de suite sur le même mur), saut mural (pas deux fois de suite du même mur sans toucher le sol). Se pencher (A/E).
- **Atelier** (accueil ou feuille de séance) : l'arme sur un établi en 3D (glisser pour la tourner), pièces à compromis (un avantage, un défaut) achetées avec les crédits gagnés en séance, visibles sur l'arme en jeu : canon (long, silencieux, compensateur), chargeur (grand, couplés), crosse (légère, lourde), poignée (verticale, angulée), munitions (perforantes, expansives). Pas de crosse ni de poignée sur le pistolet, pas de poignée sur le fusil de précision et la pompe. Une pièce achetée se pose et se retire à volonté.
- Vue 1re / 3e personne (C), plan du hall (M), records et statistiques sauvegardés, son synthétisé.

## Touches (AZERTY)

Z Q S D se déplacer · souris viser · clic tirer · clic droit viser / lunette · Espace sauter (double saut, saut mural) · Maj courir, en l'air élan · Ctrl s'accroupir, en courant glissade · R recharger (parcours : recommencer) · 1 à 6 et molette changer d'arme · F couteau · G grenade · A / E se pencher · C vue · M plan · Échap pause.
Manette Xbox native (`src/core/input.js`) : stick gauche bouger, stick droit viser, RT tirer, LT viser, A sauter, B accroupi/glissade, X recharger, Y arme suivante, LB grenade, RB couteau, L3 courir/élan, R3 vue, Back plan, Start pause.

Écart voulu avec les touches communes du site (choix de Yoann, 2026-12-03) : Espace = saut (pas frein à main), R = recharger (recommencer est dans le menu pause), A/E = se pencher.

## Fichiers

```
index.html  style.css (DA poste de contrôle)
src/main.js              boucle, menus, joueur, tir, robots, grenades, caméra, HUD, plan
src/modes.js             stand (5 exercices, cibles), match, vagues, parcours
src/core/                phys (boîtes, rayons ; pur), input, audio, save
src/player/controller.js mouvement du joueur et des robots (pur)
src/maps/maps.js         les 4 halls en boîtes, points d'apparition, passages du parcours (pur)
src/weapons/data.js      chiffres des armes, Gun (pur)
src/weapons/mods.js      pièces de l'atelier, stats(arme, pièces), prix, crédits (pur)
src/bots/ai.js           navigation (grille + A*), zones touchables, comportement par niveau (pur)
src/world/               tex (textures au canevas), build (dessin d'un hall)
src/models/              guns (armes, vue 1re personne), robot (modèle et pose)
src/fx.js                traçantes, étincelles, impacts, explosions, cibles du stand
src/ui/ui.js             écrans et HUD
test/logic.mjs           node test/logic.mjs
```

## Fiche technique

- **Monde** : chaque hall = liste de boîtes alignées (`box(x, y, z, l, h, p, matériau, drapeaux)`, y = bas). Drapeaux : `ghost` (bloque le corps, pas les balles : vitre du stand), `norun` (pas de course murale), `walk` (dessus praticable par les robots). Dessin : boîtes fusionnées par matériau, UV en mètres (`TILE` dans `build.js`), charpente ouverte sur le ciel, soleil à ombres (bandes des poutres), lampes fusionnées.
- **Halls** : Arène B 48 x 48 m, murs 7 m, tour centrale 3 m (deux escaliers), abris en L, murs de course orange à x = ±18. Hangar 4 72 x 44 m, murs 10 m, passerelles à 4,5 m (z = ±19), pont central, 4 escaliers aux bouts, conteneurs empilés, murs de course à x = ±32 ; départ joueur (-29, -13). Stand 1 24 x 140 m, comptoir à z = 0, butte à -125 m. Tour de vol : plateformes de 6 m de large, vide sous -6 m.
- **Joueur** (`controller.js`, `P`) : boîte de 0,7 x 1,8 m (1,1 accroupi), œil 1,62 m (0,95). Marche 5,6 m/s, sprint 8,2, accroupi 2,8 ; saut 6,6 m/s (1,1 m), double saut 6,0 (environ 2 m au total) ; élan 13 m/s ; glissade 11 m/s 0,9 s (au-dessus de 6,4 m/s) ; course murale 1,4 s, vitesse gardée 6,5 m/s, montée limitée à 1,5 m/s, gravité 3,5 ; saut mural 6,4 vers le haut, 6,5 hors du mur. Gravité 20. Marches franchies jusqu'à 0,46 m. Sous-pas de 1/120 s. Portée mesurée : saut simple en sprint 4,8 m.
- **Armes** (`WEAPONS`) : dégâts, tête (x1,4 à x2,6), cadence, chargeur, rechargement, dispersion hanche/visée/mouvement, recul, portée (f0, f1, fmin), vitesse, champ en visée (`adsFov`). Pompe : 9 plombs, rechargement cartouche par cartouche. Précision : lunette (champ x0,24), dispersion nulle en visée. Vue de l'arme réduite à 0,62 (champ 80° par défaut).
- **Viseurs** (2026-12-03) : point rouge à tube ouvert et verre transparent (opacité 0,1) sur fusil, PM et mitrailleuse (poignée de transport abaissée sous la ligne de visée) ; mire métallique (guidon + cran ouvert) sur pistolet et pompe (bille rouge). `sightY` = centre du viseur, `adsZ` = distance à l'œil en visée (0,15 m point rouge, 0,26 pistolet, 0,22 pompe). En visée, la croix blanche disparaît, le recul ne fait plus basculer l'arme et le balancement est réduit de 85 %.
- **Visée** : clic droit maintenu par défaut, ou en bascule (réglage « Visée en bascule », `save.opt.adsToggle`). La visée prend le pas sur Maj : on vise et on tire en courant (la course s'arrête pendant la visée). Boutons de souris lus par masque (`e.buttons`), clic gauche et droit ensemble. Capture de la souris en mouvement brut (`unadjustedMovement`) si Chrome le permet.
- **Fluidité** : caméra amortie sur les marches (retard ≤ 0,3 m), petit tassement à la réception après plus de 0,25 s en l'air, champ de vision +7° au-delà de 6 m/s (course, glissade, élan), balancement de l'arme lissé selon la souris. Accélération au sol 70 m/s², contrôle en l'air 20 m/s².
- **Robots** : zones touchables (`zones` dans `ai.js`) = tête sphère 0,2 m à 1,62 m, torse 0,92-1,47 m, jambes en dessous, mises à l'échelle accroupi ; le modèle (`robot.js`) suit ces cotes. Navigation : grille de 2 m (décalée de 0,25 m) sur les sols `walk`/`sol`, liens testés tous les 0,25 m (marches ≤ 0,47 m), Arène 550 nœuds, Hangar 931. Niveaux dans `DIFF`. Dégâts reçus : arme x `dmg` du niveau x portée, tête x1,5. Régénération après 4 s : 25/s.
- **Caméra** : champ 80° (60 à 110), `near` 0,03. 3e personne : épaule droite 0,55 m, 0,25 m plus haut, 2,7 m derrière, retenue par les murs. Roulis en course murale et en se penchant (décalage 0,38 m).
- **Qualité** : `quality.js` commun ; robots, armes, cibles, effets en `userData.noLod`. Petites pièces des robots sans ombre portée.
- **Atelier** (`mods.js`) : effets en multiplicateurs sur `WEAPONS` (copie, jamais modifié). Prix de base 200 à 400 crédits x coefficient d'arme (pistolet 0,6 ; PM 0,8 ; fusil 1 ; pompe 0,9 ; précision et mitrailleuse 1,2). Silencieux : robots alertés à 8 m au lieu de 28, pas de flamme, son étouffé. Pièces dessinées dans `build()` de `guns.js` (bouche décalée par le canon long et le silencieux, chargeur étiré ou doublé, crosse `stock` mise à l'échelle + talon, poignée sous la main gauche). Crédits : 10 par neutralisation, 3 par tir à la tête, bonus de fin (match : victoire 100, défaite 30 ; vagues : 40 par vague tenue ; stand : 50 ; parcours : 60 + médaille 150/100/60 ; record +30 à +50). Établi : scène à part, caméra décalée (`setViewOffset`) pour centrer l'arme entre les deux colonnes.
- **Sauvegarde** : `secteur7:v1` (réglages, équipement, crédits `cr`, pièces achetées `own` (`arme:pièce:option`), pièces posées `mods`, records `stand:<exercice>`, `match:<hall>:<niveau>` = meilleur écart, `vagues:<hall>:<niveau>` = vagues tenues, `parcours` = temps ; statistiques tirs, touches, têtes, neutralisations, défaites).
- **Mesures (2026-12-03, Radeon R7 M460, Chrome de test 1536 x 900 à 125 %, Match Arène 4 Soldats)** : 57 images/s en Bas, Moyen et Haut, échelle 1, 262 à 347 appels, 33 000 à 36 000 triangles. Match Hangar 4, 8 Élite : 57 images/s partout, 480 à 596 appels, 54 000 à 68 000 triangles. Stand libre : 57 images/s, 170 appels.
- Hook local : `globalThis.__s7` (bloc `[local]`).

## Tester

- `node test/logic.mjs` : saut, double saut unique, élan, pas de traversée, escalier, course murale, sauts muraux, chaque passage du parcours franchi par une suite de touches, points d'apparition, navigation reliée, rayons, armes, robots (réaction, pas de tir à travers un mur), sauvegarde.
- Navigateur : http://localhost:5180/loisirs/tir-robots-secteur-7/, panneau visible.
- Pas testé : prise en main réelle au clavier/souris et à la manette (menus compris), son.
- Difficulté (test) : temps pour abattre un joueur immobile à 15 m par un robot seul, environ Recrue 11-14 s, Soldat 6-7 s, Vétéran 3 s, Élite 2 s.
