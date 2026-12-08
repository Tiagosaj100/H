// Outpost Echo: a desert ridge-top post. Sand, a long sandbag wall facing the enemy ridge, a watchtower, olive tents,
// crates, a flagpole, the bunker mound. Beyond the wall: dunes, the ridge (RIDGE_Z) and far purple mountains; the
// enemy column (tanks, trucks, headlights) moves on the ridge slope. Far away on the same ground: the bunker inside (BX)
// and grandma's kitchen (GX). Built in WORLD coordinates (world z = -story z); helpers take STORY z like story.ts.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, Kit, quad } from "./build";
import { ctex, cloudHD, rng, planksHD, rep } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, D0, SHOTS, camAt, camStory, ShotDef, V3, BX, GX, WALL_Z, WALL_X0, WALL_X1, BUNK_X, BUNK_Z, RIDGE_Z, BOOMS, THUDS, FADE_FLASH, armyZ, clamp01, smooth } from "./story";

export const loadKit = async (): Promise<Kit> => ({});

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
/** sun per shot, relative to the shot camera (az 0 = straight ahead) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  7: { az: 130, el: 30 }, 13: { az: 25, el: 9 }, 14: { az: 30, el: 9 }, 15: { az: 35, el: 9 }, 16: { az: 35, el: 9 },
  25: { az: 150, el: 55 }, 26: { az: 150, el: 55 }, 27: { az: 150, el: 55 }, 28: { az: 150, el: 55 }, 29: { az: 150, el: 55 }, 30: { az: 150, el: 55 },
  32: { az: -40, el: 8 }, 33: { az: -30, el: 7 }, 34: { az: -40, el: 9 }, 35: { az: -40, el: 9 },
};
/** shots where the enemy column is on the ridge */
const ARMY_SHOTS = new Set([19, 20, 22, 31, 33]);

// ---------------- geometry helpers (story z) ----------------
const boxS = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => boxGeo(V(x0, y0, -z1), V(x1, y1, -z0), tile);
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
/** a tent: triangular prism along x, ridge height h, half-width w, from x0 to x1, centred on story z */
const tentGeo = (x0: number, x1: number, zs: number, w: number, h: number) => {
  const sh = new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(0.25 * w, h * 0.96), new THREE.Vector2(0, h), new THREE.Vector2(-0.25 * w, h * 0.96)]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false, curveSegments: 1 });
  g.rotateY(Math.PI / 2); g.translate(x0, 0, -zs);
  return g;
};
/** a soft hill: a squashed sphere half buried in the sand */
const hill = (rx: number, ry: number, rz: number, seg = 18) => new THREE.SphereGeometry(1, seg, Math.max(6, seg / 2), 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, ry, rz);

