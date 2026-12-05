# Soundtrack for "Ready at Midnight" (the wise and foolish bridesmaids, modern): original playful score + effects,
# all synthesized here, laid against the voice timeline. Output: <dir>/mix.wav (48 kHz stereo, exact length) + stems.
# usage: python virgins_audio.py <out/virgins/voice dir>
import json, sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, TAU, ns, tt, rng, lp, hp, bp, fades, place, pan, st, make_ir, convolve_st, integrated, true_peak, read_wav, write_wav, dbg
from instruments import m2f, pluck, pad, timpani, cymbal, glock, vibes, musicbox, snare, brush, triangle
from sfx_gen import babble, hurrah
from samaritan_audio_lib import limiter

D = sys.argv[1]
TL = json.load(open(f"{D}/timeline.json"))
L = TL["lines"]
LA = lambda i: L[i]["a"]
LB = lambda i: L[i]["b"]
TOTAL = round(TL["total"] * 30) / 30
N = ns(TOTAL)
B = [0, 219, 478, 694, 1017, 1074, 1485, 1654, 1720, 1817, 1924, 2226, 2420, 2509, 2722, 2820, 2963, 3216, 3394, 3586, 3688,
     3747, 3906, 4074, 4132, 4397, 4617, 4950, 5117, 5332, 5553, 6009, 6433, 6673]
S = {i + 1: B[i] / 30 for i in range(len(B))}          # shot id -> start (s)
T_FLASH = S[3]; T_SHOUT = LA(33); T_DIE_T = LA(35) + 0.9; T_OPEN = LA(46) + 0.6; T_CLOSE = LB(47) - 0.7
R = rng(23)
music = np.zeros((2, N)); sfx = np.zeros((2, N)); amb = np.zeros((2, N)); behind = np.zeros((2, N))


# ---------------------------------------------------------------- effects
def widen_(y):
    d = ns(0.011)
    return np.stack([y, np.concatenate([np.zeros(d), y[:-d]])])

def whoosh(dur=0.6, lo=300, hi=3500, vel=0.6, rev=False):
    n = ns(dur); t = np.arange(n) / SR
    e = (t / dur) ** 3 if rev else np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return widen_(bp(R.standard_normal(n), lo, hi, 2) * e * vel)

def knock(vel=0.8):
    t = tt(0.25)
    y = sum(a * np.sin(TAU * f * t) * np.exp(-t / d) for f, a, d in ((95, 1, 0.06), (190, 0.6, 0.04), (420, 0.35, 0.02)))
    y += bp(R.standard_normal(len(t)), 300, 2500) * np.exp(-t / 0.008) * 0.6
    return fades(y * vel, 0.0005, 0.03)

def knocks(t0, n=3, gap=0.17, vel=0.8, p=0.0):
    for k in range(n): place(sfx, pan(knock(vel * R.uniform(0.85, 1)), p), t0 + k * gap)

def thud(vel=1.0):
    t = tt(0.9)
    y = np.sin(TAU * np.cumsum(55 * (1 + 0.9 * np.exp(-t / 0.04))) / SR) * np.exp(-t / 0.18)
    y += bp(R.standard_normal(len(t)), 150, 1800) * np.exp(-t / 0.03) * 0.5
    return fades(y * vel, 0.0005, 0.1)

def creak(dur=1.2, vel=0.3, f0=180, f1=120):
    n = ns(dur); t = np.arange(n) / SR
    rate = f0 + (f1 - f0) * t / dur
    pulses = np.zeros(n); ph = np.cumsum(rate * (1 + 0.15 * R.standard_normal(n).cumsum() / np.sqrt(np.arange(1, n + 1)))) / SR
    pulses[np.flatnonzero(np.diff(np.floor(ph)) > 0)] = 1
    y = bp(np.convolve(pulses, np.exp(-np.arange(ns(0.004)) / SR / 0.0012), "same"), 400, 3000, 2)
    return fades(y * np.sin(np.pi * t / dur) * vel, 0.01, 0.05)

