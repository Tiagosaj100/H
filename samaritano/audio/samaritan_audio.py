# Soundtrack for "The Man Nobody Helped": original score + effects, all synthesized here (numpy/scipy only),
# laid against the voice timeline. Output: out/voice/mix.wav (48 kHz stereo, exact video length) + stems.
# usage: python samaritan_audio.py <out/voice dir>
import json, sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, TAU, ns, tt, rng, lp, hp, bp, ramp, fades, place, pan, st, make_ir, convolve_st, integrated, true_peak, read_wav, write_wav, dbg
from instruments import m2f, pluck, pad, timpani, cymbal
from scipy import ndimage, signal

def limiter(x, ceil_db=-1.2, look=0.003, rel=0.08):
    """4x-oversampled peak detection, look-ahead min filter, release one-pole, centred smoothing -> gain curve"""
    c = dbg(ceil_db)
    n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, ns(look))
    g1 = ndimage.minimum_filter1d(gr, 2 * La + 1, mode="nearest")
    g2 = g1.copy()
    idx = np.flatnonzero(g1 < 1.0)
    if len(idx):
        # one-pole release, run only over clusters of reduced samples (elsewhere the gain is 1)
        kr = 1 - np.exp(-1 / (rel * SR))
        gap = ns(rel * 8)
        brk = np.flatnonzero(np.diff(idx) > gap)
        starts = np.concatenate([[idx[0]], idx[brk + 1]])
        ends = np.concatenate([idx[brk], [idx[-1]]])
        for a, b_ in zip(starts, ends):
            e = min(n, b_ + gap)
            seg = g1[a:e]
            out = np.empty(len(seg))
            g = 1.0
            for k in range(len(seg)):
                g = min(seg[k], g + (1 - g) * kr)
                out[k] = g
            g2[a:e] = out
    g3 = ndimage.uniform_filter1d(g2, 2 * La + 1, mode="nearest")
    g3 = np.minimum(g3, 1.0)
    return x * g3[None, :], g3




D = sys.argv[1]
TL = json.load(open(f"{D}/timeline.json"))
L = TL["lines"]
LA = lambda i: L[i]["a"]
LB = lambda i: L[i]["b"]
FPS = 30
TOTAL = round(TL["total"] * FPS) / FPS
N = ns(TOTAL)
T_HIT = LB(6) + 0.12
T_DIP_END = LA(7) - 0.05
T_YANK = LB(10) + 0.15
S = {2: 3.4, 3: LA(3) - 0.38, 4: LA(4) - 0.08, 5: LA(4) + 2.2, 6: LA(5) - 0.15, 7: LA(8) - 0.17, 8: LA(9) - 0.12, 9: T_YANK - 0.15,
     10: LA(12) - 0.12, 11: LA(14) - 0.3, 12: LA(15), 13: LA(16) - 0.12, 14: LA(18) - 0.05, 15: LA(18) + 6.1, 16: LA(19) - 0.08,
     17: LA(21) - 0.12, 18: LA(23) - 0.05}
R = rng(11)
music = np.zeros((2, N)); sfx = np.zeros((2, N)); amb = np.zeros((2, N))

# ---------------------------------------------------------------- effects
def thump(f=55, dur=0.35, vel=1.0):
    t = tt(dur); f_t = f * (1 + 0.8 * np.exp(-t / 0.03))
    y = np.sin(TAU * np.cumsum(f_t) / SR) * np.exp(-t / 0.09)
    return fades(y * vel, 0.001, 0.05)

def heartbeat(t0, t1, bpm=62, vel=0.9):
    t = t0
    while t < t1:
        place(sfx, thump(52, 0.3, vel), t); place(sfx, thump(48, 0.3, vel * 0.7), t + 0.26)
        t += 60 / bpm

def whoosh(dur=0.6, lo=300, hi=3500, vel=0.6, rev=False):
    n = ns(dur); t = np.arange(n) / SR
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    if rev: e = (t / dur) ** 3
    y = bp(R.standard_normal(n), lo, hi, 2) * e
    return widen_(y * vel)

def widen_(y):
    d = ns(0.011)
    return np.stack([y, np.concatenate([np.zeros(d), y[:-d]])])

def impact(vel=1.0):
    t = tt(1.6)
    boom = np.sin(TAU * np.cumsum(60 * (1 + 1.5 * np.exp(-t / 0.05))) / SR) * np.exp(-t / 0.35)
    crack = bp(R.standard_normal(len(t)), 800, 6000, 2) * np.exp(-t / 0.02) * 0.8
    return fades((boom + crack) * vel, 0.0005, 0.2)

