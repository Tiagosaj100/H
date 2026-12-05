// A modern street at the edge of downtown: asphalt, curbs, sidewalks, pastel apartment blocks with window grids,
// trees, parked cars, street lamps, the cream stone wedding hall with its double door and string lights, a cafe and a
// corner store. Far away on the same ground: Prudence's apartment (PX), the store's inside (QX), the party (HX).
// Built in WORLD coordinates (world z = -story z); helpers below take STORY z so the layout reads like story.ts.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, Kit, quad } from "./build";
import { ctex, cloudHD, rng, brick, planksHD, stoneHD, rep } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, D0, SHOTS, camAt, camStory, ShotDef, V3, PX, QX, HX, HALL_Z, BENCH, CAFE_X, STORE_X, T_OPEN, T_CLOSE, T_OUT0, T_OUT1, clamp01, smooth } from "./story";

export const loadKit = async (): Promise<Kit> => ({});

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
/** sun per shot, relative to the shot camera (az 0 = straight ahead) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  3: { az: 120, el: 40 }, 4: { az: 120, el: 40 }, 5: { az: 120, el: 40 }, 6: { az: 120, el: 40 }, 7: { az: 120, el: 40 },
  12: { az: 140, el: 18 }, 13: { az: 150, el: 18 }, 14: { az: 150, el: 18 }, 15: { az: 150, el: 18 }, 16: { az: 150, el: 18 },
  25: { az: 150, el: 70 }, 26: { az: 150, el: 70 }, 28: { az: 130, el: 60 }, 32: { az: 150, el: 16 }, 33: { az: 150, el: 18 },
};

// ---------------- geometry helpers (story z) ----------------
/** box from story corners: x0..x1, y0..y1, story z0..z1 */
const boxS = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => boxGeo(V(x0, y0, -z1), V(x1, y1, -z0), tile);
/** a vertical quad facing the camera side (story -z), at story z, spanning x0..x1, y0..y1 */
const faceS = (x0: number, x1: number, y0: number, y1: number, zs: number, u = 1, v = 1) => quad(V(x0, y0, -zs), V(x1, y0, -zs), V(x1, y1, -zs), V(x0, y1, -zs), u, v);
const groundS = (x0: number, x1: number, z0: number, z1: number, y: number, u: number, v: number) => {
  const g = new THREE.BufferGeometry(), a = -z1, b = -z0;
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, b, x1, y, b, x1, y, a, x0, y, b, x1, y, a, x0, y, a], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
};
const cyl = (r0: number, r1: number, h: number, n = 16) => new THREE.CylinderGeometry(r1, r0, h, n, 1, false).translate(0, h / 2, 0);
const atS = (x: number, y: number, zs: number) => new THREE.Matrix4().makeTranslation(x, y, -zs);

