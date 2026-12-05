// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxShadow, fxContact, fxNote, Outfit, Expr, FrontOpts, SideOpts, Item } from "./toon";
import { FPS, D0, SHOTS, V3, smooth, clamp01, lerp, LA, LB, PX, QX, HX, BENCH, CAFE_X, T_DIE_T, T_OPEN, T_CLOSE, walkX, shoutX, runX, groomAt, backX, t0 } from "./story";
import { fxInvite, fxZzz, fxKit, fxHalo } from "./props";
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
const PRU: Outfit = { jacket: "#2a2840", dress: "#2a2840", pants: "#2a2840", boots: "#1d1b26", hat: "cloth", cloth: "#1f1d2b", band: "#f7f3ea", skin: "#f2c9a6", teeth: true, collar: "#f7f3ea", bag: "#a9773f" };
const TIF: Outfit = { jacket: "#ff6fae", dress: "#ff6fae", pants: "#ff6fae", boots: "#f4f1ea", hat: "hair", hair: "#f6d36b", bun: true, lashes: true, lips: "#ff3d7f", skin: "#f5c9a0" };
const BRE: Outfit = { jacket: "#58b37a", pants: "#3b5b9a", boots: "#f08a2c", hat: "hair", hair: "#7a3e1e", glasses: "#2b2230", freckles: true, skin: "#e8b48a", build: "stout" };
const GRM: Outfit = { jacket: "#2b2f45", pants: "#2b2f45", boots: "#1a1a22", hat: "hair", hair: "#2a1c14", skin: "#c99067", buttons: "#f4f1ea" };
const BRIDE: Outfit = { jacket: "#ffffff", dress: "#ffffff", pants: "#ffffff", boots: "#f4f1ea", hat: "hair", hair: "#4a2e1e", bun: true, skin: "#f2c9a6" };
const SHT: Outfit = { jacket: "#5a6578", pants: "#3a4150", boots: "#1a1a22", hat: "hair", hair: "#c9772f", skin: "#f5c9a0" };
const CSH: Outfit = { jacket: "#3f8f5a", pants: "#2f3a4a", boots: "#1a1a22", hat: "cap", cap: "#e2453c", moustache: "#4a3020", skin: "#e6b98f", build: "stout" };
const GUESTS: Outfit[] = [
  { jacket: "#7b5ac9", dress: "#7b5ac9", pants: "#7b5ac9", boots: "#3a2a22", hat: "hair", hair: "#2a1c14", skin: "#c99067" },
  { jacket: "#3f7fd0", pants: "#2f3a4a", boots: "#1a1a22", hat: "hair", hair: "#d8b46a", skin: "#f5c9a0" },
  { jacket: "#f2c94c", dress: "#f2c94c", pants: "#f2c94c", boots: "#5a3b2a", hat: "hair", hair: "#5a3b2a", skin: "#e8b48a", bun: true },
  { jacket: "#e2453c", pants: "#3a4150", boots: "#1a1a22", hat: "hair", hair: "#3a3a3a", skin: "#b98058", moustache: "#2a2020" },
];
const W_PRU: Who = { i: 1, o: PRU, okey: "pru" };
const W_TIF: Who = { i: 2, o: TIF, okey: "tif" };
const W_BRE: Who = { i: 3, o: BRE, okey: "bre" };
const W_GRM: Who = { i: 4, o: GRM, okey: "grm" };
const W_BRIDE: Who = { i: 5, o: BRIDE, okey: "bride" };
const W_SHT: Who = { i: 6, o: SHT, okey: "sht" };
const W_CSH: Who = { i: 7, o: CSH, okey: "csh" };
const W_G = (k: number): Who => ({ i: 10 + k, o: GUESTS[k % GUESTS.length], okey: "g" + k });

