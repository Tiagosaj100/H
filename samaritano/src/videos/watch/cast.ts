// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxShadow, fxContact, fxNote, Outfit, Expr, FrontOpts, SideOpts, Item } from "./toon";
import { FPS, D0, SHOTS, V3, smooth, clamp01, lerp, LA, LB, YARD, WX, WALL_Z, BX, GX, BUNK_X, BUNK_Z, RIDGE_Z, BOOMS, THUDS, FADE_FLASH, T_SLAP1, T_SLAP2, T_SLAP3, T_SLAP4, T_SLAP5, T_HELM_OFF, T_FAR, T_INCOMING, T_HIT, T_FALL, T_FOUND, T_OPEN, T_QUIET, runX, dragX, armyZ, t0, t1 } from "./story";
import { fxTag, fxSlap, fxHelmet, fxBoom, fxGlow, fxFlame, fxDust, fxStreak } from "./props";
import { MOUTH } from "./timeline";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1080; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  glowM = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false });
  private glow = 0;
  use(soft: boolean, glow = 0) { this.glow = glow; this.mesh.material = glow > 0 ? this.glowM : soft ? this.soft : this.mat; if (glow > 0) this.glowM.color.setScalar(glow); }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.glowM.map = t; this.mesh.renderOrder = this.glow > 0 ? 2 : 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "donkey"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean; glow?: number };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" | "night" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = {};
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden" | "night", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], night: [0.3, 0.3, 0.42] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- crowd by shot ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };


// ---------------- the cast ----------------
// All positions below are STORY coordinates (cameras on -z, +x reads left-to-right); Z() mirrors them into the world.
const Z = (z: number) => -z;
let NOW = 0;
const DESERT = { jacket: "#a08a5c", pants: "#8a7650", boots: "#4a3a28", belt: "#5a4e34", buttons: "#6a5c40" };
const TUK: Outfit = { ...DESERT, hat: "helmet", cap: "#7d7a4c", hair: "#d0752c", skin: "#f5c9a0", freckles: true };
const MIL: Outfit = { ...DESERT, hat: "helmet", cap: "#76734a", hair: "#2a1c14", skin: "#c99067", glasses: "#2b2230", build: "stout" };
const bare = (o: Outfit): Outfit => ({ ...o, hat: "hair" });
const armed = (o: Outfit): Outfit => ({ ...o, rifle: true });
const SGT: Outfit = { jacket: "#6f6b3f", pants: "#5d5a36", boots: "#2a241c", hat: "cap", cap: "#5d5a36", belt: "#3a3626", buttons: "#4a4630", skin: "#e6b98f", moustache: "#3a2a20", build: "stout" };
const CPT: Outfit = { jacket: "#5f6b45", pants: "#4f5a3a", boots: "#211c16", hat: "cap", cap: "#3f4a2e", buttons: "#e8c45a", skin: "#d9a77f", moustache: "#a7a7a7", hair: "#a7a7a7" };
const GMA: Outfit = { jacket: "#8a6fd0", dress: "#8a6fd0", pants: "#8a6fd0", boots: "#5a3b2a", hat: "hair", hair: "#dedede", bun: true, glasses: "#5a4a3a", skin: "#ecd0b6", collar: "#f7f3ea" };
const GRUNTS: Outfit[] = [
  { ...DESERT, hat: "helmet", cap: "#7a774c", skin: "#e8b48a", moustache: "#4a3020" },
  { ...DESERT, hat: "helmet", cap: "#6f6c44", skin: "#b98058" },
  { ...DESERT, hat: "helmet", cap: "#807c50", skin: "#f2c9a6" },
  { ...DESERT, hat: "helmet", cap: "#74714a", skin: "#8f5e3c" },
];
const W_TUK: Who = { i: 1, o: TUK, okey: "tuk" }, W_TUKb: Who = { i: 1, o: bare(TUK), okey: "tukb" }, W_TUKr: Who = { i: 1, o: armed(TUK), okey: "tukr" };
const W_MIL: Who = { i: 2, o: MIL, okey: "mil" }, W_MILb: Who = { i: 2, o: bare(MIL), okey: "milb" }, W_MILr: Who = { i: 2, o: armed(MIL), okey: "milr" };
const W_SGT: Who = { i: 3, o: SGT, okey: "sgt" }, W_SGTb: Who = { i: 3, o: { ...SGT, hat: "hair", hair: "#3a2a20" }, okey: "sgtb" };
const W_CPT: Who = { i: 4, o: CPT, okey: "cpt" };
const W_GMA: Who = { i: 5, o: GMA, okey: "gma" };
const W_G = (k: number, rifle = false): Who => ({ i: 10 + k, o: rifle ? armed(GRUNTS[k % 4]) : GRUNTS[k % 4], okey: "g" + k + (rifle ? "r" : "") });