def step(vel=0.35, bright=1.0):
    n = ns(0.12); t = np.arange(n) / SR
    y = bp(R.standard_normal(n), 250, 2500 * bright, 2) * np.exp(-t / 0.028) * (1 - np.exp(-t / 0.002))
    return y * vel

def steps(t0, t1, rate=2.0, vel=0.3, p=0.0):
    t = t0
    while t < t1:
        place(sfx, pan(step(vel * R.uniform(0.75, 1.0)), p), t + R.uniform(-0.01, 0.01)); t += 1 / rate

def hoof(vel=0.4):
    t = tt(0.09)
    y = (np.sin(TAU * 820 * t) * 0.6 + np.sin(TAU * 1330 * t) * 0.4) * np.exp(-t / 0.018) + bp(R.standard_normal(len(t)), 1000, 5000) * np.exp(-t / 0.006) * 0.4
    return fades(y * vel, 0.0005, 0.01)

def hooves(t0, t1, vel=0.32, p=0.0, rate=1.4):
    t = t0
    while t < t1:
        for k, dt in enumerate((0.0, 0.12, 0.36, 0.48)):
            place(sfx, pan(hoof(vel * (1.0 if k % 2 == 0 else 0.7)), p), t + dt / rate * 1.4)
        t += 1.0 / rate * 1.4

def clink(vel=0.4):
    t = tt(0.9)
    y = sum(a * np.sin(TAU * f * t) * np.exp(-t / d) for f, a, d in ((2630, 1, 0.25), (3810, 0.6, 0.16), (5200, 0.35, 0.1), (1450, 0.3, 0.3)))
    return fades(y * vel, 0.0003, 0.05)

def trickle(dur=2.2, vel=0.25):
    n = ns(dur); t = np.arange(n) / SR; y = np.zeros(n)
    for k in range(int(dur * 30)):
        i = ns(R.uniform(0, dur - 0.05)); f = R.uniform(700, 1600); m = ns(0.04)
        tm = np.arange(m) / SR
        y[i:i + m] += np.sin(TAU * f * (1 + 2 * tm) * tm) * np.exp(-tm / 0.012) * R.uniform(0.3, 1)
    y += bp(R.standard_normal(n), 1500, 6000) * 0.15
    return fades(y * vel * np.sin(np.pi * t / dur) ** 0.3, 0.05, 0.2)

def cloth(vel=0.5):
    n = ns(0.35); t = np.arange(n) / SR
    y = bp(R.standard_normal(n), 1200, 7000, 2) * np.exp(-t / 0.08) * (1 - np.exp(-t / 0.01))
    return widen_(y * vel)

def wind(t0, t1, vel=0.08):
    n = ns(t1 - t0); t = np.arange(n) / SR
    mod = 0.6 + 0.4 * np.sin(TAU * 0.11 * t + 1) * np.sin(TAU * 0.037 * t)
    y = np.stack([bp(R.standard_normal(n), 180, 1400, 1), bp(R.standard_normal(n), 200, 1500, 1)]) * mod[None]
    y *= np.minimum(1, np.minimum(t / 1.0, (t1 - t0 - t) / 1.0))[None]
    place(amb, y * vel, t0)

# ---------------------------------------------------------------- score (D minor -> D major)
def chord(notes, t0, dur, vel=0.35, att=1.2, rel=1.8, warm=900):
    place(music, pad([m2f(n) for n in notes], dur, vel, R, att=att, rel=rel, warm=warm), t0)

def melody(notes, t0, beat, vel=0.5, p=0.15, bright=0.45):
    t = t0
    for n, b in notes:
        if n is not None:
            y = pluck(m2f(n), vel, R, dur=max(1.2, b * beat * 1.6), bright=bright)
            place(music, pan(y, p), t)
            place(music, pan(y * 0.25, -p), t + 0.18)
        t += b * beat

def low_drone(t0, t1, note=38, vel=0.3):
    place(music, pad([m2f(note), m2f(note + 7)], t1 - t0, vel, R, att=1.5, rel=2.0, warm=380, detune=4), t0)