def step(vel=0.35):
    n = ns(0.12); t = np.arange(n) / SR
    return bp(R.standard_normal(n), 250, 3000, 2) * np.exp(-t / 0.028) * (1 - np.exp(-t / 0.002)) * vel

def steps(t0, t1, rate=2.0, vel=0.3, p=0.0, heel=False):
    t = t0
    while t < t1:
        y = step(vel * R.uniform(0.75, 1.0))
        if heel: y = y + hp(R.standard_normal(len(y)), 2500) * np.exp(-np.arange(len(y)) / SR / 0.006) * vel * 0.7
        place(sfx, pan(y, p), t + R.uniform(-0.01, 0.01)); t += 1 / rate

def shutter(vel=0.5):
    t = tt(0.16)
    c1 = hp(R.standard_normal(len(t)), 2000) * np.exp(-t / 0.004)
    c2 = np.zeros_like(t); k = ns(0.07); c2[k:] = hp(R.standard_normal(len(t) - k), 1800) * np.exp(-(t[k:] - t[k]) / 0.006)
    return fades((c1 + 0.8 * c2) * vel, 0.0002, 0.02)

def crunch(vel=0.4, dur=0.35):
    n = ns(dur); t = np.arange(n) / SR; y = np.zeros(n)
    for _ in range(int(dur * 90)):
        i = R.integers(0, n - ns(0.01)); m = ns(R.uniform(0.002, 0.008))
        y[i:i + m] += R.standard_normal(m) * R.uniform(0.3, 1)
    return fades(bp(y, 1200, 9000) * np.exp(-t / (dur * 0.6)) * vel, 0.001, 0.03)

def munch(t0, n=4, vel=0.35):
    for k in range(n): place(sfx, crunch(vel * R.uniform(0.7, 1), 0.22), t0 + k * 0.32)

def bag_rustle(vel=0.25, dur=0.6):
    n = ns(dur); t = np.arange(n) / SR
    y = hp(R.standard_normal(n), 2500) * (0.4 + 0.6 * np.abs(np.sin(TAU * 7 * t + R.uniform(0, 6)))) * np.sin(np.pi * t / dur)
    return widen_(y * vel)

def click(vel=0.4, f=2400):
    t = tt(0.05)
    y = np.sin(TAU * f * t) * np.exp(-t / 0.004) + hp(R.standard_normal(len(t)), 3000) * np.exp(-t / 0.002) * 0.5
    return fades(y * vel, 0.0002, 0.01)

def hum_on(vel=0.18, dur=1.2):
    t = tt(dur); e = np.minimum(1, t / 0.08) * np.exp(-t / 0.6)
    return (np.sin(TAU * 120 * t) * 0.6 + np.sin(TAU * 240 * t) * 0.3 + np.sin(TAU * 1800 * (1 + 0.2 * t) * t) * 0.15) * e * vel

def fizzle(dur=1.4, vel=0.3):
    """the lantern dying: buzz that stutters and falls"""
    n = ns(dur); t = np.arange(n) / SR
    f = 160 * (1 - 0.5 * t / dur)
    y = np.sign(np.sin(TAU * np.cumsum(f) / SR)) * 0.4 + hp(R.standard_normal(n), 3000) * 0.3
    gate = (np.sin(TAU * (6 + 14 * t / dur) * t) > -0.2 + 0.9 * t / dur).astype(float)
    y = lp(y, 2500) * gate * (1 - t / dur) ** 1.5
    return fades(y * vel, 0.002, 0.05)

def boop_down(vel=0.3):
    t = tt(0.6); f = 700 * np.exp(-t * 2.4)
    return fades(np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.25) * vel, 0.002, 0.05)

def scanner_beep(vel=0.3):
    t = tt(0.14)
    return fades(np.sin(TAU * 1975 * t) * (t < 0.12) * vel, 0.003, 0.01)

def buzzer(vel=0.35, dur=0.55):
    t = tt(dur)
    y = np.sign(np.sin(TAU * 110 * t)) * 0.5 + np.sign(np.sin(TAU * 116 * t)) * 0.5
    return fades(lp(y, 1800) * vel, 0.005, 0.03)

