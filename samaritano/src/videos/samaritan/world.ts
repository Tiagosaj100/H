// The road from Jerusalem down to Jericho: sand, a rutted dirt road, faceted ochre rock, dry shrubs, far violet
// mountains, and (far away on the same ground, at x = PX) the inn with its glowing windows and lantern.
// Built in WORLD coordinates: the far side of the road is world -z (story +z); cameras sit on world +z.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, Kit } from "./build";
import { rep, ctex, cloudHD, rng } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, DONKEY_GEO } from "./cast";
import { FPS, D0, SHOTS, camAt, ShotDef, V3, PX } from "./story";

export const loadKit = async (): Promise<Kit> => ({});

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
/** sun per shot, relative to the shot camera (az 0 = straight ahead) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 120, el: 55 }, 2: { az: 140 }, 3: { az: 110 }, 4: { az: 125 }, 5: { az: 100 }, 6: { az: 120 }, 7: { az: 135 }, 8: { az: 70 },
  9: { az: 115 }, 10: { az: 120 }, 11: { az: 120, el: 60 }, 12: { az: 70, el: 30 }, 13: { az: 75, el: 30 }, 14: { az: 70, el: 30 }, 15: { az: 60, el: 26 },
  16: { az: 80, el: 28 }, 17: { az: 75, el: 28 }, 18: { az: 22, el: 12 },
};

/** horizontal quad facing up at height y covering x0..x1, z0..z1 */
const quadUp = (x0: number, x1: number, z0: number, z1: number, u: number, v: number, y = D0) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
};
const cyl = (r0: number, r1: number, h: number, n = 16) => new THREE.CylinderGeometry(r1, r0, h, n, 1, false).translate(0, h / 2, 0);
const at = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const trs = (x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(sx, sy, sz));

// ---------------- painted textures ----------------
const sandTex = () => ctex("sandHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#e7c894"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { // soft patches
    const x = r() * 1024, y = r() * 1024, rr = 30 + r() * 110;
    g.fillStyle = r() < 0.5 ? "rgba(214,176,120,0.18)" : "rgba(246,222,170,0.22)";
    g.beginPath(); g.ellipse(x, y, rr, rr * 0.55, r() * 3, 0, 7); g.fill();
  }
  g.strokeStyle = "rgba(190,150,98,0.28)"; g.lineWidth = 3; // wind ripples
  for (let i = 0; i < 90; i++) { const x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 30, y - 8, x + 60, y + 8, x + 95, y); g.stroke(); }
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? "rgba(150,110,70,0.45)" : "rgba(255,245,220,0.5)"; g.fillRect(r() * 1024, r() * 1024, 3, 3); }
});
const roadTex = () => ctex("roadHD", 512, 1024, (g, r) => {
  g.fillStyle = "#d6b07c"; g.fillRect(0, 0, 512, 1024);
  for (const x of [150, 362]) { g.fillStyle = "rgba(160,118,72,0.35)"; g.fillRect(x - 26, 0, 52, 1024); g.fillStyle = "rgba(130,92,55,0.25)"; g.fillRect(x - 10, 0, 20, 1024); }
  const fade = (x0: number, dir: number) => { const gr = g.createLinearGradient(x0, 0, x0 + dir * 60, 0); gr.addColorStop(0, "rgba(231,200,148,1)"); gr.addColorStop(1, "rgba(231,200,148,0)"); g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + dir * 60), 0, 60, 1024); };
  fade(0, 1); fade(512, -1);
  for (let i = 0; i < 160; i++) { const x = 40 + r() * 432, y = r() * 1024, rr = 3 + r() * 7; g.fillStyle = r() < 0.5 ? "#b99a72" : "#a88760"; g.beginPath(); g.ellipse(x, y, rr, rr * 0.7, r() * 3, 0, 7); g.fill(); g.strokeStyle = "rgba(60,40,30,0.5)"; g.lineWidth = 1.5; g.stroke(); }
});
const adobeTex = () => ctex("adobeHD", 1024, 1024, (g, r) => {
  g.fillStyle = "#dcb488"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 120; i++) { const x = r() * 1024, y = r() * 1024; g.fillStyle = r() < 0.5 ? "rgba(196,150,104,0.3)" : "rgba(240,210,170,0.3)"; g.beginPath(); g.ellipse(x, y, 40 + r() * 90, 20 + r() * 40, 0, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(120,80,50,0.55)"; g.lineWidth = 3;
  for (let i = 0; i < 14; i++) { let x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 60; y += 20 + r() * 30; g.lineTo(x, y); } g.stroke(); }
  // a band of exposed mud bricks near the base
  g.strokeStyle = "rgba(140,96,60,0.5)"; g.lineWidth = 3;
  for (let y = 860; y < 1024; y += 42) for (let x = (y / 42) % 2 ? 0 : 60; x < 1024; x += 120) g.strokeRect(x, y, 120, 42);
});