const open = (who: string, t: number) => MOUTH[who]?.[Math.round(t * FPS)] === "1";
const say = (who: string, t: number, shut: Expr, o: Expr): Expr => (open(who, t) ? o : shut);
const tween = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
const FRONT = { side: false, mirror: false };
const stand = (out: Stage, cam: CamInfo, who: Who, x: number, z: number, fo: FrontOpts, y = D0) => {
  out.places.push(person(cam, who, x, y, Z(z), FRONT, { mode: "stand", blink: fo.expr === "pray" || fo.expr === "pray_o" ? 0 : lidAt(NOW, who.i), ...fo }, {}));
  if (fo.mode !== "sit") blob(out, x, y, Z(z));
};
/** sitting: seat = hip height in head heights (0.2 on the ground, ~0.5 on a helmet / low crate) */
const sit = (out: Stage, cam: CamInfo, who: Who, x: number, z: number, seat: number, fo: FrontOpts) => stand(out, cam, who, x, z, { mode: "sit", seat, ...fo });
const walker = (out: Stage, cam: CamInfo, t: number, who: Who, x: number, z: number, dx: number, dist: number, expr: Expr, item?: Item, run = false) => {
  const v = viewOf(cam, x, Z(z), dx, 0), ph = (dist / (run ? 2.2 : 1.6)) % 1;
  const so: SideOpts = { mode: "march", phase: ph, expr, blink: lidAt(t, who.i), stomp: run ? 1 : 0.7, stride: run ? 1.35 : 1, item };
  out.places.push(person(cam, who, x, D0, Z(z), { side: true, mirror: v.mirror }, {}, so));
  blob(out, x, D0, Z(z));
};
const fx = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, x: number, y: number, z: number, w: number, h: number, soft = false, glow = 0) =>
  out.fx.push({ key, cw, ch, draw, x, y, z: Z(z), w, h, soft, glow: glow || undefined });
const glowAt = (out: Stage, x: number, y: number, z: number, w: number, k: number, col = "255,190,90") => { if (k > 0.02) fx(out, `glow|${col}`, 256, 256, (p) => fxGlow(p, col), x, y, z, w, w, false, k); };

// ---------------- gags and war effects ----------------
/** the slap: the slapper's arm winds up, snaps across at ts, then drops. Returns the arm angle (front view degrees) */
const slapArm = (t: number, ts: number) => {
  if (t < ts - 0.7 || t > ts + 0.6) return undefined;
  if (t < ts - 0.12) return -55 - 20 * tween(t, ts - 0.7, ts - 0.3);
  if (t < ts + 0.25) return lerp(-75, 8, tween(t, ts - 0.12, ts - 0.02));
  return lerp(8, 50, tween(t, ts + 0.25, ts + 0.6));
};
/** how hard the head is knocked sideways (degrees) after a slap */
const knock = (t: number, ts: number, dir: number) => (t < ts ? 0 : dir * 22 * Math.exp(-(t - ts) * 3.2) * Math.cos((t - ts) * 9));
const slapFx = (out: Stage, t: number, ts: number, x: number, y: number, z: number) => {
  const u = (t - ts) / 0.7;
  if (u >= 0 && u < 1) { const k = q(u, 20); fx(out, `slap|${k}`, 600, 400, (p) => fxSlap(p, k), x, y, z, 0.95, 0.63); }
};
/** a shell landing at (x, z): fireball + smoke card, a glow, then a small fire in the crater */
const boom = (out: Stage, t: number, bm: { t: number; x: number; z: number; s: number }) => {
  const u = (t - bm.t) / 2.2;
  if (u < 0) return;
  const seed = Math.round(bm.x * 7 + bm.z * 13) % 97;
  if (u < 1) {
    const k = q(u, 30), S2 = 5.5 * bm.s;
    fx(out, `boom|${k}|${seed}`, 512, 512, (p) => fxBoom(p, k, seed), bm.x, S2 * 0.36, bm.z, S2, S2);
    glowAt(out, bm.x, 1.2 * bm.s, bm.z - 0.6, 9 * bm.s, 1.4 * Math.max(0, 1 - u * 3.5));
  }
  if (u > 0.3 && u < 6) { const k = q((t * 1.7 + seed * 0.13) % 1, 12); fx(out, `flame|${k}`, 256, 320, (p) => fxFlame(p, k), bm.x + 0.3, 0.45 * bm.s, bm.z, 0.7 * bm.s, 0.88 * bm.s); }
};
const allBooms = (out: Stage, t: number) => { for (const bm of BOOMS) boom(out, t, bm); };
/** ceiling dust after every thud in the bunker */
const dust = (out: Stage, t: number) => {
  THUDS.forEach((th, i) => {
    const u = (t - th) / 2.2;
    if (u < 0 || u >= 1) return;
    const k = q(u, 24);
    for (const [dx, dz] of [[-2.2, 2.4], [0.4, 1.2], [2.4, 2.0]] as const) fx(out, `dust|${k}|${i % 3}`, 512, 512, (p) => fxDust(p, k, (i % 3) * 17), BX + dx, 1.5, dz, 2.4, 2.4, true);
  });
};
/** the Bible's warm glow while it is open */
const bibleGlow = (out: Stage, x: number, y: number, z: number, k: number) => glowAt(out, x, y, z - 0.3, 1.3, 0.55 * k, "255,226,150");

