# Soundtrack for "The Sin You Keep Repeating": a warm modern-worship piano/pad loop (84 bpm, C-G-Am-F) that thins out in the
# dark beats and lifts with bells when the door opens, plus explainer sound design: pops on every tag, soft whooshes on
# place changes, page flips on verses, GPS chimes, strike calls, waves, stamps. Laid against out/sin/voice/timeline.json.
# usage: python sin_audio.py <out/sin/voice dir>
import json, sys, os, re
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, TAU, ns, tt, rng, lp, hp, bp, fades, place, pan, st, make_ir, convolve_st, integrated, true_peak, read_wav, write_wav, dbg
from instruments import m2f, pluck, pad, glock, vibes, brush, cymbal, timpani
from sfx_gen import water_bed, splash_big, babble
from samaritan_audio_lib import limiter

D = sys.argv[1]
TL = json.load(open(f"{D}/timeline.json"))
L = TL["lines"]
TOTAL = round((TL["total"] + 0.6) * 30) / 30
N = ns(TOTAL)
R = rng(77)
music = np.zeros((2, N)); sfx = np.zeros((2, N)); amb = np.zeros((2, N))
START = [0.0] + [l["a"] - 0.1 for l in L[1:]]
END = START[1:] + [TOTAL]
norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())
def word_t(i, w):
    n = norm(w)
    for x, t in L[i]["words"]:
        if norm(x) == n or norm(x).startswith(n): return t
    return START[i] + 0.2

def widen_(y):
    d = ns(0.011); return np.stack([y, np.concatenate([np.zeros(d), y[:-d]])])
def blip(f0=900, f1=500, dur=0.09, vel=0.5):
    t = tt(dur); f = f1 + (f0 - f1) * np.exp(-t / 0.015)
    y = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.03)
    y += bp(R.standard_normal(len(t)), 1500, 6000) * np.exp(-t / 0.003) * 0.3
    return fades(y * vel, 0.0005, 0.02)
def whoosh(dur=0.45, lo=400, hi=4000, vel=0.3):
    n = ns(dur); t = np.arange(n) / SR; e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return widen_(bp(R.standard_normal(n), lo, hi, 2) * e * vel)
def thud(vel=1.0, f0=60):
    t = tt(0.8); y = np.sin(TAU * np.cumsum(f0 * (1 + 0.9 * np.exp(-t / 0.04))) / SR) * np.exp(-t / 0.16)
    y += bp(R.standard_normal(len(t)), 150, 1800) * np.exp(-t / 0.025) * 0.5
    return fades(y * vel, 0.0005, 0.1)
def page_flip(vel=0.5):
    out = np.zeros(ns(0.5))
    for k, d in enumerate((0.0, 0.16)):
        n = ns(0.22); t = np.arange(n) / SR; e = np.sin(np.pi * t / 0.22) ** 1.5
        y = hp(R.standard_normal(n), 1800) * e * (0.6 if k == 0 else 1.0)
        out[ns(d):ns(d) + n] += y
    return out * vel
def chime(notes, vel=0.5, gap=0.16):
    out = np.zeros(ns(gap * len(notes) + 1.6))
    for k, m in enumerate(notes):
        g = glock(m2f(m), vel); out[ns(k * gap):ns(k * gap) + len(g)] += g[:len(out) - ns(k * gap)]
    return out
def gps_ding():
    t = tt(0.9); y = np.zeros_like(t)
    for d, f in ((0.0, 988), (0.22, 784)):
        s = ns(d); tt_ = t[: len(t) - s]; y[s:] += np.sin(TAU * f * tt_) * np.exp(-tt_ / 0.25) * 0.6
    return fades(y, 0.002, 0.05)
def ticks(t0, t1, n0=4, n1=26):
    # accelerating counter ticks from t0 to t1
    k = 0; tt0 = t0
    while tt0 < t1:
        place(sfx, pan(blip(2400, 1800, 0.03, 0.25), R.uniform(-0.2, 0.2)), tt0)
        frac = (tt0 - t0) / max(1e-3, t1 - t0); tt0 += 1 / (n0 + (n1 - n0) * frac); k += 1
def engine(dur):
    n = ns(dur); t = np.arange(n) / SR
    y = lp(R.standard_normal(n), 180, 2) * 0.6 + 0.3 * np.sin(TAU * 42 * t) * (1 + 0.2 * np.sin(TAU * 7 * t))
    e = np.minimum(1, np.minimum(t / 0.3, (dur - t) / 0.3)); return widen_(y * e)
def crowd_ooh(dur=1.2, vel=0.5):
    out = np.zeros((2, ns(dur)))
    for k in range(10):
        b = babble(dur, rng(100 + k), base=R.uniform(110, 240), scale=R.uniform(0.9, 1.3), rate=2.0, active=0.95)
        out += pan(b, R.uniform(-0.8, 0.8)) * 0.15
    e = np.sin(np.pi * np.linspace(0, 1, out.shape[1])) ** 0.7; return out * e * vel
