// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxShadow, fxContact, Outfit, Expr, FrontOpts, SideOpts } from "./toon";
import { FPS, D0, SHOTS, V3, smooth, clamp01, lerp, LA, LB, T_HIT, T_DIP_END, T_YANK, T_BANDAGE, VX, VZ, PX, travX, walkX, leaveX } from "./story";
import { donkey, fxBird, fxCoins, fxJar, fxDust, DK_W, DK_H, DK_G } from "./bible";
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
/** the donkey card: DK_W x DK_H design units, hooves at DK_G */
export const DONKEY_GEO = (() => { const g = new THREE.PlaneGeometry(DK_W * SU, DK_H * SU); g.translate(0, (DK_G - DK_H / 2) * SU, 0); return g; })();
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
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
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
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "donkey"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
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
let LNAME: "day" | "golden" = "day";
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
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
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


// ---------------- the cast of the parable ----------------
// All positions below are STORY coordinates (cameras on -z, +x reads left-to-right); Z() mirrors them into the world.
const Z = (z: number) => -z;
let NOW = 0;
const SK = { light: "#e2b28a", olive: "#d8a77c", warm: "#c99067", dark: "#b98058" };
const VIC: Outfit = { jacket: "#4f78b0", dress: "#4f78b0", pants: "#4f78b0", boots: "#7a5236", hat: "cloth", cloth: "#efe6d2", band: "#6b4a34", beard: "#4a3020", skin: SK.light, bag: "#a9773f" };
const HURT = (bandage: boolean): Outfit => ({ jacket: "#e6dcc8", pants: "#c98f68", boots: "#c98f68", hat: "hair", hair: "#3d2a1e", beard: "#4a3020", skin: SK.light, wound: !bandage, bandage });
const ROB = (v: number, bag = false): Outfit => ({ jacket: ["#5b4636", "#3e3a3f", "#6a3b2f"][v], pants: "#2f2a2c", boots: "#2a201a", hat: "cloth", cloth: ["#2f2a2c", "#4a3a30", "#3a3440"][v], band: "#1a1416", beard: "#1e1814", skin: [SK.warm, SK.olive, SK.dark][v], bag: bag ? "#a9773f" : undefined });
const PRIEST: Outfit = { jacket: "#f4f0e6", dress: "#f4f0e6", pants: "#e9e3d6", boots: "#8a6a4a", hat: "cloth", cloth: "#f7f3ea", band: "#c9a227", beard: "#a39d95", skin: "#ecc7a0", sash: "#3c5fa8", build: "stout" };
const LEVITE: Outfit = { jacket: "#d8c7a3", dress: "#d8c7a3", pants: "#cdbb95", boots: "#6b4a34", hat: "cloth", cloth: "#e4d6b6", band: "#3b4f8c", beard: "#4a3020", skin: "#e8bf96", sash: "#3b4f8c" };
const SAM: Outfit = { jacket: "#a8523a", dress: "#a8523a", pants: "#a8523a", boots: "#5a3b2a", hat: "cloth", cloth: "#ead9ae", band: "#5a3b2a", beard: "#3a2a20", skin: SK.warm, bag: "#7d5a3a" };
const INNK: Outfit = { jacket: "#6f8a4a", dress: "#6f8a4a", pants: "#6f8a4a", boots: "#5a3b2a", hat: "hair", hair: "#8a8580", beard: "#9a948c", skin: "#e6b98f", build: "stout" };
const W_VIC: Who = { i: 1, o: VIC, okey: "vic" };
const W_HURT: Who = { i: 1, o: HURT(false), okey: "hurt" };
const W_BAND: Who = { i: 1, o: HURT(true), okey: "band" };
const W_PRIEST: Who = { i: 2, o: PRIEST, okey: "priest" };
const W_LEV: Who = { i: 3, o: LEVITE, okey: "levite" };
const W_SAM: Who = { i: 4, o: SAM, okey: "sam" };
const W_INN: Who = { i: 5, o: INNK, okey: "inn" };
const W_ROB = (v: number, bag = false): Who => ({ i: 10 + v, o: ROB(v, bag), okey: `rob${v}${bag ? "b" : ""}` });