# hook (0-10.4): heartbeat + drone + rising dread
heartbeat(0.0, S[3] - 0.6, 60, 0.85)
low_drone(0.0, S[3] - 0.2, 38, 0.32)
chord([50, 53, 57], 3.2, S[3] - 3.6, 0.22, att=2.5, rel=0.8)
place(music, timpani(m2f(26), 0.9, R), LB(2) - 0.55)            # "...worst enemy."
place(sfx, whoosh(1.2, 400, 6000, 0.35, rev=True), S[3] - 1.2)  # swell into the flash
place(sfx, cymbal(0.25, R, 2.0, 0.8), S[3])
# flashback (10.4-20.3): a simple travelling tune, then tension
beat = 0.5
chord([50, 57, 62], S[3], 6.0, 0.18, att=0.8, rel=1.2, warm=1400)
melody([(62, 1), (64, 0.5), (65, 0.5), (67, 1), (65, 1), (64, 1), (62, 1), (60, 1), (62, 2),
        (65, 1), (67, 0.5), (69, 0.5), (70, 1), (69, 1), (67, 2)], S[3] + 0.3, beat, 0.42, 0.2)
steps(S[3], S[5] + 1.6, 2.0, 0.18, -0.1)
low_drone(S[5] - 0.4, S[6] + 0.1, 37, 0.3)                      # robbers watching: a semitone lower
for k in range(8): place(music, timpani(m2f(37), 0.35 + 0.05 * k, R, 0.6), S[5] + k * 0.25)
place(sfx, whoosh(0.4, 300, 4000, 0.7), S[6] - 0.05)            # they jump
place(music, timpani(m2f(38), 1.0, R), S[6] + 0.25); place(sfx, cymbal(0.35, R, 1.6), S[6] + 0.25)
place(sfx, impact(1.0), T_HIT); place(sfx, cymbal(0.4, R, 2.5, 0.6), T_HIT)
# after the robbery: grief
chord([50, 53, 57, 62], T_DIP_END, S[7] - T_DIP_END + 0.5, 0.26, att=1.5, rel=1.0)
steps(T_DIP_END, T_DIP_END + 2.2, 4.5, 0.2, 0.4)                 # robbers running off
place(sfx, whoosh(1.0, 400, 6000, 0.3, rev=True), S[7] - 1.0); place(sfx, cymbal(0.2, R, 1.8, 0.8), S[7])
# alone; the priest; the levite (D minor, slow chords)
for t0, notes, d in ((S[7], [46, 50, 53, 58], 6.0), (S[8] + 2.9, [43, 50, 55, 58], 6.4), (S[10] - 0.3, [45, 49, 52, 57], 4.5), (S[10] + 4.2, [46, 50, 53, 58], 4.5)):
    chord(notes, t0, d, 0.24, att=1.6, rel=1.6)
melody([(69, 2), (67, 1), (65, 1), (64, 2), (None, 2), (62, 2), (61, 2), (62, 3)], S[7] + 0.5, 0.75, 0.3, -0.2, 0.3)
steps(S[8], LA(10) + 1.3, 1.6, 0.16, 0.3)
place(sfx, cloth(0.7), T_YANK - 0.05); place(sfx, thump(70, 0.3, 0.7), T_YANK + 0.05); place(music, timpani(m2f(34), 0.6, R), T_YANK)
steps(LA(11) + 0.4, S[10] - 0.2, 1.5, 0.12, 0.4)
steps(S[10], LA(13) + 1.4, 2.0, 0.15, -0.4)
steps(LA(13) + 4.3, S[11], 3.0, 0.14, 0.4)
# "God... where are You?" then silence
chord([50, 53, 57], S[11], LB(14) - S[11] + 0.2, 0.18, att=0.5, rel=1.3)
# the Samaritan: D major, warmth arrives
chord([50, 54, 57, 62], S[12] - 0.3, 7.5, 0.3, att=3.0, rel=1.5, warm=1300)
hooves(S[12], S[12] + 4.6, 0.26, 0.4)
chord([47, 54, 59, 62], S[13], 5.4, 0.28, att=1.5, rel=1.5, warm=1300)   # Bm
chord([43, 50, 55, 59], S[14], 4.8, 0.28, att=1.5, rel=1.5, warm=1300)   # G
chord([45, 52, 57, 61], S[14] + 4.6, 4.0, 0.28, att=1.5, rel=1.5, warm=1300)  # A
melody([(66, 2), (69, 1), (71, 1), (69, 2), (66, 2), (64, 1), (66, 1), (62, 4),
        (66, 2), (69, 1), (74, 1), (73, 2), (71, 2), (69, 4)], S[12] + 2.0, 0.78, 0.36, 0.2, 0.5)
