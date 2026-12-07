// Effect cards for "Watch the Wall": name tags, the comic SLAP burst, the flying helmet, cartoon explosions (fireball,
// smoke, sand spray), falling dust, flames, muzzle flashes, the soft lantern-like halo.
import { Pen, INK } from "./toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const hh = (i: number) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };

/** a yellow name tag with a little pointer, 640 x 200 */
export const fxTag = (p: Pen, name: string, col = "#ffd84a") => {
  const g = p.g;
  p.poly([[20, 20], [620, 20], [620, 140], [340, 140], [300, 188], [290, 140], [20, 140]], col, 10);
  g.fillStyle = INK; g.font = "900 78px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(name, 320, 84);
};
/** comic SLAP! burst, 600 x 400, t 0..1 */
export const fxSlap = (p: Pen, t: number) => {
  const g = p.g, c: P2 = [300, 200], s = 0.7 + 0.5 * (1 - (1 - Math.min(1, t * 3)) ** 3), pts: P2[] = [];
  for (let k = 0; k < 24; k++) { const r = (k % 2 ? 110 : 185) * s, a = rad(k * 15); pts.push([c[0] + r * Math.cos(a) * 1.35, c[1] + r * Math.sin(a)]); }
  g.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
  p.poly(pts, "#ffd84a", 9);
  g.save(); g.translate(300, 205); g.rotate(-0.12); g.scale(s, s);
  g.font = "900 120px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 18; g.strokeStyle = INK; g.strokeText("SLAP!", 0, 0); g.fillStyle = "#e2453c"; g.fillText("SLAP!", 0, 0);
  g.restore(); g.globalAlpha = 1;
};
/** a combat helmet seen from the side, 300 x 220, spinning (rot in radians) */
export const fxHelmet = (p: Pen, rot: number) => {
  const g = p.g; g.save(); g.translate(150, 120); g.rotate(rot); g.translate(-150, -120);
  const c: P2[] = []; for (let i = 0; i <= 20; i++) { const a = Math.PI + (Math.PI * i) / 20; c.push([150 + 110 * Math.cos(a), 150 + 100 * Math.sin(a)]); }
  p.poly(c, "#77744a", 9); p.ell(150, 150, 125, 14, "#5d5a3a", 8);
  p.stroke([[60, 152], [90, 200], [140, 205]], 6, "#3a3424");
  g.restore();
};
/** a cartoon explosion, 512 x 512: u 0..1 over its life. Fireball (0..0.35) blooms into dark smoke that rises */
export const fxBoom = (p: Pen, u: number, seed: number) => {
  const g = p.g;
  const fire = Math.max(0, 1 - u / 0.4), smoke = Math.min(1, u / 0.25) * (u > 0.6 ? (1 - u) / 0.4 : 1);
  // smoke: dark puffs that grow and rise
  for (let i = 0; i < 9; i++) {
    const a = rad(200 + i * 18 + 30 * hh(seed + i)), d = 40 + 120 * u, r = (55 + 30 * hh(seed * 3 + i)) * (0.5 + 0.8 * u);
    const x = 256 + d * Math.cos(a) * 0.9, y = 330 - 150 * u + d * 0.55 * Math.sin(a);
    g.globalAlpha = 0.92 * smoke; p.ell(x, y, r, r * 0.85, i % 2 ? "#4a4248" : "#5d555a", 7);
  }
  g.globalAlpha = 1;
  if (fire > 0) {
    const R0 = 70 + 150 * (1 - fire), pts = (k: number, rr: number): P2[] => { const o: P2[] = []; for (let i = 0; i < 16; i++) { const r = rr * (i % 2 ? 0.78 : 1) * (0.9 + 0.2 * hh(seed + i + k)); const a = rad(i * 22.5 + k * 9); o.push([256 + r * Math.cos(a), 300 + r * Math.sin(a) * 0.85]); } return o; };
    g.globalAlpha = Math.min(1, fire * 1.6);
    p.poly(pts(0, R0 * 1.15), "#e2453c", 9);
    p.poly(pts(1, R0 * 0.85), "#ff9a2e", 0);
    p.poly(pts(2, R0 * 0.55), "#ffe066", 0);
    p.ell(256, 300, R0 * 0.28, R0 * 0.24, "#fffbe6", 0);
    g.globalAlpha = 1;
  }
  // sand / debris flying out
  if (u < 0.6) for (let i = 0; i < 10; i++) {
    const a = rad(195 + i * 15 + 10 * hh(seed + 40 + i)), d = 60 + 330 * u * (0.7 + 0.5 * hh(seed + 50 + i)), x = 256 + d * Math.cos(a), y = 330 + d * Math.sin(a) + 400 * u * u;
    p.ell(x, y, 9, 7, i % 3 ? "#c9a46c" : "#3a3238", 4);
  }
};
/** soft glow for explosion light / muzzle flashes / headlights, 256 x 256 (additive) */
export const fxGlow = (p: Pen, col = "255,190,90") => {
  const g = p.g, gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(0.25, `rgba(${col},0.5)`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
};
/** a little flame (burning wreck / crater), 256 x 320, flicker phase k */
export const fxFlame = (p: Pen, k: number) => {
  const w = (i: number) => 10 * Math.sin(k * 6.28 + i);
  p.poly([[80, 300], [70 + w(1), 180], [110 + w(2), 90], [128 + w(3), 20], [150 + w(4), 100], [190 + w(5), 170], [176, 300]], "#e2453c", 7);
  p.poly([[100, 300], [96 + w(2), 200], [128 + w(3), 110], [158 + w(1), 200], [156, 300]], "#ff9a2e", 0);
  p.poly([[114, 300], [116 + w(4), 230], [128 + w(5), 170], [142 + w(2), 230], [142, 300]], "#ffe066", 0);
};
/** falling dust streaks from the ceiling, 512 x 512, t 0..1 */
export const fxDust = (p: Pen, t: number, seed: number) => {
  const g = p.g;
  for (let i = 0; i < 26; i++) {
    const x = 30 + 450 * hh(seed + i), y0 = 512 * hh(seed + 30 + i) * 0.3, y = y0 + 512 * ((t + hh(seed + 60 + i)) % 1);
    g.globalAlpha = 0.7 * (1 - t); g.fillStyle = "#d8cbb2"; g.beginPath(); g.ellipse(x, y, 4 + 3 * hh(i), 7, 0, 0, 7); g.fill();
  }
  g.globalAlpha = 0.35 * (1 - t); g.fillStyle = "#e6dcc8"; g.beginPath(); g.ellipse(256, 60 + 200 * t, 240, 50 + 80 * t, 0, 0, 7); g.fill();
  g.globalAlpha = 1;
};
/** a tracer / shell streak across the sky, 512 x 64 (additive) */
export const fxStreak = (p: Pen) => {
  const g = p.g, gr = g.createLinearGradient(0, 0, 512, 0);
  gr.addColorStop(0, "rgba(255,180,80,0)"); gr.addColorStop(0.85, "rgba(255,200,110,0.9)"); gr.addColorStop(1, "rgba(255,250,220,1)");
  g.fillStyle = gr; g.beginPath(); g.ellipse(256, 32, 256, 6, 0, 0, 7); g.fill();
};
/** a red-ish rising sun lens flare ring at dawn could go here; the Bible's warm glow uses fxGlow */
export type { P2 };