def chime(n, t0, vel=0.35):
    """the clock striking: n bell strokes"""
    for k in range(n):
        tb = tt(3.0)
        f = m2f(64)
        y = sum(a * np.sin(TAU * f * m * tb) * np.exp(-tb / d) for m, a, d in ((0.5, 0.5, 2.2), (1, 1, 1.5), (1.19, 0.5, 1.0), (1.5, 0.35, 0.8), (2.0, 0.3, 0.6), (2.74, 0.15, 0.3)))
        place(sfx, fades(y * vel, 0.001, 0.2), t0 + k * 0.9)

def snore(t0, t1, period=2.6, vel=0.2, p=0.0, f0=70):
    t = t0
    while t < t1 - 1.2:
        d = 1.1; n = ns(d); tb = np.arange(n) / SR
        e = np.sin(np.pi * tb / d) ** 2
        y = lp(np.sign(np.sin(TAU * f0 * tb * (1 + 0.1 * tb))) * (0.6 + 0.4 * R.standard_normal(n) * 0.3), 900) * e
        y += bp(R.standard_normal(n), 400, 2000) * e * 0.25
        place(sfx, pan(fades(y * vel, 0.02, 0.05), p), t)
        # little whistle on the way out
        n2 = ns(0.7); tb2 = np.arange(n2) / SR
        place(sfx, pan(np.sin(TAU * (1300 - 500 * tb2) * tb2) * np.sin(np.pi * tb2 / 0.7) * vel * 0.12, p), t + 1.25)
        t += period * R.uniform(0.9, 1.1)

def crickets(t0, t1, vel=0.05):
    n = ns(t1 - t0); t = np.arange(n) / SR
    out = np.zeros((2, n))
    for ch, f, rate, ph in ((0, 4300, 1.7, 0.0), (1, 4700, 2.1, 1.3), (0, 5100, 1.3, 2.2), (1, 3900, 1.9, 0.6)):
        burst = (np.sin(TAU * rate * t + ph) > 0.4) * (np.sin(TAU * 30 * t) > 0)
        out[ch] += np.sin(TAU * f * t) * burst
    e = np.minimum(1, np.minimum(t / 1.5, (t1 - t0 - t) / 1.5))
    place(amb, lp(out, 6000) * e[None] * vel, t0)

def city(t0, t1, vel=0.05):
    n = ns(t1 - t0); t = np.arange(n) / SR
    mod = 0.7 + 0.3 * np.sin(TAU * 0.07 * t + 2)
    y = np.stack([lp(R.standard_normal(n), 500), lp(R.standard_normal(n), 520)]) * mod[None]
    e = np.minimum(1, np.minimum(t / 1.0, (t1 - t0 - t) / 1.0))
    place(amb, y * e[None] * vel, t0)

def birds(t0, t1, vel=0.1):
    t = t0
    while t < t1 - 0.5:
        for k in range(R.integers(2, 5)):
            d = R.uniform(0.06, 0.12); tb = tt(d); f = R.uniform(2800, 4200)
            y = np.sin(TAU * np.cumsum(f * (1 + 0.4 * np.sin(np.pi * tb / d))) / SR) * np.sin(np.pi * tb / d)
            place(amb, pan(y * vel, R.uniform(-0.7, 0.7)), t + k * 0.13)
        t += R.uniform(1.5, 3.5)

def crowd(t0, dur=2.5, vel=0.4, kids=False):
    for k in range(10):
        place(sfx, pan(hurrah(R, R.uniform(110, 240), R.uniform(0.9, 1.15)) * vel * R.uniform(0.5, 1), R.uniform(-0.8, 0.8)), t0 + R.uniform(0, dur * 0.5))
    for k in range(6):
        place(sfx, pan(babble(dur, R, R.uniform(110, 230), R.uniform(0.9, 1.15)) * vel * 0.35, R.uniform(-0.8, 0.8)), t0)
    claps(t0 + 0.3, t0 + dur, vel * 0.5)

