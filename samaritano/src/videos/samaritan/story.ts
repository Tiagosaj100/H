// "The Man Nobody Helped" (Luke 10:25-37): our ~102 s vertical short, flat cards in a painted 3D desert.
// Every time below comes from the voice timeline (timeline.ts, generated from out/voice/timeline.json).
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

// key beats (s)
export const T_HIT = LB(6) + 0.12;   // the robber's blow, right after "it's all I have!"
export const T_DIP = T_HIT + 0.05;   // black dip hides the robbery
export const T_DIP_END = LA(7) - 0.05;
export const T_YANK = LB(10) + 0.15; // the priest tears his robe out of the hand
export const T_BANDAGE = LA(18) + 4.2;
/** the victim stands on the road here (feet of the lying card); his head lies ~1.65 m to camera-left */
export const VX = 0, VZ = 0.4;
/** the inn is far away on the same ground (no reload): everything there is offset by PX on x */
export const PX = 1000;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; fb?: boolean };
const S = (id: number, a: number, b: number, light: Light, fb = false): ShotDef => ({ id, a: Math.round(a * FPS), b: Math.round(b * FPS), light, fb });
export const SHOTS: ShotDef[] = [
  S(1, 0, 3.4, "day"),            // hook: close on the man in the sand, begging
  S(2, 3.4, LA(3) - 0.38, "day"), // wide: tiny on the empty road; two figures far away; a rider on the horizon
  S(3, LA(3) - 0.38, LA(4) - 0.08, "day", true),   // hours earlier: walking with his bag
  S(4, LA(4) - 0.08, LA(4) + 2.2, "day", true),    // the Ascent of Blood, from above
  S(5, LA(4) + 2.2, LA(5) - 0.15, "day", true),    // robbers watching behind the rocks
  S(6, LA(5) - 0.15, LA(8) - 0.17, "day", true),   // the ambush
  S(7, LA(8) - 0.17, LA(9) - 0.12, "day"),         // alone again (present), a vulture circles
  S(8, LA(9) - 0.12, T_YANK - 0.15, "day"),        // a priest comes down the road
  S(9, T_YANK - 0.15, LA(12) - 0.12, "day"),       // the yank; he crosses to the other side
  S(10, LA(12) - 0.12, LA(14) - 0.3, "day"),       // the Levite
  S(11, LA(14) - 0.3, LA(15), "day"),              // "God... where are You?"
  S(12, LA(15), LA(16) - 0.12, "golden"),          // the Samaritan arrives
  S(13, LA(16) - 0.12, LA(18) - 0.05, "golden"),   // "You're a Samaritan..." / "I've got you, brother."
  S(14, LA(18) - 0.05, LA(18) + 6.1, "golden"),    // oil, wine, bandages
  S(15, LA(18) + 6.1, LA(19) - 0.08, "golden"),    // on the donkey, walking
  S(16, LA(19) - 0.08, LA(21) - 0.12, "golden"),   // the inn: two coins
  S(17, LA(21) - 0.12, LA(23) - 0.05, "golden"),   // "Why did you help me?"
  S(18, LA(23) - 0.05, VOICE_TOTAL, "golden"),     // he walks on into the sunset
];
SHOTS[SHOTS.length - 1].b = TOTAL;
export const XFADE: Record<number, number> = { 12: 14, 16: 10, 18: 10 };
/** white flashes on the jumps in time (into and out of the flashback) */
export const FLASHES = [SHOTS[2].a, SHOTS[6].a];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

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
/** every hold creeps in: a slow zoom from f0 (the lens stays put, so the cards never slip out of frame) */
const creep = (pos: V3, look: V3, f: number, t0: number, rate = 0.0022, rest: Partial<Cam> = {}): Shot => {
  const k = Math.exp(-rate * Math.max(0, f - t0 * FPS)), fov = rest.fov ?? 40;
  return { pos, look, ...rest, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k) };
};
const t0 = (id: number) => SHOTS[id - 1].a / FPS;
/** where the walking traveler is in the flashback (shot 3), metres along the road */
export const travX = (t: number) => -15 + (t - t0(3)) * 1.05;
/** the donkey walk in shot 15 */
export const walkX = (t: number) => -3.2 + (t - t0(15)) * 1.0;
/** the finale walk: the Samaritan leaves the inn heading east into the sun */
export const leaveX = (t: number) => PX - 0.2 + Math.max(0, t - t0(18) - 0.6) * 0.8;