/** faceted rock: a jittered icosahedron, flat-shaded (crisp facets + ink at every crease) */
const rockGeo = (seed: number, detail = 1) => {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, r = rng(seed), seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let s = seen.get(k); if (s === undefined) { s = 0.78 + r() * 0.42; seen.set(k, s); }
    p.setXYZ(i, p.getX(i) * s, Math.max(-0.15, p.getY(i)) * s, p.getZ(i) * s);
  }
  const ng = g.toNonIndexed(); ng.computeVertexNormals(); return ng;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private dActors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#e2d6c0", 25, 420);
  private sunDisc: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private glow: THREE.MeshBasicMaterial[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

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
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3, d = 640 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 40, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials ----
    M.sand = lam("sandHD", () => ({ map: rep(sandTex(), 1, 1) }));
    M.road = lam("roadHD", () => ({ map: roadTex() }));
    // the road lies 1.2 cm over the sand: pull it toward the camera in depth so it never z-fights the ground
    M.road.polygonOffset = true; M.road.polygonOffsetFactor = -2; M.road.polygonOffsetUnits = -8;
    M.adobe = lam("adobeHD", () => ({ map: rep(adobeTex(), 1, 1) }));
    M.wood = lam("woodDark", () => ({ color: "#7a5236" }));
    M.beam = lam("beam", () => ({ color: "#8a6040" }));
    M.trunk = lam("trunk", () => ({ color: "#8a6a4c" }));
    M.palm = lam("palm", () => ({ color: "#6f9a48", side: THREE.DoubleSide }));
    M.jar = lam("clayJar", () => ({ color: "#c46a3c" }));
    M.shrubA = lam("shrubA", () => ({ color: "#8a9a4e" }));
    M.shrubB = lam("shrubB", () => ({ color: "#7a8a44" }));
    M.dead = lam("deadwood", () => ({ color: "#8a6a50" }));
    M.water = lam("trough", () => ({ color: "#5b8fb0" }));
    const rockM = [lam("rockA", () => ({ color: "#d4a46e", flatShading: true })), lam("rockB", () => ({ color: "#c39060", flatShading: true })), lam("rockC", () => ({ color: "#e0b886", flatShading: true }))];
    const hillM = [lam("hillA", () => ({ color: "#d8ab78", flatShading: true })), lam("hillB", () => ({ color: "#caa070", flatShading: true })), lam("hillC", () => ({ color: "#e2bb88", flatShading: true }))];
    const mtnM = [lam("mtnA", () => ({ color: "#c49a84", flatShading: true })), lam("mtnB", () => ({ color: "#b48f86", flatShading: true }))];

    const b = new Batch(), r = rng(7);
    b.add(quadUp(-1600, 1600, -1600, 1600, 400, 400), M.sand);
    // ---- the road: a ribbon along x, straight where the story happens, winding further off (world z = -story z) ----
    const roadZ = (x: number) => { const d = Math.abs(x) - 26; return d <= 0 ? 0 : -14 * Math.sin((d / 62) * Math.sign(x)) * Math.min(1, d / 40); };
    const pts: number[] = [], uvs: number[] = [], nor: number[] = [];
    const seg = (x0: number, x1: number, dz = 0) => {
      for (let x = x0; x < x1; x += 1.5) {
        const xa = x, xb = x + 1.5, za = roadZ(xa - dz) , zb = roadZ(xb - dz), hw = 2.3, va = xa / 9, vb = xb / 9;
        const A = [xa, D0 + 0.012, za - hw], B = [xa, D0 + 0.012, za + hw], C = [xb, D0 + 0.012, zb + hw], Dd = [xb, D0 + 0.012, zb - hw];
        pts.push(...A, ...B, ...C, ...A, ...C, ...Dd);
        uvs.push(0, va, 1, va, 1, vb, 0, va, 1, vb, 0, vb);
        for (let k = 0; k < 6; k++) nor.push(0, 1, 0);
      }
    };
    seg(-420, 420); seg(PX - 200, PX + 260, PX);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); rg.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); rg.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    b.add(rg, M.road);

    // cameras (story coords) the scenery must leave clear
    const CAMS_XZ: [number, number][] = [[-0.05, -2.3], [-8, -9], [-14, -6.4], [-9, -6.4], [5.4, -4.2], [0.4, -5], [2.4, -6.5], [-10, -14], [-3, -2],
      [0.6, -4.4], [1.4, -5.6], [-1.2, -5], [-0.55, -1.55], [-3.4, -7.6], [0.15, -2.6], [-0.5, -2.9], [-0.3, -3.3], [-2.2, -7.2], [0.4, -7.2], [-23, -48],
      [-9, -2.2], [-5.5, -1.8], [0.3, -5.5], [0.1, -6.5], [1.0, -6.2], [-9, -13], [0.4, -5.6], [-1.5, -8.5], [-0.6, -5], [-0.3, -2.3], [-0.35, -3.2], [-0.3, -3.6]];
    const clear = (x: number, zs: number, rad: number) => CAMS_XZ.every(([cx, cz]) => Math.hypot(cx - x, cz - zs) > rad + 2.5) && Math.abs(zs - (-roadZ(x))) > rad + 2.6;
    const rock = (x: number, zs: number, s: number, h: number, seed: number, mats = rockM) => {
      if (!clear(x, zs, s)) return;
      b.add(rockGeo(seed, s > 6 ? 2 : 1), mats[seed % mats.length], trs(x, D0, -zs, s, h, s * (0.8 + 0.4 * ((seed * 37) % 10) / 10), seed));
    };
    const shrub = (x: number, zs: number, s: number, seed: number) => {
      if (!clear(x, zs, s)) return;
      const z = -zs;
      for (let k = 0; k < 3; k++) b.add(new THREE.IcosahedronGeometry(0.42 * s, 0), (seed + k) % 2 ? M.shrubA : M.shrubB, trs(x + (k - 1) * 0.35 * s, D0 + 0.22 * s, z + ((k * 7) % 3 - 1) * 0.2 * s, 1, 0.75, 1, seed + k));
    };
    const deadTree = (x: number, zs: number, s: number, seed: number) => {
      if (!clear(x, zs, s)) return;
      const z = -zs;
      b.add(cyl(0.16 * s, 0.1 * s, 2.4 * s, 7), M.dead, at(x, D0, z));
      for (let k = 0; k < 3; k++) {
        const a = seed + k * 2.1, l = (0.9 + 0.3 * k) * s, g = new THREE.CylinderGeometry(0.04 * s, 0.07 * s, l, 6).translate(0, l / 2, 0);
        b.add(g, M.dead, new THREE.Matrix4().compose(V(x, D0 + (1.2 + 0.45 * k) * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9)), V(1, 1, 1)));
      }
    };
    // a big boulder the robbers hide behind (shot 5) and a few beside the road
    b.add(rockGeo(3, 1), rockM[0], trs(0.85, D0 - 0.1, -2.45, 1.35, 0.72, 0.75, 0.4)); // the robbers' rock (story z +2.45)
    b.add(rockGeo(4, 1), rockM[1], trs(2.1, D0 - 0.1, -2.9, 0.6, 0.5, 0.55, 1.2));
    b.add(rockGeo(5, 1), rockM[2], trs(-3.4, D0 - 0.1, -3.2, 0.7, 0.5, 0.6, 2.0));
    // ridges and rock walls behind the road (story +z) and scattered rocks in front, far from the cameras
    for (let i = 0; i < 70; i++) { const x = -160 + r() * 320, zs = 9 + r() * 40; rock(x, zs, 2 + r() * 5, 1.2 + r() * 4, 10 + i); }
    for (let i = 0; i < 40; i++) { const x = -260 + r() * 520, zs = 45 + r() * 90; rock(x, zs, 10 + r() * 16, 6 + r() * 16, 100 + i, hillM); }
    for (let i = 0; i < 40; i++) { const x = -120 + r() * 240, zs = -12 - r() * 50; rock(x, zs, 1.2 + r() * 3.5, 0.8 + r() * 2.2, 200 + i); }
    for (let i = 0; i < 26; i++) { const x = -260 + r() * 520, zs = -70 - r() * 120; rock(x, zs, 10 + r() * 14, 5 + r() * 12, 300 + i, hillM); }
    for (let i = 0; i < 120; i++) { const x = -80 + r() * 160, zs = (r() < 0.6 ? 4 + r() * 22 : -6 - r() * 30); shrub(x, zs, 0.6 + r() * 0.8, i); }
    for (let i = 0; i < 10; i++) { const x = -70 + r() * 140, zs = r() < 0.5 ? 6 + r() * 14 : -8 - r() * 16; deadTree(x, zs, 0.8 + r() * 0.5, i * 3.1); }
    // the far mountains, all the way round
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, d = 520 + (i % 3) * 90, h = 70 + ((i * 53) % 7) * 18, w = 150 + ((i * 31) % 5) * 40;
      b.add(rockGeo(400 + i, 1), mtnM[i % 2], trs(Math.cos(a) * d, D0 - 10, Math.sin(a) * d, w, h, w * 0.7, a));
      b.add(rockGeo(500 + i, 1), mtnM[i % 2], trs(PX + Math.cos(a) * d, D0 - 10, Math.sin(a) * d, w, h, w * 0.7, a));
    }

    // ---- the inn (story z +4.4..+9 behind the people = world -4.4..-9) ----
    const ix = PX, fz = -4.4;
    b.add(boxGeo(V(ix - 3.4, D0, -9.5), V(ix + 3.4, D0 + 3.3, fz), 3), M.adobe);
    b.add(boxGeo(V(ix - 3.55, D0 + 3.3, -9.65), V(ix + 3.55, D0 + 3.65, fz + 0.15), 3), M.adobe); // parapet cap
    for (let k = 0; k < 8; k++) b.add(cyl(0.09, 0.09, 0.7, 8).rotateX(Math.PI / 2), M.beam, at(ix - 3.0 + k * 0.86, D0 + 2.95, fz + 0.3)); // roof beams
    b.add(boxGeo(V(ix + 0.3, D0, fz - 0.05), V(ix + 1.4, D0 + 2.15, fz + 0.06)), M.wood); // door
    b.add(boxGeo(V(ix + 0.18, D0 + 2.15, fz - 0.02), V(ix + 1.52, D0 + 2.32, fz + 0.14)), M.beam); // lintel
    b.add(boxGeo(V(ix + 4.3, D0, -12), V(ix + 9.5, D0 + 2.2, -7.5), 3), M.adobe); // stable behind right
    b.add(boxGeo(V(ix - 9.5, D0, -6.4), V(ix - 3.4, D0 + 1.4, -5.9), 3), M.adobe); // courtyard wall
    for (const [jx, jz, s] of [[ix + 1.75, fz + 0.35, 1], [ix + 2.15, fz + 0.3, 0.8], [ix - 3.0, fz + 0.4, 0.9]] as const) {
      b.add(new THREE.SphereGeometry(0.28 * s, 14, 10), M.jar, at(jx, D0 + 0.26 * s, jz));
      b.add(cyl(0.1 * s, 0.12 * s, 0.14 * s, 10), M.jar, at(jx, D0 + 0.5 * s, jz));
    }
    b.add(boxGeo(V(ix - 5.2, D0, fz + 0.2), V(ix - 3.7, D0 + 0.55, fz + 0.9)), M.wood); // trough
    b.add(boxGeo(V(ix - 5.1, D0 + 0.4, fz + 0.3), V(ix - 3.8, D0 + 0.5, fz + 0.8)), M.water);
    // two palms
    for (const [px, pz, h] of [[ix - 6.5, -7.5, 6.5], [ix + 4.0, -6.2, 5.2]] as const) {
      for (let k = 0; k < 6; k++) b.add(cyl(0.2 - k * 0.012, 0.19 - k * 0.012, h / 6, 8), M.trunk, at(px + k * 0.06, D0 + (k * h) / 6, pz));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, leaf = new THREE.PlaneGeometry(0.55, 2.6).translate(0, 1.3, 0);
        b.add(leaf, M.palm, new THREE.Matrix4().compose(V(px + 0.36, D0 + h, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.15, a, 0, "YXZ")), V(1, 1, 1)));
      }
    }
    for (let i = 0; i < 30; i++) { const x = PX - 60 + r() * 120, zs = 12 + r() * 50; rock(x, zs, 2 + r() * 6, 1 + r() * 4, 600 + i); }
    for (let i = 0; i < 30; i++) { const x = PX - 40 + r() * 80, zs = r() < 0.5 ? 8 + r() * 20 : -10 - r() * 20; if (Math.abs(x - PX) > 7) shrub(x, zs, 0.7 + r() * 0.6, i + 300); }
    b.build(R);
    // ground first, the road right after it and always on top of it (no depth fight between two flat layers 1 cm apart);
    // everything drawn later still tests against the road's depth, so rocks and people stay in front of it
    R.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.material === M.sand) m.renderOrder = -0.9;
      if (m.material === M.road) { m.renderOrder = -0.8; M.road.depthTest = false; }
    });

    // warm windows + lantern (emissive, bloom catches them)
    const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.4, 0.55) }); this.glow.push(glowM);
    for (const wx of [ix - 2.1, ix + 2.55]) { const w = new THREE.Mesh(boxGeo(V(wx - 0.45, D0 + 1.25, fz - 0.03), V(wx + 0.45, D0 + 2.05, fz + 0.02)), glowM); R.add(w); }
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.4, 0.9) }));
    lantern.position.set(ix - 0.05, D0 + 2.45, fz + 0.35); R.add(lantern);
    const hook = new THREE.Mesh(boxGeo(V(ix - 0.07, D0 + 2.55, fz), V(ix - 0.03, D0 + 2.6, fz + 0.38)), M.wood); R.add(hook);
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
  private dActor(i: number) { while (this.dActors.length <= i) this.dActors.push(new Actor(this.root, DONKEY_GEO)); return this.dActors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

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
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar * 1.4;
    scene.fog = this.fog; scene.background = null;
    this.sunDisc.visible = s.light === "golden";
    if (this.sunDisc.visible) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i];
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4];
    }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0, di = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = p.geo === "donkey" ? this.dActor(di++) : this.actor(ai++);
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
    for (let i = di; i < this.dActors.length; i++) this.dActors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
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
