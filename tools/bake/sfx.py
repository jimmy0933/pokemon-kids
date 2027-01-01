# 音效：全部用數學合成，不含任何錄音。python3 tools/bake/sfx.py（需要 numpy、scipy）
import os, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/assets/audio/'); R = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
def env(t, a, d, hold=0): return np.clip(t / max(a, 1e-4), 0, 1) * np.exp(-np.maximum(t - a - hold, 0) / d)
def sweep(t, f0, f1, k=1): u = (t / t[-1]) ** k; return 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** u) / SR
def filt(x, lo=None, hi=None, n=2):
    if lo: x = sosfilt(butter(n, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(n, hi, 'low', fs=SR, output='sos'), x)
    return x
def crackle(t, k, lo=500): return filt(R.standard_normal(len(t)) * (R.random(len(t)) > k), lo, 5000) * 4
def noise(t, lo=None, hi=None): return filt(R.standard_normal(len(t)), lo, hi)
def moving(t, f, q=1.2): # 頻率會移動的帶通雜訊
    x = R.standard_normal(len(t)); lo = bd = 0.0; y = np.empty(len(t)); g = 2 * np.sin(np.pi * np.clip(f, 60, 5200) / SR)
    for i in range(len(t)): hi = x[i] - lo - bd / q; bd += g[i] * hi; lo += g[i] * bd; y[i] = bd
    return filt(y, None, 6000)
def bell(t, f, d, parts=((1, 1), (2.01, .5), (3.02, .22), (4.97, .12))): return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * m ** .6 / d) for m, a in parts) * np.clip(t / .003, 0, 1)
def at(out, x, s, g=1.0): i = int(s * SR); n = min(len(x), len(out) - i); out[i:i + n] += x[:n] * g; return out
def pluck(f, d): t = T(d); return bell(t, f, d * .35)
def room(x, size=.35, wet=.2): # 左右不同的短殘響
    t = T(size); ch = []
    for _ in range(2): ir = filt(R.standard_normal(len(t)) * np.exp(-t / size * 6), 250, 6500); ir /= np.sqrt((ir ** 2).sum()); ch.append(x + wet * fftconvolve(x, ir)[:len(x)])
    return np.stack(ch, 1)
def save(name, x, peak=.85, loop=False):
    x = np.asarray(x, float); x = np.tanh(x / np.abs(x).max() * 1.5) / np.tanh(1.5) * peak
    if not loop: n = int(.03 * SR); f = np.ones(len(x)); f[-n:] = np.linspace(1, 0, n); x = (x.T * f).T
    wavfile.write(OUT + name + '.wav', SR, (x * 32767).astype('<i2'))
def ring(n, lo, hi): # 首尾相接的雜訊
    f = np.fft.rfftfreq(n, 1 / SR); S = (R.standard_normal(len(f)) + 1j * R.standard_normal(len(f))) * (1 / (1 + (lo / np.maximum(f, 1)) ** 4)) / (1 + (f / hi) ** 4); x = np.fft.irfft(S, n); return x / x.std()

# ---- 循環聲（整數頻率，接縫聽不出來）----
t = T(1)
def motor(base, bright, grit):
    wob = .03 * np.sin(2 * np.pi * 4 * t); x = np.zeros(len(t))
    for h in range(1, 40):
        fo = base / 2 * h; a = h ** -.75 * (1.5 if h % 2 == 0 else .55) / (1 + (fo / bright) ** 2.4) * (1 + 1.2 * np.exp(-((fo - 420) / 160) ** 2)); x += a * np.sin(2 * np.pi * round(fo) * t + h * h * .7 + wob * h)
    pulse = (.5 + .5 * np.cos(2 * np.pi * base * t)) ** 4; return x + ring(len(t), 250, 2600) * pulse * grit