const CAMS: Record<number, Key[]> = {
  1: [{ t: 0, s: (f) => creep([-0.35, 0.72, -1.95], [-0.62, 0.42, VZ], f, 0, 0.003, { fov: 40, roll: 0.03 }) }],
  2: [{ t: t0(2), s: (f) => creep([-9, 2.6, 0.2], [6, 0.6, 0.7], f, t0(2), 0.0016, { fov: 38, roll: -0.02 }) }],
  3: [{ t: t0(3), s: (f) => { const x = travX(f / FPS); return creep([x + 0.1, 1.45, -6.0], [x + 0.3, 1.0, 0.3], f, t0(3), 0.0012, { fov: 40 }); } }],
  4: [{ t: t0(4), s: (f) => { const u = (f / FPS - t0(4)) / 2.3; return { pos: [-26 + 6 * u, 24 - 3 * u, -48], look: [-4, 0, 4], fov: 44, roll: 0.03 }; } }],
  5: [{ t: t0(5), s: (f) => creep([0.3, 1.2, -5.5], [0.5, 1.0, 2.5], f, t0(5), 0.003, { fov: 44, roll: -0.03 }) }],
  6: [
    { t: t0(6), s: (f) => creep([0.1, 1.4, -6.5], [0.05, 1.05, 0.8], f, t0(6), 0.0022, { fov: 44 }) },
    { t: T_DIP_END - 0.03, cut: true, s: (f) => creep([0.6, 2.3, -6.2], [0.3, 0.45, 0.6], f, T_DIP_END, 0.0018, { fov: 44, roll: 0.03 }) },
  ],
  7: [{ t: t0(7), s: (f) => creep([-9, 3.4, -13], [-0.1, 0.6, VZ], f, t0(7), 0.0022, { fov: 32, roll: 0.02 }) }],
  8: [{ t: t0(8), s: (f) => creep([-6, 1.2, -0.4], [4, 0.9, 0.9], f, t0(8), 0.0022, { fov: 46, roll: -0.03 }) }],
  9: [
    { t: t0(9), s: (f) => creep([0.3, 1.25, -4.6], [0.1, 0.8, 0.8], f, t0(9), 0.0018, { fov: 44 }) },
    { t: LA(11) + 1.4, dur: 50, s: (f) => creep([-0.4, 1.4, -6.4], [1.0, 0.8, 1.8], f, LA(11) + 1.4, 0.0014, { fov: 44 }) },
  ],
  10: [{ t: t0(10), s: (f) => creep([-0.6, 1.35, -5.0], [-0.2, 0.9, 0.8], f, t0(10), 0.0018, { fov: 44 }) }],
  11: [
    { t: t0(11), s: (f) => creep([-0.6, 1.05, -1.35], [-0.66, 0.3, VZ], f, t0(11), 0.004, { fov: 38, roll: 0.04 }) },
    { t: LB(14) + 0.3, dur: 40, s: () => ({ pos: [-0.6, 1.05, -1.35], look: [-0.3, 3.6, 3.0], fov: 40, roll: 0.02 }) },
  ],
  12: [{ t: t0(12), s: (f) => creep([-1.0, 1.3, -9.0], [0.6, 1.0, 0.8], f, t0(12), 0.0018, { fov: 46, roll: 0.02 }) }],
  13: [
    { t: t0(13), s: (f) => creep([-0.3, 0.8, -2.3], [-0.6, 0.45, VZ], f, t0(13), 0.003, { fov: 40, roll: -0.03 }) },
    { t: LA(17) - 0.2, dur: 30, s: (f) => creep([-0.35, 1.05, -3.2], [-0.3, 0.65, 0.7], f, LA(17), 0.002, { fov: 44 }) },
  ],
  14: [{ t: t0(14), s: (f) => creep([-0.3, 1.5, -3.6], [-0.3, 0.6, 0.6], f, t0(14), 0.0018, { fov: 44, roll: 0.02 }) }],
  15: [{ t: t0(15), s: (f) => { const x = walkX(f / FPS); return creep([x + 0.9, 1.5, -6.8], [x + 0.9, 1.15, 0.4], f, t0(15), 0.0012, { fov: 42 }); } }],
  16: [
    { t: t0(16), s: (f) => creep([PX + 0.1, 1.5, -3.2], [PX + 0.1, 1.25, 3.4], f, t0(16), 0.0016, { fov: 44 }) },
    { t: LA(20) - 0.1, dur: 40, s: (f) => creep([PX - 0.05, 1.2, 0.9], [PX + 0.1, 1.1, 3.1], f, LA(20), 0.003, { fov: 32 }) },
  ],
  17: [
    { t: t0(17), s: (f) => creep([PX - 1.3, 1.1, -1.4], [PX - 1.3, 0.8, 3.6], f, t0(17), 0.003, { fov: 44, roll: 0.03 }) },
    { t: LA(22) - 0.15, cut: true, s: (f) => creep([PX - 1.1, 1.25, 0.1], [PX - 0.7, 1.3, 3.25], f, LA(22), 0.003, { fov: 40, roll: -0.03 }) },
  ],
  18: [
    { t: t0(18), s: (f) => creep([PX - 1.5, 2.0, -8.5], [PX + 1.2, 1.0, 2.0], f, t0(18), 0.001, { fov: 44 }) },
    { t: LA(24) - 0.4, dur: 150, s: () => ({ pos: [PX - 14, 10, -26], look: [PX + 12, 1.5, 4], fov: 44, roll: 0.02 }) },
  ],
};
/** impact kicks: flip sign every frame, decay over 7 frames */
const KICKS = [T_HIT, T_YANK];
export const kickAt = (t: number) => {
  for (const k of KICKS) { const n = Math.round((t - k) * FPS); if (n >= 0 && n < 7) return (n % 2 ? -1 : 1) * (1 - n / 7); }
  return 0;
};
/** Story coordinates put the cameras on the -z side looking +z, which would put world +x on screen-LEFT. The world is
 *  built mirrored instead (world z = -story z), so in story coordinates +x always reads left-to-right on screen. */