def claps(t0, t1, vel=0.3):
    for _ in range(int((t1 - t0) * 40)):
        tc = R.uniform(t0, t1); n = ns(0.03); tb = np.arange(n) / SR
        place(sfx, pan(bp(R.standard_normal(n), 900, 5000) * np.exp(-tb / 0.006) * vel * R.uniform(0.3, 1), R.uniform(-0.9, 0.9)), tc)

def pop(vel=0.35):
    t = tt(0.12); f = 500 * (1 + 2 * np.exp(-t / 0.01))
    return fades(np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.03) * vel, 0.0005, 0.02)

def ding(vel=0.4):
    return glock(m2f(88), vel, R, 1.8) + glock(m2f(95), vel * 0.6, R, 1.8)


# ---------------------------------------------------------------- score
def chord(buf, notes, t0, dur, vel=0.3, att=0.8, rel=1.2, warm=1000):
    place(buf, pad([m2f(n) for n in notes], dur, vel, R, att=att, rel=rel, warm=warm), t0)

def low_drone(t0, t1, note=33, vel=0.3):
    place(music, pad([m2f(note), m2f(note + 7)], t1 - t0, vel, R, att=1.5, rel=1.5, warm=380, detune=4), t0)

def bouncy(t0, t1, prog, bpm=112, vel=0.45, mel=None, kit=True, buf=None, bright=0.55):
    """comedic pizzicato groove: bass on 1 and 3, chord stabs on 2 and 4, a shaker, optional melody of (midi, beats)"""
    buf = music if buf is None else buf
    beat = 60 / bpm; t = t0; i = 0
    while t < t1 - 0.05:
        root, third, fifth = prog[(i // 4) % len(prog)]
        b = i % 4
        if b in (0, 2):
            place(buf, pan(pluck(m2f(root - 12 + (7 if b == 2 else 0)), vel, R, 0.5, 0.35), -0.1), t)
        else:
            for k, nt in enumerate((root, third, fifth)):
                place(buf, pan(pluck(m2f(nt + 12), vel * 0.42, R, 0.35, bright), 0.25 * (k - 1)), t + 0.008 * k)
        if kit:
            place(buf, pan(brush(vel * 0.35, R, 0.12), 0.35), t + beat / 2)
            if b in (1, 3): place(buf, pan(snare(vel * 0.25, R, 0.18, 1.3, 0.6), 0.1), t)
        t += beat; i += 1
    if mel:
        t = t0
        while t < t1 - 0.1:
            for nt, bb in mel:
                if t >= t1 - 0.1: break
                if nt is not None:
                    place(buf, pan(glock(m2f(nt), vel * 0.5, R, 1.0), 0.2), t)
                t += bb * beat

def lullaby(t0, t1, notes, beat=0.8, vel=0.35):
    t = t0
    while t < t1 - 0.2:
        for nt in notes:
            if t >= t1 - 0.2: break
            if nt is not None: place(music, pan(musicbox(m2f(nt), vel, R, 2.0), R.uniform(-0.3, 0.3)), t)
            t += beat

def tense(t0, t1, bpm=150, vel=0.4, root=45):
    """running: staccato ostinato in A minor, toms"""
    beat = 60 / bpm / 2; t = t0; i = 0
    pat = [0, 0, 12, 0, 3, 0, 12, 7]
    while t < t1 - 0.05:
        place(music, pan(pluck(m2f(root + pat[i % 8]), vel * (1.0 if i % 2 == 0 else 0.7), R, 0.25, 0.6), -0.2 + 0.4 * (i % 2)), t)
        if i % 4 == 0: place(music, timpani(m2f(root - 12), vel * 0.6, R, 0.6), t)
        if i % 4 == 2: place(music, snare(vel * 0.35, R, 0.2), t)
        t += beat; i += 1

def tender(t0, mel, beat, vel=0.32, p=0.15):
    t = t0
    for nt, bb in mel:
        if nt is not None:
            y = vibes(m2f(nt), vel, R, max(1.2, bb * beat * 1.4))
            place(music, pan(y, p), t)
        t += bb * beat

C, F, G, Am, Dm, Em = (48, 52, 55), (53, 57, 60), (55, 59, 62), (57, 60, 64), (50, 53, 57), (52, 55, 59)
THEME = [(72, 1), (76, 0.5), (79, 0.5), (81, 1), (79, 1), (76, 1), (77, 0.5), (76, 0.5), (74, 2),
         (71, 1), (74, 0.5), (77, 0.5), (79, 1), (77, 1), (76, 1), (74, 1), (72, 2)]

# 1. cold open at the closed door (0 - 7.3): party muffled behind it, knocking, the sting
bouncy(0.0, S[2] + 1.0, [C, Am, F, G], 120, 0.55, THEME, True, behind)
claps(0.5, 7.0, 0.15)
knocks(0.05, 3, 0.16, 0.9); knocks(0.9, 4, 0.14, 0.95); knocks(LA(1) + 0.1, 3, 0.15, 0.8, 0.2)
low_drone(0.0, S[2] + 2.0, 33, 0.22)
place(music, timpani(m2f(33), 0.9, R), LB(2) - 0.1); place(sfx, cymbal(0.18, R, 2.5, 0.6), LB(2) - 0.1)
city(0.0, T_FLASH, 0.04); crickets(0.0, T_FLASH, 0.035)
# 2. "How do you miss a wedding...": a question, a ticking clock
chord(music, [45, 52, 57, 60], S[2] + 0.4, T_FLASH - S[2] - 0.8, 0.2, att=1.5, rel=0.6)
for k in range(int((T_FLASH - S[2]) / 0.5)): place(sfx, click(0.12 if k % 2 else 0.16, 3200 if k % 2 else 2600), S[2] + 0.2 + k * 0.5)
place(sfx, whoosh(1.3, 400, 7000, 0.4, rev=True), T_FLASH - 1.3); place(sfx, cymbal(0.25, R, 2.0, 0.9), T_FLASH)

# 3. morning: meet Prudence (C major, bouncy) through the friends (15.9 - 74.2)
place(music, glock(m2f(84), 0.6, R), T_FLASH); place(music, glock(m2f(91), 0.4, R), T_FLASH + 0.12)
bouncy(T_FLASH, S[5] - 0.2, [C, F, C, G], 108, 0.42, THEME)
place(sfx, ding(0.35), LA(5) + 1.6)                                   # "Even bigger teeth." -> ding on the smile
place(sfx, bag_rustle(0.25, 0.7), LA(7) + 3.2)                        # the first aid kit
place(sfx, pop(0.4), LA(8) + 1.0)                                     # umbrella at the pool party
place(sfx, whoosh(0.35, 800, 6000, 0.3), LA(8) + 0.9)
place(music, glock(m2f(79), 0.5, R), S[5] - 0.25); place(music, glock(m2f(84), 0.5, R), S[5] - 0.1)
# the invitation: icons pop one by one
chord(music, [53, 57, 60, 64], S[5], S[6] - S[5] + 0.6, 0.22, att=0.3, rel=1.0, warm=1500)
for k, ti in enumerate((LA(11) + 1.2, LA(11) + 4.3, LA(12) + 0.8)):
    place(sfx, pop(0.35), ti); place(music, glock(m2f(76 + 3 * k), 0.45, R), ti)
place(music, triangle(0.3, R), LA(12) + 2.2)
bouncy(S[6] - 0.3, S[7] - 0.1, [F, C, Dm, G], 108, 0.38, None)
place(sfx, click(0.45, 1900), LA(13) + 0.75); place(sfx, hum_on(0.2), LA(13) + 0.8)   # lantern on
place(sfx, bag_rustle(0.22, 0.5), LA(13) + 2.2)
bouncy(S[7] - 0.1, S[11] + 0.4, [C, Am, F, G], 112, 0.42, THEME)
place(sfx, shutter(0.5), LA(15) + 1.4); place(sfx, shutter(0.45), LA(15) + 2.0)      # Tiffany: selfies
place(sfx, bag_rustle(0.25, 0.5), LA(16) + 0.9); munch(LA(16) + 1.6, 4, 0.35)       # Brenda: snacks
place(sfx, boop_down(0.25), LB(18) + 0.05)                                            # "...not a camping trip."
birds(T_FLASH, S[11], 0.07); city(T_FLASH, S[11] + 1, 0.035)

# 4. evening: the walk and the waiting (74.2 - 107.2), golden then night, lighter and slower
chord(music, [48, 55, 60, 64], S[11], 6.0, 0.2, att=1.5, rel=1.2, warm=1400)
chord(music, [53, 57, 60, 65], S[11] + 5.8, S[12] - S[11] - 5.4, 0.2, att=1.5, rel=1.2, warm=1400)
tender(S[11] + 0.6, [(72, 1), (74, 1), (76, 2), (79, 1), (76, 1), (74, 2), (72, 3)], 0.6, 0.25)
steps(S[11], S[12] - 0.3, 3.6, 0.2, 0.0, heel=True)
chime(8, LA(22) - 0.1, 0.18)                                                         # eight o'clock (shortened)
bouncy(S[13] - 0.1, S[17] - 0.6, [C, Em, F, G], 96, 0.32, None)
place(sfx, shutter(0.45), LA(23) + 0.4); place(sfx, shutter(0.45), LA(23) + 2.6); place(sfx, shutter(0.4), LA(24) + 0.6)
place(sfx, bag_rustle(0.2, 0.6), LA(25) + 1.2); munch(LA(25) + 2.0, 3, 0.3)
place(sfx, click(0.35, 1700), LA(26) + 0.8)                                         # Pru switches hers off
chime(9, LA(27) - 0.2, 0.15)
munch(LA(29) + 1.2, 3, 0.3)
crickets(S[11] + 4, S[20] - 0.2, 0.05); city(S[11], S[20], 0.03)
# 5. ten, eleven: the street goes quiet, everyone falls asleep (107.2 - 119.5)
chord(music, [45, 52, 57, 60], S[18] - 0.3, S[20] - S[18] + 0.2, 0.18, att=2.0, rel=0.4, warm=800)
lullaby(S[18] + 0.2, T_SHOUT - 0.4, [76, 72, 69, 72, 74, 71, 67, None, 72, 69, 65, 69, 71, 67, 64, None], 0.75, 0.3)
chime(3, LA(31) - 0.1, 0.12); chime(3, LA(31) + 1.5, 0.1)
for k in range(8): place(sfx, click(0.07 if k % 2 else 0.09, 3000 if k % 2 else 2500), S[18] + 1.0 + k * 0.6)
snore(LA(32) + 1.6, T_SHOUT - 0.1, 2.7, 0.18, -0.4, 85)
snore(LA(32) + 2.4, T_SHOUT - 0.1, 3.1, 0.15, 0.4, 62)

# 6. "He's coming!" midnight panic, the store (119.5 - 153.9)
place(sfx, cymbal(0.45, R, 2.5), T_SHOUT); place(music, timpani(m2f(33), 1.0, R), T_SHOUT)
crowd(T_SHOUT - 0.1, 3.0, 0.35)
tense(T_SHOUT + 0.2, S[22] + 0.2, 140, 0.33, 45)
place(sfx, fizzle(1.6, 0.35), T_DIE_T); place(sfx, boop_down(0.25), T_DIE_T + 1.5)
place(sfx, fizzle(1.0, 0.3), LA(36) + 0.2)
chord(music, [45, 48, 52, 57], S[22], S[23] - S[22] + 0.3, 0.22, att=0.5, rel=0.6, warm=900)   # Pru's choice: serious
tense(LB(37) + 0.1, S[26] - 0.3, 168, 0.3, 45)
steps(LA(38) - 0.4, S[25] + 0.6, 6.5, 0.32, 0.0, heel=True)
place(sfx, scanner_beep(0.2), S[25] + 0.3); place(sfx, scanner_beep(0.2), S[25] + 1.1)   # store door chime
place(sfx, glock(m2f(88), 0.25, R) + glock(m2f(84), 0.25, R), S[24] + 0.1)
place(sfx, crunch(0.3, 0.4), LA(41) + 0.3)
place(sfx, scanner_beep(0.3), LA(43) + 0.1); place(sfx, scanner_beep(0.3), LA(43) + 0.5)
place(sfx, click(0.35, 1500), LA(44) + 0.3)                                           # card tap
place(sfx, buzzer(0.35, 0.6), LA(44) + 0.9)                                           # declined
place(sfx, boop_down(0.3), LB(45) + 0.05)
# 7. the groom arrives; Prudence goes in; the doors close (153.9 - 165)
chord(music, [48, 55, 60, 64, 67], S[27] - 0.2, 6.0, 0.3, att=1.0, rel=1.2, warm=1700)
chord(music, [53, 57, 60, 65, 69], S[27] + 5.6, T_CLOSE - S[27] - 5.4, 0.3, att=1.0, rel=0.8, warm=1700)
tender(S[27] + 0.4, [(79, 1), (76, 1), (79, 1), (84, 3), (83, 1), (81, 1), (79, 2), (76, 2), (77, 1), (79, 3)], 0.55, 0.3)
crowd(LA(46) + 0.6, 3.2, 0.25)
place(sfx, creak(1.4, 0.18, 160, 110), T_OPEN)
steps(T_OPEN + 0.5, T_CLOSE - 0.8, 2.2, 0.16, 0.0, heel=True)
place(sfx, creak(0.8, 0.16, 120, 170), T_CLOSE - 0.7); place(sfx, thud(1.0), T_CLOSE)
place(music, timpani(m2f(36), 0.8, R), T_CLOSE)
# the party inside (165 - 170.6): full, bright
bouncy(S[28] - 0.1, S[29] + 0.2, [C, Am, F, G], 124, 0.55, THEME)
claps(S[28], S[29], 0.2); place(sfx, pop(0.4), S[28] + 1.0)
# outside again: the party muffled, two girls running back (170.6 - 177.7)
bouncy(S[29], S[31] + 0.8, [C, Am, F, G], 124, 0.55, THEME, True, behind)
steps(S[29] + 0.2, LB(49) + 0.3, 6.0, 0.3, 0.0, heel=True)
place(music, timpani(m2f(33), 0.7, R), LA(50) - 0.1); chord(music, [45, 48, 52], LA(50) - 0.1, S[30] - LA(50) + 0.3, 0.18, att=0.3)
knocks(LA(51) - 0.1, 3, 0.16, 0.9); knocks(LA(51) + 0.75, 4, 0.14, 0.95); knocks(LA(52) + 0.1, 3, 0.15, 0.8, 0.2)
low_drone(S[30], S[31] + 1.0, 33, 0.22)
place(music, timpani(m2f(33), 0.9, R), LB(53) - 0.1); place(sfx, cymbal(0.18, R, 2.5, 0.6), LB(53) - 0.1)
crickets(S[26], S[31] + 1, 0.04); city(S[26], S[31] + 1, 0.03)
# 8. the lesson (185.1 - 214.4): tender, warm, F - C - Dm - Bb
prog = [([41, 53, 57, 60], 5.0), ([48, 52, 55, 60], 5.0), ([50, 53, 57, 62], 5.0), ([46, 50, 53, 58], 5.0),
        ([41, 53, 57, 60], 5.0), ([43, 50, 55, 59], 4.6)]
t = S[31] + 0.3
for nts, d in prog:
    chord(music, nts, t, d, 0.24, att=1.5, rel=1.4, warm=1200); t += d
tender(S[31] + 1.0, [(72, 2), (69, 1), (72, 1), (74, 2), (77, 2), (76, 1), (74, 1), (72, 2), (None, 2),
                    (69, 2), (70, 1), (72, 1), (74, 2), (72, 2), (70, 1), (69, 1), (67, 4)], 0.85, 0.28)
chord(music, [48, 55, 60, 64], S[32] - 0.2, 6.0, 0.24, att=1.5, rel=1.4, warm=1300)
chord(music, [53, 57, 60, 65], S[32] + 5.6, 5.0, 0.24, att=1.5, rel=1.4, warm=1300)
chord(music, [43, 50, 55, 59, 62], S[32] + 10.4, S[33] - S[32] - 10.0, 0.24, att=1.5, rel=1.0, warm=1300)
tender(S[32] + 0.8, [(76, 2), (79, 1), (77, 1), (76, 2), (74, 2), (72, 1), (74, 1), (76, 2), (79, 4)], 0.9, 0.26)
crickets(S[31], TOTAL, 0.03)
# 9. "So... is your lantern full?" "Mine is!" - the theme returns and buttons out
bouncy(S[33] - 0.1, LA(61) - 0.15, [C, F, G, G], 112, 0.4, THEME)
place(music, glock(m2f(84), 0.6, R), LB(61) + 0.05); place(music, glock(m2f(91), 0.5, R), LB(61) + 0.17)
place(sfx, ding(0.4), LB(61) + 0.05)
for nt in (36, 48, 52, 55, 60): place(music, pluck(m2f(nt), 0.5, R, 1.8, 0.5), LB(61) + 0.3)
chord(music, [48, 55, 60, 64, 67, 72], LB(61) + 0.3, TOTAL - LB(61) - 0.6, 0.3, att=0.05, rel=0.6, warm=1600)

# ---------------------------------------------------------------- mix
voice = st(read_wav(f"{D}/voice.wav")[0][0])
voice = np.pad(voice, ((0, 0), (0, max(0, N - voice.shape[1]))))[:, :N]
# the party heard through the closed door: muffled, roomy
behind = lp(behind, 650, 4); behind = behind + 0.4 * convolve_st(behind, make_ir(1.4, 9, hf=0.6))
music = music + 0.3 * convolve_st(music, make_ir(1.8, 3, hf=1.4))
sfx = sfx + 0.1 * convolve_st(sfx, make_ir(0.9, 5, hf=1.6))
env = np.abs(voice).max(0)
win = ns(0.05)
spk = np.convolve((env > 0.02).astype(float), np.ones(win) / win, "same") > 0.05
duck = np.where(spk, dbg(-8), 1.0)
k = 1 - np.exp(-1 / (0.12 * SR)); g = np.empty(N); y = 1.0
for i in range(N):
    y += (duck[i] - y) * k; g[i] = y
music *= g[None]; behind *= (0.5 + 0.5 * g)[None]; amb *= (0.6 + 0.4 * g)[None]
def norm_rms(x, target):
    r = np.sqrt(np.mean(x ** 2)) + 1e-12
    return x * (target / r)
vr = np.sqrt(np.mean(voice[:, spk] ** 2))
music = norm_rms(music, vr * dbg(-15)); sfx = norm_rms(sfx, vr * dbg(-16)); amb = norm_rms(amb, vr * dbg(-28))
behind = norm_rms(behind, vr * dbg(-20))
mixd = voice + music + sfx + amb + behind
fi = ns(0.4); mixd[:, :fi] *= np.linspace(0, 1, fi)[None]
fo = ns(1.2); mixd[:, -fo:] *= np.linspace(1, 0, fo)[None] ** 2
for _ in range(3):
    mixd *= dbg(-14 - integrated(mixd))
    mixd, _g = limiter(mixd)
write_wav(f"{D}/mix.wav", mixd, 16)
for name, x in (("music", music), ("sfx", sfx), ("amb", amb), ("behind", behind)):
    write_wav(f"{D}/stem_{name}.wav", x / max(1e-9, np.abs(x).max()) * 0.9, 16)
print("mix", mixd.shape[1] / SR, "s, LUFS", round(integrated(mixd), 1), "peak", round(true_peak(mixd), 2))
