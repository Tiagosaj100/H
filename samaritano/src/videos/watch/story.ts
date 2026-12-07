// "Watch the Wall": two privates play the slap game at a quiet desert outpost, ignore their captain's warning, and are
// caught unprepared when an army comes over the ridge. In the bunker Tucker opens his grandma's Bible (Psalm 91); they
// pray, the shelling fades and at dawn the army turns back. ~4:58, 1920x1080. Every time comes from the voice timeline.
import { VOICE_TOTAL, LINES } from "./timeline";

export const FPS = 30;
export const TOTAL = Math.round(VOICE_TOTAL * FPS);
export const D0 = 0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const LA = (i: number) => LINES[i].a;
export const LB = (i: number) => LINES[i].b;

// ---------------- places (story coordinates: cameras on -z looking +z, +x reads left-to-right) ----------------
/** the sandbag wall runs along x at story z = WALL_Z (front face), from x = WALL_X0 to WALL_X1 */
export const WALL_Z = 6, WALL_X0 = -3, WALL_X1 = 26;
/** the camp yard where they play (tents behind, at z 6..10) */
export const YARD: V3 = [-12, 0, 2.0];
/** the bunker mound: doorway centred on x = BUNK_X, front face at story z = BUNK_Z */
export const BUNK_X = -1.5, BUNK_Z = 4.2;
/** the enemy ridge (crest) far beyond the wall */
export const RIDGE_Z = 175;
/** far away on the same ground: the bunker inside (BX), grandma's kitchen (GX) */
export const BX = 1000, GX = 2000;

