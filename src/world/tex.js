/* Textures dessinées au canevas (aucun fichier image) : béton banché, sol poli, tôles, conteneurs, caillebotis, mousse. */
import * as THREE from 'three';
const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function canvas(n, draw) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); draw(g, n);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function speckle(g, n, r, count, a, light = 255) { for (let i = 0; i < count; i++) { const v = r() < 0.5 ? 0 : light; g.fillStyle = `rgba(${v},${v},${v},${a * r()})`; g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2); } }
function blotch(g, n, r, count, a) { for (let i = 0; i < count; i++) { const x = r() * n, y = r() * n, s = 20 + r() * n * 0.3, gr = g.createRadialGradient(x, y, 0, x, y, s), v = r() < 0.5 ? '0,0,0' : '255,255,255'; gr.addColorStop(0, `rgba(${v},${a * r()})`); gr.addColorStop(1, `rgba(${v},0)`); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); } }

export function makeTextures() {
  const T = {};
  // béton banché : une banche de 2,4 m par texture, trous d'entretoise, joints
  T.beton = canvas(512, (g, n) => { const r = rnd(7); g.fillStyle = '#8a8c8c'; g.fillRect(0, 0, n, n); blotch(g, n, r, 40, 0.09); speckle(g, n, r, 9000, 0.18);
    g.fillStyle = 'rgba(30,30,30,.35)'; g.fillRect(0, n - 3, n, 3); g.fillRect(n - 3, 0, 3, n); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, n - 5, n, 2);
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { g.fillStyle = 'rgba(25,25,25,.55)'; g.beginPath(); g.arc(x * n, y * n, 5, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x * n + 1.5, y * n + 1.5, 5, 0, 7); g.fill(); }
    for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(50,40,30,.06)'; g.lineWidth = 6 + r() * 10; const x = r() * n; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + r() * 20 - 10, n); g.stroke(); } });
  // sol poli : dalle de 4 m, joints sciés, traces
  T.sol = canvas(512, (g, n) => { const r = rnd(11); g.fillStyle = '#6f7172'; g.fillRect(0, 0, n, n); blotch(g, n, r, 60, 0.07); speckle(g, n, r, 14000, 0.12);
    for (let i = 0; i < 18; i++) { g.strokeStyle = `rgba(0,0,0,${0.03 + r() * 0.04})`; g.lineWidth = 2 + r() * 5; g.beginPath(); const x = r() * n, y = r() * n; g.arc(x, y, 30 + r() * 120, r() * 6, r() * 6 + 1.5); g.stroke(); }
    g.fillStyle = 'rgba(20,20,20,.55)'; g.fillRect(0, 0, n, 2); g.fillRect(0, 0, 2, n); });
  // tôle d'acier brossée, panneaux de 1,2 m
  T.metal = canvas(256, (g, n) => { const r = rnd(5); g.fillStyle = '#5d6266'; g.fillRect(0, 0, n, n); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(r() * n, 0, 1, n); }
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, n, 2); g.fillRect(0, 0, 2, n); for (const y of [12, n - 12]) for (let x = 16; x < n; x += 48) { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); } });
  // caillebotis (passerelles, escaliers)
  T.acier = canvas(256, (g, n) => { g.fillStyle = '#2b2e31'; g.fillRect(0, 0, n, n); g.strokeStyle = '#6a6f73'; g.lineWidth = 5; for (let x = 0; x <= n; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke(); } g.lineWidth = 3; g.strokeStyle = '#555a5e'; for (let y = 0; y <= n; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); } });
  // caisses de matériel peintes
  T.caisse = canvas(256, (g, n) => { const r = rnd(3); g.fillStyle = '#5b5f4c'; g.fillRect(0, 0, n, n); blotch(g, n, r, 10, 0.08); speckle(g, n, r, 1500, 0.12); g.strokeStyle = 'rgba(20,20,15,.55)'; g.lineWidth = 10; g.strokeRect(5, 5, n - 10, n - 10); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; g.strokeRect(12, 12, n - 24, n - 24);
    g.fillStyle = 'rgba(230,225,210,.55)'; g.font = '700 30px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.fillText('S7-' + String(40 + ((r() * 50) | 0)), n / 2, n / 2 + 10); });
  // conteneurs ondulés : trois teintes sourdes
  for (const [k, col] of [['cont1', '#56646b'], ['cont2', '#6b5a4a'], ['cont3', '#59614f']]) T[k] = canvas(256, (g, n) => { const r = rnd(k.length * 13 + col.charCodeAt(2)); g.fillStyle = col; g.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.25)'); gr.addColorStop(0.5, 'rgba(255,255,255,.1)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(x, 0, 16, n); }
    blotch(g, n, r, 14, 0.1); for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(90,50,25,${r() * 0.25})`; g.fillRect(r() * n, r() * n, 2 + r() * 6, 6 + r() * 30); } });
  // panneaux de course murale : orange de sécurité mat, seul accent du décor
  T.orange = canvas(256, (g, n) => { const r = rnd(9); g.fillStyle = '#b8582a'; g.fillRect(0, 0, n, n); speckle(g, n, r, 2500, 0.1); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, n, 3); g.fillRect(0, 0, 3, n);
    g.strokeStyle = 'rgba(30,20,15,.5)'; g.lineWidth = 6; for (const y of [0.3, 0.7]) { g.beginPath(); g.moveTo(n * 0.35, y * n - 20); g.lineTo(n * 0.5, y * n); g.lineTo(n * 0.35, y * n + 20); g.moveTo(n * 0.55, y * n - 20); g.lineTo(n * 0.7, y * n); g.lineTo(n * 0.55, y * n + 20); g.stroke(); } });
  // mousse de la butte
  T.mousse = canvas(256, (g, n) => { g.fillStyle = '#26282a'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 32) for (let x = 0; x < n; x += 32) { const gr = g.createRadialGradient(x + 16, y + 16, 2, x + 16, y + 16, 22); gr.addColorStop(0, '#3a3d40'); gr.addColorStop(1, '#1c1e20'); g.fillStyle = gr; g.fillRect(x, y, 32, 32); } });
  T.sky = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#7f97ab'); gr.addColorStop(0.55, '#b7c3cb'); gr.addColorStop(1, '#d9dcd8'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  return T;
}
// panneau peint au pochoir (lettres, distances)
export function stencil(text, w, h, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (opt.bg) { g.fillStyle = opt.bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = opt.color || 'rgba(235,232,222,.82)'; g.font = `${opt.weight || 700} ${opt.size || h * 0.8}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  String(text).split('\n').forEach((l, i, a) => g.fillText(l, w / 2, h / 2 + (i - (a.length - 1) / 2) * (opt.size || h * 0.8) * 1.05));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// étincelle douce (points additifs)
export const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,220,160,.8)'); gr.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
export const holeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(10,10,10,1)'); gr.addColorStop(0.25, 'rgba(25,25,25,.95)'); gr.addColorStop(0.45, 'rgba(60,60,60,.5)'); gr.addColorStop(1, 'rgba(60,60,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
