// 音效與配樂：全部合成。配樂依種子產生原創旋律。
(function (root) {
  'use strict';
  let ac, master, noise;
  function tone(f, t, len, o = {}) {
    if (!ac) return; const s = ac.createOscillator(), g = ac.createGain(); s.type = o.type || 'triangle'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.vol || .2, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(g); g.connect(o.bus || master); s.start(t); s.stop(t + len + .02);
  }
  function hiss(t, len, freq, vol, bus, to) {
    if (!ac) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f); f.connect(g); g.connect(bus || master); s.start(t); s.stop(t + len);
  }
  const FX = {
    tap: t => tone(620, t, .09, { to: 880, vol: .16 }), star: t => { tone(1050, t, .1, { vol: .13 }); tone(1570, t + .06, .16, { vol: .13 }); },
    pad: t => { hiss(t, .5, 500, .35, null, 2600); tone(260, t, .4, { to: 900, type: 'sawtooth', vol: .07 }); }, special: t => { [440, 660, 880, 1320].forEach((f, i) => tone(f, t + i * .05, .22, { type: 'square', vol: .06 })); hiss(t, .7, 400, .35, null, 3200); },
    hit: t => { tone(320, t, .4, { to: 90, type: 'square', vol: .1 }); hiss(t, .2, 700, .3); }, bump: t => tone(170, t, .12, { to: 90, vol: .25 }), zap: t => { hiss(t, .4, 3000, .4, null, 500); tone(1200, t, .3, { to: 120, type: 'sawtooth', vol: .08 }); },
    stomp: t => { tone(120, t, .5, { to: 32, type: 'sine', vol: .6 }); hiss(t, .45, 220, .5); tone(180, t + .05, .6, { to: 95, type: 'sawtooth', vol: .12 }); },
    bang: t => { tone(700, t, .25, { to: 1500, type: 'sine', vol: .03 }); hiss(t + .2, .5, 900, .12, null, 200); },
    count: t => tone(440, t, .25, { type: 'square', vol: .1 }), go: t => tone(880, t, .6, { type: 'square', vol: .12 }), lap: t => [660, 880, 1100].forEach((f, i) => tone(f, t + i * .09, .2, { vol: .18 })),
    win: t => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * .13, .34, { type: 'square', vol: .09 })), buy: t => [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * .07, .25, { vol: .17 })), no: t => tone(220, t, .2, { to: 160, type: 'square', vol: .08 })
  };
  const SONG = { home: [104, 60, 3], meadow: [138, 60, 7], beach: [126, 65, 15], volcano: [150, 57, 23], snow: [132, 62, 41], jungle: [134, 58, 52], candy: [144, 64, 66], desert: [128, 57, 71], reef: [116, 63, 82], night: [130, 60, 97], space: [140, 59, 110] };
  // 一段旋律長 8 小節；算兩輪、取第二輪，接頭才會順
  function compose(name) {
    const [bpm, base, seed] = SONG[name], R = TRACK.rng(seed), minor = ['volcano', 'desert', 'space'].includes(name), scale = minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9], prog = minor ? [0, 8, 3, 10] : [[0, 9, 5, 7], [0, 5, 9, 7], [0, 7, 9, 5]][seed % 3];
    const motif = () => [...Array(16)].map((_, i) => i % 4 === 0 || R() < .42 ? Math.floor(R() * 8) : null), A = motif(), B = motif(), lead = [A, A.map(n => n === null ? n : n + (R() < .3 ? 1 : 0)), B, A], f = m => 440 * 2 ** ((m - 69) / 12), len = 60 / bpm / 4;
    for (let step = 0; step < 256; step++) {
      const bar = Math.floor(step / 16) % 8, i = step % 16, root = prog[bar % 4], n = lead[bar % 4][i], t = step * len, third = minor && root === 0 || !minor && root === 9 ? 3 : 4;
      if (n !== null) { const h = f(base + 12 + scale[n % 5] + 12 * Math.floor(n / 5) + (bar > 3 && i % 8 === 4 ? 12 : 0)); tone(h, t, len * 2.3, { type: 'square', vol: .045 }); tone(h, t, len * 3, { type: 'triangle', vol: .07 }); }
      if (i % 4 === 0 || i % 8 === 6) tone(f(base - 24 + root + (i % 8 === 6 ? 7 : 0)), t, len * 2.6, { type: 'triangle', vol: .3 });
      if (i % 4 === 2) [0, third, 7].forEach(x => tone(f(base + (root > 6 ? root - 12 : root) + x), t, len * 1.6, { vol: .06 }));
      if (name !== 'home') { if (i % 8 === 0) tone(130, t, .16, { to: 45, type: 'sine', vol: .5 }); if (i % 8 === 4) hiss(t, .13, 1800, .25); if (i % 2 === 0) hiss(t, .035, 8000, .13); }
    }
    return 128 * len;
  }
  async function shot(len, f) { // 離線錄一段
    ac = new OfflineAudioContext(1, Math.ceil(len * 44100), 44100); const cmp = ac.createDynamicsCompressor(); master = ac.createGain(); master.gain.value = .8; master.connect(cmp); cmp.connect(ac.destination);
    noise = ac.createBuffer(1, 44100, 44100); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; f(); return ac.startRendering();
  }
  async function render() {
    const o = {}; for (const n in FX) o['fx_' + n] = await shot(n === 'win' ? 1.3 : .95, () => FX[n](0));
    for (const n in SONG) { const L = 128 * 15 / SONG[n][0], b = await shot(L * 2, () => { master.gain.value = .75; compose(n); }), d = b.getChannelData(0), k = Math.round(L * 44100); o['song_' + n] = { getChannelData: () => d.slice(k, k * 2) }; }
    const b = await shot(3, () => { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.connect(master); for (const [h, t, v] of [[100, 'sawtooth', .35], [50, 'square', .3], [101, 'triangle', .3]]) { const s = ac.createOscillator(), g = ac.createGain(); s.type = t; s.frequency.value = h; g.gain.value = v; s.connect(g); g.connect(f); s.start(); } }), d = b.getChannelData(0); o.engine = { getChannelData: () => d.slice(44100, 88200) };
    return o;
  }
  root.AUDIO = { render };
})(window);