export const W = (v: V3): V3 => [v[0], v[1], -v[2]];
export const camAt = (id: number, f: number): Cam => {
  const c0 = run(CAMS[id], f), a = kickAt(f / FPS);
  const c = { ...c0, pos: W(c0.pos), look: W(c0.look) };
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a * 3;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.008 };
};

// ---------------- lens blur per beat (cInf px at 1080; 0 = sharp) ----------------
export type Dof = { t: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const HEAD: V3 = [VX - 0.66, 0.3, VZ];
export const DOF: Dof[] = [
  { t: 0, cInf: 14, focus: () => HEAD },
  { t: t0(2), cInf: 0 },
  { t: t0(3), cInf: 9, focus: (f) => [travX(f / FPS), 1.2, 0.4] },
  { t: t0(4), cInf: 0 },
  { t: t0(5), cInf: 10, focus: () => [0.8, 1.0, 3.1] },
  { t: t0(6), cInf: 10, focus: () => [0.05, 1.2, 0.3] },
  { t: t0(7), cInf: 0 },
  { t: t0(8), cInf: 6, focus: () => [0, 0.5, 0.4] },
  { t: t0(9), cInf: 10, focus: () => [0, 0.6, 0.6] },
  { t: t0(10), cInf: 10, focus: () => [-0.5, 1.0, 0.8] },
  { t: t0(11), cInf: 15, focus: () => HEAD },
  { t: t0(12), cInf: 5, focus: () => [1.5, 1.0, 0.8] },
  { t: t0(13), cInf: 12, focus: () => HEAD },
  { t: t0(14), cInf: 10, focus: () => [-0.3, 0.6, 0.6] },
  { t: t0(15), cInf: 5, focus: (f) => [walkX(f / FPS) + 0.8, 1.2, 0.4] },
  { t: t0(16), cInf: 8, focus: () => [PX, 1.2, 3.3] },
  { t: t0(17), cInf: 10, focus: () => [PX - 1.9, 0.7, 3.7] },
  { t: LA(22) - 0.15, cInf: 10, focus: () => [PX - 0.6, 1.2, 3.2] },
  { t: t0(18), cInf: 4, focus: () => [PX + 1.4, 1.0, 1.4] },
  { t: LA(24) - 0.4, dur: 90, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].t * FPS) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.t * FPS) / (d.dur)) : 1;
  const fo = d.focus;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: fo ? (g: number) => W(fo(g)) : undefined };
};