/** mouth open on this frame for a speaker (from the voice envelope) */
const open = (who: string, t: number) => MOUTH[who]?.[Math.round(t * FPS)] === "1";
const talk = (base: "plead" | "cry" | "kind" | "snarl" | "fear", who: string, t: number): Expr => (open(who, t) ? (`${base}_o` as Expr) : base);
const tween = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
const FRONT = { side: false, mirror: false };

const stand = (out: Stage, cam: CamInfo, who: Who, x: number, z: number, fo: FrontOpts, y = D0) => {
  out.places.push(person(cam, who, x, y, Z(z), FRONT, { mode: "stand", blink: lidAt(NOW, who.i), ...fo }, {}));
  blob(out, x, y, Z(z));
};
/** a walker: side view when crossing the frame, front view when coming at the camera; dist = metres walked (phase) */
const walker = (out: Stage, cam: CamInfo, t: number, who: Who, x: number, z: number, dx: number, dz: number, dist: number, expr: Expr, force?: "side" | "front") => {
  const v = viewOf(cam, x, Z(z), dx, -dz), side = force ? force === "side" : v.side, ph = (dist / 1.6) % 1;
  const fo: FrontOpts = { mode: "stroll", phase: ph, expr, blink: lidAt(t, who.i) };
  const so: SideOpts = { mode: "march", phase: ph, expr, blink: lidAt(t, who.i), stomp: 0.7, stride: force === "side" ? 1 : v.fs };
  out.places.push(person(cam, who, x, D0, Z(z), { side, mirror: v.mirror }, fo, so));
  blob(out, x, D0, Z(z));
};
/** the man lying in the road: an upright front drawing turned 90 degrees on the card, head toward screen-left.
 *  (x, z) is the middle of the body; the card pivots at the soles, 0.82 m to screen-right of it. */
const lying = (out: Stage, cam: CamInfo, t: number, who: Who, fo: FrontOpts, x = VX, z = VZ) => {
  // the card turns to face the camera about its own pivot, so place the pivot along the card's own x axis
  const yaw = Math.atan2(cam.pos.x - x, cam.pos.z - Z(z)), ax = Math.cos(yaw), az = -Math.sin(yaw);
  const pl = person(cam, who, x + ax * 0.72, D0 + 0.26, Z(z) + az * 0.72, FRONT, { mode: "stand", blink: lidAt(t, who.i), ...fo }, {});
  pl.roll = Math.PI / 2; pl.yaw = yaw;
  out.places.push(pl);
  const cc = hexOf(CONTACT[LNAME], 1);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x, y: D0 + 0.022, z: Z(z),
    w: 2.1, h: 0.75, flat: true, rot: Math.atan2(-az, ax) });
};
const DK_TIER = (d: number): [number, number, number] => (d < 4 ? [1500, 1950, 1.5] : d < 9 ? [800, 1040, 0.8] : [400, 520, 0.4]);
const donkeyAt = (out: Stage, cam: CamInfo, t: number, x: number, z: number, mirror: boolean, dist: number, walking: boolean, rider?: { who: Who; expr: Expr }, headDown = 0) => {
  const d = cam.pos.distanceTo(tmp.set(x, 1.2, Z(z))), size = DK_TIER(d), light = light2D(cam, mirror), ph = q((dist / 1.4) % 1, 24);
  const rb = rider ? lidAt(t, rider.who.i) : 0;
  const key = `DK|${ph}|${walking}|${light}|${q(headDown, 10)}|${rider ? rider.who.okey + rider.expr + rb : "-"}`;
  out.places.push({ key, x, y: D0, z: Z(z), mirror, geo: "donkey", size,
    draw: (p) => donkey(p, { phase: ph, walking, light, headDown, rider: rider ? { o: rider.who.o, expr: rider.expr, blink: rb } : undefined }) });
  const cc = hexOf(CONTACT[LNAME], 1), r = cam.right;
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x - r.x * (mirror ? -0.1 : 0.1), y: D0 + 0.02, z: Z(z), w: 1.7, h: 0.7, flat: true, rot: Math.atan2(-r.z, r.x) });
};
const fx = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, x: number, y: number, z: number, w: number, h: number, soft = false) =>
  out.fx.push({ key, cw, ch, draw, x, y, z: Z(z), w, h, soft });

// ---------------- shot by shot ----------------
const vicTalk = (t: number, rest: Expr = "weak") => (open("MAN", t) ? "plead_o" : rest) as Expr;

