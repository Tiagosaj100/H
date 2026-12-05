// "Ready at Midnight": a modern retelling of the parable of the ten virgins (Matthew 25:1-13), ~3:42, 1920x1080.
// Prudence (big teeth, dressed like a nun) brings extra batteries for her wedding lantern; Tiffany and Brenda do not.
// Every time below comes from the voice timeline (timeline.ts, generated from out/virgins/voice/timeline.json).
import { VOICE_TOTAL, LINES } from "./timeline";

export const FPS = 30;
export const TOTAL = Math.round(VOICE_TOTAL * FPS);
export const D0 = 0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** line i start / end in seconds */
export const LA = (i: number) => LINES[i].a;
export const LB = (i: number) => LINES[i].b;

// ---------------- places (story coordinates: cameras on -z looking +z, +x reads left-to-right) ----------------
/** the wedding hall: facade at z = HALL_Z, double door centred on x = 0 */
export const HALL_Z = 4;
/** the bench in front of the hall (seat centre) */
export const BENCH: V3 = [-3.6, 0, 3.15];
/** the cafe where we meet the friends (same street, further west) */
export const CAFE_X = -40;
/** Prudence's apartment, the corner store's inside and the party inside the hall: far away on the same ground */
export const PX = 1000, QX = 2000, HX = 3000;
/** the corner store's front on the street */
export const STORE_X = 26;

// key beats (s)
export const T_FLASH_BACK = LA(5) - 0.3;           // "This is Prudence": back to that morning
export const T_SHOUT = LA(33);                      // "He's coming!"
export const T_DIE_T = LA(35) + 0.9;                // Tiffany's lantern flickers out
export const T_OPEN = LA(46) + 0.6;                 // the hall doors open for the groom
export const T_CLOSE = LB(47) - 0.7;                // "...and the doors closed."
/** the city goes dark window by window during line 31 */
export const T_OUT0 = LA(31) + 2.2, T_OUT1 = LB(31) + 0.6;

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night";
export type ShotDef = { id: number; a: number; b: number; light: Light; fb?: boolean };
const S = (id: number, a: number, b: number, light: Light): ShotDef => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS), light });
export const SHOTS: ShotDef[] = [
  S(1, 0, LA(3) - 0.3, "night"),                  // cold open: two girls banging on the closed hall door
  S(2, LA(3) - 0.3, T_FLASH_BACK, "night"),       // wide: the glowing hall, the dark street
  S(3, T_FLASH_BACK, LA(7) - 0.2, "day"),         // the apartment: meet Prudence
  S(4, LA(7) - 0.2, LA(9) - 0.2, "day"),          // umbrella indoors, just in case
  S(5, LA(9) - 0.2, LA(10) - 0.1, "day"),         // "Ooh! Hannah's wedding is tonight!"
  S(6, LA(10) - 0.1, LA(13) - 0.3, "day"),        // the invitation (icons on the phone)
  S(7, LA(13) - 0.3, LA(14) - 0.2, "day"),        // lantern charged, batteries packed
  S(8, LA(14) - 0.2, LA(15) - 0.1, "day"),        // the two best friends outside the cafe
  S(9, LA(15) - 0.1, LA(16) - 0.1, "day"),        // Tiffany: selfies
  S(10, LA(16) - 0.1, LA(17) - 0.1, "day"),       // Brenda: snacks
  S(11, LA(17) - 0.1, LA(21) - 0.2, "day"),       // "did you bring extra batteries?"
  S(12, LA(21) - 0.2, LA(22) - 0.3, "golden"),    // walking to the hall at sunset
  S(13, LA(22) - 0.3, LA(23) - 0.2, "golden"),    // eight o'clock, no groom
  S(14, LA(23) - 0.2, LA(25) - 0.1, "golden"),    // Tiffany livestreams with her lantern
  S(15, LA(25) - 0.1, LA(26) - 0.1, "golden"),    // Brenda hunts chips under the bench
  S(16, LA(26) - 0.1, LA(27) - 0.2, "golden"),    // Prudence keeps hers off
  S(17, LA(27) - 0.2, LA(31) - 0.2, "night"),     // nine o'clock on the bench
  S(18, LA(31) - 0.2, LA(32) - 0.2, "night"),     // the city goes dark
  S(19, LA(32) - 0.2, LA(33) - 0.3, "night"),     // all asleep
  S(20, LA(33) - 0.3, LA(34) - 0.2, "night"),     // "He's coming!"
  S(21, LA(34) - 0.2, LA(35) - 0.15, "night"),    // wake up!
  S(22, LA(35) - 0.15, LA(37) - 0.2, "night"),    // their lanterns die
  S(23, LA(37) - 0.2, LA(38) - 0.2, "night"),     // "If I split them..."
  S(24, LA(38) - 0.2, LA(39) - 0.2, "night"),     // so they ran
  S(25, LA(39) - 0.2, LA(43) - 0.2, "day"),       // the store (strip lights)
  S(26, LA(43) - 0.2, LA(46) - 0.2, "day"),       // the counter: declined
  S(27, LA(46) - 0.2, LA(48) - 0.2, "night"),     // the groom arrives, the doors close
  S(28, LA(48) - 0.2, LA(49) - 0.2, "golden"),    // inside: music, dancing, the cake
  S(29, LA(49) - 0.2, LA(51) - 0.2, "night"),     // running back... too late
  S(30, LA(51) - 0.2, LA(54) - 0.3, "night"),     // the door again
  S(31, LA(54) - 0.3, LA(57) - 0.2, "night"),     // the stars: keep watch
  S(32, LA(57) - 0.2, LA(60) - 0.2, "golden"),    // morning: friends
  S(33, LA(60) - 0.2, VOICE_TOTAL, "golden"),     // "Mine is!"
];
SHOTS[SHOTS.length - 1].b = TOTAL;
export const XFADE: Record<number, number> = { 12: 12, 17: 14, 28: 10, 29: 10, 32: 18 };
/** white flash on the jump back in time */
export const FLASHES = [SHOTS[2].a];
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