place(sfx, trickle(2.3, 0.22), LA(18) + 1.45)
hooves(S[15], S[16] - 0.2, 0.3, 0.0)
# the inn
chord([50, 54, 57, 62], S[16], 5.0, 0.28, att=1.2, rel=1.5, warm=1500)
chord([47, 54, 59, 62], S[16] + 4.8, 4.6, 0.3, att=1.2, rel=1.5, warm=1500)
place(sfx, clink(0.45), LA(19) + 1.35); place(sfx, clink(0.35), LA(19) + 1.62); place(sfx, clink(0.3), LA(20) + 0.1)
melody([(74, 1), (73, 1), (71, 1), (69, 1), (71, 2), (66, 2), (None, 2), (69, 1), (71, 1), (73, 2), (74, 4)], S[16] + 1.0, 0.75, 0.3, -0.2, 0.5)
# why did you help me / finale: build and resolve on D major
chord([43, 50, 55, 59], S[17], 4.8, 0.3, att=1.0, rel=1.5, warm=1500)
chord([45, 52, 57, 61, 64], S[18], 4.9, 0.32, att=1.2, rel=1.5, warm=1700)
chord([46, 50, 53, 58, 62], S[18] + 4.8, 4.6, 0.34, att=1.2, rel=1.2, warm=1700)  # Bb (hope with ache)
chord([38, 50, 54, 57, 62, 66], LB(24) - 0.6, TOTAL - LB(24) + 0.6, 0.42, att=0.8, rel=0.4, warm=1900)  # final D
melody([(62, 1), (66, 1), (69, 1), (74, 3), (73, 1), (71, 1), (69, 2), (66, 2), (71, 2), (69, 2), (66, 1), (64, 1), (62, 4)], S[18] + 0.6, 0.7, 0.36, 0.15, 0.55)
place(music, timpani(m2f(26), 0.7, R, 3.0), LB(24) - 0.6); place(sfx, cymbal(0.22, R, 3.5, 0.7), LB(24) - 0.6)
hooves(S[18] + 0.6, S[18] + 6.0, 0.18, 0.5)
# ambience: wind in the desert, softer at the inn
wind(0.0, S[16] + 0.4, 0.07); wind(S[16], TOTAL, 0.035)

# ---------------------------------------------------------------- mix
voice = st(read_wav(f"{D}/voice.wav")[0][0])
voice = np.pad(voice, ((0, 0), (0, max(0, N - voice.shape[1]))))[:, :N]
# music: a little hall; ducked under speech
ir = make_ir(2.4, 3, hf=1.4)
music = music + 0.35 * convolve_st(music, ir)
sfx = sfx + 0.12 * convolve_st(sfx, make_ir(1.2, 5, hf=1.6))
env = np.abs(voice).max(0)
win = ns(0.05)
spk = np.convolve((env > 0.02).astype(float), np.ones(win) / win, "same") > 0.05
duck = np.where(spk, dbg(-9), 1.0)
k = 1 - np.exp(-1 / (0.12 * SR)); g = np.empty(N); y = 1.0
for i in range(N):
    y += (duck[i] - y) * k; g[i] = y
music *= g[None]; amb *= (0.6 + 0.4 * g)[None]
def norm_rms(x, target):
    r = np.sqrt(np.mean(x ** 2)) + 1e-12
    return x * (target / r)
vr = np.sqrt(np.mean(voice[:, spk] ** 2))
music = norm_rms(music, vr * dbg(-15)); sfx = norm_rms(sfx, vr * dbg(-17)); amb = norm_rms(amb, vr * dbg(-27))
mixd = voice + music + sfx + amb
fo = ns(0.7); mixd[:, -fo:] *= np.linspace(1, 0, fo)[None] ** 2
for _ in range(3):
    mixd *= dbg(-14 - integrated(mixd))
    mixd, _g = limiter(mixd)
write_wav(f"{D}/mix.wav", mixd, 16)
for name, x in (("music", music), ("sfx", sfx), ("amb", amb)): write_wav(f"{D}/stem_{name}.wav", x / max(1e-9, np.abs(x).max()) * 0.9, 16)
print("mix", mixd.shape[1] / SR, "s, LUFS", round(integrated(mixd), 1), "peak", round(true_peak(mixd), 2))
