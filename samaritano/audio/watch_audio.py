# Soundtrack for "Watch the Wall": comic slap-game score, then sirens, shell whistles, explosions and war drums, the
# muffled bunker, a hopeful choir for Psalm 91 and the dawn. All synthesized here, laid against the voice timeline.
# usage: python watch_audio.py <out/watch/voice dir> <shots.json>
import json, sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, TAU, ns, tt, rng, lp, hp, bp, fades, place, pan, st, make_ir, convolve_st, integrated, true_peak, read_wav, write_wav, dbg
from instruments import m2f, pluck, pad, timpani, cymbal, glock, vibes, musicbox, snare, brush, triangle, brass
from sfx_gen import babble, hurrah
from samaritan_audio_lib import limiter

D = sys.argv[1]
TL = json.load(open(f"{D}/timeline.json"))
L = TL["lines"]
LA = lambda i: L[i]["a"]
LB = lambda i: L[i]["b"]
TOTAL = round(TL["total"] * 30) / 30
N = ns(TOTAL)
S = {i: a / 30 for i, a, b in json.load(open(sys.argv[2]))}
R = rng(41)
music = np.zeros((2, N)); sfx = np.zeros((2, N)); amb = np.zeros((2, N)); behind = np.zeros((2, N))
T_SLAP1 = LB(1) + 0.75; T_SLAP2 = LB(15) + 0.9; T_SLAP3 = LB(20) + 0.25; T_SLAP4 = LB(34) + 1.0; T_SLAP5 = LB(76) + 0.6
T_HELM_OFF = LA(30) - 0.2; T_FAR = LA(35) - 0.9; T_INCOMING = LA(37) + 0.1; T_HIT = LB(37) + 0.45; T_FALL = LA(45) - 0.7
T_FOUND = LA(52) + 1.6; T_OPEN = LA(54) - 1.1; T_QUIET = LA(62) + 0.8
CAMP = [(1.4, 1.2), (2.3, 1.3), (3.1, 1.1), (4.0, 1.4), (5.2, 1.2), (6.4, 1.0), (7.5, 1.3), (8.6, 1.5), (10.0, 1.1), (11.2, 1.2), (12.6, 1.4), (14.0, 1.2),
        (15.6, 1.0), (17.0, 1.3), (18.2, 1.5), (19.5, 1.1), (21.0, 1.2), (22.4, 1.4), (23.7, 1.0), (25.0, 1.3), (26.5, 1.2), (28.0, 1.4), (29.4, 1.1),
        (30.6, 1.3), (32.0, 1.2), (33.3, 1.1), (34.5, 1.5), (36.0, 1.2), (37.3, 1.3), (38.6, 1.1), (39.8, 1.4)]
BOOMS = [(T_HIT, 1.4)] + [(T_HIT + d, s) for d, s in CAMP]
THUDS = [LA(47) - 1.2, LA(47) + 2.2, LA(48) + 0.2, LB(49) + 0.6, LA(50) + 0.2, LA(50) + 1.15, LA(50) + 2.1, LB(50) + 0.6, LA(51) + 1.0,
         LA(52) - 0.2, LA(53) - 0.8, LA(54) - 0.6, LB(55) + 0.2, LA(57) + 0.1, LA(59) - 0.6, LA(59) + 2.5]
FADE_FLASH = [LA(60) - 0.1, LA(60) + 1.3, LB(60) + 0.4, LA(61) + 0.3, LB(61) + 0.6]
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


# ---------------------------------------------------------------- war + gag effects
def slap(vel=0.9):
    t = tt(0.3)
    crack = hp(R.standard_normal(len(t)), 1500) * np.exp(-t / 0.012)
    smack = bp(R.standard_normal(len(t)), 500, 3500, 2) * np.exp(-t / 0.035)
    body = np.sin(TAU * 180 * t) * np.exp(-t / 0.04)
    return fades((crack * 0.9 + smack * 0.8 + body * 0.5) * vel, 0.0003, 0.05)