def stamp():
    y = thud(1.0, 80); return y
def clink(vel=0.5, f=2200):
    t = tt(0.6); y = sum(a * np.sin(TAU * f * m * t) * np.exp(-t / d) for m, a, d in ((1, 1, 0.25), (2.76, 0.5, 0.12), (5.4, 0.3, 0.06)))
    return fades(y * vel, 0.0005, 0.05)

# ---------------------------------------------------------------- score
BPM = 84; BEAT = 60 / BPM; BAR = 4 * BEAT
PROG = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [60, 64, 69]), (41, [60, 65, 69])]   # C G Am F
dark_lines = {i for i, l in enumerate(L) if l["sc"].get("s") in ("dark", "stoneheart", "wound") or (l["sc"].get("s") == "door" and l["sc"].get("v") == "closing")}
lift_from = next(i for i, l in enumerate(L) if l["text"].startswith("The door is open"))
def state(t):
    i = max(k for k in range(len(L)) if START[k] <= t)
    if i in dark_lines: return "dark"
    if i >= lift_from and i < len(L): return "lift"
    return "main"
bar = 0; t = 0.0
while t < TOTAL - 0.5:
    root, ch = PROG[bar % 4]; s = state(t + 0.05); s_end = state(t + BAR - 0.05)
    v = 0.5 if s == "dark" else 1.0
    p = pad([m2f(m) for m in ch] + [m2f(root)], BAR, vel=0.22 * (0.8 if s == "dark" else 1.0), r=rng(bar), att=0.4, rel=0.8, warm=700 if s == "dark" else 1100)
    place(music, p, t)
    if s != "dark":
        # piano-ish arpeggio in eighths
        arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2], ch[1], ch[0] + 12, ch[2]]
        for k, m in enumerate(arp):
            place(music, pan(pluck(m2f(m), 0.30 * v * (1.1 if k % 2 == 0 else 0.85), R, dur=1.1, bright=0.35), -0.25 + 0.5 * (k % 2)), t + k * BEAT / 2)
        place(music, pan(pluck(m2f(root - 12), 0.45, R, dur=2.0, bright=0.2), 0.0), t)
        # soft kick + brush backbeat
        for b in range(4):
            if b in (0, 2):
                kk = thud(0.35, 52); place(music, st(kk), t + b * BEAT)
            if b in (1, 3): place(music, pan(brush(0.25, R), 0.15), t + b * BEAT)
    else:
        place(music, pan(pluck(m2f(root - 12), 0.35, R, dur=3.0, bright=0.15), 0.0), t)
        place(music, pan(pluck(m2f(ch[2] + 12), 0.18, R, dur=2.5, bright=0.3), 0.3), t + 2 * BEAT)
    if s == "lift":
        mel = [ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[1] + 12]
        for k, m in enumerate(mel): place(music, pan(glock(m2f(m), 0.22, R), 0.3 - 0.2 * k), t + k * BEAT)
    t += BAR; bar += 1