// ---------------- shot by shot ----------------
const [YX, , YZ] = YARD;
const TX = YX - 0.42, MX = YX + 0.42; // the yard: Tucker left, Mills right
const WZ = WALL_Z - 0.7;              // standing in front of the wall
const BZ = 2.2;                       // bunker: along the back
const helmetFly = (out: Stage, t: number) => {
  const u = t - T_SLAP1;
  if (u < 0) return;
  const k = Math.min(1, u / 1.1), x = MX + 0.15 + 1.3 * k, y = 1.95 + 1.1 * Math.sin(Math.PI * k) - 1.75 * k * k, rot = q(k * 7.5 + (u > 1.1 ? 0 : 0), 12);
  fx(out, `helmet|${rot}`, 300, 220, (p) => fxHelmet(p, rot), x, Math.max(0.12, y), YZ - 0.1, 0.36, 0.26);
};
const yardPair = (out: Stage, cam: CamInfo, t: number, slap: number, milHelmet: boolean, tukE: Expr, milE: Expr, tukReach?: number, milReachL?: number) => {
  const arm = slapArm(t, slap);
  stand(out, cam, W_TUK, TX, YZ, { expr: tukE, reach: arm ?? tukReach, headTilt: 0 });
  stand(out, cam, milHelmet ? W_MIL : W_MILb, MX, YZ, { expr: milE, headTilt: knock(t, slap, 1), reachL: milReachL });
  slapFx(out, t, slap, MX + 0.1, 1.75, YZ - 0.25);
};
const wallTrio = (out: Stage, cam: CamInfo, t: number, tukE: Expr, milE: Expr, cptE: Expr, rifles = true) => {
  stand(out, cam, W_CPT, WX - 0.9, WZ, { expr: cptE });
  stand(out, cam, rifles ? W_TUKr : W_TUK, WX + 0.35, WZ, { expr: tukE });
  stand(out, cam, rifles ? W_MILr : W_MIL, WX + 1.35, WZ, { expr: milE });
};
const bunkerCast = (out: Stage, cam: CamInfo, t: number, o: { tuk?: FrontOpts; mil?: FrontOpts; pray?: number } = {}) => {
  const pr = o.pray ?? 0, pE = (who: string, base: Expr): Expr => (pr > 0 ? say(who, t, "pray", "pray_o") : base);
  sit(out, cam, W_TUKb, BX - 0.95, BZ, 0.5, { expr: "fear", ...o.tuk });
  sit(out, cam, W_MILb, BX - 0.15, BZ, 0.5, { expr: say("MIL", t, "fear", "fear_o"), ...o.mil });
  stand(out, cam, W_CPT, BX + 1.25, BZ + 0.4, { expr: pE("CPT", "stern"), item: pr ? undefined : { k: "radio", up: 0.75, glow: open("RAD", t) ? 1 : 0 }, headTilt: pr ? 8 : 0 });
  stand(out, cam, pr > 1 ? W_SGTb : W_SGT, BX + 2.1, BZ - 0.1, { expr: pr > 1 ? "pray" : say("SGT", t, "stern", "snarl_o"), headTilt: pr > 1 ? -8 : 0 });
  sit(out, cam, W_G(0), BX - 2.5, BZ + 0.3, 0.6, { expr: pr ? "pray" : "fear" });
  stand(out, cam, W_G(1), BX + 3.2, BZ + 0.5, { expr: pr ? "pray" : "nervous", headTilt: pr ? 10 : 0 });
  dust(out, t);
};
const armyFlash = (out: Stage, t: number, n = 6) => {
  const z0 = armyZ(t);
  for (let i = 0; i < n; i++) {
    const per = 0.9 + 0.5 * hh(i, 3), ph = (t + hh(i, 4) * per) % per;
    if (ph < 0.12) glowAt(out, -90 + 190 * hh(i, 5) + 8 * (Math.floor(t / per) % 5), 4, z0 - 3 + 8 * hh(i, 6), 12, 1.6 * (1 - ph / 0.12), "255,210,120");
  }
};
const streaks = (out: Stage, t: number, n = 4) => {
  for (let i = 0; i < n; i++) {
    const per = 1.6 + hh(i, 7), u = ((t + hh(i, 8) * per) % per) / per;
    const x = -30 + 70 * hh(i, 9) + 20 * u, y = 30 + 25 * Math.sin(Math.PI * (0.3 + 0.5 * u)), z = 140 - 120 * u;
    out.fx.push({ key: "streak", cw: 512, ch: 64, draw: (p) => fxStreak(p), x, y, z: Z(z), w: 8, h: 1, glow: 1.2, rot: -0.35 });
  }
};
const shot = (id: number, t: number, cam: CamInfo, out: Stage) => {
  const a = t0(id);
  switch (id) {
    case 1: {
      const helm = t < T_SLAP1;
      yardPair(out, cam, t, T_SLAP1, helm, say("TUK", t, "grin", "laugh"), t > T_SLAP1 ? say("MIL", t, "dazed", "fear_o") : say("MIL", t, "nervous", "fear_o"));
      helmetFly(out, t);
      if (t > T_SLAP1 && t < T_SLAP1 + 2.6) { const k = q((t * 0.8) % 1, 16); out.fx.push({ key: `stars|${k}`, cw: 420, ch: 220, draw: (p) => fxStarsC(p, k), x: MX, y: 2.05, z: Z(YZ - 0.05), w: 0.6, h: 0.32 }); }
      break;
    }
    case 2: {
      const tf = T_SLAP1 + 0.08; // freeze frame
      yardPair(out, cam, tf, T_SLAP1, false, "laugh", "dazed");
      helmetFly(out, tf);
      const pop = (d: number) => easeBack(clamp01((t - a - d) / 0.35));
      const p1 = pop(0.25), p2 = pop(1.9);
      if (p1 > 0) fx(out, "tag|tuk", 640, 200, (p) => fxTag(p, "PVT. TUCKER"), TX - 0.05, 2.02, YZ - 0.3, 0.62 * p1, 0.19 * p1);
      if (p2 > 0) fx(out, "tag|mil", 640, 200, (p) => fxTag(p, "PVT. MILLS", "#9fd4ff"), MX + 0.15, 2.08, YZ - 0.3, 0.62 * p2, 0.19 * p2);
      break;
    }
    case 3: {
      stand(out, cam, W_G(0, true), 18, 7.6, { expr: "neutral" }, 4.7);
      stand(out, cam, W_TUK, TX, YZ, { expr: "grin" }); stand(out, cam, W_MIL, MX, YZ, { expr: "smile" });
      break;
    }
    case 4: {
      const goof = Math.floor((t - a) * 2.2) % 2 === 0;
      stand(out, cam, W_TUK, TX, YZ, { expr: goof ? "laugh" : "whistle", wave: 0.5 + 0.5 * Math.sin(t * 9), headTilt: 8 * Math.sin(t * 4) });
      stand(out, cam, W_MIL, MX, YZ, { expr: "disgust" });
      break;
    }
    case 5: {
      stand(out, cam, W_TUK, TX, YZ, { expr: "grin" });
      const up = t > LA(10) - 0.1;
      stand(out, cam, W_MIL, MX, YZ, { expr: say("MIL", t, up ? "pained" : "nervous", "plead_o"), reach: up ? -78 : undefined });
      break;
    }
    case 6: stand(out, cam, W_TUK, TX, YZ, { expr: "smile", item: { k: "bible", up: 0.25 + 0.1 * Math.sin(t * 2) } }); break;
    case 7: {
      const give = tween(t, a + 0.4, a + 1.4);
      stand(out, cam, W_GMA, GX + 0.55, 2.0, { expr: say("GMA", t, "kind", "kind_o"), item: { k: "bible", up: 0.45 + 0.15 * give } });
      stand(out, cam, { i: 1, o: { ...bare(TUK), jacket: "#6f8a5a", pants: "#3b5b9a", belt: null, buttons: undefined }, okey: "tukyoung" }, GX - 0.5, 2.1, { expr: "smile_closed" });
      break;
    }
    case 8: stand(out, cam, W_TUK, TX, YZ, { expr: "neutral", look: 1, item: t < a + 1.6 ? { k: "bible", up: 0.3 * (1 - tween(t, a + 0.6, a + 1.5)) } : undefined }); break;
    case 9: {
      const ts = T_SLAP2, arm = slapArm(t, ts);
      stand(out, cam, W_TUK, TX, YZ, { expr: say("TUK", t, t > ts ? "pained" : "grin", "laugh"), headTilt: knock(t, ts, -1) });
      stand(out, cam, W_MIL, MX, YZ, { expr: say("MIL", t, t > ts ? "laugh" : "snarl", "grin"), reachL: arm });
      slapFx(out, t, ts, TX - 0.1, 1.75, YZ - 0.25);
      break;
    }
    case 10: {
      const sx = YX + 2.3;
      stand(out, cam, W_SGT, sx, YZ + 0.2, { expr: say("SGT", t, "stern", "snarl_o"), reach: t < LA(17) ? -20 + 10 * Math.sin(t * 8) : undefined });
      stand(out, cam, W_TUK, TX, YZ, { expr: say("TUK", t, "nervous", "grin"), reach: open("TUK", t) ? -60 : undefined });
      stand(out, cam, W_MIL, MX, YZ, { expr: "fear", headTilt: -6 });
      break;
    }
    case 11: {
      const turn = T_SLAP3 - 0.7;
      if (t < turn) stand(out, cam, W_SGT, YX + 2.0, YZ + 0.2, { expr: say("SGT", t, "stern", "snarl_o"), reach: open("SGT", t) ? -10 : undefined });
      else walker(out, cam, t, W_SGT, YX + 2.0 + Math.max(0, t - turn) * 0.9, YZ + 0.2, 1, (t - turn) * 0.9, "stern");
      const salute = t > LA(19) - 0.2 && t < T_SLAP3 - 0.4;
      const arm = slapArm(t, T_SLAP3);
      stand(out, cam, W_TUK, TX, YZ, { expr: say("TUK", t, t > T_SLAP3 ? "laugh" : "neutral", "shock"), reach: arm ?? (salute ? -125 : undefined) });
      stand(out, cam, W_MIL, MX, YZ, { expr: say("MIL", t, t > T_SLAP3 ? "dazed" : "neutral", "shock"), reachL: salute && t > LA(20) - 0.1 ? -125 : undefined, headTilt: knock(t, T_SLAP3, 1) });
      slapFx(out, t, T_SLAP3, MX + 0.1, 1.75, YZ - 0.25);
      break;
    }
    case 12: stand(out, cam, W_SGT, YX + 2.1, YZ + 0.2, { expr: say("SGT", t, "disgust", "snarl_o"), reachL: -95, headTilt: -10 }); break;
    case 13: wallTrio(out, cam, t, "neutral", "neutral", "stern"); break;
    case 14: wallTrio(out, cam, t, say("TUK", t, "smile", "grin"), "smile", say("CPT", t, "neutral", "kind_o")); break;
    case 15: wallTrio(out, cam, t, "nervous", "nervous", say("CPT", t, "stern", "snarl_o")); break;
    case 16: wallTrio(out, cam, t, say("TUK", t, "neutral", "kind_o"), "neutral", "stern"); break;
    case 17: {
      const off = t > T_HELM_OFF, bored = t > LA(30) - 0.6;
      stand(out, cam, off ? W_TUKb : W_TUKr, WX - 0.15, WZ, { expr: bored ? "sleep" : "stern", item: off ? { k: "helmet", up: 0.1 } : undefined, headTilt: bored ? 10 : 0 });
      stand(out, cam, off ? W_MILb : W_MILr, WX + 0.75, WZ, { expr: bored ? "weak" : "stern", item: off ? { k: "helmet", up: 0.1 } : undefined, headTilt: bored ? -8 : 0 });
      break;
    }
    case 18: {
      const arm = slapArm(t, T_SLAP4);
      sit(out, cam, W_TUKb, WX - 0.15, WZ + 0.1, 0.2, { expr: say("TUK", t, t > T_SLAP4 ? "laugh" : "sleep", "grin"), reach: arm });
      sit(out, cam, W_MILb, WX + 0.75, WZ + 0.1, 0.2, { expr: say("MIL", t, t > T_SLAP4 ? "dazed" : "smile", "kind_o"), headTilt: knock(t, T_SLAP4, 1) });
      slapFx(out, t, T_SLAP4, WX + 0.8, 1.15, WZ - 0.15);
      fx(out, "helmet|0", 300, 220, (p) => fxHelmet(p, 0), WX - 0.75, 0.13, WZ - 0.2, 0.36, 0.26);
      fx(out, "helmet|0", 300, 220, (p) => fxHelmet(p, 0), WX + 1.4, 0.13, WZ - 0.2, 0.36, 0.26);
      break;
    }
    case 19: {
      const look = t > LA(35) - 0.2;
      sit(out, cam, W_TUKb, WX - 0.15, WZ + 0.1, 0.2, { expr: say("TUK", t, "smile", "kind_o") });
      sit(out, cam, W_MILb, WX + 0.75, WZ + 0.1, 0.2, { expr: say("MIL", t, look ? "nervous" : "smile", "fear_o"), reach: look ? -40 : undefined, look: look ? 1 : 0 });
      for (const tf of [T_FAR, T_FAR + 0.8, LA(36) + 0.6, LA(36) + 1.3, LA(36) + 1.6, LA(36) + 2.0]) { const u = t - tf; if (u >= 0 && u < 0.35) glowAt(out, -10 + 40 * hh(Math.round(tf * 10), 2), 21, RIDGE_Z + 6, 22, 1.8 * (1 - u / 0.35), "255,210,120"); }
      if (t > LA(36) + 1.4) streaks(out, t, 3);
      break;
    }
    case 20: {
      const yell = t > T_INCOMING - 0.1;
      if (t < LA(38) - 0.5) {
        sit(out, cam, W_TUKb, WX - 0.15, WZ + 0.1, 0.2, { expr: yell ? say("TUK", t, "shock", "fear_o") : "nervous" });
        sit(out, cam, W_MILb, WX + 0.75, WZ + 0.1, 0.2, { expr: yell ? "shock" : "nervous" });
      }
      allBooms(out, t); streaks(out, t, 4);
      break;
    }
    case 21: {
      if (t < LA(40) - 0.1) {
        stand(out, cam, W_SGT, -4.2, 2.6, { expr: say("SGT", t, "snarl", "snarl_o"), reach: -50 + 25 * Math.sin(t * 9), item: { k: "flashlight", up: 0.5, glow: 1 } });
        walker(out, cam, t, W_G(1, true), -9 + (t - a) * 3.2, 1.2, 1, (t - a) * 3.2, "fear_o", undefined, true);
        walker(out, cam, t, W_G(2, true), -12 + (t - a) * 3.0, 0.4, 1, (t - a) * 3.0 + 0.7, "fear", undefined, true);
        walker(out, cam, t, W_G(3, true), 2 - (t - a) * 3.1, 1.8, -1, (t - a) * 3.1 + 0.3, "fear_o", undefined, true);
      } else {
        const tm = say("TUK", t, "fear", "fear_o"), ml = say("MIL", t, "fear", "fear_o");
        stand(out, cam, W_TUKb, WX - 0.15, WZ, { expr: tm, reach: -30 + 40 * Math.sin(t * 7), reachL: -30 + 40 * Math.sin(t * 7 + 1.5), headTilt: 10 * Math.sin(t * 5) });
        stand(out, cam, W_MILb, WX + 0.75, WZ, { expr: ml, reach: -40 + 30 * Math.sin(t * 8 + 2), reachL: -40 + 30 * Math.sin(t * 8), headTilt: -10 * Math.sin(t * 6) });
      }
      allBooms(out, t);
      break;
    }
    case 22: {
      stand(out, cam, W_TUKb, WX - 0.15, WZ, { expr: "shock" });
      stand(out, cam, W_MILb, WX + 0.75, WZ, { expr: say("MIL", t, "shock", "fear_o") });
      armyFlash(out, t, 8); streaks(out, t, 5); allBooms(out, t);
      break;
    }
    case 23: {
      const x = runX(t);
      if (x < BUNK_X - 0.4) {
        walker(out, cam, t, W_TUKb, x, 2.4, 1, (t - a) * 3.4, "fear_o", undefined, true);
        walker(out, cam, t, W_MILb, x - 1.1, 2.1, 1, (t - a) * 3.4 + 0.6, "fear", undefined, true);
      }
      stand(out, cam, W_SGT, BUNK_X + 1.25, BUNK_Z - 0.7, { expr: say("SGT", t, "snarl", "snarl_o"), reachL: -20 + 40 * Math.sin(t * 10) });
      allBooms(out, t);
      break;
    }
    case 24: {
      if (t < LA(46) + 0.2) {
        sit(out, cam, W_MILb, -6.0, 2.3, 0.2, { expr: say("MIL", t, "pained", "cry_o"), reach: -60, reachL: -40 });
        stand(out, cam, W_TUKb, -5.3, 2.5, { expr: say("TUK", t, "fear", "fear_o"), reachL: 20 });
      } else {
        const x = Math.min(BUNK_X - 0.5, dragX(t)), d = (t - LA(46)) * 1.25;
        walker(out, cam, t, W_TUKb, x + 0.35, 2.3, 1, d, say("TUK", t, "pained", "fear_o"));
        walker(out, cam, t, W_MILb, x - 0.2, 2.5, 1, d * 0.6 + 0.3, "pained");
      }
      allBooms(out, t);
      break;
    }
    case 25: bunkerCast(out, cam, t, { tuk: { expr: say("TUK", t, "fear", "shock") } }); break;
    case 26: bunkerCast(out, cam, t, { tuk: { expr: "fear", headTilt: 6 }, mil: { expr: say("MIL", t, "cry", "cry_o") } }); break;
    case 27: {
      const found = t > T_FOUND;
      bunkerCast(out, cam, t, { tuk: { expr: found ? (t > LA(53) ? "kind" : "shock") : "fear", item: found ? { k: "bible", up: 0.35 + 0.25 * tween(t, T_FOUND, T_FOUND + 0.8), glow: t > LA(53) ? 0.5 : 0 } : undefined }, mil: { expr: "cry" } });
      if (t > LA(53)) bibleGlow(out, BX - 0.75, 1.05, BZ, tween(t, LA(53), LA(53) + 1));
      break;
    }
    case 28: {
      const op = t > T_OPEN;
      bunkerCast(out, cam, t, { tuk: { expr: say("TUK", t, "pray", "kind_o"), item: { k: "bible", up: op ? 0.85 : 0.6, glow: 0.8 } }, mil: { expr: "plead" } });
      bibleGlow(out, BX - 0.75, 1.05, BZ, 1);
      break;
    }
    case 29: {
      bunkerCast(out, cam, t, { tuk: { expr: say("TUK", t, t > LA(58) - 0.2 ? "pray" : "kind", t > LA(58) - 0.2 ? "pray_o" : "kind_o"), item: { k: "bible", up: 0.85, glow: 0.8 } }, mil: { expr: say("MIL", t, t > LA(58) ? "pray" : "shock", "fear_o") } });
      bibleGlow(out, BX - 0.75, 1.05, BZ, 1);
      break;
    }
    case 30: {
      const stage2 = t > LA(59) + 2.0 ? 2 : 1;
      bunkerCast(out, cam, t, { tuk: { expr: "pray", item: { k: "bible", up: 0.85, glow: 0.8 } }, mil: { expr: "pray" }, pray: stage2 });
      bibleGlow(out, BX - 0.75, 1.05, BZ, 1);
      break;
    }
    case 31: {
      FADE_FLASH.forEach((tf, i) => { const u = t - tf; if (u >= 0 && u < 0.6) glowAt(out, -40 + 25 * i, 3, 60 + 30 * i, 16 - 2 * i, (1.4 - 0.2 * i) * (1 - u / 0.6), "255,190,100"); });
      break;
    }
    case 32: {
      const out1 = t - a - 0.8;
      if (t < LA(64) - 0.1) {
        if (out1 > 0) walker(out, cam, t, W_TUKb, BUNK_X - 0.2 + out1 * 0.9, BUNK_Z - 0.4 - Math.min(1.2, out1 * 0.6), 1, out1 * 0.9, "neutral");
        if (out1 > 0.9) walker(out, cam, t, W_MILb, BUNK_X - 0.4 + (out1 - 0.9) * 0.8, BUNK_Z - 0.3 - Math.min(1.0, (out1 - 0.9) * 0.5), 1, (out1 - 0.9) * 0.6, "weak");
      } else {
        stand(out, cam, W_TUKb, BUNK_X + 0.6, BUNK_Z - 1.6, { expr: "dazed" });
        stand(out, cam, W_MILb, BUNK_X + 1.5, BUNK_Z - 1.5, { expr: say("MIL", t, "shock", "fear_o"), reach: -35 });
      }
      break;
    }
    case 33: {
      if (t > LA(66) + 0.2) {
        stand(out, cam, W_SGTb, WX - 2.0, WZ, { expr: "relief" });
        stand(out, cam, W_CPT, WX - 0.9, WZ, { expr: say("CPT", t, "shock", "kind_o"), item: { k: "radio", up: 0.75, glow: open("RAD", t) ? 1 : 0 } });
        stand(out, cam, W_TUKb, WX + 0.35, WZ, { expr: "shock" });
        stand(out, cam, W_MILb, WX + 1.35, WZ, { expr: "relief_open", reach: -100 + 10 * Math.sin(t * 6), reachL: -100 + 10 * Math.sin(t * 6 + 1) });
      } else stand(out, cam, W_TUKb, WX - 0.15, WZ, { expr: "shock" });
      break;
    }
    case 34: wallTrio(out, cam, t, "relief", "relief", say("CPT", t, "shock", "kind_o"), false); break;
    case 35: {
      stand(out, cam, W_CPT, WX - 0.9, WZ, { expr: "shock" });
      stand(out, cam, W_TUKb, WX + 0.35, WZ, { expr: say("TUK", t, "kind", "kind_o"), item: { k: "bible", up: 0.8, glow: 0.4 } });
      bibleGlow(out, WX + 0.6, 1.45, WZ, 0.6);
      break;
    }
    case 36: case 37: {
      stand(out, cam, W_TUKr, WX - 0.15, WZ, { expr: "stern", look: -1 });
      stand(out, cam, W_MILr, WX + 0.75, WZ, { expr: "stern", look: 1 });
      break;
    }
    case 38: {
      const arm = slapArm(t, T_SLAP5);
      stand(out, cam, arm !== undefined ? W_TUK : W_TUKr, WX - 0.15, WZ, { expr: say("TUK", t, t > T_SLAP5 ? "laugh" : "grin", "grin"), reach: arm });
      stand(out, cam, t > LA(75) - 0.2 && t < T_SLAP5 ? W_MIL : W_MILr, WX + 0.75, WZ, { expr: say("MIL", t, t > T_SLAP5 ? "dazed" : "grin", "kind_o"), headTilt: knock(t, T_SLAP5, 1) });
      slapFx(out, t, T_SLAP5, WX + 0.85, 1.75, WZ - 0.25);
      if (t > LA(77) - 1.4) {
        const u = t - (LA(77) - 1.4), x = Math.max(WX + 2.3, WX + 4.5 - u * 2.6);
        if (x > WX + 2.31) walker(out, cam, t, W_SGT, x, WZ - 0.3, -1, u * 2.6, "snarl", undefined, true);
        else stand(out, cam, W_SGT, x, WZ - 0.3, { expr: say("SGT", t, "snarl", "snarl_o"), reachL: -20 });
      }
      break;
    }
  }
};
/** spinning cartoon stars over a dazed head, 420 x 220 */
const fxStarsC = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const an = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(an), y = 110 + 40 * Math.sin(an), pts: [number, number][] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = ((k * 36 - 90) * Math.PI) / 180; pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};
const easeBack = (u: number) => { const c = 1.7; return u <= 0 ? 0 : 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };

/** everything with a face in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  LNAME = SHOTS[id - 1].light;
  NOW = t;
  findSun(cam, SUN);
  shot(id, t, cam, out);
  return out;
};
export { FPS, smooth, clamp01 };
void [LB, RIDGE_Z, T_QUIET, T_HIT, t1, fxBurst, fxNote, BUNK_Z, D0 as unknown as V3];
