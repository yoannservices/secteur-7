/* Clavier AZERTY (event.code), souris, manette Xbox : un seul état lu par le jeu. */
const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ControlLeft: 'crouch', ControlRight: 'crouch', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyR: 'reload', KeyF: 'knife', KeyG: 'grenade', KeyC: 'view', KeyM: 'map', Digit1: 'w1', Digit2: 'w2', Digit3: 'w3', Digit4: 'w4', Digit5: 'w5', Digit6: 'w6', KeyQ: 'leanL', KeyE: 'leanR' };
// manette : A saut, B accroupi/glissade, X recharger, Y arme suivante, LB grenade, RB couteau, L3 sprint/élan, R3 vue, Back carte, Start pause
const PAD = { 0: 'jump', 1: 'crouch', 2: 'reload', 3: 'next', 4: 'grenade', 5: 'knife', 10: 'sprint', 11: 'view', 8: 'map' };
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.down = {}; this.hit = {}; this.dx = this.dy = this.wheel = 0; this.active = false; this.pad = {}; this.mute = 0; this.onPause = () => {}; this.padOn = false;
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'Tab') { if (this.active) { e.preventDefault(); this.onPause(); } return; }
      const k = MAP[e.code]; if (!k || !this.active) return; e.preventDefault(); // Ctrl+S, Ctrl+D… bloqués pendant la partie (accroupi + touche)
      if (!e.repeat) { if (!this.down[k]) this.hit[k] = true; this.down[k] = true; }
    });
    addEventListener('keyup', (e) => { const k = MAP[e.code]; if (k) this.down[k] = false; });
    addEventListener('blur', () => { this.down = {}; });
    addEventListener('mousemove', (e) => { const x = e.movementX || 0, y = e.movementY || 0; if (this.active && document.pointerLockElement === canvas && performance.now() > this.mute && Math.abs(x) + Math.abs(y) < 400) { this.dx += x; this.dy += y; } });
    // boutons lus par masque (e.buttons) : clic gauche et clic droit ensemble, sans état bloqué
    const sync = (e) => { const f = !!(e.buttons & 1), a = !!(e.buttons & 2); if (f && !this.down.fire) this.hit.fire = true; if (a && !this.down.ads) this.hit.ads = true; this.down.fire = f; this.down.ads = a; };
    canvas.addEventListener('mousedown', (e) => { if (!this.active) return; if (document.pointerLockElement !== canvas) { this.lock(); return; } sync(e); });
    addEventListener('mouseup', (e) => { if (this.active) sync(e); else this.down.fire = this.down.ads = false; });
    addEventListener('mousemove', (e) => { if (this.active && document.pointerLockElement === canvas) sync(e); });
    addEventListener('contextmenu', (e) => { if (this.active) e.preventDefault(); });
    addEventListener('wheel', (e) => { if (this.active) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    let had = false; // Chrome sort de la capture sur Échap sans envoyer la touche ; jamais de pause si la capture n'a jamais été obtenue
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === canvas; if (had && !on && this.active) this.onPause(); had = on; this.mute = performance.now() + 120; });
  }
  lock() { // mouvement brut (sans accélération de Windows) si le navigateur le permet
    if (document.pointerLockElement === this.canvas) return; const plain = () => { try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* capture refusée : le jeu tourne sans */ } };
    try { const p = this.canvas.requestPointerLock({ unadjustedMovement: true }); if (p?.catch) p.catch(plain); } catch { plain(); } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  start() { this.active = true; this.flush(); this.lock(); }
  stop() { this.active = false; this.flush(); this.unlock(); }
  flush() { this.hit = {}; this.down = {}; this.dx = this.dy = this.wheel = 0; }
  poll(dt) {
    const g = [...(navigator.getGamepads?.() || [])].find((p) => p && p.connected); const A = { x: 0, y: 0 };
    if (g && this.active) {
      const dz = (v) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85); A.x = dz(g.axes[0]); A.y = dz(g.axes[1]); const lx = dz(g.axes[2]), ly = dz(g.axes[3]);
      const b = (i) => !!g.buttons[i]?.pressed, P = this.pad;
      for (const i in PAD) { const on = b(i); if (on && !P[i]) this.hit[PAD[i]] = true; if (on !== !!P[i]) this.down[PAD[i]] = on; P[i] = on; }
      if (b(9) && !P[9]) this.onPause(); P[9] = b(9);
      const rt = (g.buttons[7]?.value || 0) > 0.4, lt = (g.buttons[6]?.value || 0) > 0.4; if (rt && !P[7]) this.hit.fire = true; if (rt !== !!P[7]) this.down.fire = rt; P[7] = rt; if (lt && !P[6]) this.hit.ads = true; if (lt !== !!P[6]) this.down.ads = lt; P[6] = lt;
      const sens = this.down.ads ? 0.5 : 1; this.dx += lx * Math.abs(lx) * 1100 * sens * dt; this.dy += ly * Math.abs(ly) * 800 * sens * dt;
      if (A.x || A.y || lx || ly || g.buttons.some((x) => x.pressed)) this.padOn = true;
    }
    const d = this.down;
    this.mx = Math.max(-1, Math.min(1, (d.right ? 1 : 0) - (d.left ? 1 : 0) + A.x)); this.my = Math.max(-1, Math.min(1, (d.up ? 1 : 0) - (d.down ? 1 : 0) - A.y));
  }
  end() { this.hit = {}; this.dx = this.dy = this.wheel = 0; }
}