def gag_slap(ts, vel=0.9, boing=True):
    place(sfx, whoosh(0.22, 900, 7000, 0.35), ts - 0.2)
    place(sfx, slap(vel), ts)
    if boing:
        t = tt(1.0); f = 330 * (1 + 0.25 * np.sin(TAU * 11 * t) * np.exp(-t * 2.5)) * (1 + 0.3 * np.exp(-t * 6))
        place(sfx, fades(np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * 2.8) * 0.35, 0.002, 0.1), ts + 0.12)

def scratch(vel=0.5):
    t = tt(0.45); f = 900 * (1 - 0.7 * t / 0.45) * (1 + 0.5 * np.sin(TAU * 18 * t))
    y = bp(R.standard_normal(len(t)), 300, 4000) * 0.6 + np.sign(np.sin(TAU * np.cumsum(f) / SR)) * 0.25
    return widen_(fades(lp(y, 5000) * vel, 0.003, 0.05))

def siren(t0, t1, vel=0.14):
    n = ns(t1 - t0); t = np.arange(n) / SR
    f = 620 + 430 * (0.5 - 0.5 * np.cos(TAU * t / 3.4))
    ph = np.cumsum(f) / SR * TAU
    y = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)
    e = np.minimum(1, t / 1.5) * np.minimum(1, (t1 - t0 - t) / 2.0)
    y = lp(y, 2400) * e * vel
    place(amb, st(y) + 0.3 * convolve_st(st(y), make_ir(2.5, 13, hf=0.8)), t0)

def whistle_in(t_land, dur=1.3, vel=0.22):
    t = tt(dur); f = 1700 - 1000 * (t / dur) ** 1.4
    y = np.sin(TAU * np.cumsum(f) / SR) * (0.2 + 0.8 * (t / dur) ** 2)
    place(sfx, pan(fades(y * vel, 0.05, 0.02), R.uniform(-0.4, 0.4)), t_land - dur)

def explosion(vel=1.0):
    t = tt(3.2)
    boom = np.sin(TAU * np.cumsum(48 * (1 + 1.8 * np.exp(-t / 0.06))) / SR) * np.exp(-t / 0.5)
    crack = bp(R.standard_normal(len(t)), 600, 7000, 2) * np.exp(-t / 0.03)
    rumble = lp(R.standard_normal(len(t)), 220, 2) * np.exp(-t / 0.9) * 2.2
    debris = bp(R.standard_normal(len(t)), 1500, 6000) * np.exp(-((t - 0.5) / 0.4) ** 2) * 0.25
    return widen_(fades((boom * 1.1 + crack * 0.9 + rumble + debris) * vel, 0.0005, 0.3))

def gunfire(t0, t1, vel=0.08, p=0.0, rate=11):
    t = t0
    while t < t1:
        burst = R.uniform(0.4, 1.2)
        k = t
        while k < min(t1, t + burst):
            n = ns(0.06); tb = np.arange(n) / SR
            y = bp(R.standard_normal(n), 400, 2500) * np.exp(-tb / 0.012) + np.sin(TAU * 140 * tb) * np.exp(-tb / 0.02) * 0.5
            place(sfx, pan(y * vel * R.uniform(0.6, 1), p), k); k += 1 / rate
        t += burst + R.uniform(0.6, 2.0)

def rumble_bed(t0, t1, vel=0.12):
    n = ns(t1 - t0); t = np.arange(n) / SR
    y = lp(R.standard_normal(n), 110, 2) * 3 + 0.4 * np.sin(TAU * 43 * t) * (0.7 + 0.3 * np.sin(TAU * 0.6 * t))
    y += bp(R.standard_normal(n), 300, 900) * 0.15 * (0.5 + 0.5 * np.sin(TAU * 7 * t))
    e = np.minimum(1, t / 1.5) * np.minimum(1, (t1 - t0 - t) / 1.5)
    place(amb, st(y * e * vel), t0)

def static(dur=0.5, vel=0.18):
    n = ns(dur); t = np.arange(n) / SR
    y = bp(R.standard_normal(n), 900, 4500) * (0.5 + 0.5 * (R.uniform(size=n) > 0.97))
    return fades(y * vel, 0.01, 0.05)

def radio(i):
    place(sfx, static(0.35, 0.16), LA(i) - 0.35); place(sfx, scanner(0.1), LA(i) - 0.4)
    place(sfx, static(0.4, 0.14), LB(i) + 0.02)
    place(amb, st(static(LB(i) - LA(i), 0.03)), LA(i))