// key beats (s)
export const T_SLAP1 = LB(1) + 0.75;        // Tucker slaps Mills, the helmet flies
export const T_SLAP2 = LB(15) + 0.9;        // best of three, round one
export const T_SLAP3 = LB(20) + 0.25;       // behind the sergeant's back
export const T_HELM_OFF = LA(30) - 0.2;     // "For about forty minutes": helmets come off
export const T_SLAP4 = LB(34) + 1.0;        // the night game
export const T_FAR = LA(35) - 0.9;          // first distant flash on the ridge
export const T_INCOMING = LA(37) + 0.1;     // "Incoming!"
export const T_HIT = LB(37) + 0.45;         // the first shell lands
export const T_FALL = LA(45) - 0.7;         // Mills goes down
export const T_FOUND = LA(52) + 1.6;        // his hand finds the Bible
export const T_OPEN = LA(54) - 1.1;         // he opens it
export const T_QUIET = LA(62) + 0.8;        // silence
export const T_SLAP5 = LB(76) + 0.6;        // the last slap, then "Tucker!"

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night";
export type ShotDef = { id: number; a: number; b: number; light: Light };
const S = (id: number, a: number, b: number, light: Light): ShotDef => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS), light });
export const SHOTS: ShotDef[] = [
  S(1, 0, LA(4) - 0.3, "day"),                    // cold open: the slap game, the helmet flies
  S(2, LA(4) - 0.3, LA(6) - 0.3, "day"),          // freeze frame: name tags, "ten minutes"
  S(3, LA(6) - 0.3, LA(8) - 0.2, "day"),          // Outpost Echo from above: the wall, the empty desert
  S(4, LA(8) - 0.2, LA(9) - 0.2, "day"),          // Tucker, the class clown
  S(5, LA(9) - 0.2, LA(11) - 0.2, "day"),         // Mills: 413
  S(6, LA(11) - 0.2, LA(12) - 0.3, "day"),        // the tiny Bible in his pocket
  S(7, LA(12) - 0.3, LA(13) - 0.2, "golden"),     // grandma's kitchen, the day he shipped out
  S(8, LA(13) - 0.2, LA(14) - 0.4, "day"),        // he never opened it
  S(9, LA(14) - 0.4, LA(16) - 0.3, "day"),        // best of three
  S(10, LA(16) - 0.3, LA(18) - 0.2, "day"),       // the sergeant
  S(11, LA(18) - 0.2, LA(21) - 0.2, "day"),       // salute... slap behind his back
  S(12, LA(21) - 0.2, LA(22) - 0.3, "day"),       // "Unbelievable."
  S(13, LA(22) - 0.3, LA(23) - 0.2, "golden"),    // sunset on the wall
  S(14, LA(23) - 0.2, LA(25) - 0.2, "golden"),    // the captain: see that ridge?
  S(15, LA(25) - 0.2, LA(28) - 0.2, "golden"),    // "he comes when you're laughing"
  S(16, LA(28) - 0.2, LA(29) - 0.3, "golden"),    // "All night. Yes, sir."
  S(17, LA(29) - 0.3, LA(31) - 0.2, "night"),     // they tried... forty minutes
  S(18, LA(31) - 0.2, LA(35) - 0.3, "night"),     // helmets off: best of three
  S(19, LA(35) - 0.3, LA(37) - 0.2, "night"),     // did you see that?
  S(20, LA(37) - 0.2, LA(39) - 0.3, "night"),     // Incoming! the first shells
  S(21, LA(39) - 0.3, LA(42) - 0.3, "night"),     // contact! where's my helmet?
  S(22, LA(42) - 0.3, LA(44) - 0.3, "night"),     // the army over the ridge
  S(23, LA(44) - 0.3, LA(45) - 0.3, "night"),     // get to the bunker!
  S(24, LA(45) - 0.3, LA(47) - 0.3, "night"),     // my leg! I got you
  S(25, LA(47) - 0.3, LA(50) - 0.3, "golden"),    // the bunker: the radio, six hours
  S(26, LA(50) - 0.3, LA(52) - 0.3, "golden"),    // the ground shook; Mills afraid
  S(27, LA(52) - 0.3, LA(54) - 0.3, "golden"),    // his hand finds the Bible
  S(28, LA(54) - 0.3, LA(56) - 0.3, "golden"),    // Psalm 91
  S(29, LA(56) - 0.3, LA(59) - 0.3, "golden"),    // you pray? starting right now
  S(30, LA(59) - 0.3, LA(60) - 0.3, "golden"),    // every man in that bunker prays
  S(31, LA(60) - 0.3, LA(63) - 0.3, "night"),     // the explosions fade... silence
  S(32, LA(63) - 0.3, LA(65) - 0.3, "golden"),    // dawn: they climb out
  S(33, LA(65) - 0.3, LA(67) - 0.3, "golden"),    // the army turns back; ceasefire
  S(34, LA(67) - 0.3, LA(69) - 0.3, "golden"),    // the captain: nobody can explain it
  S(35, LA(69) - 0.3, LA(70) - 0.3, "golden"),    // "I think I can, sir."
  S(36, LA(70) - 0.3, LA(72) - 0.3, "day"),       // weeks later: on the wall, helmets on
  S(37, LA(72) - 0.3, LA(75) - 0.3, "day"),       // watch and pray
  S(38, LA(75) - 0.3, VOICE_TOTAL, "day"),        // shift's over... "Tucker!"
];
SHOTS[SHOTS.length - 1].b = TOTAL;
export const XFADE: Record<number, number> = { 7: 14, 8: 14, 13: 14, 17: 18, 25: 10, 32: 20, 36: 20 };
/** white flashes: the jump back to that morning, the first shell */
export const FLASHES = [SHOTS[2].a, Math.round(T_HIT * FPS)];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export const t0 = (id: number) => SHOTS[id - 1].a / FPS;
export const t1 = (id: number) => SHOTS[id - 1].b / FPS;