// ---------------- painted textures ----------------
const asphalt = () => ctex("asphalt", 1024, 1024, (g, r) => {
  g.fillStyle = "#5d6070"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 200; i++) { const x = r() * 1024, y = r() * 1024, rr = 30 + r() * 90; g.fillStyle = r() < 0.5 ? "rgba(70,72,86,0.25)" : "rgba(110,112,126,0.2)"; g.beginPath(); g.ellipse(x, y, rr, rr * 0.6, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? "rgba(40,40,50,0.4)" : "rgba(160,160,170,0.35)"; g.fillRect(r() * 1024, r() * 1024, 3, 3); }
});
const laneTex = () => ctex("lane", 512, 128, (g) => { g.clearRect(0, 0, 512, 128); g.fillStyle = "#f2f0e6"; g.fillRect(40, 44, 300, 40); });
const sidewalk = () => ctex("sidewalk", 512, 512, (g, r) => {
  g.fillStyle = "#c9c4bd"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = ["#cdc8c1", "#c4bfb8", "#d1ccc5", "#c7c2bb"][y * 2 + x]; g.fillRect(x * 256 + 3, y * 256 + 3, 250, 250); }
  g.strokeStyle = "rgba(90,84,80,0.55)"; g.lineWidth = 5; for (const k of [0, 256, 512]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "rgba(120,114,108,0.35)" : "rgba(240,236,230,0.4)"; g.fillRect(r() * 512, r() * 512, 2, 2); }
});
const plaster = (key: string, col: string) => ctex("plaster" + key, 512, 512, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) { const x = r() * 512, y = r() * 512, rr = 20 + r() * 60; g.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.035)" : "rgba(255,255,255,0.05)"; g.beginPath(); g.ellipse(x, y, rr, rr * 0.7, r() * 3, 0, 7); g.fill(); }
});
/** a 4 x 3 window grid (one building cell = 9.6 m x 9 m), transparent between windows. lit: share of windows lit at night */
const windowsTex = (night: boolean, seed: number) => ctex(`win${night ? "N" : "D"}${seed}`, 512, 384, (g, r) => {
  g.clearRect(0, 0, 512, 384);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    const x = col * 128 + 30, y = row * 128 + 26, w = 68, h = 80;
    g.fillStyle = "#3a3346"; g.fillRect(x - 6, y - 6, w + 12, h + 12);
    const lit = r() < 0.6;
    if (night) {
      if (lit) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, "#ffd98a"); gr.addColorStop(1, "#ffb560"); g.fillStyle = gr; }
      else g.fillStyle = "#26304e";
    } else {
      const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, "#cfe6ff"); gr.addColorStop(0.5, "#86aee0"); gr.addColorStop(1, "#5d86c4"); g.fillStyle = gr;
    }
    g.fillRect(x, y, w, h);
    g.fillStyle = night && lit ? "rgba(140,80,40,0.55)" : "rgba(255,255,255,0.55)"; g.fillRect(x + w / 2 - 2, y, 4, h); g.fillRect(x, y + h * 0.45, w, 4);
    if (!night) { g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.moveTo(x + 6, y + h - 8); g.lineTo(x + 26, y + 6); g.lineTo(x + 36, y + 6); g.lineTo(x + 16, y + h - 8); g.fill(); }
    g.fillStyle = "#e8e2d6"; g.fillRect(x - 10, y + h + 6, w + 20, 8); // sill
  }
});
const tilesTex = () => ctex("tiles", 512, 512, (g, r) => {
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? "#e9e6df" : "#dcd8cf"; g.fillRect(x * 128, y * 128, 128, 128); }
  g.strokeStyle = "rgba(120,110,100,0.4)"; g.lineWidth = 3; for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
  for (let i = 0; i < 300; i++) { g.fillStyle = "rgba(150,140,130,0.25)"; g.fillRect(r() * 512, r() * 512, 2, 2); }
});
const wallpaper = () => ctex("wallpaper", 512, 512, (g) => {
  g.fillStyle = "#e6dcef"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(160,130,190,0.22)"; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 64 + (y % 2) * 32 + 16, y * 64 + 16, 7, 0, 7); g.fill(); }
});
const awningTex = (a: string, b: string) => ctex("awn" + a + b, 256, 64, (g) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? a : b; g.fillRect(k * 32, 0, 32, 64); } });