def scanner(vel=0.2):
    t = tt(0.12); return fades(np.sin(TAU * 1400 * t) * vel, 0.003, 0.01)

def heartbeat(t0, t1, bpm=70, vel=0.5):
    t = t0
    while t < t1:
        for dt, v in ((0, 1), (0.26, 0.7)):
            tb = tt(0.3); f = 52 * (1 + 0.8 * np.exp(-tb / 0.03))
            place(sfx, fades(np.sin(TAU * np.cumsum(f) / SR) * np.exp(-tb / 0.09) * vel * v, 0.001, 0.05), t + dt)
        t += 60 / bpm

def cloth(vel=0.5):
    n = ns(0.35); t = np.arange(n) / SR
    y = bp(R.standard_normal(n), 1200, 7000, 2) * np.exp(-t / 0.08) * (1 - np.exp(-t / 0.01))
    return widen_(y * vel)

def page_flip(vel=0.25):
    n = ns(0.4); t = np.arange(n) / SR
    return widen_(hp(R.standard_normal(n), 2000) * np.sin(np.pi * t / 0.4) ** 2 * vel)

def sad_trombone(t0, vel=0.45):
    for k, (nt, d) in enumerate(((58, 0.42), (57, 0.42), (56, 0.42), (55, 1.2))):
        place(music, brass(m2f(nt - 12), d, vel, R, "tuba", fall=(-1.0 if k == 3 else 0)), t0 + k * 0.45)

def wind(t0, t1, vel=0.08):
    n = ns(t1 - t0); t = np.arange(n) / SR
    mod = 0.6 + 0.4 * np.sin(TAU * 0.11 * t + 1) * np.sin(TAU * 0.037 * t)
    y = np.stack([bp(R.standard_normal(n), 180, 1400, 1), bp(R.standard_normal(n), 200, 1500, 1)]) * mod[None]
    y *= np.minimum(1, np.minimum(t / 1.0, (t1 - t0 - t) / 1.0))[None]
    place(amb, y * vel, t0)