// ---------------- war: shells (story x, z, size) ----------------
export type Boom = { t: number; x: number; z: number; s: number };
const bm = (t: number, x: number, z: number, s = 1): Boom => ({ t, x, z, s });
export const BOOMS: Boom[] = (() => {
  const out: Boom[] = [bm(T_HIT, 3.5, 11, 1.4)];
  // shot 20 wide + shot 21 chaos
  const camp: [number, number, number, number][] = [[1.4, -8, 9, 1.2], [2.3, 9, 14, 1.3], [3.1, -16, 12, 1.1], [4.0, 14, 9, 1.4], [5.2, -4, 16, 1.2], [6.4, 20, 12, 1.0],
    [7.5, -10, 10, 1.3], [8.6, 4, 18, 1.5], [10.0, -18, 14, 1.1], [11.2, 12, 11, 1.2], [12.6, -6, 13, 1.4], [14.0, 18, 15, 1.2], [15.6, -14, 9, 1.0],
    [17.0, 6, 12, 1.3], [18.2, -2, 15, 1.5], [19.5, 22, 10, 1.1], [21.0, -9, 11, 1.2], [22.4, 10, 16, 1.4], [23.7, -20, 10, 1.0], [25.0, 2, 10, 1.3],
    [26.5, 16, 13, 1.2], [28.0, -12, 15, 1.4], [29.4, 8, 9, 1.1], [30.6, -5, 12, 1.3], [32.0, 24, 14, 1.2], [33.3, -15, 11, 1.1], [34.5, 3, 15, 1.5],
    [36.0, 12, 10, 1.2], [37.3, -8, 14, 1.3], [38.6, 18, 11, 1.1], [39.8, -3, 9, 1.4]];
  for (const [dt, x, z, s] of camp) out.push(bm(T_HIT + dt, x, z, s));
  return out;
})();
/** muffled hits felt in the bunker (shake + dust), then further and further away */
export const THUDS: number[] = [LA(47) - 1.2, LA(47) + 2.2, LA(48) + 0.2, LB(49) + 0.6, LA(50) + 0.2, LA(50) + 1.15, LA(50) + 2.1, LB(50) + 0.6, LA(51) + 1.0,
  LA(52) - 0.2, LA(53) - 0.8, LA(54) - 0.6, LB(55) + 0.2, LA(57) + 0.1, LA(59) - 0.6, LA(59) + 2.5];
/** fading distant flashes (shot 31) */
export const FADE_FLASH: number[] = [LA(60) - 0.1, LA(60) + 1.3, LB(60) + 0.4, LA(61) + 0.3, LB(61) + 0.6];

// ---------------- motion paths ----------------
/** the enemy column: distance of the front line (story z) over time; turns back at dawn */
export const armyZ = (t: number) => {
  if (t < LA(42) - 0.3) return 215;
  if (t < LA(60)) return 120 - Math.min(24, (t - (LA(42) - 0.3)) * 1.4);
  return 96 + Math.max(0, t - (LA(65) - 0.3)) * 5.5;
};
/** shot 23: the two run for the bunker, left to right */
export const runX = (t: number) => -9 + Math.max(0, t - t0(23) - 0.2) * 3.4;
/** shot 24: Tucker carries / drags Mills toward the bunker door */
export const dragX = (t: number) => -6.2 + Math.max(0, t - (LA(46) + 0.2)) * 1.25;

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { t: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mixC = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i], kf = k.t * FPS;
    if (f < kf) break;
    cur = k.cut ? full(k.s(f)) : mixC(cur, full(k.s(f)), glide((f - kf) / (k.dur ?? 24)));
  }
  return cur;
};
const creep = (pos: V3, look: V3, f: number, ts: number, rate = 0.0018, rest: Partial<Cam> = {}): Shot => {
  const k = Math.exp(-rate * Math.max(0, f - ts * FPS)), fov = rest.fov ?? 40;
  return { pos, look, ...rest, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k) };
};
const one = (id: number, pos: V3, look: V3, rate = 0.0018, rest: Partial<Cam> = {}): Key[] => [{ t: t0(id), s: (f) => creep(pos, look, f, t0(id), rate, rest) }];
const at = (t: number, pos: V3, look: V3, rate = 0.0018, rest: Partial<Cam> = {}, cut = true): Key => ({ t, cut, s: (f) => creep(pos, look, f, t, rate, rest) });
const glideBetween = (id: number, p0: V3, l0: V3, p1: V3, l1: V3, fov = 42): Key[] => [{ t: t0(id), s: (f) => {
  const u = glide((f / FPS - t0(id)) / (t1(id) - t0(id)));
  return { pos: p0.map((v, i) => v + (p1[i] - v) * u) as V3, look: l0.map((v, i) => v + (l1[i] - v) * u) as V3, fov };
} }];
const [YX, , YZ] = YARD;
/** the captain's spot on the wall (they stand in front of it, the ridge rises above it) */
export const WX = 6;
const BZ = 1.6; // bunker floor: people stand around story z 1.6