save('engine', motor(60, 700, .35), .7, True); save('engine_high', motor(100, 2200, .5), .7, True)
turbo = ring(SR, 500, 2400) * (1 + .25 * np.sin(2 * np.pi * 27 * t)) * .5 + ring(SR, 60, 180) * .7 + np.sin(2 * np.pi * 110 * t) * .35 + np.sin(2 * np.pi * 1760 * t + 2 * np.sin(2 * np.pi * 6 * t)) * .09 + np.sin(2 * np.pi * 2640 * t + 2 * np.sin(2 * np.pi * 5 * t)) * .05
save('boost_loop', turbo, .75, True); save('wind_loop', ring(SR, 300, 1100) * (1 + .3 * np.sin(2 * np.pi * 2 * t)), .6, True)
save('skid_loop', ring(SR, 900, 2600) * .5 + sum(np.sin(2 * np.pi * f * t + 5 * np.sin(2 * np.pi * v * t) + 1.3 * ring(SR, 5, 30)) * a for f, v, a in ((880, 9, .5), (1320, 7, .35), (1770, 11, .2))), .5, True)

# ---- 一次性 ----
t = T(1.25); boom = np.sin(sweep(t, 150, 38, .5)) * env(t, .004, .2); whoosh = moving(t, 350 + 4200 * np.sin(np.clip(t / .8, 0, 1) * np.pi) ** 1.5, 1.6) * np.sin(np.clip(t / 1.2, 0, 1) * np.pi) ** .7
save('fx_boost', room(boom * 1.3 + whoosh * .55 + np.sin(sweep(t, 220, 1250, .6)) * env(t, .05, .28) * .28 + np.sin(sweep(t, 331, 1880, .6)) * env(t, .05, .25) * .14 + noise(t, 800, 4500) * env(t, .001, .05) * .5, .5, .25))
t = T(.5); save('fx_boost_end', room(moving(t, 3800 * np.exp(-t * 6) + 500, 2) * env(t, .005, .11) * (1 + .5 * np.sin(2 * np.pi * 34 * t)), .25, .15), .6)
t = T(.5); save('fx_star', room(at(at(np.zeros(len(t)), pluck(1319, .4), 0, .7), pluck(1976, .42), .055), .4, .25), .6)
t = T(.16); save('fx_tap', room(np.sin(sweep(t, 520, 900, .4)) * env(t, .002, .03) + noise(t, 2000, 7000) * env(t, .001, .006) * .3, .15, .12), .6)
t = T(.8); save('fx_hit', room(np.sin(sweep(t, 210, 48, .5)) * env(t, .002, .12) * 1.3 + noise(t, 300, 4200) * env(t, .001, .06) + sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) * .2 for f, d in ((523, .18), (1187, .12), (1931, .08))) + np.sin(sweep(t, 900, 300) + 6 * np.sin(2 * np.pi * 13 * t)) * env(t - .08, .05, .2) * .25, .35, .22))
t = T(.35); save('fx_bump', room(np.sin(sweep(t, 190, 65, .5)) * env(t, .002, .07) * 1.2 + noise(t, 200, 1800) * env(t, .001, .025) * .7 + np.sin(2 * np.pi * 410 * t) * np.exp(-t / .05) * .2, .2, .15), .75)
t = T(.9); z = sum((R.random() ** 2) * np.r_[np.zeros(int(s * SR)), noise(t, 1200, 6000) * np.exp(-t / .012)][:len(t)] for s in np.sort(R.random(26)) * .5)
save('fx_zap', room(z * .8 + np.sign(np.sin(sweep(t, 130, 90))) * noise(t, 800, 6000) * env(t, .002, .16) * .5 + np.sin(sweep(t, 90, 40)) * env(t, .003, .25), .6, .3))
t = T(1.3); save('fx_stomp', room(np.sin(sweep(t, 110, 26, .4)) * env(t, .003, .33) * 1.5 + noise(t, 40, 500) * env(t, .003, .22) + crackle(t, .985, 200) * env(t, .05, .3) * .5, .8, .35))
t = T(.9); save('fx_bang', room(at(np.zeros(len(t)), (np.sin(sweep(T(.6), 130, 40, .4)) * env(T(.6), .002, .12) + noise(T(.6), 100, 3000) * env(T(.6), .002, .1)), .12) + crackle(t, .99, 1500) * env(t - .25, .05, .18) * .35, .9, .5), .4)
def horn(f, d, det=.004): t = T(d); return sum(np.sin(2 * np.pi * f * h * (1 + s) * t) / h ** 1.25 for h in range(1, 9) for s in (-det, det)) * env(t, .012, d * .5, d * .3) * .5
t = T(.4); save('fx_count', room(at(np.zeros(len(t)), horn(440, .3), 0), .3, .2), .6)
t = T(1.0); x = np.zeros(len(t)); [at(x, horn(f, .8), 0, .5) for f in (880, 1109, 1319)]; save('fx_go', room(x, .5, .25), .75)
def tune(d, notes, f=pluck): x = np.zeros(int(d * SR)); [at(x, f(440 * 2 ** ((m - 69) / 12), l), s, g) for m, s, l, g in notes]; return x
save('fx_lap', room(tune(.95, [(76, 0, .5, .8), (80, .09, .5, .8), (83, .18, .6, .9), (88, .27, .65, 1)]), .5, .3), .7)
save('fx_win', room(tune(2.3, [(72, 0, .2, .8), (72, .15, .2, .7), (76, .3, .3, .8), (79, .5, .3, .9)] + [(m, .75, 1.3, .55) for m in (72, 76, 79, 84)], horn) + tune(2.3, [(96 + k, .8 + i * .07, .6, .25) for i, k in enumerate((0, 4, 7, 12, 7, 12, 16))]), .8, .3), .8)
save('fx_buy', room(tune(.95, [(84, 0, .5, .8), (88, .07, .5, .8), (91, .14, .5, .8), (96, .21, .7, 1)]), .5, .3), .7)
save('fx_no', room(tune(.4, [(57, 0, .18, .8), (53, .13, .22, .8)], horn), .2, .1), .5)