/** mouth open on this frame for a speaker (from the voice envelope) */
const open = (who: string, t: number) => MOUTH[who]?.[Math.round(t * FPS)] === "1";
/** expression while (not) talking: `shut` when the mouth is closed, `o` on open frames */
const say = (who: string, t: number, shut: Expr, o: Expr): Expr => (open(who, t) ? o : shut);
const tween = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
const FRONT = { side: false, mirror: false };
/** a lit lantern's halo near the hand: front view (side=false) or side view facing dir (+1 right / -1 left) */
const halo = (out: Stage, cam: CamInfo, x: number, y: number, z: number, up: number, glow: number, side = false, dir = 1) => {
  if (glow <= 0.02) return;
  const r = cam.right, ux = side ? dir * (70 + 60 * up) : 60 + 110 * up, uy = side ? 975 - (590 - 230 * up) : 975 - (640 - 330 * up);
  const hx = x + r.x * ux * SU, hz = z + r.z * ux * SU, hy = y + uy * SU;
  const tx = cam.pos.x - hx, tz = cam.pos.z - hz, tl = Math.hypot(tx, tz) || 1;
  out.fx.push({ key: "halo", cw: 256, ch: 256, draw: (p) => fxHalo(p), x: hx + (tx / tl) * 0.25, y: hy, z: hz + (tz / tl) * 0.25, w: 1.1, h: 1.1, glow: 0.9 * glow });
};
const stand = (out: Stage, cam: CamInfo, who: Who, x: number, z: number, fo: FrontOpts, y = D0) => {
  out.places.push(person(cam, who, x, y, Z(z), FRONT, { mode: "stand", blink: lidAt(NOW, who.i), ...fo }, {}));
  if (fo.item?.k === "lantern") halo(out, cam, x, y, Z(z), fo.item.up ?? 0, fo.item.glow ?? 0);
  if (fo.mode !== "sit") blob(out, x, y, Z(z));
};
/** seated on the bench: hips on the seat, feet on the ground */
const sit = (out: Stage, cam: CamInfo, who: Who, x: number, fo: FrontOpts) => stand(out, cam, who, x, BENCH[2] - 0.14, { mode: "sit", seat: 0.95, ...fo });
/** a walker: side view crossing the frame; dist = metres walked (phase); run = faster cadence + longer stride */
const walker = (out: Stage, cam: CamInfo, t: number, who: Who, x: number, z: number, dx: number, dist: number, expr: Expr, item?: Item, run = false) => {
  const v = viewOf(cam, x, Z(z), dx, 0), ph = (dist / (run ? 2.2 : 1.6)) % 1;
  const so: SideOpts = { mode: "march", phase: ph, expr, blink: lidAt(t, who.i), stomp: run ? 1 : 0.7, stride: run ? 1.35 : 1, item };
  out.places.push(person(cam, who, x, D0, Z(z), { side: true, mirror: v.mirror }, {}, so));
  if (item?.k === "lantern") halo(out, cam, x, D0, Z(z), item.up ?? 0, item.glow ?? 0, true, v.mirror ? -1 : 1);
  blob(out, x, D0, Z(z));
};
/** knocking on the door: side view, push mode, fists hammering */
const knock = (out: Stage, cam: CamInfo, t: number, who: Who, x: number, z: number, expr: Expr) => {
  const pose = 0.55 + 0.45 * Math.abs(Math.sin(t * 9));
  out.places.push(person(cam, who, x, D0, Z(z), { side: true, mirror: false }, {}, { mode: "push", pose, expr, blink: lidAt(t, who.i) }));
  blob(out, x, D0, Z(z));
};
const fx = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, x: number, y: number, z: number, w: number, h: number, soft = false) =>
  out.fx.push({ key, cw, ch, draw, x, y, z: Z(z), w, h, soft });