def march(t0, t1, prog, bpm=104, vel=0.4, mel=None):
    """light comic military march: snare ruffs, pizz bass on 1 and 3, off-beat stabs, glock tune"""
    beat = 60 / bpm; t = t0; i = 0
    while t < t1 - 0.05:
        root, third, fifth = prog[(i // 4) % len(prog)]
        b = i % 4
        if b in (0, 2): place(music, pan(pluck(m2f(root - 12 + (7 if b == 2 else 0)), vel, R, 0.5, 0.35), -0.1), t)
        else:
            for k, nt in enumerate((root, third, fifth)): place(music, pan(pluck(m2f(nt + 12), vel * 0.38, R, 0.3, 0.6), 0.25 * (k - 1)), t + 0.006 * k)
        place(music, pan(snare(vel * (0.35 if b == 0 else 0.2), R, 0.2), 0.15), t)
        if b == 3: place(music, pan(snare(vel * 0.15, R, 0.15), 0.15), t + beat * 0.5); place(music, pan(snare(vel * 0.12, R, 0.15), 0.15), t + beat * 0.75)
        t += beat; i += 1
    if mel:
        t = t0
        while t < t1 - 0.1:
            for nt, bb in mel:
                if t >= t1 - 0.1: break
                if nt is not None: place(music, pan(glock(m2f(nt), vel * 0.45, R, 0.9), 0.2), t)
                t += bb * beat

def war_drums(t0, t1, bpm=138, vel=0.45, root=38):
    beat = 60 / bpm / 2; t = t0; i = 0
    pat = [1, 0, 0.6, 0, 1, 0.5, 0.6, 0.4]
    osti = [0, 0, 12, 0, 3, 0, 7, 5]
    while t < t1 - 0.05:
        v = pat[i % 8]
        if v: place(music, timpani(m2f(root - 12), vel * 0.7 * v, R, 0.7), t)
        if i % 4 == 2: place(music, snare(vel * 0.4, R, 0.25), t)
        place(music, pan(pluck(m2f(root + 12 + osti[i % 8]), vel * 0.45, R, 0.22, 0.65), -0.25 + 0.5 * (i % 2)), t)
        if i % 16 == 0: place(music, brass(m2f(root), beat * 6, vel * 0.5, R, "horn"), t)
        t += beat; i += 1

def choir(notes, t0, dur, vel=0.25, att=2.0, rel=2.0):
    """soft 'aah' choir: a bright pad with slow vibrato and a vowel band"""
    y = pad([m2f(n) for n in notes], dur, vel, R, att=att, rel=rel, warm=2200, detune=9)
    y = y + 0.6 * bp(y, 600, 1400, 1)
    place(music, y, t0)

MARCH = [(77, 1), (77, 0.5), (79, 0.5), (81, 1), (77, 1), (84, 1.5), (82, 0.5), (81, 1), (79, 2),
         (76, 1), (76, 0.5), (77, 0.5), (79, 1), (76, 1), (81, 1.5), (79, 0.5), (77, 1), (77, 2)]
Fm, Bb, C7, Dm2 = (53, 57, 60), (58, 62, 65), (48, 52, 58), (50, 53, 57)
HOPE = [(74, 2), (78, 1), (81, 1), (79, 2), (78, 1), (76, 1), (74, 2), (71, 2), (73, 1), (74, 1), (76, 4)]

# 1. cold open (0 - 11.3): comic groove, the slap, the helmet, the record scratch into the freeze frame
bouncy(0.0, S[2] - 0.05, [C, F, C, G], 116, 0.42, THEME)
gag_slap(T_SLAP1, 1.0)
place(sfx, whoosh(0.9, 600, 5000, 0.25), T_SLAP1 + 0.05); place(sfx, thud(0.25), T_SLAP1 + 1.15)
place(sfx, scratch(0.55), S[2] - 0.1)
low_drone(S[2] + 0.2, S[3] + 0.6, 33, 0.22)
place(music, timpani(m2f(33), 0.9, R), LA(5) + 2.0); place(music, timpani(m2f(33), 1.0, R), LB(5) - 0.4); place(sfx, cymbal(0.18, R, 2.5, 0.7), LB(5) - 0.4)
place(sfx, whoosh(1.2, 400, 7000, 0.35, rev=True), S[3] - 1.2)
# 2. Outpost Echo: the comic march (21.6 - 51.3), grandma (tender), back to the march
march(S[3], S[7] - 0.2, [Fm, Bb, Fm, C7], 104, 0.38, MARCH)
place(music, glock(m2f(89), 0.4, R), LA(10) + 0.9)
chord(music, [53, 57, 60, 64], S[7] - 0.2, S[8] - S[7] + 0.4, 0.24, att=1.0, rel=1.2, warm=1400)
tender(S[7] + 0.3, [(72, 1), (76, 1), (79, 2), (77, 1), (76, 1), (74, 3)], 0.7, 0.28)
place(sfx, ding(0.2), S[7] + 0.1)
march(S[8] + 0.2, LA(16) - 0.35, [Fm, Dm2, Bb, C7], 104, 0.34, MARCH)
gag_slap(T_SLAP2, 0.9)
# 3. the sergeant: a brass stab, sneaky plucks, the slap behind his back, sad trombone
place(music, brass(m2f(41), 0.5, 0.8, R, "stab"), LA(16) - 0.3); place(music, brass(m2f(48), 0.5, 0.7, R, "stab"), LA(16) - 0.3)
for k in range(14): place(music, pan(pluck(m2f([45, 48, 45, 52][k % 4]), 0.3, R, 0.25, 0.3), 0.2), LA(17) + k * 0.42)
place(sfx, cloth(0.4), LA(19) - 0.15); place(sfx, cloth(0.4), LA(20) - 0.1)
gag_slap(T_SLAP3, 0.95)
sad_trombone(LB(21) + 0.1, 0.4)
wind(0.0, S[13], 0.06)
# 4. sunset on the wall: the captain's warning (A minor, low, ominous)
chord(music, [45, 52, 57, 60], S[13] - 0.2, 7.0, 0.22, att=2.0, rel=1.5, warm=900)
chord(music, [41, 48, 53, 57], S[13] + 6.6, 6.0, 0.22, att=1.5, rel=1.5, warm=900)
low_drone(LA(25) - 0.3, S[17] + 0.5, 33, 0.25)
place(music, timpani(m2f(33), 0.8, R), LA(26) + 3.2); place(sfx, cymbal(0.12, R, 2.5, 0.6), LA(26) + 3.2)
chord(music, [45, 48, 52, 57], LA(27) - 0.2, S[17] - LA(27) + 0.5, 0.2, att=1.0, rel=1.2, warm=800)
wind(S[13], S[17] + 1, 0.05)
# 5. night: they tried... the night game (musicbox, crickets)
lullaby(S[17] + 0.4, LA(35) - 1.2, [69, 72, 76, 72, 74, 71, 67, None, 69, 72, 77, 76, 74, None], 0.7, 0.26)
place(sfx, cloth(0.35), T_HELM_OFF); place(sfx, thud(0.18), T_HELM_OFF + 0.4); place(sfx, thud(0.15), T_HELM_OFF + 0.7)
gag_slap(T_SLAP4, 0.8)
crickets(S[17], T_HIT, 0.05)
# 6. "did you see that?": silence, a far rumble, the whistle, the first hit
low_drone(LA(35) - 1.0, T_HIT, 31, 0.2)
for tf in (T_FAR, T_FAR + 0.8, LA(36) + 0.6, LA(36) + 1.3, LA(36) + 1.6, LA(36) + 2.0): place(sfx, lp(explosion(0.35), 300), tf + 0.8)
heartbeat(LB(36) + 0.2, T_INCOMING, 90, 0.4)
whistle_in(T_HIT, 2.2, 0.3)
place(sfx, explosion(1.5), T_HIT); place(sfx, cymbal(0.4, R, 2.5), T_HIT)
# 7. WAR (127 - 172): siren, drums, shells, gunfire, the army, the run, the leg
siren(T_HIT + 0.6, S[25] + 0.5, 0.13)
war_drums(LB(38) + 0.2, S[25] - 0.1, 138, 0.42, 38)
for k, (tb, s) in enumerate(BOOMS[1:]):
    if k % 2 == 0: whistle_in(tb, R.uniform(0.9, 1.4), 0.12 * s)
    place(sfx, pan(explosion(0.55 * s)[0], R.uniform(-0.6, 0.6)), tb)
gunfire(T_HIT + 3, S[25] - 0.5, 0.06, -0.5); gunfire(T_HIT + 5, S[25] - 0.5, 0.05, 0.5, 13)
rumble_bed(S[22] - 0.3, S[23] + 0.5, 0.14)
chord(music, [38, 45, 50, 53, 57], LA(43) - 0.1, 4.5, 0.32, att=0.4, rel=1.5, warm=1200)
place(music, timpani(m2f(26), 1.0, R), LA(43) - 0.1); place(sfx, cymbal(0.3, R, 3.0, 0.7), LA(43) - 0.1)
steps(S[21] + 0.2, LA(40) - 0.2, 6.5, 0.25, 0.0, heel=True)
steps(S[23], S[24] - 0.2, 6.8, 0.3, 0.0, heel=True)
place(sfx, thud(0.6), T_FALL); place(sfx, cloth(0.5), T_FALL)
steps(LA(46) + 0.2, S[25] - 0.2, 2.4, 0.22, 0.0, heel=True)
# 8. the bunker (172 - 200): muffled thuds, swinging bulb, the radio, heartbeat, fear
for k, th in enumerate(THUDS):
    v = 1.0 if th < LA(56) else max(0.25, 1.0 - 0.18 * (k - 11))
    place(behind, explosion(1.1 * v), th); place(sfx, crunch(0.15 * v, 0.9), th + 0.15)
radio(47); radio(66)
low_drone(S[25], S[28], 26, 0.2)
chord(music, [38, 41, 45, 50], S[26] - 0.2, S[27] - S[26] + 0.6, 0.18, att=2.0, rel=1.5, warm=700)
heartbeat(S[26], S[27] + 1.5, 64, 0.45)
place(sfx, cloth(0.3), T_FOUND - 0.1); place(music, glock(m2f(86), 0.35, R), T_FOUND + 0.1); place(music, glock(m2f(93), 0.25, R), T_FOUND + 0.25)
choir([50, 57, 62, 66], LA(53) - 0.3, 3.6, 0.16, att=1.2, rel=1.5)
# 9. Psalm 91 (200 - 239): page flip, hopeful choir building on D major, the shelling fades, silence
place(sfx, page_flip(0.3), T_OPEN)
prog = [([38, 50, 57, 62, 66], 5.0), ([43, 50, 55, 59, 62], 5.0), ([47, 54, 59, 62, 66], 5.0), ([45, 52, 57, 61, 64], 5.0),
        ([43, 50, 55, 59, 62, 67], 5.0), ([45, 52, 57, 61, 64, 69], 5.5)]
t = S[28] - 0.2
for k, (nts, d) in enumerate(prog):
    choir(nts, t, d, 0.16 + 0.03 * k, att=1.8, rel=1.6); t += d
tender(S[28] + 1.0, HOPE, 0.8, 0.26)
tender(S[30] + 0.2, HOPE, 0.75, 0.3)
for k, tf in enumerate(FADE_FLASH): place(behind, explosion(0.5 - 0.08 * k), tf + 0.3)
choir([38, 50, 57, 62, 66, 69], S[31], T_QUIET - S[31] + 0.5, 0.3, att=1.0, rel=2.5)
place(music, triangle(0.2, R, 3.0), T_QUIET + 1.2)
wind(T_QUIET, S[32] + 1, 0.04)
# 10. dawn (239 - 267): warm, the army turns back, ceasefire, "I think I can"
chord(music, [43, 50, 55, 59], S[32] - 0.5, 6.0, 0.24, att=2.5, rel=1.5, warm=1400)
chord(music, [38, 50, 54, 57, 62], S[33] - 0.3, 6.2, 0.28, att=1.0, rel=1.5, warm=1600)
for k in range(10): place(music, timpani(m2f(38), 0.2 + 0.05 * k, R, 0.5), S[33] - 0.3 + k * 0.12)
place(music, brass(m2f(62), 2.4, 0.45, R, "horn"), S[33] + 0.9); place(music, brass(m2f(66), 2.4, 0.4, R, "horn"), S[33] + 0.9); place(music, brass(m2f(69), 3.2, 0.42, R, "horn"), S[33] + 3.2)
rumble_bed(S[33] - 0.3, S[34], 0.08)
chord(music, [40, 47, 52, 55, 59], S[34] - 0.2, 5.0, 0.24, att=1.2, rel=1.5, warm=1400)
chord(music, [36, 48, 52, 55, 60], S[35] - 0.2, S[36] - S[35] + 0.6, 0.26, att=1.0, rel=1.8, warm=1500)
tender(S[35] + 0.2, [(76, 1), (79, 1), (83, 3)], 0.6, 0.3)
place(sfx, ding(0.25), LB(69) + 0.2)
birds(S[32], S[36], 0.05); wind(S[32], TOTAL, 0.05)
# 11. weeks later: watch and pray (hopeful theme), the question
for k, nts in enumerate([[38, 50, 54, 57], [43, 50, 55, 59], [47, 54, 59, 62], [45, 52, 57, 61], [43, 50, 55, 59], [38, 50, 54, 57]]):
    chord(music, nts, S[36] + k * 3.8, 4.2, 0.22, att=1.2, rel=1.2, warm=1300)
tender(S[36] + 0.5, HOPE, 0.85, 0.26)
march(S[37] + 0.4, LA(74) - 0.3, [(50, 54, 57), (55, 59, 62), (57, 61, 64), (50, 54, 57)], 92, 0.22, None)
place(music, glock(m2f(86), 0.35, R), LA(74) - 0.2)
# 12. shift's over: comic button, the last slap, "Tucker!"
bouncy(S[38] + 0.3, LA(77) - 0.1, [C, F, G, C], 116, 0.36, THEME)
gag_slap(T_SLAP5, 1.0)
place(music, brass(m2f(36), 0.35, 0.9, R, "stab"), LA(77) - 0.05); place(music, brass(m2f(43), 0.35, 0.8, R, "stab"), LA(77) - 0.05)
sad_trombone(LB(77) + 0.2, 0.45)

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