// ---------------- motion paths ----------------
/** the sunset walk (shot 12) along the sidewalk */
export const walkX = (t: number) => -17 + (t - t0(12)) * 1.15;
/** the best man runs in from the east (shot 20) */
export const shoutX = (t: number) => 15 - (t - t0(20)) * 3.2;
/** the two friends run off east (shot 24) */
export const runX = (t: number) => -0.6 + Math.max(0, t - t0(24) - 0.3) * 3.6;
/** the groom walks to the door (shot 27): x along z = 2.6, then in through the door */
export const groomAt = (t: number): V3 => {
  const u = t - t0(27);
  if (u < 3.4) return [-6.5 + u * 1.75, 0, 2.4];
  return [-0.55 + 0.55 * clamp01((u - 3.4) / 0.6), 0, 2.4 + (u - 3.4) * 1.2];
};
/** the friends run back from the store (shot 29), heading west */
export const backX = (t: number) => 9 - (t - t0(29)) * 3.0;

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
/** every hold creeps in: a slow zoom from t0 (the lens stays put, so the cards never slip out of frame) */
const creep = (pos: V3, look: V3, f: number, ts: number, rate = 0.0018, rest: Partial<Cam> = {}): Shot => {
  const k = Math.exp(-rate * Math.max(0, f - ts * FPS)), fov = rest.fov ?? 40;
  return { pos, look, ...rest, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k) };
};
const one = (id: number, pos: V3, look: V3, rate = 0.0018, rest: Partial<Cam> = {}): Key[] => [{ t: t0(id), s: (f) => creep(pos, look, f, t0(id), rate, rest) }];
const B = BENCH;

