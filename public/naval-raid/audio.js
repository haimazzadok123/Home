/* All sound is made in the browser: score, sea, engine and weapons. */
let ac, master, mus, fx, nB, on = { m: true, s: true }, amb = {}, level = 0, want = 0, step = 0, next = 0, timer = 0, quiet = false;
const f = n => 440 * 2 ** ((n - 69) / 12);
export function start() {
  if (ac) { ac.resume?.(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const cp = ac.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; cp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = .85; master.connect(cp); mus = ac.createGain(); fx = ac.createGain(); mus.connect(master); fx.connect(master); apply();
  nB = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = nB.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { d[i] = Math.random() * 2 - 1; }
  /* a small hall for the horns */
  const ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; }
  const rv = ac.createConvolver(); rv.buffer = ir; const rg = ac.createGain(); rg.gain.value = .32; mus.rv = rv; rv.connect(rg).connect(mus);
  const loop = (type, freq, q) => { const s = ac.createBufferSource(), F = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nB; s.loop = true; F.type = type; F.frequency.value = freq; F.Q.value = q; g.gain.value = 0; s.connect(F).connect(g).connect(fx); s.start(0, Math.random() * 2); return { g, F }; };
  amb.sea = loop('lowpass', 420, .4); amb.wash = loop('bandpass', 900, .5); amb.wind = loop('bandpass', 520, 2.2); amb.rain = loop('highpass', 3200, .3); amb.bow = loop('bandpass', 1500, .4);
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .13; lg.gain.value = .028; lfo.connect(lg).connect(amb.sea.g.gain); lfo.start(); const l2 = ac.createOscillator(), g2 = ac.createGain(); l2.frequency.value = .21; g2.gain.value = .014; l2.connect(g2).connect(amb.wash.g.gain); l2.start();
  amb.e = ac.createOscillator(); amb.e.type = 'sawtooth'; amb.eF = ac.createBiquadFilter(); amb.eF.type = 'lowpass'; amb.eF.frequency.value = 130; amb.eG = ac.createGain(); amb.eG.gain.value = 0; amb.e.connect(amb.eF).connect(amb.eG).connect(fx); amb.e.start();
  next = ac.currentTime + .1; timer = setInterval(sched, 60);
}
const apply = () => { if (!ac) return; mus.gain.setTargetAtTime(on.m && !quiet ? .5 : 0, ac.currentTime, .15); fx.gain.setTargetAtTime(on.s && !quiet ? .9 : 0, ac.currentTime, .1); };
export const setOn = (m, s) => { on = { m, s }; apply(); };
export const hush = q => { quiet = q; apply(); };
export const sleep = () => ac?.suspend?.(); export const wake = () => ac?.resume?.();
/* calm 0, sailing .35, battle 1 */
export const mood = v => { want = v; };
export function sea(wind, rn, speed, eng, storm) { if (!ac) return; const t = ac.currentTime, S = (p, v, k = .4) => p.setTargetAtTime(v, t, k); S(amb.sea.g.gain, .085 + storm * .1); S(amb.wash.g.gain, .03 + storm * .035); S(amb.wind.g.gain, wind * .085, 1); S(amb.wind.F.frequency, 380 + wind * 420 + Math.sin(t * .7) * 140, .8); S(amb.rain.g.gain, rn * .055); S(amb.bow.g.gain, speed * .05); S(amb.eG.gain, eng ? .028 + speed * .05 : 0); S(amb.e.frequency, 30 + speed * 26); S(amb.eF.frequency, 110 + speed * 170); }

/* ---------- score: D minor, 104 bpm, layers come in with the danger ---------- */
const CH = [[38, 50, 53, 57], [34, 50, 53, 58], [41, 48, 53, 57], [36, 48, 52, 55], [38, 50, 53, 57], [34, 50, 53, 58], [31, 50, 55, 58], [33, 49, 52, 57]];
const TUNE = [[0, 74, 6], [6, 72, 2], [8, 69, 8], [16, 70, 6], [22, 72, 2], [24, 74, 8], [32, 77, 6], [38, 76, 2], [40, 72, 8], [48, 72, 4], [52, 74, 4], [56, 76, 8], [64, 77, 6], [70, 76, 2], [72, 74, 8], [80, 74, 4], [84, 77, 4], [88, 82, 8], [96, 81, 6], [102, 79, 2], [104, 77, 4], [108, 74, 4], [112, 76, 8], [120, 73, 8]];
function tone(type, n, t, d, v, cut, dest = mus, wet = 0, det = 0) { const o = ac.createOscillator(), F = ac.createBiquadFilter(), g = ac.createGain(); o.type = type; o.frequency.value = f(n); o.detune.value = det; F.type = 'lowpass'; F.frequency.setValueAtTime(cut * .5, t); F.frequency.linearRampToValueAtTime(cut, t + min(.12, d * .3)); F.frequency.linearRampToValueAtTime(cut * .55, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + min(.09, d * .2)); g.gain.setValueAtTime(v, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d); o.connect(F).connect(g); g.connect(dest); if (wet && mus.rv) g.connect(mus.rv); o.start(t); o.stop(t + d + .02); }
const min = Math.min;
function drum(t, f0, f1, d, v, nz = 0) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * .5); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(mus); g.connect(mus.rv); o.start(t); o.stop(t + d); if (nz) burst(t, .09, nz, 'bandpass', 1700, .7, mus); }
function burst(t, d, v, type, fr, q = .7, dest = fx, f1 = fr) { const s = ac.createBufferSource(), F = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nB; F.type = type; F.Q.value = q; F.frequency.setValueAtTime(fr, t); if (f1 !== fr) F.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(F).connect(g).connect(dest); s.start(t, Math.random() * 2); s.stop(t + d + .02); return g; }
function sched() {
  if (!ac || ac.state !== 'running') return; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
  while (next < ac.currentTime + .22) { const s16 = 60 / 104 / 4, t = next, i = step % 128, bar = i >> 4, b = i & 15, c = CH[bar]; level += (want - level) * .045; const L = level;
    if (on.m && !quiet) {
      if (b === 0) { for (const n of c.slice(1)) { tone('sawtooth', n, t, s16 * 16.4, .028 + L * .012, 420 + L * 900, mus, 1, -6); tone('sawtooth', n, t, s16 * 16.4, .028, 420 + L * 900, mus, 1, 7); } tone('triangle', c[0], t, s16 * 15, .17, 260); }
      if (L > .12 && b % 2 === 0) tone('sawtooth', c[0] + (b === 6 || b === 14 ? 12 : 0), t, s16 * 1.6, .05 + L * .07, 240 + L * 420);
      if (L > .3) { const a = [1, 2, 3, 2][b & 3]; tone('sawtooth', c[a] + 12, t, s16 * .9, .016 + L * .024, 900 + L * 1900, mus, 0); }
      if (L > .2 && (b === 0 || b === 10 || (L > .6 && (b === 3 || b === 6 || b === 13)))) drum(t, 128, 44, .42, .3 + L * .22, .05);
      if (L > .5 && (b === 4 || b === 12)) drum(t, 210, 92, .2, .2, .2 * L);
      if (L > .62 && b % 2) burst(t, .04, .045, 'highpass', 7000, .5, mus);
      if (L > .75 && bar % 4 === 3 && b >= 12) drum(t, 170 + b * 6, 70, .22, .24, .08);
      for (const [p, n, d] of TUNE) if (p === i) { const cyc = (step >> 7) % 2; if (L < .28 || cyc || L > .7) { tone('sawtooth', n - 12, t, d * s16 * .96, .045 + L * .045, 700 + L * 1500, mus, 1, -5); tone('square', n - 24, t, d * s16 * .96, .03 + L * .03, 600 + L * 700, mus, 1, 4); if (L > .6) tone('sawtooth', n, t, d * s16 * .94, .02, 2400, mus, 1, 6); } }
    } step++; next += s16; }
}