const zzz = (out: Stage, t: number, x: number, y: number, z: number, k: number) => {
  const u = q(((t * 0.45 + k * 0.37) % 1), 40);
  fx(out, `zzz|${u}`, 300, 300, (p) => fxZzz(p, u), x, y, z, 0.55, 0.55, true);
};
const notes = (out: Stage, t: number, x: number, y: number, z: number, n = 4) => {
  for (let i = 0; i < n; i++) {
    const u = (t * 0.5 + i / n) % 1, kind = i % 3;
    fx(out, `note|${kind}`, 200, 200, (p) => fxNote(p, kind, "#2a2240"), x + (i - n / 2) * 0.5 + Math.sin((t + i) * 2) * 0.15, y + u * 1.6, z, 0.32 * Math.sin(u * Math.PI) + 0.05, 0.32 * Math.sin(u * Math.PI) + 0.05, true);
  }
};

// ---------------- shot by shot ----------------
const DOOR_TIF: [number, number] = [-1.3, 3.5], DOOR_BRE: [number, number] = [-2.9, 3.3];
const doorScene = (out: Stage, cam: CamInfo, t: number, la: number) => {
  knock(out, cam, t, W_TIF, DOOR_TIF[0], DOOR_TIF[1], say("TIF", t, "fear", "fear_o"));
  const pl = t > la + 1.8 && t < la + 4.4;
  stand(out, cam, W_BRE, DOOR_BRE[0], DOOR_BRE[1], { expr: say("BRE", t, pl ? "plead" : "fear", "plead_o"), reach: -55 + 10 * Math.sin(t * 7), reachL: -55 + 10 * Math.sin(t * 7 + 1) });
};
const BX = BENCH[0];
const shot = (id: number, t: number, cam: CamInfo, out: Stage) => {
  const a = t0(id);
  switch (id) {
    case 1: doorScene(out, cam, t, LA(0)); break;
    case 2: doorScene(out, cam, t, LA(0)); break;
    case 3: stand(out, cam, W_PRU, PX, 1.2, { expr: "grin", wave: 0.5 + 0.5 * Math.sin(t * 7) }); break;
    case 4: {
      stand(out, cam, W_PRU, PX + 0.2, 1.4, { expr: t < LA(8) ? "smile" : "grin", item: { k: "umbrella", up: 0.55 } });
      fx(out, "kit", 300, 220, (p) => fxKit(p), PX - 3.6, 0.82, 2.0, 0.6, 0.44);
      break;
    }
    case 5: stand(out, cam, W_PRU, PX + 0.2, 1.2, { expr: say("PRU", t, "relief", "relief_open"), item: { k: "phone", up: 0.55, glow: 0.6 } }); break;
    case 6: {
      const k = t < LA(11) + 0.3 ? 0 : t < LA(11) + 3.4 ? 1 + tween(t, LA(11) + 0.3, LA(11) + 0.7) - 1 : t < LA(12) ? 2 : 3;
      const kk = t < LA(11) + 0.3 ? 0 : t < LA(11) + 3.4 ? tween(t, LA(11) + 0.3, LA(11) + 0.8) : t < LA(12) + 1.2 ? 1 + tween(t, LA(11) + 3.4, LA(11) + 3.9) : 2 + tween(t, LA(12) + 1.2, LA(12) + 1.7);
      void k;
      const wob = q((t * 1.5) % 1, 24), kq = q(kk, 20);
      fx(out, `invite|${kq}|${wob}`, 1600, 1000, (p) => fxInvite(p, kq, wob), PX - 3, 1.3, 0.8, 1.9, 1.19);
      break;
    }
    case 7: {
      const charged = tween(t, a + 0.4, a + 1.6), bat = t > LA(13) + 2.4;
      stand(out, cam, W_PRU, PX + 1.9, 1.5, { expr: say("PRU", t, "smile_closed", "kind_o"), item: bat ? { k: "battery", up: 0.45 } : { k: "lantern", up: 0.35, glow: charged } });
      break;
    }
    case 8: case 9: case 10: case 11: {
      const flash = (t * 0.8) % 1 < 0.06 ? 1 : 0;
      stand(out, cam, W_PRU, CAFE_X - 1.2, 2.2, { expr: say("PRU", t, "smile", "kind_o"), item: { k: "lantern", up: 0, glow: 0 } });
      stand(out, cam, W_TIF, CAFE_X + 0.15, 2.2, { expr: say("TIF", t, id === 9 ? "grin" : "smile", "laugh"), item: { k: "phone", up: id === 11 && t > LA(18) ? 0.4 : 1, glow: id === 11 ? 0 : flash } });
      const chew = Math.floor(t * 5) % 2 === 0;
      stand(out, cam, W_BRE, CAFE_X + 1.5, 2.2, { expr: say("BRE", t, chew ? "smile_closed" : "whistle", "grin"), item: { k: "chips", up: 0.1 } });
      if (flash && id !== 11) fx(out, "flash", 400, 400, (p) => fxBurst(p, 0.4, "#ffffff"), CAFE_X + 0.15 + 0.35, 2.1, 2.0, 0.6, 0.6, true);
      break;
    }
    case 12: {
      const x = walkX(t), d = t - a;
      walker(out, cam, t, W_PRU, x, 1.6, 1, d * 1.15, "smile", { k: "lantern", up: 0, glow: 0 });
      walker(out, cam, t, W_TIF, x - 1.15, 1.75, 1, d * 1.15 + 0.4, "grin", { k: "phone", up: 0.8 });
      walker(out, cam, t, W_BRE, x - 2.3, 1.6, 1, d * 1.15 + 0.8, "smile_closed", { k: "chips", up: 0 });
      break;
    }
    case 13: {
      stand(out, cam, W_PRU, -1.5, 2.6, { expr: "neutral", look: 1, item: { k: "lantern", up: 0, glow: 0 } });
      stand(out, cam, W_TIF, 0.5, 2.8, { expr: "neutral", item: { k: "phone", up: 0.5 } });
      stand(out, cam, W_BRE, 1.6, 2.6, { expr: "whistle", item: { k: "chips", up: 0.1 } });
      break;
    }
    case 14: {
      stand(out, cam, W_TIF, 0.5, 2.8, { expr: say("TIF", t, "grin", "laugh"), item: { k: "lantern", up: 1, glow: 1 } });
      stand(out, cam, W_PRU, -1.0, 3.0, { expr: "neutral", item: { k: "lantern", up: 0, glow: 0 } });
      break;
    }
    case 15: stand(out, cam, W_BRE, -2.9, 2.75, { expr: "nervous", tilt: 24, item: { k: "lantern", up: 0, glow: 1 } }); break;
    case 16: stand(out, cam, W_PRU, -1.5, 2.6, { expr: "kind", item: { k: "lantern", up: 0.15, glow: 0 } }); break;
    case 17: case 18: {
      sit(out, cam, W_PRU, BX - 0.85, { expr: say("PRU", t, "kind", "kind_o"), item: { k: "lantern", up: 0, glow: 0 } });
      sit(out, cam, W_TIF, BX, { expr: say("TIF", t, "disgust", "fear_o"), item: { k: "lantern", up: 0, glow: 0.35 } });
      sit(out, cam, W_BRE, BX + 0.85, { expr: say("BRE", t, "smile_closed", "grin"), item: { k: "chips", up: 0.2 } });
      break;
    }
    case 19: {
      sit(out, cam, W_PRU, BX - 0.85, { expr: "sleep", headTilt: 14, item: { k: "lantern", up: 0, glow: 0 } });
      sit(out, cam, W_TIF, BX, { expr: "sleep", headTilt: -16, item: { k: "lantern", up: 0, glow: 0.12 } });
      sit(out, cam, W_BRE, BX + 0.85, { expr: "sleep", headTilt: -12 });
      zzz(out, t, BX - 0.55, 1.5, BENCH[2] - 0.3, 0); zzz(out, t, BX + 0.3, 1.55, BENCH[2] - 0.3, 1); zzz(out, t, BX + 1.1, 1.45, BENCH[2] - 0.3, 2);
      break;
    }
    case 20: walker(out, cam, t, W_SHT, shoutX(t), 1.2, -1, (t - a) * 3.2, say("SHT", t, "grin", "laugh"), { k: "phone", up: 0.9, glow: 1 }, true); break;
    case 21: {
      const up = t > LA(34) - 0.1;
      if (up) stand(out, cam, W_PRU, BX - 0.85, BENCH[2] - 0.45, { expr: say("PRU", t, "shock", "shock"), item: { k: "lantern", up: 0.6, glow: tween(t, LA(34), LA(34) + 0.4) } });
      else sit(out, cam, W_PRU, BX - 0.85, { expr: "sleep", headTilt: 14, item: { k: "lantern", up: 0, glow: 0 } });
      sit(out, cam, W_TIF, BX, { expr: t > LA(34) + 0.6 ? "shock" : "sleep", headTilt: t > LA(34) + 0.6 ? 0 : -16, item: { k: "lantern", up: 0, glow: 0.1 } });
      sit(out, cam, W_BRE, BX + 0.85, { expr: t > LA(34) + 0.9 ? "shock" : "sleep", headTilt: t > LA(34) + 0.9 ? 0 : -12 });
      break;
    }
    case 22: {
      const fl = t < T_DIE_T ? 0.6 * (0.5 + 0.5 * Math.sin(t * 40)) * (Math.sin(t * 13) > -0.2 ? 1 : 0.1) : 0;
      stand(out, cam, W_TIF, -1.9, 2.6, { expr: say("TIF", t, "fear", "fear_o"), item: { k: "lantern", up: 0.45, glow: fl } });
      stand(out, cam, W_BRE, -0.7, 2.6, { expr: say("BRE", t, t > LA(36) ? "plead" : "fear", t > LA(36) ? "plead_o" : "fear_o"), item: { k: "lantern", up: 0.45, glow: 0 } });
      break;
    }
    case 23: stand(out, cam, W_PRU, -2.85, 2.6, { expr: say("PRU", t, "plead", "plead_o"), item: { k: "lantern", up: 0.3, glow: 1 } }); break;
    case 24: {
      stand(out, cam, W_PRU, -0.6, 2.6, { expr: "plead", item: { k: "lantern", up: 0.3, glow: 1 } });
      const x = runX(t);
      if (x < -0.55) { stand(out, cam, W_TIF, -1.1, 2.4, { expr: "fear" }); stand(out, cam, W_BRE, -0.2, 2.2, { expr: "fear" }); }
      walker(out, cam, t, W_TIF, Math.max(0.2, x + 0.8), 2.0, 1, (t - a) * 3.6, "fear", undefined, true);
      walker(out, cam, t, W_BRE, Math.max(-0.6, x), 1.7, 1, (t - a) * 3.6 + 0.6, "fear_o", undefined, true);
      break;
    }
    case 25: {
      stand(out, cam, W_TIF, QX - 0.6, 1.9, { expr: say("TIF", t, "fear", "fear_o"), reach: -40 + 25 * Math.sin(t * 10), reachL: -40 + 25 * Math.sin(t * 10 + 2) });
      const jerky = t > LA(41) - 0.3;
      stand(out, cam, W_BRE, QX - 1.2, 2.2, { expr: say("BRE", t, jerky ? "lick" : "nervous", "grin"), item: jerky ? { k: "jerky", up: 0.6 } : undefined });
      stand(out, cam, W_CSH, QX + 1.8, 3.0, { expr: say("CSH", t, "neutral", "kind_o") });
      break;
    }
    case 26: {
      stand(out, cam, W_CSH, QX + 1.8, 3.0, { expr: say("CSH", t, "neutral", "kind_o") });
      const dec = t > LA(44) + 0.7;
      stand(out, cam, W_TIF, QX + 0.7, 2.0, { expr: say("TIF", t, dec ? "shock" : "nervous", dec ? "shock" : "fear_o"), item: { k: "battery", up: 0.5 } });
      stand(out, cam, W_BRE, QX - 0.1, 2.1, { expr: say("BRE", t, "nervous", "plead_o"), item: { k: "jerky", up: 0.3 } });
      break;
    }
    case 27: {
      const g = groomAt(t), inside = g[2] > 2.9;
      if (g[2] < 5.2) {
        if (!inside) walker(out, cam, t, W_GRM, g[0], g[2], 1, (t - a) * 1.75, "grin");
        else stand(out, cam, W_GRM, g[0], g[2], { expr: "grin", mode: "stroll", phase: (t * 1.2) % 1 });
      }
      const pin = T_OPEN + 1.7, pu = t - pin;
      if (pu < 0) stand(out, cam, W_PRU, -1.6, 2.4, { expr: t > T_OPEN - 2.2 ? "grin" : "smile", item: { k: "lantern", up: tween(t, a + 0.6, a + 1.6), glow: 1 } });
      else { const px = lerp(-1.6, -0.3, clamp01(pu / 0.9)), pz = 2.4 + Math.max(0, pu - 0.9) * 1.2; if (pz < 5.2) stand(out, cam, W_PRU, px, pz, { expr: "grin", mode: "stroll", phase: (t * 1.4) % 1, item: { k: "lantern", up: 0.9, glow: 1 } }); }
      if (t > T_OPEN && t < T_CLOSE + 0.6) notes(out, t, 0, 2.0, 3.6, 3);
      break;
    }
    case 28: {
      const bob = (k: number) => 0.5 + 0.5 * Math.sin(t * 7 + k);
      stand(out, cam, W_PRU, HX - 0.6, 1.6, { expr: "laugh", wave: bob(0), item: { k: "lantern", up: 0.2, glow: 0.7 } });
      stand(out, cam, W_BRIDE, HX + 0.5, 2.0, { expr: "grin", wave: bob(1) });
      stand(out, cam, W_GRM, HX + 1.3, 2.1, { expr: "grin", mode: "stroll", phase: (t * 1.6) % 1 });
      [[-3.0, 2.6], [-1.9, 3.0], [2.9, 2.8], [3.8, 2.4]].forEach(([gx, gz], k) => stand(out, cam, W_G(k), HX + gx, gz, { expr: k % 2 ? "laugh" : "grin", mode: "stroll", phase: (t * 1.5 + k * 0.25) % 1, wave: k % 2 ? bob(k) : undefined }));
      notes(out, t, HX, 2.2, 2.4, 5);
      break;
    }
    case 29: {
      const x = backX(t);
      if (t < LA(50) - 0.2) {
        walker(out, cam, t, W_TIF, Math.max(-0.6, x), 1.8, -1, (t - a) * 3.0, "fear_o", { k: "lantern", up: 0.3, glow: 1 }, true);
        walker(out, cam, t, W_BRE, Math.max(0.3, x + 0.9), 1.6, -1, (t - a) * 3.0 + 0.5, "fear_o", { k: "lantern", up: 0.3, glow: 1 }, true);
      } else {
        stand(out, cam, W_TIF, -0.5, 3.2, { expr: "pained", item: { k: "lantern", up: 0.2, glow: 1 } });
        stand(out, cam, W_BRE, 0.5, 3.1, { expr: "pained", item: { k: "lantern", up: 0.2, glow: 1 } });
      }
      break;
    }
    case 30: doorScene(out, cam, t, LA(51)); break;
    case 31: doorScene(out, cam, t, LA(51)); break;
    case 32: {
      sit(out, cam, W_TIF, BX - 0.85, { expr: t > LA(59) ? "relief" : "cry" });
      sit(out, cam, W_PRU, BX, { expr: "kind", reach: 10, reachL: 10 });
      sit(out, cam, W_BRE, BX + 0.85, { expr: t > LA(59) + 1 ? "smile" : "cry" });
      break;
    }
    case 33: stand(out, cam, W_PRU, -1.5, 2.6, { expr: say("PRU", t, "grin", "laugh"), item: { k: "lantern", up: 1, glow: 1 } }); break;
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
void [PX, HX, LB, T_CLOSE];
type V3Dummy = V3;