/** cameras in story coordinates (sampled from every shot) so scenery never blocks a lens */
const CAM_XZ: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (const s of SHOTS) for (let f = s.a; f < s.b; f += 15) { const c = camStory(s.id, f); out.push([c.pos[0], c.pos[2]]); }
  return out;
})();
const clearOf = (x: number, zs: number, rad: number) => CAM_XZ.every(([cx, cz]) => Math.hypot(cx - x, cz - zs) > rad + 1.2);

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#e2d6c0", 25, 420);
  private sunDisc: THREE.Sprite;
  private stars: THREE.Points;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden" | "night", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  // dynamic bits
  private winMats: { m: THREE.MeshBasicMaterial; day: THREE.Texture; night: THREE.Texture; out: number }[] = [];
  private lampMats: THREE.MeshBasicMaterial[] = [];
  private hallGlow: THREE.MeshBasicMaterial[] = [];
  private bulbMat: THREE.MeshBasicMaterial;
  private doorL: THREE.Group; private doorR: THREE.Group; private doorGlow: THREE.Mesh;
  private storeGlow: THREE.MeshBasicMaterial;

  constructor(_kit: Kit) {
    const R = this.root, M: Record<string, THREE.Material> = {};
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunDisc.frustumCulled = false; this.sunDisc.layers.set(NOINK); R.add(this.sunDisc);
    // stars (night only): points on the upper sky dome, moved with the camera
    { const r = rng(91), p: number[] = [];
      for (let i = 0; i < 900; i++) { const a = r() * Math.PI * 2, el = 0.08 + Math.asin(r()) * 0.95; p.push(Math.cos(a) * Math.cos(el) * 1000, Math.sin(el) * 1000, Math.sin(a) * Math.cos(el) * 1000); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 1.6, 1.8), size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false }));
      this.stars.frustumCulled = false; this.stars.layers.set(NOINK); this.stars.renderOrder = -0.95; R.add(this.stars); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)), night: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.night.cloud)) };
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3, d = 640 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 40, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials ----
    M.asphalt = lam("asphalt", () => ({ map: rep(asphalt(), 1, 1) }));
    M.walk = lam("sidewalk", () => ({ map: rep(sidewalk(), 1, 1) }));
    M.curb = lam("curb", () => ({ color: "#b9b4ad" }));
    M.hall = lam("hallStone", () => ({ map: rep(stoneHD("hallStone", ["#efe3cc", "#e8dbc2", "#f3e9d6", "#e2d4ba"], "#c7b79c"), 1, 1) }));
    M.hallTrim = lam("hallTrim", () => ({ color: "#f6efe2" }));
    M.door = lam("hallDoor", () => ({ color: "#7a4a2e" }));
    M.doorDark = lam("hallDoorDark", () => ({ color: "#5c3520" }));
    M.brass = lam("brass", () => ({ color: "#d9b25a" }));
    M.brick = lam("brickWall", () => ({ map: rep(brick(), 1, 1) }));
    const walls = ["#f2c7b4", "#bfe0d6", "#f4e1a8", "#cfd4ef", "#e9b7c4", "#d8e8b9", "#f1d2a6"].map((c, i) => lam("wall" + i, () => ({ map: rep(plaster("w" + i, c), 1, 1) })));
    M.roofTrim = lam("roofTrim", () => ({ color: "#e9e3d8" }));
    M.trunk = lam("trunk", () => ({ color: "#7d5a40" }));
    M.leafA = lam("leafA", () => ({ color: "#5fae52", flatShading: true }));
    M.leafB = lam("leafB", () => ({ color: "#4f9a49", flatShading: true }));
    M.metal = lam("lampMetal", () => ({ color: "#3a4150" }));
    M.wood = lam("benchWood", () => ({ color: "#b07a48" }));
    M.pot = lam("pot", () => ({ color: "#c46a3c" }));
    M.tire = lam("tire", () => ({ color: "#26262e" }));
    M.glass = lam("carGlass", () => ({ color: "#9cc4e8" }));
    const carCols = ["#e2453c", "#3f7fd0", "#f2c94c", "#9b7fd4", "#f4f1ea", "#4fae8a"].map((c, i) => lam("car" + i, () => ({ color: c })));
    M.awningCafe = lam("awnCafe", () => ({ map: awningTex("#d84a3a", "#f6eee2") }));
    M.awningStore = lam("awnStore", () => ({ map: awningTex("#2f8f5a", "#f6eee2") }));
    M.table = lam("cafeTable", () => ({ color: "#f4f1ea" }));
    M.floorWood = lam("floorWood", () => ({ map: rep(planksHD(), 1, 1) }));
    M.wallpaper = lam("wallpaper", () => ({ map: rep(wallpaper(), 1, 1) }));
    M.blanket = lam("blanket", () => ({ color: "#f2a7b8" }));
    M.sheet = lam("sheet", () => ({ color: "#f7f3ea" }));
    M.furn = lam("furniture", () => ({ color: "#c99a6a" }));
    M.tiles = lam("tiles", () => ({ map: rep(tilesTex(), 1, 1) }));
    M.storeWall = lam("storeWall", () => ({ color: "#eef0f2" }));
    M.shelf = lam("shelf", () => ({ color: "#d9dde2" }));
    const goods = ["#e2453c", "#f2c94c", "#3f7fd0", "#4fae5a", "#f08a2c", "#9b5fd4", "#f4f1ea"].map((c, i) => lam("goods" + i, () => ({ color: c })));
    M.counter = lam("counter", () => ({ color: "#3f8f5a" }));
    M.partyWall = lam("partyWall", () => ({ color: "#f5e6d8" }));
    M.partyFloor = lam("partyFloor", () => ({ map: rep(planksHD(), 1, 1) }));
    M.cloth = lam("tablecloth", () => ({ color: "#ffffff" }));
    M.cake = lam("cake", () => ({ color: "#fff6ea" }));
    M.frosting = lam("frosting", () => ({ color: "#f7c6d9" }));

    const b = new Batch(), r = rng(7), bIn = new Batch(), bFar = new Batch();
    // ---- the street (runs along x): sidewalk z -1..12, curb, road z -11..-1 (lowered), far sidewalk ----
    b.add(groundS(-400, 400, -1, 30, D0, 800 / 2.0, 31 / 2.0), M.walk);
    b.add(groundS(-400, 400, -11, -1, D0 - 0.14, 800 / 8, 10 / 8), M.asphalt);
    b.add(groundS(-400, 400, -14, -11, D0, 800 / 2.0, 3 / 2.0), M.walk);
    b.add(groundS(-1600, 1600, -1600, -14, D0 - 0.02, 400, 200), M.walk);
    b.add(groundS(-1600, 1600, 30, 1600, D0 - 0.02, 400, 200), M.walk);
    for (const zc of [-1, -11]) b.add(boxS(-400, D0 - 0.14, zc - 0.12, 400, D0 + 0.01, zc + 0.12), M.curb);
    { // lane dashes
      const lm = new THREE.MeshBasicMaterial({ map: laneTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
      lm.map!.wrapS = THREE.RepeatWrapping; const g = groundS(-400, 400, -6.12, -5.88, D0 - 0.13, 800 / 6, 1);
      const m = new THREE.Mesh(g, lm); m.layers.set(NOINK); m.renderOrder = -0.7; R.add(m);
    }

    // ---- the wedding hall: facade at story z = HALL_Z, x -7..7, 8 m tall ----
    const hz = HALL_Z;
    b.add(boxS(-7, D0, hz, -1.05, 8, hz + 12, 2), M.hall);
    b.add(boxS(1.05, D0, hz, 7, 8, hz + 12, 2), M.hall);
    b.add(boxS(-1.05, 3.05, hz, 1.05, 8, hz + 12, 2), M.hall);
    b.add(boxS(-1.05, D0, hz + 1.2, 1.05, 3.05, hz + 12, 2), M.hall); // back of the door niche
    b.add(boxS(-7.2, 7.7, hz - 0.25, 7.2, 8.15, hz + 12), M.hallTrim); // cornice
    b.add(boxS(-7.1, D0, hz - 0.12, 7.1, 0.35, hz + 0.2), M.hallTrim); // plinth
    b.add(boxS(-1.35, D0, hz - 0.18, -1.05, 3.35, hz + 0.1), M.hallTrim); b.add(boxS(1.05, D0, hz - 0.18, 1.35, 3.35, hz + 0.1), M.hallTrim);
    b.add(boxS(-1.35, 3.05, hz - 0.2, 1.35, 3.45, hz + 0.1), M.hallTrim); // lintel
    for (const s of [-1, 1]) { // potted shrubs by the door
      b.add(cyl(0.26, 0.32, 0.5, 14), M.pot, atS(s * 2.05, D0, hz - 0.3));
      b.add(new THREE.IcosahedronGeometry(0.42, 1), M.leafA, atS(s * 2.05, D0 + 0.82, hz - 0.3));
    }
    // hall windows (glow warm at golden / night)
    const hallWinM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }); this.hallGlow.push(hallWinM);
    for (const wx of [-5, -3, 3, 5]) for (const wy of [1.3, 4.6]) {
      b.add(boxS(wx - 0.62, D0 + wy - 0.12, hz - 0.08, wx + 0.62, D0 + wy + 1.9, hz + 0.05), M.hallTrim);
      const w = new THREE.Mesh(faceS(wx - 0.5, wx + 0.5, D0 + wy, D0 + wy + 1.7, hz - 0.1), hallWinM); R.add(w);
    }
    // the double door: two leaves hinged at x = +-1.0 (story z hz + 0.15), opening inward
    const glowIn = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.9) }); this.hallGlow.push(glowIn);
    this.doorGlow = new THREE.Mesh(faceS(-1.05, 1.05, D0, 3.05, hz + 1.15), glowIn); R.add(this.doorGlow);
    const leaf = (side: number) => {
      const g = new THREE.Group(); g.position.set(side * 1.0, D0, -(hz + 0.15));
      const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); };
      const x0 = side > 0 ? -1.0 : 0, x1 = side > 0 ? 0 : 1.0;
      add(boxGeo(V(x0, 0, -0.03), V(x1, 3.0, 0.05)), M.door);
      for (const [ya, yb] of [[0.35, 1.35], [1.6, 2.75]]) add(boxGeo(V(x0 + 0.14, ya, 0.05), V(x1 - 0.14, yb, 0.08)), M.doorDark);
      add(new THREE.SphereGeometry(0.05, 10, 8).translate(side > 0 ? -0.86 : 0.86, 1.45, 0.1), M.brass);
      R.add(g); return g;
    };
    this.doorL = leaf(-1); this.doorR = leaf(1);
    // string lights: two sagging strands across the facade + bulbs
    this.bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.8) });
    const wire = lam("wire", () => ({ color: "#2a2430" }));
    for (const [xa, xb, y0, sag] of [[-6.6, -0.2, 3.9, 0.55], [0.2, 6.6, 3.9, 0.55], [-6.6, 6.6, 6.9, 0.8]] as const) {
      const n = Math.round((xb - xa) / 0.45);
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = xa + (xb - xa) * t, y = y0 - sag * 4 * t * (1 - t);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), this.bulbMat); bulb.position.set(x, y - 0.06, -(hz - 0.18)); bulb.layers.set(NOINK); R.add(bulb);
        if (i < n) { const t2 = (i + 1) / n, x2 = xa + (xb - xa) * t2, y2 = y0 - sag * 4 * t2 * (1 - t2), L = Math.hypot(x2 - x, y2 - y);
          b.add(new THREE.CylinderGeometry(0.008, 0.008, L, 4).rotateZ(Math.atan2(y2 - y, x2 - x) - Math.PI / 2).translate((x + x2) / 2, (y + y2) / 2, -(hz - 0.18)), wire); }
      }
    }
    // the bench (seat centre BENCH, back toward the hall)
    { const [bx, , bzs] = BENCH;
      b.add(boxS(bx - 1.0, 0.42, bzs - 0.25, bx + 1.0, 0.48, bzs + 0.22), M.wood);
      b.add(boxS(bx - 1.0, 0.55, bzs + 0.22, bx + 1.0, 0.95, bzs + 0.28), M.wood);
      for (const s of [-0.85, 0.85]) { b.add(boxS(bx + s - 0.04, D0, bzs - 0.22, bx + s + 0.04, 0.45, bzs - 0.16), M.metal); b.add(boxS(bx + s - 0.04, D0, bzs + 0.2, bx + s + 0.04, 0.95, bzs + 0.26), M.metal); }
    }
    // street lamps along the curb (heads glow at night)
    const lampHead = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }); this.lampMats.push(lampHead);
    for (let x = -96; x <= 96; x += 16) {
      const lx = x + 8.6, zs = -0.55;
      if (!clearOf(lx, zs, 0.4)) continue;
      b.add(cyl(0.07, 0.05, 4.3, 8), M.metal, atS(lx, D0, zs));
      b.add(boxS(lx - 0.04, 4.2, zs - 0.6, lx + 0.04, 4.28, zs), M.metal);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8).scale(1, 0.6, 1), lampHead); h.position.set(lx, 4.1, -(zs - 0.62)); h.layers.set(NOINK); R.add(h);
    }
    // trees in the sidewalk (not in front of the hall, the cafe or the store, nor near a lens)
    for (let x = -100; x <= 100; x += 9) {
      const tx = x + 4.5, zs = -0.45;
      if (Math.abs(tx) < 8.5 || (tx > -21 && tx < -5) || Math.abs(tx - CAFE_X) < 5 || Math.abs(tx - STORE_X) < 6 || !clearOf(tx, zs, 1.6)) continue;
      b.add(cyl(0.16, 0.12, 2.6, 8), M.trunk, atS(tx, D0, zs));
      b.add(new THREE.IcosahedronGeometry(1.35, 1), (x / 9) % 2 ? M.leafA : M.leafB, atS(tx, D0 + 3.4, zs));
      b.add(new THREE.IcosahedronGeometry(0.95, 1), M.leafA, atS(tx + 0.6, D0 + 4.1, zs + 0.3));
    }
    // parked cars on the road edge (story z -2.1), only where no lens is near
    const car = (x: number, zs: number, ci: number) => {
      if (!clearOf(x, zs, 2.6)) return;
      const m = carCols[ci % carCols.length], y = D0 - 0.14;
      b.add(boxS(x - 2.1, y + 0.32, zs - 0.85, x + 2.1, y + 1.05, zs + 0.85), m);
      b.add(boxS(x - 1.2, y + 1.05, zs - 0.78, x + 0.9, y + 1.65, zs + 0.78), m);
      b.add(boxS(x - 1.12, y + 1.1, zs - 0.8, x + 0.82, y + 1.58, zs + 0.8), M.glass);
      for (const wx of [-1.35, 1.35]) for (const wz of [-0.86, 0.86]) b.add(cyl(0.34, 0.34, 0.22, 14).rotateX(Math.PI / 2).translate(0, 0.34, 0), M.tire, atS(x + wx, y, zs + wz - Math.sign(wz) * 0.11));
    };
    let ci = 0;
    for (let x = -90; x <= 90; x += 7.5) { const cx = x + r() * 2; if (Math.abs(cx) < 10 || Math.abs(cx - CAFE_X) < 6 || r() < 0.3) continue; car(cx, -2.2, ci++); }
    for (let x = -90; x <= 90; x += 8) { if (r() < 0.45) continue; car(x + r() * 2, -9.6, ci++); }

    // ---- apartment blocks on both sides of the street ----
    const block = (x0: number, x1: number, zs: number, h: number, wi: number, back = false) => {
      const wm = walls[wi % walls.length], z0 = back ? zs - 10 : zs, z1 = back ? zs : zs + 10, bb = back ? bFar : b;
      bb.add(boxS(x0, D0, z0, x1, h, z1, 2), wm);
      bb.add(boxS(x0 - 0.15, h, z0 - 0.15, x1 + 0.15, h + 0.35, z1 + 0.15), M.roofTrim);
      if (back) return;
      b.add(boxS(x0, D0, zs - 0.08, x1, 0.6, zs), M.roofTrim);
      const cellsX = (x1 - x0) / 2.4, cellsY = (h - 1.2) / 3;
      const seed = Math.floor(Math.abs(x0 * 7 + h)) % 4;
      const day = windowsTex(false, seed), night = windowsTex(true, seed);
      for (const tx of [day, night]) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; }
      const m = new THREE.MeshBasicMaterial({ map: day, transparent: true, alphaTest: 0.5, color: new THREE.Color(1, 1, 1) });
      const g = faceS(x0 + 0.1, x1 - 0.1, D0 + 1.2, h - 0.1, zs - 0.03, cellsX / 4, cellsY / 3);
      const mesh = new THREE.Mesh(g, m); mesh.layers.set(NOINK); R.add(mesh);
      this.winMats.push({ m, day, night, out: T_OUT0 + r() * (T_OUT1 - T_OUT0) });
    };
    let x = -110, wi = 0;
    while (x < 110) {
      const w = 7.2 + Math.floor(r() * 3) * 2.4, h = 7.2 + Math.floor(r() * 4) * 3;
      const x0 = x, x1 = x + w;
      x = x1 + 0.0;
      if (x1 > -7.3 && x0 < 7.3) { x = 7.3; continue; } // the hall
      if (x1 > CAFE_X - 4 && x0 < CAFE_X + 4) { if (x0 < CAFE_X - 4) block(x0, CAFE_X - 4, HALL_Z, h, wi++); x = CAFE_X + 4; continue; }
      if (x1 > STORE_X - 4 && x0 < STORE_X + 5) { if (x0 < STORE_X - 4) block(x0, STORE_X - 4, HALL_Z, h, wi++); x = STORE_X + 5; continue; }
      block(x0, x1, HALL_Z, h, wi++);
    }
    for (let xb = -110; xb < 110;) { const w = 9.6 + Math.floor(r() * 3) * 2.4, h = 10 + Math.floor(r() * 4) * 3; block(xb, xb + w, -14.5, h, wi++, true); xb += w; }
    // downtown towers far behind the hall
    for (let i = 0; i < 26; i++) { const tx = -220 + r() * 440, tz = 40 + r() * 120, w = 10 + r() * 18, h = 25 + r() * 70; bFar.add(boxS(tx, D0, tz, tx + w, h, tz + w, 4), walls[i % walls.length]); }

    // ---- the cafe (story x CAFE_X): two-storey front with a striped awning, small tables ----
    b.add(boxS(CAFE_X - 4, D0, HALL_Z, CAFE_X + 4, 7.5, HALL_Z + 10, 2), M.brick);
    b.add(boxS(CAFE_X - 4.1, 7.5, HALL_Z - 0.1, CAFE_X + 4.1, 7.8, HALL_Z + 10), M.roofTrim);
    const cafeWin = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }); this.hallGlow.push(cafeWin);
    R.add(new THREE.Mesh(faceS(CAFE_X - 3.4, CAFE_X - 0.6, D0 + 0.5, D0 + 2.6, HALL_Z - 0.03), cafeWin));
    R.add(new THREE.Mesh(faceS(CAFE_X + 0.6, CAFE_X + 3.4, D0 + 0.5, D0 + 2.6, HALL_Z - 0.03), cafeWin));
    b.add(boxS(CAFE_X - 0.5, D0, HALL_Z - 0.05, CAFE_X + 0.5, 2.5, HALL_Z + 0.02), M.door);
    { const g = new THREE.PlaneGeometry(8.2, 1.5).rotateX(-0.45).translate(CAFE_X, 3.3, -(HALL_Z - 0.6)); b.add(g, M.awningCafe); }
    for (const tx of [CAFE_X - 3.0, CAFE_X + 3.2]) { b.add(cyl(0.04, 0.04, 0.75, 8), M.metal, atS(tx, D0, 3.2)); b.add(cyl(0.38, 0.38, 0.04, 16), M.table, atS(tx, 0.75, 3.2)); }
    for (let k = 0; k < 2; k++) for (const wy of [4.0]) { const wx = CAFE_X - 2 + k * 4; b.add(boxS(wx - 0.6, wy, HALL_Z - 0.06, wx + 0.6, wy + 1.6, HALL_Z), M.roofTrim); R.add(new THREE.Mesh(faceS(wx - 0.5, wx + 0.5, wy + 0.1, wy + 1.5, HALL_Z - 0.08), cafeWin)); }

    // ---- the corner store front (story x STORE_X) ----
    b.add(boxS(STORE_X - 4, D0, HALL_Z, STORE_X + 5, 4.2, HALL_Z + 10, 2), walls[3]);
    b.add(boxS(STORE_X - 4.1, 4.2, HALL_Z - 0.1, STORE_X + 5.1, 4.5, HALL_Z + 10), M.roofTrim);
    this.storeGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) });
    R.add(new THREE.Mesh(faceS(STORE_X - 3.5, STORE_X + 4.5, D0 + 0.4, D0 + 2.9, HALL_Z - 0.03), this.storeGlow));
    { const g = new THREE.PlaneGeometry(9.2, 1.3).rotateX(-0.45).translate(STORE_X + 0.5, 3.4, -(HALL_Z - 0.55)); b.add(g, M.awningStore); }

    // ---- Prudence's apartment (PX): floor, three walls, window, bed, table, shelf (no shadows indoors) ----
    const ax = PX;
    bIn.add(groundS(ax - 6, ax + 6, -4, 3.2, D0 + 0.001, 12 / 2.5, 7.2 / 2.5), M.floorWood);
    bIn.add(boxS(ax - 6, D0, 3.2, ax + 6, 4.6, 3.5, 2), M.wallpaper);
    bIn.add(boxS(ax - 6.3, D0, -4, ax - 6, 4.6, 3.5, 2), M.wallpaper);
    bIn.add(boxS(ax + 6, D0, -4, ax + 6.3, 4.6, 3.5, 2), M.wallpaper);
    bIn.add(boxS(ax - 6, D0, 3.15, ax + 6, 0.14, 3.2), M.roofTrim);
    const skyWin = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.35, 1.5) });
    bIn.add(boxS(ax - 1.3, 1.0, 3.12, ax + 1.3, 2.6, 3.2), M.roofTrim);
    R.add(new THREE.Mesh(faceS(ax - 1.18, ax + 1.18, 1.1, 2.5, 3.1), skyWin));
    bIn.add(boxS(ax - 0.03, 1.1, 3.05, ax + 0.03, 2.5, 3.1), M.roofTrim); bIn.add(boxS(ax - 1.18, 1.77, 3.05, ax + 1.18, 1.83, 3.1), M.roofTrim);
    bIn.add(boxS(ax - 5.2, D0, 1.2, ax - 2.6, 0.45, 3.1), M.furn); bIn.add(boxS(ax - 5.15, 0.45, 1.25, ax - 2.65, 0.62, 3.05), M.sheet);
    bIn.add(boxS(ax - 5.15, 0.6, 1.25, ax - 3.3, 0.68, 3.05), M.blanket); bIn.add(boxS(ax - 5.2, 0.45, 2.95, ax - 2.6, 1.2, 3.1), M.furn);
    bIn.add(boxS(ax + 1.4, 0.72, 1.7, ax + 2.6, 0.78, 2.6), M.furn);
    for (const lx of [1.48, 2.52]) for (const lz of [1.78, 2.52]) bIn.add(boxS(ax + lx - 0.03, D0, lz - 0.03, ax + lx + 0.03, 0.72, lz + 0.03), M.furn);
    bIn.add(boxS(ax + 3.2, 1.5, 3.0, ax + 5.2, 1.55, 3.18), M.furn);
    for (let k = 0; k < 6; k++) bIn.add(boxS(ax + 3.3 + k * 0.3, 1.55, 3.02, ax + 3.5 + k * 0.3, 1.8 + (k % 3) * 0.06, 3.15), goods[k]);
    bIn.add(cyl(0.22, 0.28, 0.45, 12), M.pot, atS(ax + 4.6, D0, 2.6)); bIn.add(new THREE.IcosahedronGeometry(0.45, 1), M.leafA, atS(ax + 4.6, D0 + 0.85, 2.6));
    bIn.add(boxS(ax - 2.02, 1.7, 3.12, ax - 1.98, 2.3, 3.16), M.trunk); bIn.add(boxS(ax - 2.2, 2.08, 3.12, ax - 1.8, 2.12, 3.16), M.trunk); // a little cross on the wall

    // ---- the corner store inside (QX): tiles, walls, shelves of goods, the counter ----
    const qx = QX;
    bIn.add(groundS(qx - 7, qx + 7, -4, 4.4, D0 + 0.001, 14 / 1.2, 8.4 / 1.2), M.tiles);
    bIn.add(boxS(qx - 7, D0, 4.4, qx + 7, 4.6, 4.7), M.storeWall);
    bIn.add(boxS(qx - 7.3, D0, -4, qx - 7, 4.6, 4.7), M.storeWall); bIn.add(boxS(qx + 7, D0, -4, qx + 7.3, 4.6, 4.7), M.storeWall);
    const shelfRow = (x0: number, x1: number, zs: number, d: number, h: number, seed: number) => {
      bIn.add(boxS(x0, D0, zs, x1, h, zs + d), M.shelf);
      const rr = rng(seed);
      for (let lv = 0; lv < 4; lv++) { const y = 0.25 + lv * ((h - 0.3) / 4); for (let xx = x0 + 0.08; xx < x1 - 0.2; xx += 0.22 + rr() * 0.1) { const hh = 0.18 + rr() * 0.16; bIn.add(boxS(xx, y, zs - 0.06, xx + 0.17, y + hh, zs + 0.1), goods[Math.floor(rr() * goods.length)]); } }
    };
    shelfRow(qx - 6.8, qx + 6.8, 4.0, 0.4, 2.3, 1);
    shelfRow(qx - 4.6, qx - 1.8, 2.6, 0.5, 1.6, 2);
    bIn.add(boxS(qx + 0.4, D0, 2.6, qx + 3.2, 1.0, 3.3), M.counter);
    bIn.add(boxS(qx + 0.35, 1.0, 2.55, qx + 3.25, 1.06, 3.35), M.table);
    bIn.add(boxS(qx + 2.3, 1.06, 2.75, qx + 2.9, 1.36, 3.1), M.metal);
    const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 2.05, 2.1) });
    for (const zs of [0.5, 2.5]) { const m = new THREE.Mesh(boxS(qx - 5, 3.3, zs - 0.1, qx + 5, 3.36, zs + 0.1), strip); m.layers.set(NOINK); R.add(m); }

    // ---- the party inside the hall (HX): warm walls, string lights, the cake table ----
    const px2 = HX;
    bIn.add(groundS(px2 - 8, px2 + 8, -5, 4.2, D0 + 0.001, 16 / 2.5, 9.2 / 2.5), M.partyFloor);
    bIn.add(boxS(px2 - 8, D0, 4.2, px2 + 8, 5, 4.5, 2), M.partyWall);
    bIn.add(boxS(px2 - 8.3, D0, -5, px2 - 8, 5, 4.5, 2), M.partyWall); bIn.add(boxS(px2 + 8, D0, -5, px2 + 8.3, 5, 4.5, 2), M.partyWall);
    bIn.add(boxS(px2 + 1.0, D0, 2.6, px2 + 3.4, 0.78, 3.6), M.cloth);
    for (const [cy, cr, ch] of [[0.78, 0.5, 0.36], [1.14, 0.38, 0.32], [1.46, 0.27, 0.28]] as const) { bIn.add(cyl(cr, cr, ch, 24), M.cake, atS(px2 + 2.2, cy, 3.1)); bIn.add(cyl(cr + 0.01, cr + 0.01, 0.05, 24), M.frosting, atS(px2 + 2.2, cy + ch - 0.03, 3.1)); }
    for (const [xa, xb, y0, sag] of [[-7.6, 7.6, 3.6, 0.7], [-7.6, 7.6, 4.3, 0.5]] as const) {
      const n = Math.round((xb - xa) / 0.4);
      for (let i = 0; i <= n; i++) { const t = i / n, xx = xa + (xb - xa) * t, y = y0 - sag * 4 * t * (1 - t); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), this.bulbMat); bulb.position.set(px2 + xx, y, -(4.05)); bulb.layers.set(NOINK); R.add(bulb); }
    }

    b.build(R);
    bIn.build(R, false);
    bFar.build(R, false);
    R.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.material === M.walk) m.renderOrder = -0.9;
      if (m.material === M.asphalt) m.renderOrder = -0.9;
    });
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  /** the dynamic street: windows, lamps, the hall glow, the doors */
  private dress(id: number, t: number, light: "day" | "golden" | "night") {
    const night = light === "night", gold = light === "golden";
    for (const w of this.winMats) {
      w.m.map = night ? w.night : w.day;
      const k = night ? (id === 18 ? 1 - smooth((t - w.out) / 0.35) : id === 19 || id === 31 ? 0 : 1) : 1;
      if (night) w.m.color.setScalar(0.18 + 1.25 * k); else w.m.color.setScalar(gold ? 0.95 : 1.0);
    }
    for (const m of this.lampMats) m.color.setRGB(...((night ? [3.2, 2.4, 1.3] : [0.9, 0.9, 0.85]) as [number, number, number]));
    const hall = night ? [2.4, 1.55, 0.75] : gold ? [1.6, 1.15, 0.7] : [0.75, 0.82, 0.95];
    for (const m of this.hallGlow) m.color.setRGB(hall[0], hall[1], hall[2]);
    this.bulbMat.color.setRGB(...((night ? [3.0, 2.1, 1.0] : gold ? [2.2, 1.6, 0.8] : [1.0, 0.95, 0.85]) as [number, number, number]));
    this.storeGlow.color.setRGB(...((night ? [2.3, 2.5, 2.6] : [0.85, 0.92, 1.0]) as [number, number, number]));
    // doors: closed except while the groom goes in (shot 27)
    const open = id === 27 ? smooth((t - T_OPEN) / 0.8) * (1 - smooth((t - T_CLOSE) / 0.6)) : 0;
    this.doorL.rotation.y = open * 1.45; this.doorR.rotation.y = -open * 1.45;
    this.doorGlow.visible = open > 0.01;
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.15; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 14, 110);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 560; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    this.stars.position.copy(cam.position); this.stars.visible = s.light === "night";
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar * 1.4;
    scene.fog = this.fog; scene.background = null;
    this.sunDisc.visible = s.light !== "day";
    if (this.sunDisc.visible) {
      const moon = s.light === "night";
      const dir = moon ? V(sunDir.x, Math.max(0.42, sunDir.y + 0.25), sunDir.z).normalize() : sunDir;
      (this.sunDisc.material as THREE.SpriteMaterial).color.setRGB(...((moon ? [2.2, 2.3, 2.5] : [6.0, 4.4, 2.4]) as [number, number, number]));
      this.sunDisc.position.copy(cam.position).addScaledVector(dir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(moon ? 1.4 : 1.7)));
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i];
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4];
    }
    this.dress(id, t, s.light);
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft, p.glow ?? 0);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e3 of fused) e3.bind();
    return focus;
  }
}
export type { V3 };
// unused helpers kept for future scenes
void clamp01;