/* ---------- effects; d is the distance to the listener ---------- */
const last = {};
const vol = (k, gap, d, far) => { if (!ac || !on.s || quiet || ac.state !== 'running') return 0; const t = ac.currentTime; if (t - (last[k] ?? -9) < gap) return 0; const v = 1 / (1 + (d / far) ** 2); if (v < .03) return 0; last[k] = t; return v; };
const sweep = (type, a, b, d, v) => { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(fx); o.start(t); o.stop(t + d); };
export const sfx = {
  gun(d = 0, big = 0) { const v = vol('gun' + big, .05, d, 420); if (!v) return; const t = ac.currentTime; burst(t, .16 + big * .4, .5 * v, 'lowpass', 2600 - big * 900, .6, fx, 200); burst(t + .02, .5 + big, .3 * v * (1 + big), 'lowpass', 420, .7, fx, 60); sweep('sine', 150 - big * 60, 34, .28 + big * .4, .55 * v); },
  mg(d = 0) { const v = vol('mg', .07, d, 260); if (v) burst(ac.currentTime, .07, .22 * v, 'bandpass', 1500, .9, fx, 500); },
  ciws(d = 0) { const v = vol('ciws', .045, d, 300); if (v) burst(ac.currentTime, .05, .24 * v, 'bandpass', 760, 1.6, fx, 420); },
  boom(d = 0, big = 1) { const v = vol('boom', .06, d, 520 + big * 200); if (!v) return; const t = ac.currentTime; burst(t, .9 + big * .7, .62 * v, 'lowpass', 1500, .5, fx, 60); burst(t + .05, 1.6 + big, .26 * v, 'lowpass', 300, .6, fx, 50); sweep('sine', 92, 26, .8 + big * .3, .6 * v); },
  splash(d = 0) { const v = vol('spl', .08, d, 260); if (v) burst(ac.currentTime, .7, .17 * v, 'bandpass', 1300, .6, fx, 480); },
  mis(d = 0) { const v = vol('mis', .08, d, 380); if (!v) return; const t = ac.currentTime; burst(t, 1.3, .34 * v, 'bandpass', 420, .8, fx, 1900); burst(t, .3, .3 * v, 'lowpass', 700, .6, fx, 200); },
  dome(d = 0) { const v = vol('dome', .07, d, 420); if (!v) return; burst(ac.currentTime, .75, .26 * v, 'bandpass', 900, 1.1, fx, 4200); sweep('triangle', 300, 1300, .35, .05 * v); },
  air(d = 0) { const v = vol('air', .08, d, 700); if (v) burst(ac.currentTime, .55, .3 * v, 'lowpass', 1000, .6, fx, 130); },
  jet() { if (vol('jet', .4, 0, 1)) burst(ac.currentTime, 2.6, .3, 'bandpass', 700, .7, fx, 2600); },
  hit() { if (!vol('hit', .12, 0, 1)) return; burst(ac.currentTime, .3, .42, 'lowpass', 900, 1.2, fx, 120); sweep('triangle', 210, 70, .28, .3); },
  warn() { if (!vol('warn', 1.05, 0, 1)) return; const t = ac.currentTime; for (let i = 0; i < 2; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 880; g.gain.setValueAtTime(0, t + i * .16); g.gain.linearRampToValueAtTime(.075, t + i * .16 + .015); g.gain.linearRampToValueAtTime(0, t + i * .16 + .1); o.connect(g).connect(fx); o.start(t + i * .16); o.stop(t + i * .16 + .12); } },
  horn() { if (!vol('horn', 1.5, 0, 1)) return; const t = ac.currentTime; for (const [q, v] of [[92, .12], [116, .1], [184, .04]]) { const o = ac.createOscillator(), F = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = q; F.type = 'lowpass'; F.frequency.value = 640; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .14); g.gain.setValueAtTime(v, t + 1.3); g.gain.linearRampToValueAtTime(0, t + 1.8); o.connect(F).connect(g); g.connect(fx); g.connect(mus.rv); o.start(t); o.stop(t + 1.9); } },
  ui() { if (vol('ui', .03, 0, 1)) sweep('sine', 520, 700, .07, .07); },
  good() { if (!vol('good', .3, 0, 1)) return; const t = ac.currentTime; [62, 69, 74].forEach((n, i) => tone('triangle', n + 12, t + i * .1, .4, .09, 3000, fx)); },
  thunder(d = 1) { if (!vol('thun', 1, 0, 1)) return; const t = ac.currentTime + d; burst(t, 3.4, .5, 'lowpass', 330, .5, fx, 48); burst(t + .4, 2.6, .24, 'lowpass', 160, .6, fx, 50); },
  win() { if (!ac) return; const t = ac.currentTime; [[62, 0, .3], [65, .25, .3], [69, .5, .3], [74, .75, 1.6], [70, .75, 1.6], [65, .75, 1.6]].forEach(([n, a, d]) => { tone('sawtooth', n, t + a, d, .07, 1900, fx, 1, -4); tone('sawtooth', n - 12, t + a, d, .06, 1100, fx, 1, 5); }); },
  lose() { if (!ac) return; const t = ac.currentTime; [[62, 0, .7], [60, .6, .7], [57, 1.2, 1.8], [53, 1.2, 1.8]].forEach(([n, a, d]) => tone('sawtooth', n - 12, t + a, d, .08, 700, fx, 1)); }
};