# ---- 絕招：每隻不同 ----
t = T(1.5); fade = lambda a, d, h=0: env(t, a, d, h); base = np.sin(sweep(t, 130, 42, .5)) * env(t, .003, .18)
def mv(f, q=1.6): return moving(t, f, q)
bub = np.zeros(len(t))
for s in np.sort(R.random(16)) * 1.0: d = T(.12); f = 350 + 900 * R.random(); at(bub, np.sin(sweep(d, f, f * 2.1)) * env(d, .006, .03), s, .7)
ice = np.zeros(len(t)); [at(ice, pluck(f, .9), s, .5) for f, s in zip((2093, 2637, 3136, 3951, 4699), (0, .05, .11, .18, .27))]
mag = sum(np.sin(sweep(t, f, f * 2, 1) + 3 * np.sin(2 * np.pi * 9 * t)) for f in (330, 440, 554)) * fade(.15, .35, .3)
SP = dict(
    dash=base + mv(300 + 2600 * np.exp(-((t - .35) / .25) ** 2), 1) * fade(.03, .35, .3) * .8 + crackle(t, .992) * fade(.05, .4) * .3,
    shield=bub + np.sin(sweep(t, 260, 780, .6)) * fade(.2, .35, .1) * .4, beans=sum(at(np.zeros(len(t)), np.sin(sweep(T(.14), 240 + 60 * i, 520 + 90 * i)) * env(T(.14), .004, .035), .11 * i) for i in range(6)) + mv(900 + 500 * np.sin(t * 9), 1) * fade(.1, .25) * .2,
    zap=at(np.zeros(len(t)), z, 0, .9) + noise(t, 30, 400) * fade(.02, .45) * 1.1 + base, freeze=ice + mv(6000 - 3000 * t, 1.2) * fade(.08, .35) * .25,
    giant=sum(np.sin(sweep(t, f, f * .5, .7) + 2 * np.sin(2 * np.pi * 7 * t)) for f in (196, 247, 294)) * fade(.08, .4, .2) * .5 + base * 1.2, fly=mv(700 + 900 * (1 + np.sin(2 * np.pi * (3 * t + 2.5 * t * t))), 2) * fade(.15, .4, .4) + np.sin(sweep(t, 300, 900)) * fade(.3, .3, .2) * .2,
    stomp=np.sin(sweep(t, 110, 50, .4) + 9 * np.sin(2 * np.pi * 31 * t)) * fade(.05, .35, .15) * .8 + noise(t, 100, 900) * fade(.05, .3) * .5, magnet=mag * .5 + sum(at(np.zeros(len(t)), pluck(1568 * 2 ** (k / 12), .6), .1 + i * .08, .35) for i, k in enumerate((0, 4, 7, 12, 16))))
for k, x in SP.items(): save('sp_' + k, room(x, .6, .3), .8)
print(len(os.listdir(OUT)), 'files')