const CAMS: Record<number, Key[]> = {
  1: [at(0, [YX, 1.35, YZ - 3.3], [YX, 1.15, YZ + 2], 0.0016, { fov: 38 }, false),
      at(LA(2) - 0.1, [YX + 0.55, 1.4, YZ - 1.3], [YX + 0.45, 1.35, YZ + 2], 0.0026, { fov: 36, roll: 0.02 }),
      at(LA(3) - 0.1, [YX - 0.55, 1.4, YZ - 1.3], [YX - 0.45, 1.35, YZ + 2], 0.0026, { fov: 36, roll: -0.02 })],
  2: one(2, [YX, 1.45, YZ - 2.9], [YX, 1.45, YZ + 2], 0.0022, { fov: 38 }),
  3: glideBetween(3, [-22, 14, -26], [4, 0, 30], [-8, 9, -18], [12, 0, 60], 44),
  4: one(4, [YX - 0.4, 1.4, YZ - 1.5], [YX - 0.4, 1.3, YZ + 2], 0.0024, { fov: 38, roll: 0.02 }),
  5: [at(t0(5), [YX + 0.45, 1.4, YZ - 1.6], [YX + 0.45, 1.3, YZ + 2], 0.0022, { fov: 38 }, false),
      at(LA(10) - 0.1, [YX + 0.45, 1.45, YZ - 0.9], [YX + 0.45, 1.4, YZ + 2], 0.004, { fov: 34, roll: -0.03 })],
  6: one(6, [YX - 0.25, 1.15, YZ - 0.85], [YX - 0.3, 1.0, YZ + 2], 0.003, { fov: 36 }),
  7: one(7, [GX, 1.4, -1.0], [GX, 1.25, 2.4], 0.0018, { fov: 40 }),
  8: one(8, [YX - 0.35, 1.3, YZ - 1.2], [YX - 0.4, 1.15, YZ + 2], 0.0022, { fov: 38, roll: 0.015 }),
  9: [at(t0(9), [YX, 1.35, YZ - 2.8], [YX, 1.15, YZ + 2], 0.0018, { fov: 38 }, false),
      at(LA(15) - 0.1, [YX + 0.5, 1.4, YZ - 1.3], [YX + 0.45, 1.35, YZ + 2], 0.003, { fov: 36, roll: -0.02 })],
  10: [at(t0(10), [YX + 2.4, 1.5, YZ - 2.3], [YX + 2.2, 1.35, YZ + 2], 0.0024, { fov: 38, roll: 0.02 }, false),
       at(LA(17) - 0.1, [YX - 0.3, 1.4, YZ - 2.4], [YX + 0.3, 1.2, YZ + 2], 0.0018, { fov: 40 })],
  11: one(11, [YX + 0.8, 1.45, YZ - 3.6], [YX + 0.7, 1.2, YZ + 2], 0.0016, { fov: 40 }),
  12: one(12, [YX + 2.1, 1.5, YZ - 1.2], [YX + 2.1, 1.45, YZ + 2], 0.0035, { fov: 36 }),
  13: glideBetween(13, [WX - 9, 3.2, -6], [WX, 1.6, WALL_Z + 20], [WX - 5, 2.4, -3], [WX, 1.4, WALL_Z + 20], 44),
  14: [at(t0(14), [WX, 1.55, WALL_Z - 4.6], [WX, 1.6, WALL_Z + 20], 0.0014, { fov: 42 }, false),
       at(LA(24) - 0.1, [WX + 0.7, 1.45, WALL_Z - 2.6], [WX + 0.8, 1.4, WALL_Z + 2], 0.0026, { fov: 38, roll: 0.02 })],
  15: [at(t0(15), [WX - 0.9, 1.45, WALL_Z - 3.0], [WX - 0.9, 1.45, WALL_Z + 2], 0.003, { fov: 36 }, false),
       at(LA(26) + 1.9, [WX - 0.9, 1.5, WALL_Z - 2.4], [WX - 0.9, 1.5, WALL_Z + 2], 0.004, { fov: 34, roll: -0.02 }),
       at(LA(27) - 0.1, [WX + 0.3, 1.5, WALL_Z - 3.8], [WX + 0.3, 1.35, WALL_Z + 2], 0.0018, { fov: 40 })],
  16: one(16, [WX + 0.35, 1.45, WALL_Z - 2.2], [WX + 0.35, 1.4, WALL_Z + 2], 0.003, { fov: 36 }),
  17: one(17, [WX + 0.3, 1.55, WALL_Z - 4.2], [WX + 0.3, 1.25, WALL_Z + 2], 0.0016, { fov: 40 }),
  18: [at(t0(18), [WX + 0.3, 1.1, WALL_Z - 3.0], [WX + 0.3, 0.8, WALL_Z + 2], 0.0016, { fov: 40 }, false),
       at(LA(33) - 0.1, [WX + 0.75, 1.0, WALL_Z - 2.3], [WX + 0.7, 0.95, WALL_Z + 2], 0.0028, { fov: 36, roll: 0.02 })],
  19: [at(t0(19), [WX + 0.3, 1.0, WALL_Z - 2.2], [WX + 0.3, 1.0, WALL_Z + 2], 0.0024, { fov: 38 }, false),
       at(LB(36) + 0.5, [WX - 2, 2.2, WALL_Z - 1.0], [WX, 6, RIDGE_Z], 0.0025, { fov: 30 })],
  20: [at(t0(20), [WX + 0.3, 1.05, WALL_Z - 1.9], [WX + 0.3, 1.0, WALL_Z + 2], 0.003, { fov: 38, roll: 0.03 }, false),
       at(LA(38) - 0.5, [-12, 7, -18], [6, 1, 14], 0.0012, { fov: 46 })],
  21: [at(t0(21), [-6.5, 1.6, -3.5], [-4, 1.3, 4], 0.0014, { fov: 44, roll: 0.02 }, false),
       at(LA(40) - 0.1, [WX + 0.3, 1.45, WALL_Z - 2.6], [WX + 0.3, 1.25, WALL_Z + 2], 0.0024, { fov: 40, roll: -0.03 })],
  22: [{ t: t0(22), s: (f) => creep([WX - 1.5, 2.6, WALL_Z - 1.5], [WX + 4, 2.5, 130], f, t0(22), 0.0022, { fov: 24 }) },
       at(LA(43) - 0.1, [WX + 0.3, 1.45, WALL_Z - 1.8], [WX + 0.3, 1.4, WALL_Z + 2], 0.004, { fov: 36, roll: 0.03 })],
  23: [{ t: t0(23), s: (f) => { const x = Math.min(BUNK_X - 1, runX(f / FPS)); return creep([x + 0.8, 1.5, -2.6], [x + 0.6, 1.2, 3], f, t0(23), 0.0008, { fov: 44 }); } }],
  24: [at(t0(24), [-5.8, 1.05, -0.8], [-5.8, 0.75, 3], 0.0026, { fov: 40, roll: -0.03 }, false),
       { t: LA(46) + 0.2, cut: true, s: (f) => { const x = Math.min(BUNK_X - 0.6, dragX(f / FPS)); return creep([x + 0.4, 1.5, -1.4], [x + 0.2, 1.15, 3], f, LA(46) + 0.2, 0.001, { fov: 44 }); } }],
  25: [at(t0(25), [BX, 1.55, BZ - 4.0], [BX, 1.15, BZ + 2], 0.0014, { fov: 44 }, false),
       at(LA(48) - 0.1, [BX - 0.9, 1.1, BZ - 1.8], [BX - 0.9, 1.0, BZ + 2], 0.003, { fov: 36, roll: 0.02 }),
       at(LA(49) - 0.1, [BX + 2.1, 1.45, BZ - 1.8], [BX + 2.1, 1.4, BZ + 2], 0.003, { fov: 36, roll: -0.02 })],
  26: [at(t0(26), [BX - 0.4, 1.3, BZ - 3.0], [BX - 0.4, 0.95, BZ + 2], 0.0016, { fov: 40 }, false),
       at(LA(51) - 0.1, [BX - 0.15, 1.0, BZ - 1.1], [BX - 0.15, 0.95, BZ + 2], 0.0035, { fov: 34, roll: 0.02 })],
  27: [at(t0(27), [BX - 0.8, 0.95, BZ - 1.8], [BX - 0.8, 0.82, BZ + 2], 0.003, { fov: 36 }, false),
       at(LA(53) - 0.1, [BX - 0.8, 1.0, BZ - 1.6], [BX - 0.8, 0.9, BZ + 2], 0.004, { fov: 34 })],
  28: one(28, [BX - 0.8, 0.95, BZ - 1.9], [BX - 0.8, 0.88, BZ + 2], 0.0035, { fov: 34 }),
  29: [at(t0(29), [BX - 0.35, 1.05, BZ - 1.9], [BX - 0.35, 0.9, BZ + 2], 0.002, { fov: 38 }, false),
       at(LA(58) - 0.1, [BX - 0.8, 0.95, BZ - 1.7], [BX - 0.8, 0.88, BZ + 2], 0.0035, { fov: 34, roll: 0.01 })],
  30: glideBetween(30, [BX, 1.3, BZ - 2.4], [BX, 0.9, BZ + 2], [BX, 2.0, BZ - 4.4], [BX, 0.8, BZ + 2], 44),
  31: glideBetween(31, [-14, 3.5, -12], [6, 2, 40], [-16, 6, -16], [6, 12, 60], 44),
  32: [at(t0(32), [BUNK_X + 0.2, 1.5, BUNK_Z - 4.4], [BUNK_X, 1.3, BUNK_Z], 0.0016, { fov: 40 }, false),
       at(LA(64) - 0.1, [BUNK_X + 1.2, 1.45, BUNK_Z - 2.6], [BUNK_X + 1.0, 1.35, BUNK_Z + 2], 0.003, { fov: 36 })],
  33: [{ t: t0(33), s: (f) => creep([WX - 1.2, 2.7, WALL_Z - 1.2], [WX + 4, 3, 135], f, t0(33), 0.0012, { fov: 26 }) },
       at(LA(66) + 0.2, [WX - 0.2, 1.5, WALL_Z - 3.8], [WX, 1.5, WALL_Z + 20], 0.0018, { fov: 42 })],
  34: one(34, [WX - 0.9, 1.5, WALL_Z - 2.7], [WX - 0.9, 1.5, WALL_Z + 2], 0.003, { fov: 36 }),
  35: one(35, [WX + 0.45, 1.4, WALL_Z - 2.5], [WX + 0.45, 1.3, WALL_Z + 2], 0.003, { fov: 36 }),
  36: one(36, [WX + 0.3, 1.5, WALL_Z - 4.0], [WX + 0.3, 1.5, WALL_Z + 20], 0.0014, { fov: 42 }),
  37: glideBetween(37, [WX + 0.3, 1.5, WALL_Z - 3.2], [WX + 0.3, 1.6, WALL_Z + 20], [WX - 2, 6, WALL_Z - 12], [WX, 2, RIDGE_Z], 42),
  38: [at(t0(38), [WX + 0.3, 1.45, WALL_Z - 3.0], [WX + 0.3, 1.3, WALL_Z + 2], 0.0018, { fov: 40 }, false),
       at(LB(76) + 1.6, [WX + 0.3, 1.45, WALL_Z - 4.4], [WX + 0.9, 1.3, WALL_Z + 2], 0.002, { fov: 42 })],
};
/** impact kicks: flip sign every frame, decay over n frames */
const KICK_LIST: [number, number][] = [[T_SLAP1, 0.7], [T_SLAP2, 0.5], [T_SLAP3, 0.5], [T_SLAP4, 0.4], [T_SLAP5, 0.6], [T_HIT, 1.6], [LA(39), 0.5]];
for (const b of BOOMS) if (b.t > T_HIT) KICK_LIST.push([b.t, 0.55 * b.s]);
for (const t of THUDS) KICK_LIST.push([t, 0.7]);
export const kickAt = (t: number) => {
  let a = 0;
  for (const [k, s] of KICK_LIST) { const n = Math.round((t - k) * FPS), len = s > 1 ? 12 : 7; if (n >= 0 && n < len) a += (n % 2 ? -1 : 1) * (1 - n / len) * 0.6 * s; }
  return a;
};
/** world z = -story z (see world.ts): +x reads left-to-right on screen */
export const W = (v: V3): V3 => [v[0], v[1], -v[2]];
export const camStory = (id: number, f: number): Cam => run(CAMS[id], f);
export const camAt = (id: number, f: number): Cam => {
  const c0 = run(CAMS[id], f), a = kickAt(f / FPS);
  const c = { ...c0, pos: W(c0.pos), look: W(c0.look) };
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a * 3;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.008 };
};