const shot = (id: number, t: number, cam: CamInfo, out: Stage) => {
  const a = SHOTS[id - 1].a / FPS;
  switch (id) {
    case 1: lying(out, cam, t, W_HURT, { expr: vicTalk(t, "plead"), reach: -28 + 4 * Math.sin(t * 9), look: 1 }); break;
    case 2: {
      lying(out, cam, t, W_HURT, { expr: "weak" });
      // the two holy men, far down the road, walking on; the rider on the horizon, coming
      walker(out, cam, t, W_PRIEST, 19 + (t - a) * 1.0, 0.6, 1, 0, t * 1.0, "neutral", "side");
      walker(out, cam, t, W_LEV, 24 + (t - a) * 1.1, 0.2, 1, 0, t * 1.1, "neutral", "side");
      if (t > LA(2) - 0.2) { const x = 52 - (t - LA(2)) * 1.0; donkeyAt(out, cam, t, x + 1.5, 0.3, true, t, true); walker(out, cam, t, W_SAM, x, 0.1, -1, 0, t, "neutral", "side"); }
      break;
    }
    case 3: case 4: { const x = travX(t); walker(out, cam, t, W_VIC, x, 0.3, 1, 0, x + 15, id === 3 ? "smile" : "whistle", "side"); break; }
    case 5: {
      const x = -2.6 + (t - a) * 1.05;
      walker(out, cam, t, W_VIC, x, -0.4, 1, 0, x + 15, "whistle", "side");
      ([[0.15, 3.05, 0], [0.85, 3.35, 1], [1.5, 2.95, 2]] as const).forEach(([rx, rz, v]) =>
        stand(out, cam, W_ROB(v), rx, rz, { expr: v === 1 ? "smile" : "snarl", look: -1, facing: -1 }, D0 - 0.5));
      break;
    }
    case 6: {
      if (t < T_DIP_END - 0.03) {
        const hit = t >= T_HIT, du = clamp01((t - a) / 0.4), hop = Math.sin(Math.PI * du) * 0.55;
        const vExpr: Expr = hit ? "dazed" : open("MAN", t) ? "fear_o" : t > LA(5) ? "fear" : "shock";
        stand(out, cam, W_VIC, 0.05, 0.3, { expr: vExpr, tilt: hit ? 22 : 0, headTilt: hit ? 10 : 0, look: t < LA(6) ? -1 : 0 });
        const r1 = lerp(-3.2, -0.85, du), r2 = lerp(3.4, 0.95, du), r3z = lerp(5.5, 2.3, du);
        stand(out, cam, W_ROB(0), r1, 0.9, { expr: talk("snarl", "ROB", t), facing: 1, look: 1, reach: t > LA(5) ? 8 : undefined }, D0 + hop);
        const punch = t > T_HIT - 0.16 && t < T_HIT + 0.3;
        stand(out, cam, W_ROB(1), r2, 1.0, { expr: "snarl", facing: -1, look: -1, reachL: punch ? -12 : t > LA(6) ? 40 : undefined, tilt: punch ? -9 : 0 }, D0 + hop);
        stand(out, cam, W_ROB(2), 0.2, r3z, { expr: "snarl", look: 0 }, D0 + hop * 0.6);
        if (hit && t < T_HIT + 0.4) { const u = q((t - T_HIT) / 0.4, 30); fx(out, `burst${u}`, 500, 500, (p) => fxBurst(p, u), 0.0, 1.45, 0.1, 1.4, 1.4); }
      } else {
        lying(out, cam, t, W_HURT, { expr: t < LA(7) + 2.5 ? "dazed" : "pained" });
        [0, 1, 2].forEach((v) => { const x = 0.4 + (t - T_DIP_END) * 1.7 - v * 0.9 + v * v * 0.2, z = 1.0 + v * 0.5;
          walker(out, cam, t, W_ROB(v, v === 0), x, z, 1, 0, x * 1.3, v === 0 ? "grin" : "laugh", "side"); });
        const u = q(clamp01((t - T_DIP_END) / 0.8), 20);
        if (u < 1) fx(out, `dust${u}`, 300, 300, (p) => fxDust(p, u), 1.4, 0.5, 1.0, 2.4, 2.4, true);
      }
      break;
    }
    case 7: {
      lying(out, cam, t, W_HURT, { expr: vicTalk(t), reach: open("MAN", t) || t < LB(8) ? 20 : undefined });
      const w = t * 0.9, fl = q((t * 1.4) % 1, 12);
      fx(out, `bird${fl}`, 400, 200, (p) => fxBird(p, fl), VX + 2.2 * Math.cos(w), 2.9 + 0.3 * Math.sin(w * 2), VZ + 1.8 + 1.4 * Math.sin(w), 2.2, 1.1);
      break;
    }
    case 8: {
      const reach = lerp(70, -12, tween(t, LA(10) - 0.2, LA(10) + 0.25));
      lying(out, cam, t, W_HURT, { expr: open("MAN", t) ? "plead_o" : "plead", reach });
      const arrive = LA(10) + 1.3, x = lerp(9.5, 0.7, clamp01((t - a) / (arrive - a)));
      if (t < arrive) walker(out, cam, t, W_PRIEST, x, 1.15, -1, 0, t * 1.25, "neutral");
      else stand(out, cam, W_PRIEST, x, 1.15, { expr: "disgust", facing: -1, look: -1 });
      break;
    }
    case 9: {
      const after = t >= T_YANK, k = after ? Math.exp(-(t - T_YANK) * 9) : 0;
      lying(out, cam, t, W_HURT, { expr: after ? (t < T_YANK + 0.25 ? "shock" : "cry") : "plead", reach: after ? lerp(-6, 72, tween(t, T_YANK, T_YANK + 0.3)) : -6 });
      const go = LA(11) + 0.4;
      if (t < go) stand(out, cam, W_PRIEST, -0.45 + (after ? 0.25 * (1 - k) : 0), 1.25 + (after ? 0.3 * (1 - k) : 0), { expr: "disgust", facing: -1, look: -1, tilt: after ? 12 * k : 0 });
      else {
        const u = tween(t, go, go + 1.0), x = lerp(-0.2, 0.6, u) + Math.max(0, t - go - 1.0) * 0.6, z = lerp(1.55, 3.2, u);
        walker(out, cam, t, W_PRIEST, x, z, u < 1 ? 0.5 : 1, u < 1 ? 1 : 0, (t - go) * 0.9, "disgust", u < 1 ? undefined : "side");
      }
      break;
    }
    case 10: {
      const arrive = LA(13) + 1.4, leave = LA(13) + 4.3;
      lying(out, cam, t, W_HURT, { expr: open("MAN", t) ? "plead_o" : t > leave ? "cry" : "plead", reach: t < leave + 0.5 ? -18 : 60 });
      if (t < arrive) { const x = lerp(-6.8, -0.5, (t - a) / (arrive - a)); walker(out, cam, t, W_LEV, x, 1.3, 1, 0, x + 7, "neutral", "side"); }
      else if (t < leave) stand(out, cam, W_LEV, -0.5, 1.3, { expr: "nervous", look: Math.sin((t - arrive) * 2.6) > 0 ? 1 : -1, tilt: 6 * tween(t, arrive, arrive + 1.5) });
      else { const x = -0.5 + (t - leave) * 2.3, z = lerp(1.3, 2.9, tween(t, leave, leave + 0.8)); walker(out, cam, t, W_LEV, x, z, 1, 0.3, (t - leave) * 2.3, "nervous", "side"); }
      break;
    }
    case 11: lying(out, cam, t, W_HURT, { expr: talk("cry", "MAN", t), look: 0 }); break;
    case 12: {
      lying(out, cam, t, W_HURT, { expr: t > LB(15) - 2 ? "fear" : "weak" });
      const stop = a + 4.6, x = lerp(8.5, 1.9, clamp01((t - a) / (stop - a)));
      if (t < stop) { donkeyAt(out, cam, t, x + 1.45, 0.75, true, t * 1.4, true); walker(out, cam, t, W_SAM, x, 0.55, -1, 0, t * 1.4, "neutral", "side"); }
      else { donkeyAt(out, cam, t, x + 1.45, 0.75, true, 0, false, undefined, 0.4); stand(out, cam, W_SAM, x, 0.55, { expr: "nervous", facing: -1, look: -1 }); }
      break;
    }
    case 13: {
      const knelt = t > LA(17) - 0.25;
      lying(out, cam, t, W_HURT, { expr: open("MAN", t) ? "fear_o" : t > LB(17) ? "relief" : "fear", look: 1 });
      donkeyAt(out, cam, t, 3.4, 1.4, true, 0, false, undefined, 0.5);
      if (knelt) out.places.push(person(cam, W_SAM, 0.05, D0, Z(1.0), FRONT, { mode: "sit", expr: talk("kind", "SAM", t), facing: -1, look: -1, blink: lidAt(t, 4), reachL: 35 }, {}));
      else stand(out, cam, W_SAM, 1.9, 0.55, { expr: "nervous", facing: -1, look: -1 });
      break;
    }
    case 14: {
      const band = t > T_BANDAGE;
      lying(out, cam, t, band ? W_BAND : W_HURT, { expr: band ? "relief" : "weak" });
      donkeyAt(out, cam, t, 3.0, 1.6, true, 0, false, undefined, 0.6);
      const wrap = band ? 15 * Math.sin(t * 8) : 0;
      out.places.push(person(cam, W_SAM, 0.0, D0, Z(0.95), FRONT, { mode: "sit", expr: "kind", facing: -1, look: -1, blink: lidAt(t, 4), reachL: 30 + wrap, reach: band ? 40 - wrap : undefined }, {}));
      blob(out, 0, D0, Z(0.95));
      const pa = LA(18) + 1.2, pb = pa + 2.4;
      if (t > pa && t < pb) { const pour = t > pa + 0.3 && t < pb - 0.2; fx(out, `jar${pour}`, 300, 500, (p) => fxJar(p, pour ? 95 : 40, pour), -0.75, 0.75, 0.6, 0.45, 0.75); }
      break;
    }
    case 15: {
      const x = walkX(t);
      donkeyAt(out, cam, t, x, 0.5, false, x * 1.0 + 5, true, { who: W_BAND, expr: "sleep" });
      walker(out, cam, t, W_SAM, x + 1.55, 0.3, 1, 0, x + 5, "kind", "side");
      break;
    }
    case 16: {
      stand(out, cam, W_INN, PX + 0.85, 3.55, { expr: LA(20) < t ? "smile" : "neutral", facing: -1, look: -1 });
      stand(out, cam, W_SAM, PX - 0.55, 3.2, { expr: talk("kind", "SAM", t), facing: 1, look: 1, reach: t > LA(19) + 1.2 ? 5 : undefined });
      donkeyAt(out, cam, t, PX - 2.0, 4.1, false, 0, false, { who: W_BAND, expr: "sleep" }, 0.3);
      if (t > LA(19) + 1.3) { const g = q((t * 2) % 1, 8); fx(out, `coins${g}`, 220, 160, (p) => fxCoins(p, g), PX + 0.12, 1.12, 3.05, 0.22, 0.16); }
      break;
    }
    case 17: {
      out.places.push(person(cam, W_BAND, PX - 1.95, D0, Z(3.75), FRONT, { mode: "sit", expr: open("MAN", t) ? "plead_o" : t > LB(22) ? "relief" : "plead", facing: 1, look: 1, blink: lidAt(t, 1) }, {}));
      blob(out, PX - 1.95, D0, Z(3.75));
      stand(out, cam, W_SAM, PX - 0.65, 3.25, { expr: talk("kind", "SAM", t), facing: -1, look: -1 });
      donkeyAt(out, cam, t, PX + 0.9, 3.9, false, 0, false, undefined, 0.2);
      break;
    }
    case 18: {
      const x = leaveX(t), moving = t > a + 0.6;
      out.places.push(person(cam, W_BAND, PX - 1.95, D0, Z(3.75), FRONT, { mode: "sit", expr: "relief", facing: 1, look: 1, blink: lidAt(t, 1), wave: t > a + 1.5 && t < a + 6 ? Math.sin(t * 7) : undefined }, {}));
      blob(out, PX - 1.95, D0, Z(3.75));
      donkeyAt(out, cam, t, x, 1.5, false, x * 1.0, moving);
      if (moving) walker(out, cam, t, W_SAM, x + 1.45, 1.25, 1, 0, x, "kind", "side");
      else stand(out, cam, W_SAM, x + 1.45, 1.25, { expr: "kind", facing: -1, look: -1 });
      break;
    }
  }
};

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
