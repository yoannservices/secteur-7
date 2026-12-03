/* Son synthétisé : coups de feu par arme, impacts, pas, mouvements, explosions, ronronnement du hall. Aucun fichier audio. */
const SHOT = { // [filtre départ, fin, durée, volume, grave départ, grave fin, durée du grave]
  pistol: [3600, 300, 0.22, 0.5, 190, 60, 0.12], smg: [4200, 500, 0.12, 0.38, 210, 80, 0.08], rifle: [3000, 220, 0.26, 0.55, 160, 45, 0.14],
  sniper: [2600, 120, 0.75, 0.8, 120, 30, 0.35], lmg: [2400, 180, 0.3, 0.6, 140, 40, 0.16], shotgun: [2000, 120, 0.45, 0.8, 110, 35, 0.25],
};
export class Sound {
  constructor() { this.c = null; this.vol = 0.7; }
  init() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.c = new C(); this.out = c.createGain(); this.out.gain.value = this.vol; const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; this.out.connect(lim).connect(c.destination);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate); for (let k = 0; k < 2; k++) { const r = ir.getChannelData(k); for (let i = 0; i < r.length; i++) r[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / r.length, 3); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = c.createGain(); this.revG.gain.value = 0.35; this.rev.connect(this.revG).connect(this.out);
    const hum = c.createBufferSource(); hum.buffer = nb; hum.loop = true; const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 160; const hg = c.createGain(); hg.gain.value = 0.05; hum.connect(hf).connect(hg).connect(this.out); hum.start();
    const run = c.createBufferSource(); run.buffer = nb; run.loop = true; this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 900; this.windG = c.createGain(); this.windG.gain.value = 0; run.connect(this.windF).connect(this.windG).connect(this.out); run.start();
  }
  setVolume(v) { this.vol = v; if (this.c) this.out.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }
  setRoom(big) { if (this.c) this.revG.gain.setTargetAtTime(big ? 0.5 : 0.3, this.c.currentTime, 0.2); }
  speed(v, wall) { if (!this.c) return; const t = this.c.currentTime; this.windG.gain.setTargetAtTime(Math.min(0.06, Math.max(0, v - 6) * 0.008) + (wall ? 0.05 : 0), t, 0.15); this.windF.frequency.setTargetAtTime(wall ? 2200 : 700 + v * 60, t, 0.2); }
  // pan : -1..1, dist en mètres (atténuation)
  node(pan = 0, dist = 0, wet = true) {
    const c = this.c, g = c.createGain(), p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.gain.value = 1 / (1 + dist * 0.06); g.connect(p); p.connect(this.out); if (wet) { const s = c.createGain(); s.gain.value = Math.min(1, 0.4 + dist * 0.02); p.connect(s).connect(this.rev); } return g;
  }
  burst(f0, f1, d, v, type = 'lowpass', dest = this.out, q = 0.7) {
    const c = this.c; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl).connect(g).connect(dest); s.start(t, Math.random() * 2, d + 0.02);
  }
  thump(f0, f1, d, v, dest = this.out, type = 'sine') { const c = this.c; if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(dest); o.start(t); o.stop(t + d + 0.02); }
  shot(kind, pan = 0, dist = 0, quiet = false) { if (!this.c) return; if (quiet) { this.burst(1500, 260, 0.14, 0.22); this.thump(120, 50, 0.1, 0.18); this.click(2600, 0.06); return; } const s = SHOT[kind] || SHOT.rifle, n = this.node(pan, dist), far = Math.min(1, dist / 40); this.burst(s[0] * (1 - far * 0.6), s[1], s[2] * (1 + far * 0.5), s[3]); this.burst(s[0] * (1 - far * 0.6), s[1], s[2] * (1 + far * 0.5), s[3], 'lowpass', n); this.thump(s[4], s[5], s[6], s[3] * (1 - far * 0.7), n); }
  dry() { this.burst(3000, 2000, 0.04, 0.12, 'bandpass'); }
  click(f = 1800, v = 0.12) { this.burst(f, f * 0.6, 0.05, v, 'bandpass', this.out, 3); }
  reload(t) { const steps = [[0.1, 1300], [t * 0.45, 900], [t * 0.85, 2200]]; for (const [d, f] of steps) setTimeout(() => this.click(f, 0.14), d * 1000); }
  pump() { this.click(900, 0.16); setTimeout(() => this.click(1400, 0.16), 160); }
  hit(head) { if (!this.c) return; const t = this.c.currentTime, o = this.c.createOscillator(), g = this.c.createGain(); o.type = 'triangle'; o.frequency.value = head ? 1650 : 1050; g.gain.setValueAtTime(head ? 0.16 : 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (head ? 0.18 : 0.07)); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.2); }
  kill() { this.thump(520, 260, 0.18, 0.14, this.out, 'triangle'); }
  plate(pan, dist) { if (!this.c) return; const n = this.node(pan, dist); [1, 2.76, 5.4].forEach((m, i) => { const t = this.c.currentTime, o = this.c.createOscillator(), g = this.c.createGain(); o.frequency.value = 610 * m; g.gain.setValueAtTime(0.18 / (i + 1), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1 / (i + 1)); o.connect(g).connect(n); o.start(t); o.stop(t + 1.2); }); }
  impact(pan, dist) { if (!this.c) return; this.burst(2400, 600, 0.06, 0.14, 'bandpass', this.node(pan, dist, false)); }
  step(v = 0.08) { this.burst(500, 120, 0.07, v); }
  jump() { this.burst(700, 200, 0.12, 0.08); }
  land() { this.thump(90, 40, 0.15, 0.3); this.burst(600, 100, 0.12, 0.15); }
  dash() { this.burst(400, 2600, 0.3, 0.16, 'bandpass'); }
  slide() { this.burst(1800, 500, 0.6, 0.08, 'bandpass'); }
  hurt() { this.thump(140, 50, 0.2, 0.4); this.burst(1200, 200, 0.15, 0.2); }
  knife() { this.burst(5000, 1500, 0.12, 0.14, 'highpass'); }
  boom(pan, dist) { if (!this.c) return; const n = this.node(pan, dist); this.burst(1200, 60, 1.4, 0.9, 'lowpass', n); this.thump(80, 25, 0.9, 0.9, n); }
  bounce() { this.click(700, 0.08); }
  beep(f = 880, d = 0.12, v = 0.12) { if (!this.c) return; const t = this.c.currentTime, o = this.c.createOscillator(), g = this.c.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d + 0.02); }
  buzzer() { this.beep(220, 0.5, 0.18); this.beep(330, 0.5, 0.12); }
}