# ---------------------------------------------------------------- sound design
prev = None
for i, l in enumerate(L):
    sc = l["sc"]; s = sc.get("s"); t0 = START[i]; t1 = END[i]
    place_key = s if s not in ("room",) else "room" + sc.get("v", "")
    if i > 0 and place_key != prev: place(sfx, whoosh(0.4, vel=0.22), t0 - 0.2)
    prev = place_key
    for w, label, col in sc.get("tags", []):
        tw = word_t(i, w) - 0.06
        place(sfx, pan(blip(1000 if col != "red" else 700, 520, 0.1, 0.55), R.uniform(-0.3, 0.3)), tw)
    if sc.get("bubble"): place(sfx, pan(blip(700, 1100, 0.08, 0.4), 0.2), t0 + 4 / 30)
    if s == "bible": place(sfx, st(page_flip(0.5)), t0 + 0.02)
    if s == "bigtag":
        place(sfx, st(thud(0.9, 55)), t0 + 0.05); place(sfx, cymbal(0.18, R, dur=1.6, bright=0.7), t0 + 0.05)
    if s == "umpire":
        if sc.get("syncStrikes"):
            for w in ("one...", "two...", "three..."):
                tw = word_t(i, w); place(sfx, st(thud(0.6, 70)), tw); place(sfx, pan(blip(600, 300, 0.12, 0.4), 0), tw)
        if sc.get("out"): place(sfx, crowd_ooh(1.6, 0.8), word_t(i, "out") - 0.1); place(sfx, st(thud(0.8, 50)), word_t(i, "out"))
        place(amb, crowd_ooh(t1 - t0, 0.25), t0)
    if s == "street": place(amb, crowd_ooh(t1 - t0, 0.18), t0)
    if s == "counter":
        to = sc.get("to")
        if to == "77": ticks(t0 + 0.05, t0 + 0.9)
        elif to == "inf": place(sfx, chime([72, 76, 79, 84], 0.45), t0 + 0.3)
        else: place(sfx, pan(blip(800, 600, 0.12, 0.5), 0), t0 + 0.05)
    if s in ("car",):
        place(amb, engine(t1 - t0 + 0.2) * 0.5, t0)
        if sc.get("gps") == "RECALCULATING...": place(sfx, st(gps_ding() * 0.6), t0 + 0.25)
        if sc.get("gps") == "TURN AROUND": place(sfx, st(gps_ding() * 0.6), t0 + 0.25)
        if sc.get("throw"): place(sfx, whoosh(0.6, 600, 5000, 0.5), t0 + 0.33); place(sfx, st(clink(0.4, 1400)), t0 + 1.2); place(sfx, st(thud(0.5, 90)), t0 + 1.2)
    if s == "gps":
        place(sfx, st(gps_ding() * 0.5), t0 + 0.2)
        if sc.get("cross"): place(sfx, st(thud(0.6, 70)), t0 + 0.6)
    if s == "door" and sc.get("v") == "closing": place(sfx, st(thud(0.9, 45)), t0 + 34 / 30)
    if s == "door" and sc.get("v") == "open": place(sfx, chime([79, 84, 88], 0.25, 0.12), t0 + 0.1)
    if s == "stamp" and not sc.get("done"): place(sfx, st(stamp()), t0 + 26 / 30)
    if s == "crown": place(sfx, st(clink(0.5, 1800)), t0 + 0.9); place(sfx, st(clink(0.35, 1500)), t0 + 1.25)
    if s in ("sea", "boat"):
        place(amb, water_bed(t1 - t0 + 0.3, rng(i), close=0.6) * 0.8, t0)
        if sc.get("stage") == 2 and s == "sea" and not sc.get("cross"): place(sfx, splash_big(rng(i + 300)) * 0.4, t0 + 0.2)
    if s == "calendar":
        for k in range(5): place(sfx, st(page_flip(0.3)), t0 + 0.2 + k * 0.4)
    if s == "meter" and sc.get("empty"):
        for k in range(3): place(sfx, pan(blip(500 - k * 100, 300 - k * 60, 0.15, 0.4), 0), t0 + k * 0.4)
    if s == "cross" and sc.get("clean"): place(sfx, chime([72, 76, 79, 84, 88], 0.4, 0.1), t0 + 0.1)
    if s == "scrolls":
        for k in range(13): place(sfx, pan(blip(1200 + k * 30, 700, 0.06, 0.25), -0.6 + k * 0.1), t0 + k * 0.1)
    if s == "end": place(sfx, chime([72, 79, 84], 0.35), t0 + 0.3)
    if s == "versus": place(sfx, st(thud(0.4, 90)), t0 + 0.2)

# ---------------------------------------------------------------- mix
voice = st(read_wav(f"{D}/voice.wav")[0][0])
voice = np.pad(voice, ((0, 0), (0, max(0, N - voice.shape[1]))))[:, :N]
music = music + 0.25 * convolve_st(music, make_ir(1.6, 3, hf=1.2))
sfx = sfx + 0.08 * convolve_st(sfx, make_ir(0.7, 5, hf=1.5))
env = np.abs(voice).max(0); win = ns(0.05)
spk = np.convolve((env > 0.02).astype(float), np.ones(win) / win, "same") > 0.05
duck = np.where(spk, dbg(-6), 1.0)
k = 1 - np.exp(-1 / (0.15 * SR)); g = np.empty(N); y = 1.0
for i in range(N):
    y += (duck[i] - y) * k; g[i] = y
music *= g[None]; amb *= (0.6 + 0.4 * g)[None]
def norm_rms(x, target):
    r = np.sqrt(np.mean(x ** 2)) + 1e-12; return x * (target / r)
vr = np.sqrt(np.mean(voice[:, spk] ** 2))
music = norm_rms(music, vr * dbg(-17)); sfx = norm_rms(sfx, vr * dbg(-19)); amb = norm_rms(amb, vr * dbg(-30))
mixd = voice + music + sfx + amb
fi = ns(0.3); mixd[:, :fi] *= np.linspace(0, 1, fi)[None]
fo = ns(1.0); mixd[:, -fo:] *= np.linspace(1, 0, fo)[None] ** 2
for _ in range(3):
    mixd *= dbg(-14 - integrated(mixd)); mixd, _g = limiter(mixd)
write_wav(f"{D}/mix.wav", mixd, 16)
print("mix", mixd.shape[1] / SR, "s, LUFS", round(integrated(mixd), 1), "peak", round(true_peak(mixd), 2))