const CAMS: Record<number, Key[]> = {
  1: one(1, [-1.7, 1.45, -1.4], [-1.3, 1.3, 3.4], 0.0022, { fov: 38, roll: 0.02 }),
  2: [{ t: t0(2), s: (f) => { const u = glide((f / FPS - t0(2)) / (t1(2) - t0(2))); return { pos: [-1.5 - 2 * u, 2.2 + 2.4 * u, -7 - 9 * u], look: [-0.3, 2.0 + 0.6 * u, 4], fov: 40 }; } }],
  3: one(3, [PX + 0.15, 1.3, -1.6], [PX, 1.15, 1.4], 0.002, { fov: 38 }),
  4: one(4, [PX - 0.6, 1.4, -2.6], [PX + 0.1, 1.2, 1.4], 0.0016, { fov: 42, roll: -0.015 }),
  5: one(5, [PX + 0.6, 1.35, -0.45], [PX + 0.2, 1.3, 1.3], 0.0028, { fov: 36 }),
  6: one(6, [PX - 3, 1.3, -1.0], [PX - 3, 1.3, 1.0], 0.0012, { fov: 40 }),
  7: one(7, [PX + 1.6, 1.25, -1.2], [PX + 1.9, 1.0, 1.6], 0.002, { fov: 40, roll: 0.015 }),
  8: one(8, [CAFE_X + 0.1, 1.4, -3.4], [CAFE_X + 0.1, 1.15, 2.2], 0.0016, { fov: 40 }),
  9: one(9, [CAFE_X + 0.3, 1.45, 0.25], [CAFE_X + 0.15, 1.35, 2.2], 0.0026, { fov: 36, roll: 0.02 }),
  10: one(10, [CAFE_X + 1.55, 1.4, 0.25], [CAFE_X + 1.5, 1.3, 2.2], 0.0026, { fov: 36, roll: -0.02 }),
  11: [
    { t: t0(11), s: (f) => creep([CAFE_X + 0.2, 1.4, -2.7], [CAFE_X + 0.2, 1.15, 2.2], f, t0(11), 0.0012, { fov: 40 }) },
    { t: LA(20) - 0.15, cut: true, s: (f) => creep([CAFE_X - 1.25, 1.4, 0.35], [CAFE_X - 1.2, 1.35, 2.2], f, LA(20), 0.003, { fov: 36 }) },
  ],
  12: [{ t: t0(12), s: (f) => { const x = walkX(f / FPS); return creep([x - 1.0, 1.4, -4.2], [x - 0.9, 1.1, 1.6], f, t0(12), 0.0008, { fov: 42 }); } }],
  13: one(13, [-0.3, 1.5, -2.6], [-0.4, 1.2, 3.2], 0.0016, { fov: 42 }),
  14: one(14, [0.55, 1.5, 0.6], [0.5, 1.45, 2.8], 0.0024, { fov: 38, roll: 0.02 }),
  15: one(15, [-2.2, 1.15, -0.5], [-2.9, 0.8, 2.8], 0.0022, { fov: 42, roll: -0.02 }),
  16: one(16, [-1.5, 1.4, 0.75], [-1.5, 1.25, 2.8], 0.0028, { fov: 36 }),
  17: [
    { t: t0(17), s: (f) => creep([B[0], 1.25, -0.9], [B[0], 0.95, B[2]], f, t0(17), 0.0012, { fov: 42 }) },
    { t: LA(30) - 0.15, cut: true, s: (f) => creep([B[0] - 0.85, 1.1, 1.05], [B[0] - 0.85, 1.0, B[2]], f, LA(30), 0.003, { fov: 36 }) },
  ],
  18: [{ t: t0(18), s: (f) => { const u = glide((f / FPS - t0(18)) / (t1(18) - t0(18))); return { pos: [-6 + 2 * u, 4.5 - 0.8 * u, -18 + 2 * u], look: [1, 4.5 - 1.2 * u, 8], fov: 44 }; } }],
  19: one(19, [B[0], 1.15, 0.3], [B[0], 0.9, B[2]], 0.0016, { fov: 40, roll: 0.02 }),
  20: one(20, [3.0, 1.35, -4.0], [12, 1.3, 1.4], 0.0012, { fov: 42 }),
  21: one(21, [B[0], 1.3, -0.6], [B[0], 1.05, B[2]], 0.0018, { fov: 42, roll: -0.02 }),
  22: one(22, [-1.3, 1.4, 0.2], [-1.3, 1.2, 2.6], 0.002, { fov: 40 }),
  23: one(23, [-2.85, 1.45, 1.25], [-2.85, 1.35, 2.6], 0.003, { fov: 36 }),
  24: one(24, [0.5, 1.5, -3.6], [2.0, 1.1, 2.4], 0.0012, { fov: 44 }),
  25: [
    { t: t0(25), s: (f) => creep([QX - 0.4, 1.5, -2.6], [QX + 0.4, 1.15, 2.0], f, t0(25), 0.0016, { fov: 42, roll: 0.02 }) },
    { t: LA(41) - 0.15, cut: true, s: (f) => creep([QX - 1.15, 1.35, 0.5], [QX - 1.2, 1.3, 2.2], f, LA(41), 0.003, { fov: 36 }) },
    { t: LA(42) - 0.1, cut: true, s: (f) => creep([QX - 0.6, 1.45, -1.4], [QX - 0.6, 1.2, 2.2], f, LA(42), 0.002, { fov: 40, roll: -0.02 }) },
  ],
  26: one(26, [QX + 1.0, 1.45, -1.3], [QX + 1.3, 1.2, 2.2], 0.0016, { fov: 40 }),
  27: [{ t: t0(27), s: (f) => creep([-2.6, 1.6, -4.4], [-0.8, 1.4, 3.6], f, t0(27), 0.0012, { fov: 44 }) }],
  28: one(28, [HX, 1.6, -3.8], [HX, 1.3, 2.6], 0.0014, { fov: 44 }),
  29: [
    { t: t0(29), s: (f) => { const x = Math.max(-0.4, backX(f / FPS)); return creep([x - 0.6, 1.4, -4.0], [x - 0.9, 1.1, 2.0], f, t0(29), 0.0008, { fov: 42 }); } },
    { t: LA(50) - 0.2, cut: true, s: (f) => creep([0.2, 1.6, -1.6], [0, 1.6, HALL_Z], f, LA(50), 0.0016, { fov: 44 }) },
  ],
  30: one(30, [-1.6, 1.45, -0.8], [-1.3, 1.3, 3.4], 0.0026, { fov: 36, roll: -0.02 }),
  31: [{ t: t0(31), s: (f) => { const u = glide((f / FPS - t0(31)) / (t1(31) - t0(31))); return { pos: [-1 - 1.5 * u, 2.0 + 3 * u, -8 - 6 * u], look: [-0.5, 2.5 + 14 * u, 6 + 10 * u], fov: 44 }; } }],
  32: one(32, [B[0] + 0.4, 1.3, -1.6], [B[0], 0.95, B[2]], 0.0014, { fov: 42 }),
  33: [{ t: t0(33), s: (f) => creep([-1.5, 1.4, 1.0], [-1.5, 1.35, 2.8], f, t0(33), 0.0035, { fov: 38 }) }],
};
/** impact kicks: flip sign every frame, decay over 7 frames */
const KICKS = [LA(0) + 0.1, LA(0) + 0.6, LA(51) + 0.1, LA(51) + 0.6, T_SHOUT, T_CLOSE + 0.6];
export const kickAt = (t: number) => {
  for (const k of KICKS) { const n = Math.round((t - k) * FPS); if (n >= 0 && n < 7) return (n % 2 ? -1 : 1) * (1 - n / 7) * 0.6; }
  return 0;
};
/** Story coordinates put the cameras on the -z side looking +z, which would put world +x on screen-LEFT. The world is
 *  built mirrored instead (world z = -story z), so in story coordinates +x always reads left-to-right on screen. */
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
export type Dof = { t: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const FOCUS: Record<number, [number, ((f: number) => V3) | undefined]> = {
  1: [9, () => [-1.9, 1.4, 3.4]], 2: [0, undefined], 3: [12, () => [PX, 1.3, 1.2]], 4: [8, () => [PX, 1.3, 1.2]], 5: [14, () => [PX + 0.2, 1.4, 1.2]],
  6: [10, () => [PX - 3, 1.3, 0.8]], 7: [10, () => [PX + 1.9, 1.2, 1.5]], 8: [6, () => [CAFE_X, 1.3, 2.2]], 9: [14, () => [CAFE_X, 1.4, 2.0]],
  10: [14, () => [CAFE_X + 1.4, 1.4, 2.0]], 11: [8, () => [CAFE_X, 1.3, 2.0]], 12: [5, (f) => [walkX(f / FPS) - 1.0, 1.3, 1.6]], 13: [7, () => [-0.4, 1.3, 2.8]],
  14: [12, () => [0.5, 1.4, 2.6]], 15: [10, () => [-3.0, 0.8, 2.8]], 16: [13, () => [-1.5, 1.4, 2.6]], 17: [9, () => [B[0], 1.0, B[2] - 0.1]],
  18: [0, undefined], 19: [10, () => [B[0], 0.9, B[2] - 0.1]], 20: [6, (f) => [shoutX(f / FPS), 1.3, 1.0]], 21: [9, () => [B[0], 1.1, B[2] - 0.2]],
  22: [10, () => [-1.3, 1.3, 2.5]], 23: [13, () => [-2.8, 1.4, 2.5]], 24: [6, () => [1.0, 1.2, 2.4]], 25: [8, () => [QX, 1.3, 1.8]],
  26: [9, () => [QX + 1.3, 1.3, 2.0]], 27: [7, () => [-1, 1.3, 2.6]], 28: [8, () => [HX, 1.3, 2.2]], 29: [6, (f) => [Math.max(-0.4, backX(f / FPS)) - 0.6, 1.3, 1.8]],
  30: [9, () => [-1.9, 1.4, 3.4]], 31: [0, undefined], 32: [8, () => [B[0], 1.0, B[2] - 0.1]], 33: [14, () => [-1.5, 1.4, 2.6]],
};
export const dofAt = (f: number) => {
  const id = shotAt(f).id, [cInf, fo] = FOCUS[id];
  return { cInf, focus: fo ? (g: number) => W(fo(g)) : undefined };
};