// ---------------- lens blur per shot (cInf px at 1080 tall; 0 = sharp) ----------------
const P = (x: number, y: number, z: number) => () => [x, y, z] as V3;
const FOCUS: Record<number, [number, ((f: number) => V3) | undefined]> = {
  1: [9, P(YX, 1.4, YZ)], 2: [9, P(YX, 1.4, YZ)], 3: [0, undefined], 4: [12, P(YX - 0.4, 1.4, YZ)], 5: [12, P(YX + 0.4, 1.4, YZ)], 6: [14, P(YX - 0.3, 1.0, YZ)],
  7: [10, P(GX, 1.3, 2.0)], 8: [12, P(YX - 0.4, 1.3, YZ)], 9: [9, P(YX, 1.4, YZ)], 10: [9, P(YX + 1.5, 1.4, YZ)], 11: [8, P(YX + 0.5, 1.3, YZ)], 12: [14, P(YX + 2.1, 1.5, YZ)],
  13: [0, undefined], 14: [8, P(WX, 1.4, WALL_Z - 1)], 15: [12, P(WX - 0.5, 1.5, WALL_Z - 1)], 16: [13, P(WX + 0.35, 1.4, WALL_Z - 1)],
  17: [8, P(WX, 1.3, WALL_Z - 1)], 18: [9, P(WX + 0.4, 0.9, WALL_Z - 0.8)], 19: [9, P(WX + 0.3, 1.0, WALL_Z - 0.8)], 20: [6, P(WX, 1.0, WALL_Z - 0.8)],
  21: [6, P(-3, 1.3, 2)], 22: [5, P(WX, 1.4, WALL_Z - 0.8)], 23: [5, (f) => [Math.min(BUNK_X - 1, runX(f / FPS)), 1.2, 2.4]], 24: [7, (f) => [Math.min(BUNK_X - 0.6, dragX(f / FPS)), 1.0, 2.2]],
  25: [8, P(BX, 1.2, BZ)], 26: [10, P(BX - 0.2, 0.9, BZ)], 27: [13, P(BX - 0.95, 0.85, BZ)], 28: [14, P(BX - 0.95, 0.95, BZ)], 29: [11, P(BX - 0.6, 0.9, BZ)],
  30: [7, P(BX, 0.9, BZ)], 31: [0, undefined], 32: [7, P(BUNK_X, 1.3, BUNK_Z - 1.5)], 33: [4, P(WX, 1.4, WALL_Z - 1)], 34: [13, P(WX - 0.9, 1.5, WALL_Z - 1)],
  35: [13, P(WX + 0.35, 1.4, WALL_Z - 1)], 36: [7, P(WX, 1.4, WALL_Z - 1)], 37: [4, P(WX, 1.4, WALL_Z - 1)], 38: [8, P(WX + 0.3, 1.3, WALL_Z - 1)],
};
export const dofAt = (f: number) => {
  const id = shotAt(f).id, [cInf, fo] = FOCUS[id];
  return { cInf, focus: fo ? (g: number) => W(fo(g)) : undefined };
};