// ---------------- painted textures ----------------
const sandTex = () => ctex("sand", 1024, 1024, (g, r) => {
  g.fillStyle = "#e3c48d"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { const x = r() * 1024, y = r() * 1024, rr = 30 + r() * 110; g.fillStyle = r() < 0.5 ? "rgba(196,150,96,0.18)" : "rgba(250,226,180,0.22)"; g.beginPath(); g.ellipse(x, y, rr, rr * 0.45, r() * 0.4, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(178,132,82,0.25)"; g.lineWidth = 3;
  for (let i = 0; i < 70; i++) { const x = r() * 1024, y = r() * 1024, w = 60 + r() * 140; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 8 - r() * 8, x + w, y); g.stroke(); }
  for (let i = 0; i < 3500; i++) { g.fillStyle = r() < 0.5 ? "rgba(150,110,70,0.35)" : "rgba(255,240,210,0.4)"; g.fillRect(r() * 1024, r() * 1024, 2, 2); }
});
const sandbagTex = () => ctex("sandbags", 512, 256, (g, r) => {
  g.fillStyle = "#6e5a3c"; g.fillRect(0, 0, 512, 256);
  const rows = 4, h = 256 / rows;
  for (let row = 0; row < rows; row++) {
    const off = row % 2 ? 64 : 0;
    for (let k = -1; k < 5; k++) {
      const x = k * 128 + off + 4, y = row * h + 4, w = 120, hh = h - 8;
      const c = ["#c9ad7c", "#bfa271", "#d2b787", "#c4a676"][Math.floor(r() * 4)];
      g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, hh, 22); g.fill();
      g.fillStyle = "rgba(255,240,210,0.25)"; g.beginPath(); g.roundRect(x + 10, y + 6, w - 30, hh * 0.35, 14); g.fill();
      g.strokeStyle = "rgba(70,52,34,0.75)"; g.lineWidth = 5; g.beginPath(); g.roundRect(x, y, w, hh, 22); g.stroke();
      g.strokeStyle = "rgba(120,92,60,0.5)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 18, y + hh / 2); g.lineTo(x + w - 18, y + hh / 2 + 2); g.stroke();
    }
  }
});
const concreteTex = (key: string, col: string) => ctex("concrete" + key, 512, 512, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) { const x = r() * 512, y = r() * 512, rr = 15 + r() * 50; g.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.06)"; g.beginPath(); g.ellipse(x, y, rr, rr * 0.7, r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(60,60,70,0.35)"; g.lineWidth = 3; for (const k of [0, 256]) { g.beginPath(); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
  for (let i = 0; i < 1200; i++) { g.fillStyle = "rgba(80,80,90,0.25)"; g.fillRect(r() * 512, r() * 512, 2, 2); }
});
const canvasTex = () => ctex("tentCanvas", 512, 512, (g, r) => {
  g.fillStyle = "#7d7a4c"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { const x = r() * 512, y = r() * 512, rr = 20 + r() * 60; g.fillStyle = r() < 0.5 ? "rgba(60,58,30,0.2)" : "rgba(160,156,110,0.18)"; g.beginPath(); g.ellipse(x, y, rr, rr * 0.6, r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(50,48,26,0.45)"; g.lineWidth = 4; for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.stroke(); }
});
const crateTex = () => ctex("crate", 256, 256, (g) => {
  g.fillStyle = "#a9773f"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#6a4523"; g.lineWidth = 14; g.strokeRect(7, 7, 242, 242);
  g.lineWidth = 12; g.beginPath(); g.moveTo(14, 14); g.lineTo(242, 242); g.stroke();
  g.strokeStyle = "rgba(90,58,30,0.5)"; g.lineWidth = 3; for (let k = 60; k < 256; k += 60) { g.beginPath(); g.moveTo(10, k); g.lineTo(246, k); g.stroke(); }
});
const flagTexUS = () => ctex("flagUS", 380, 200, (g) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f6f2ea" : "#c8343a"; g.fillRect(0, (i * 200) / 13, 380, 200 / 13 + 1); }
  g.fillStyle = "#2b3a6e"; g.fillRect(0, 0, 152, 108);
  g.fillStyle = "#f6f2ea"; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { g.beginPath(); g.arc(14 + x * 25 + (y % 2) * 12, 12 + y * 21, 4, 0, 7); g.fill(); }
});
const kitchenWall = () => ctex("kitchenWall", 512, 512, (g) => {
  g.fillStyle = "#f3dfa8"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(210,150,90,0.28)"; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 64 + (y % 2) * 32 + 16, y * 64 + 16, 6, 0, 7); g.fill(); }
});
const fridgeTex = () => ctex("fridge", 256, 512, (g) => {
  g.fillStyle = "#f4f1ea"; g.fillRect(0, 0, 256, 512);
  g.strokeStyle = "#b9b4ad"; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 170); g.lineTo(256, 170); g.stroke();
  g.fillStyle = "#9aa0a8"; g.fillRect(220, 60, 12, 80); g.fillRect(220, 200, 12, 120);
  // magnets + a note and a kid's drawing
  g.fillStyle = "#fff7c2"; g.save(); g.translate(70, 250); g.rotate(-0.08); g.fillRect(0, 0, 100, 90);
  g.fillStyle = "#3a3346"; g.font = "bold 22px sans-serif"; g.fillText("Psalm 91", 8, 34); g.fillRect(8, 48, 80, 4); g.fillRect(8, 62, 70, 4); g.restore();
  g.fillStyle = "#e2453c"; g.beginPath(); g.arc(120, 252, 8, 0, 7); g.fill();
  g.fillStyle = "#ffffff"; g.save(); g.translate(40, 380); g.rotate(0.06); g.fillRect(0, 0, 120, 90);
  g.strokeStyle = "#3f7fd0"; g.lineWidth = 4; g.strokeRect(20, 30, 40, 40); g.beginPath(); g.moveTo(15, 32); g.lineTo(40, 10); g.lineTo(65, 32); g.stroke();
  g.fillStyle = "#f2c94c"; g.beginPath(); g.arc(95, 22, 12, 0, 7); g.fill(); g.restore();
  g.fillStyle = "#3f7fd0"; g.beginPath(); g.arc(100, 384, 8, 0, 7); g.fill();
});
const mapTex = () => ctex("map", 512, 360, (g, r) => {
  g.fillStyle = "#e9dcb8"; g.fillRect(0, 0, 512, 360);
  g.strokeStyle = "rgba(120,90,50,0.6)"; g.lineWidth = 3;
  for (let i = 0; i < 9; i++) { g.beginPath(); let x = 0, y = 30 + i * 38; g.moveTo(x, y); while (x < 512) { x += 30; y += (r() - 0.5) * 18; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = "#c0353a"; g.lineWidth = 6; g.beginPath(); g.moveTo(80, 260); g.lineTo(250, 160); g.lineTo(420, 120); g.stroke();
  g.fillStyle = "#2b3a6e"; for (const [x, y] of [[80, 260], [420, 120]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
});

/** cameras in story coordinates (sampled from every shot) so scenery never blocks a lens */
const CAM_XZ: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (const s of SHOTS) for (let f = s.a; f < s.b; f += 15) { const c = camStory(s.id, f); out.push([c.pos[0], c.pos[2]]); }
  return out;
})();
const clearOf = (x: number, zs: number, rad: number) => CAM_XZ.every(([cx, cz]) => Math.hypot(cx - x, cz - zs) > rad + 1.2);

const INDOOR_SHOTS = new Set([7, 25, 26, 27, 28, 29, 30]);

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
  private lampMats: THREE.MeshBasicMaterial[] = [];
  private army = new THREE.Group();
  private headMat: THREE.MeshBasicMaterial;
  private bulb: THREE.Group; private bulbMat: THREE.MeshBasicMaterial;
  private kitchenWin: THREE.MeshBasicMaterial;
  private sandMat!: THREE.Material;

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
    { const r = rng(91), p: number[] = [];
      for (let i = 0; i < 1400; i++) { const a = r() * Math.PI * 2, el = 0.06 + Math.asin(r()) * 0.95; p.push(Math.cos(a) * Math.cos(el) * 1000, Math.sin(el) * 1000, Math.sin(a) * Math.cos(el) * 1000); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 1.6, 1.8), size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false }));
      this.stars.frustumCulled = false; this.stars.layers.set(NOINK); this.stars.renderOrder = -0.95; R.add(this.stars); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)), night: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.night.cloud)) };
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3, d = 640 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 120 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 130 + (i % 4) * 40, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials ----
    M.sand = lam("sand", () => ({ map: rep(sandTex(), 1, 1) }));
    this.sandMat = M.sand;
    M.dune = lam("dune", () => ({ color: "#e0bd84" }));
    M.dune2 = lam("dune2", () => ({ color: "#d6ad74" }));
    M.ridge = lam("ridge", () => ({ color: "#c99d68" }));
    M.mount = lam("mountain", () => ({ color: "#b48b78" }));
    M.rock = lam("rock", () => ({ color: "#a98c6c", flatShading: true }));
    M.bags = lam("sandbags", () => ({ map: rep(sandbagTex(), 1, 1) }));
    M.bagTop = lam("bagTop", () => ({ color: "#c4a676" }));
    M.concrete = lam("concrete", () => ({ map: rep(concreteTex("a", "#b9b6ad"), 1, 1) }));
    M.concreteDark = lam("concreteDark", () => ({ map: rep(concreteTex("b", "#8f8c86"), 1, 1) }));
    M.canvas = lam("tentCanvas", () => ({ map: rep(canvasTex(), 1, 1) }));
    M.crate = lam("crate", () => ({ map: crateTex() }));
    M.wood = lam("wood", () => ({ color: "#9a6b3e" }));
    M.olive = lam("olive", () => ({ color: "#6f6b3f" }));
    M.oliveDark = lam("oliveDark", () => ({ color: "#55522f" }));
    M.metal = lam("metal", () => ({ color: "#4a4f58" }));
    M.tire = lam("tire", () => ({ color: "#26262e" }));
    M.glass = lam("glass", () => ({ color: "#9cc4e8" }));
    M.flag = lam("flagUS", () => ({ map: flagTexUS(), side: THREE.DoubleSide }));
    M.dark = new THREE.MeshBasicMaterial({ color: "#1a1612" });
    M.tank = lam("enemyTank", () => ({ color: "#4a4636" }));
    M.tankDark = lam("enemyTankDark", () => ({ color: "#36332a" }));
    M.floorWood = lam("floorWood", () => ({ map: rep(planksHD(), 1, 1) }));
    M.kitchen = lam("kitchenWall", () => ({ map: rep(kitchenWall(), 1, 1) }));
    M.fridge = lam("fridge", () => ({ map: fridgeTex() }));
    M.white = lam("whiteTrim", () => ({ color: "#f6f1e6" }));
    M.counter = lam("counterTop", () => ({ color: "#c99a6a" }));
    M.curtain = lam("curtain", () => ({ color: "#e98a8a" }));
    M.map = lam("wallMap", () => ({ map: mapTex() }));
    M.radio = lam("radio", () => ({ color: "#3d4a3a" }));

    const b = new Batch(), r = rng(7), bIn = new Batch(), bFar = new Batch();
    // ---- the desert floor ----
    b.add(groundS(-1600, 1600, -1600, 1600, D0, 3200 / 6, 3200 / 6), M.sand);
    // ---- the sandbag wall (story z WALL_Z .. +0.9), 1.25 m high, with a return at each end ----
    const wz = WALL_Z;
    b.add(boxS(WALL_X0, D0, wz, WALL_X1, 1.25, wz + 0.9, 1.6), M.bags);
    b.add(boxS(WALL_X0 - 0.9, D0, wz - 2.5, WALL_X0, 1.25, wz + 0.9, 1.6), M.bags);
    b.add(boxS(WALL_X1, D0, wz - 2.5, WALL_X1 + 0.9, 1.25, wz + 0.9, 1.6), M.bags);
    // posts and two strands of wire beyond the wall
    for (let x = WALL_X0; x <= WALL_X1; x += 3) { b.add(cyl(0.04, 0.04, 1.1, 6), M.wood, atS(x, D0, wz + 3.2)); }
    for (const y of [0.45, 0.95]) b.add(boxS(WALL_X0, y, wz + 3.19, WALL_X1, y + 0.02, wz + 3.21), M.metal);
    // ---- the watchtower (x 18, behind the wall) ----
    { const tx = 18, tz = wz - 2.2;
      for (const dx of [-1.1, 1.1]) for (const dz of [-1.1, 1.1]) b.add(cyl(0.09, 0.09, 4.6, 8), M.wood, atS(tx + dx, D0, tz + dz));
      b.add(boxS(tx - 1.35, 4.5, tz - 1.35, tx + 1.35, 4.7, tz + 1.35), M.wood);
      b.add(boxS(tx - 1.35, 4.7, tz + 1.15, tx + 1.35, 5.6, tz + 1.35, 1.6), M.bags);
      b.add(boxS(tx - 1.35, 4.7, tz - 1.35, tx - 1.15, 5.6, tz + 1.35, 1.6), M.bags);
      b.add(boxS(tx + 1.15, 4.7, tz - 1.35, tx + 1.35, 5.6, tz + 1.35, 1.6), M.bags);
      for (const dx of [-1.25, 1.25]) for (const dz of [-1.25, 1.25]) b.add(cyl(0.05, 0.05, 1.5, 6), M.wood, atS(tx + dx, 5.6, tz + dz));
      b.add(boxS(tx - 1.6, 7.1, tz - 1.6, tx + 1.6, 7.25, tz + 1.6), M.olive);
      const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }); this.lampMats.push(lamp);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), lamp); h.position.set(tx, 6.8, -(tz + 1.3)); h.layers.set(NOINK); R.add(h); }
    // floodlight poles along the wall (glow at night)
    { const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }); this.lampMats.push(lamp);
      for (const lx of [-1, 11, 24]) { const zs = wz - 0.6; if (!clearOf(lx, zs, 0.4)) continue;
        b.add(cyl(0.07, 0.06, 4.0, 8), M.metal, atS(lx, D0, zs));
        b.add(boxS(lx - 0.3, 3.9, zs - 0.05, lx + 0.3, 4.15, zs + 0.15), M.metal);
        const h = new THREE.Mesh(boxS(lx - 0.26, 3.92, zs + 0.14, lx + 0.26, 4.12, zs + 0.17), lamp); h.layers.set(NOINK); R.add(h); } }
    // ---- the bunker mound (doorway at BUNK_X facing the camp) ----
    { const x0 = BUNK_X - 2.1, x1 = BUNK_X + 2.1, z0 = BUNK_Z, z1 = wz - 0.05;
      b.add(boxS(x0, D0, z0, x1, 1.9, z1, 2), M.concrete);
      b.add(boxS(x0 - 0.15, 1.9, z0 - 0.15, x1 + 0.15, 2.45, z1, 1.6), M.bags);
      b.add(boxS(BUNK_X - 0.75, D0, z0 - 0.12, BUNK_X - 0.6, 1.7, z0 + 0.02), M.concreteDark);
      b.add(boxS(BUNK_X + 0.6, D0, z0 - 0.12, BUNK_X + 0.75, 1.7, z0 + 0.02), M.concreteDark);
      b.add(boxS(BUNK_X - 0.75, 1.6, z0 - 0.14, BUNK_X + 0.75, 1.75, z0 + 0.02), M.concreteDark);
      const door = new THREE.Mesh(faceS(BUNK_X - 0.6, BUNK_X + 0.6, D0, 1.6, z0 - 0.01), M.dark); door.layers.set(NOINK); R.add(door);
      b.add(boxS(x0 - 1.0, D0, z0 - 0.6, x0, 0.9, z0 + 0.3, 1.6), M.bags); b.add(boxS(x1, D0, z0 - 0.6, x1 + 1.0, 0.9, z0 + 0.3, 1.6), M.bags); }
    // ---- the camp: tents, crates, the flagpole, a truck ----
    for (const [x0, x1, zs] of [[-24, -19.6, 8.8], [-18.4, -14, 9.2], [-12.8, -8.4, 8.6], [-7.2, -4.4, 9.4]] as const) b.add(tentGeo(x0, x1, zs, 1.9, 2.5), M.canvas);
    for (const [cx, cz, s] of [[-15.6, 4.2, 0.7], [-15.0, 4.4, 0.6], [-15.3, 4.3, 0.55], [-8.2, 4.8, 0.7], [-7.6, 5.0, 0.6], [2.4, 3.6, 0.7], [3.0, 3.4, 0.6]] as const) {
      if (!clearOf(cx, cz, 0.6)) continue;
      const y0 = cx === -15.3 ? 0.7 : 0;
      b.add(boxS(cx - s / 2, D0 + y0, cz - s / 2, cx + s / 2, D0 + y0 + s, cz + s / 2), M.crate);
    }
    { const fx = -3.5, fz = 8.6; b.add(cyl(0.05, 0.04, 7, 8), M.metal, atS(fx, D0, fz));
      const fl = new THREE.Mesh(faceS(fx + 0.05, fx + 1.95, 5.8, 6.85, fz), M.flag); fl.castShadow = true; R.add(fl); }
    { const tx = -21, tz = 2.6; if (clearOf(tx, tz, 2.5)) { // an olive truck
      b.add(boxS(tx - 2.2, 0.5, tz - 1.0, tx + 0.6, 2.3, tz + 1.0), M.canvas); b.add(boxS(tx + 0.6, 0.5, tz - 1.0, tx + 2.1, 1.9, tz + 1.0), M.olive);
      b.add(boxS(tx + 1.3, 1.25, tz - 1.02, tx + 2.0, 1.8, tz + 1.02), M.glass);
      for (const wx of [-1.5, 1.4]) for (const wz2 of [-0.95, 0.95]) b.add(cyl(0.45, 0.45, 0.3, 14).rotateX(Math.PI / 2).translate(0, 0.45, 0), M.tire, atS(tx + wx, D0, tz + wz2)); } }
    // scattered rocks and low dunes in the camp's surroundings (never near a lens)
    for (let i = 0; i < 60; i++) { const x = -60 + r() * 120, z = -40 + r() * 30; if (!clearOf(x, z, 1)) continue; const s = 0.15 + r() * 0.4; b.add(new THREE.DodecahedronGeometry(s, 0).scale(1, 0.6, 1), M.rock, atS(x, D0 + s * 0.2, z)); }
    // ---- beyond the wall: dunes, rocks, the ridge, mountains ----
    for (let i = 0; i < 46; i++) { const x = -220 + r() * 440, z = 24 + r() * 120, rx = 8 + r() * 22; if (Math.abs(x - 8) < 90) continue;
      bFar.add(hill(rx, 1.5 + r() * 4, rx * (0.5 + r() * 0.4)), i % 2 ? M.dune : M.dune2, atS(x, D0, z)); }
    for (let i = 0; i < 80; i++) { const x = -40 + r() * 90, z = 12 + r() * 50, s = 0.2 + r() * 0.7; b.add(new THREE.DodecahedronGeometry(s, 0).scale(1, 0.6, 1), M.rock, atS(x, D0 + s * 0.2, z)); }
    for (let x = -420; x < 420; x += 34) bFar.add(hill(30 + r() * 16, 13 + r() * 8, 26), M.ridge, atS(x + r() * 10, D0, RIDGE_Z + r() * 10));
    for (let i = 0; i < 16; i++) { const x = -700 + i * 95 + r() * 30, h = 70 + r() * 90; bFar.add(new THREE.ConeGeometry(70 + r() * 50, h, 7).translate(0, h / 2, 0), M.mount, atS(x, D0, 520 + r() * 120)); }

    // ---- the enemy column: tanks + trucks on the ridge slope, headlights at night (moves along story z) ----
    this.headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.8, 1.8), fog: false });
    { const ar = rng(33);
      const add = (g: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = false; this.army.add(mesh); };
      for (let i = 0; i < 46; i++) {
        const x = -70 + ar() * 150, dz = ar() * 26, tank = i % 3 !== 2, y = D0 + 0.3;
        if (tank) {
          add(boxGeo(V(x - 3.4, y, -(dz + 1.8)), V(x + 3.4, y + 1.5, -(dz - 1.8))), M.tank);
          add(boxGeo(V(x - 1.5, y + 1.5, -(dz + 1.3)), V(x + 1.6, y + 2.6, -(dz - 1.3))), M.tankDark);
          add(new THREE.CylinderGeometry(0.16, 0.16, 4.2, 6).rotateX(Math.PI / 2).translate(x, y + 2.05, -(dz - 3.6)), M.tankDark);
        } else {
          add(boxGeo(V(x - 1.2, y, -(dz + 3.0)), V(x + 1.2, y + 2.6, -(dz - 1.0))), M.tank);
          add(boxGeo(V(x - 1.2, y, -(dz - 1.0)), V(x + 1.2, y + 2.0, -(dz - 2.6))), M.tankDark);
        }
        for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), this.headMat); h.position.set(x + s * 1.0, y + 1.1, -(dz - (tank ? 1.9 : 2.7))); h.layers.set(NOINK); this.army.add(h); }
      }
      R.add(this.army); }

    // ---- the bunker inside (BX): concrete box, timber props, sandbags, the radio table, a swinging bulb ----
    const bx = BX;
    bIn.add(groundS(bx - 5, bx + 5, -4, 3.6, D0 + 0.008, 10 / 2, 7.6 / 2), M.concreteDark);
    bIn.add(boxS(bx - 5, D0, 3.6, bx + 5, 2.7, 3.9, 2), M.concrete);
    bIn.add(boxS(bx - 5.3, D0, -4, bx - 5, 2.7, 3.9, 2), M.concrete); bIn.add(boxS(bx + 5, D0, -4, bx + 5.3, 2.7, 3.9, 2), M.concrete);
    bIn.add(boxS(bx - 5.3, 2.7, -4, bx + 5.3, 2.95, 3.9), M.concreteDark); // ceiling slab (seen only from below)
    for (const px of [-3.4, 3.4]) { bIn.add(boxS(bx + px - 0.12, D0, 3.2, bx + px + 0.12, 2.6, 3.45), M.wood); }
    bIn.add(boxS(bx - 3.6, 2.45, 3.2, bx + 3.6, 2.65, 3.45), M.wood);
    bIn.add(boxS(bx - 4.9, D0, 2.9, bx - 3.7, 1.2, 3.55, 1.6), M.bags); bIn.add(boxS(bx + 3.7, D0, 2.9, bx + 4.9, 1.0, 3.55, 1.6), M.bags);
    bIn.add(boxS(bx + 0.4, 0.75, 2.3, bx + 2.0, 0.8, 3.1), M.wood);
    for (const lx of [0.5, 1.9]) for (const lz of [2.4, 3.0]) bIn.add(boxS(bx + lx - 0.03, D0, lz - 0.03, bx + lx + 0.03, 0.75, lz + 0.03), M.wood);
    bIn.add(boxS(bx + 1.0, 0.8, 2.6, bx + 1.6, 1.15, 2.95), M.radio);
    bIn.add(cyl(0.012, 0.012, 0.5, 4), M.metal, atS(bx + 1.5, 1.15, 2.7));
    for (const [cx, cz] of [[-2.6, 2.9], [3.0, 2.9], [-4.2, 1.0]] as const) bIn.add(boxS(bx + cx - 0.35, D0, cz - 0.35, bx + cx + 0.35, 0.7, cz + 0.35), M.crate);
    { const m = new THREE.Mesh(faceS(bx - 2.2, bx - 0.6, 1.2, 2.3, 3.58), M.map); R.add(m); }
    this.bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.6, 1.4) });
    this.bulb = new THREE.Group(); this.bulb.position.set(bx + 0.2, 2.7, -1.6);
    { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4).translate(0, -0.25, 0), M.metal); this.bulb.add(w);
      const bb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8).translate(0, -0.55, 0), this.bulbMat); bb.layers.set(NOINK); this.bulb.add(bb); R.add(this.bulb); }

    // ---- grandma's kitchen (GX): warm wallpaper, fridge with a note, window, counter, a cross ----
    const gx = GX;
    bIn.add(groundS(gx - 6, gx + 6, -4, 3.2, D0 + 0.008, 12 / 2.5, 7.2 / 2.5), M.floorWood);
    bIn.add(boxS(gx - 6, D0, 3.2, gx + 6, 3.2, 3.5, 2), M.kitchen);
    bIn.add(boxS(gx - 6.3, D0, -4, gx - 6, 3.2, 3.5, 2), M.kitchen); bIn.add(boxS(gx + 6, D0, -4, gx + 6.3, 3.2, 3.5, 2), M.kitchen);
    bIn.add(boxS(gx - 6, D0, 3.12, gx + 6, 0.14, 3.2), M.white);
    bIn.add(boxS(gx - 3.4, D0, 2.5, gx - 2.5, 1.9, 3.15), M.fridge);
    bIn.add(boxS(gx + 1.2, D0, 2.6, gx + 3.6, 0.9, 3.15), M.counter); bIn.add(boxS(gx + 1.15, 0.9, 2.55, gx + 3.65, 0.96, 3.17), M.white);
    this.kitchenWin = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, 1.0) });
    bIn.add(boxS(gx + 1.5, 1.25, 3.12, gx + 3.3, 2.45, 3.2), M.white);
    R.add(new THREE.Mesh(faceS(gx + 1.6, gx + 3.2, 1.35, 2.35, 3.1), this.kitchenWin));
    bIn.add(boxS(gx + 1.2, 1.2, 3.0, gx + 1.55, 2.6, 3.08), M.curtain); bIn.add(boxS(gx + 3.25, 1.2, 3.0, gx + 3.6, 2.6, 3.08), M.curtain);
    bIn.add(boxS(gx - 0.52, 1.6, 3.12, gx - 0.48, 2.3, 3.16), M.wood); bIn.add(boxS(gx - 0.72, 2.0, 3.12, gx - 0.28, 2.04, 3.16), M.wood);

    b.build(R);
    bIn.build(R, false);
    bFar.build(R, false);
    R.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === M.sand) m.renderOrder = -0.9; });
    void [quad, clamp01];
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

  /** brightness of the explosion light at time t: nearby shells flash the whole scene warm for a few frames */
  private flashAt(id: number, t: number) {
    let k = 0;
    if (id >= 20 && id <= 24) for (const bm of BOOMS) { const u = t - bm.t; if (u >= 0 && u < 0.5) k = Math.max(k, (1 - u / 0.5) ** 2 * bm.s); }
    if (id === 31) for (const tf of FADE_FLASH) { const u = t - tf; if (u >= 0 && u < 0.6) k = Math.max(k, (1 - u / 0.6) ** 2 * 0.35); }
    return k;
  }
  /** the dynamic outpost: lamps, the enemy column, the bunker bulb, the kitchen window */
  private dress(id: number, t: number, light: "day" | "golden" | "night") {
    const night = light === "night";
    for (const m of this.lampMats) m.color.setRGB(...((night ? [3.2, 2.8, 1.8] : [0.9, 0.9, 0.85]) as [number, number, number]));
    this.army.visible = ARMY_SHOTS.has(id);
    // indoor shots (kitchen, bunker): the desert sand plane fights the floor at x 1000+, so it is simply hidden there
    this.sandMat.visible = !INDOOR_SHOTS.has(id);
    this.army.position.z = -armyZ(t); this.army.scale.setScalar(1.35);
    this.headMat.color.setRGB(...((night ? [3.2, 2.8, 1.8] : [0.5, 0.48, 0.4]) as [number, number, number]));
    // the bulb swings after every thud
    let sw = 0.04 * Math.sin(t * 2.1);
    for (const th of THUDS) { const u = t - th; if (u >= 0 && u < 4) sw += 0.22 * Math.exp(-u * 0.9) * Math.sin(u * 4.2); }
    this.bulb.rotation.z = sw; this.bulb.rotation.x = 0.4 * sw;
    let dim = 1; for (const th of THUDS) { const u = t - th; if (u >= 0 && u < 0.25) dim = Math.min(dim, 0.25 + u * 3); }
    this.bulbMat.color.setRGB(3.4 * dim, 2.6 * dim, 1.4 * dim);
    this.kitchenWin.color.setRGB(1.6, 1.35, 1.0);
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
    const fl = this.flashAt(id, t);
    if (fl > 0) { this.hemi.color.lerp(new THREE.Color("#ffb060"), Math.min(1, fl)); this.hemi.intensity = L.hemiI * (1 + 2.5 * fl); }
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 14, 110);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 560; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(L.lit[0] * (1 + 1.6 * fl), L.lit[1] * (1 + 1.0 * fl), L.lit[2] * (1 + 0.4 * fl)); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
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
    CHAR.uCharTint.value.set(L.charTint[0] * (1 + 0.8 * fl), L.charTint[1] * (1 + 0.5 * fl), L.charTint[2] * (1 + 0.2 * fl));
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
void [clamp01, smooth, BUNK_X];
