// Drawings only this story needs: the donkey (with an optional slumped rider), the vulture, coins, the oil jar.
// Same construction as toon.ts: flat fills, soft gradient toward the light, thick-thin plum ink.
import { Pen, INK, mul, mix, shade, bodySide, headBlob, Outfit, Expr } from "./toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const SH: [number, number, number] = [0.66, 0.66, 0.76];

/** donkey canvas: 1000 x 1300 design units, ground at y = 1280, facing screen-right */
export const DK_W = 1000, DK_H = 1300, DK_G = 1280;
const ellP = (cx: number, cy: number, rx: number, ry: number, rot = 0, n = 40): P2[] => {
  const out: P2[] = [], r = rad(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = rx * Math.cos(a), y = ry * Math.sin(a);
    out.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return out;
};

export type DonkeyOpts = { phase: number; walking: boolean; light: number; rider?: { o: Outfit; expr: Expr; blink: number } ; headDown?: number };
export const donkey = (p: Pen, d: DonkeyOpts) => {
  const G = DK_G, body = "#9b9088", dark = "#4a3d36", pale = "#e9e0d4", hoof = "#2e2622";
  const legCol = mix(body, INK, 0.25), farLeg = mix(body, INK, 0.45);
  const two = Math.PI * 2, bob = d.walking ? 6 * Math.cos(2 * two * d.phase) : 0;
  const cy = G - 376 + bob, cx = 450;
  const thick = Math.atan2(-Math.sin(d.light) + 0.8, -Math.cos(d.light));
  // legs: far pair first, then near pair (each a two-segment stroke + hoof)
  const leg = (x: number, ph: number, near: boolean) => {
    const sw = d.walking ? Math.sin(two * (d.phase + ph)) : 0, lift = d.walking ? Math.max(0, Math.cos(two * (d.phase + ph))) * 30 : 0;
    const top: P2 = [x, cy + 70], knee: P2 = [x + sw * 34, G - 150 - lift * 0.5], foot: P2 = [x + sw * 58, G - 12 - lift];
    p.stroke([top, knee, foot], 46, INK);
    p.stroke([top, knee, foot], 34, near ? legCol : farLeg);
    p.ell(foot[0] + 4, foot[1] + 2, 24, 14, hoof, 7);
  };
  leg(cx - 150, 0.5, false); leg(cx + 170, 0.0, false);
  // tail
  const tw = d.walking ? Math.sin(two * d.phase) * 14 : 6;
  p.stroke([[cx - 245, cy - 40], [cx - 280 + tw, cy + 60], [cx - 286 + tw, cy + 170]], 22, INK);
  p.stroke([[cx - 245, cy - 40], [cx - 280 + tw, cy + 60], [cx - 286 + tw, cy + 170]], 12, body);
  p.ell(cx - 288 + tw, cy + 200, 20, 42, dark, 7);
  // neck + head (head lowers by headDown 0..1)
  const hd = d.headDown ?? 0, hx = cx + 345, hy = cy - 210 + hd * 150 + bob * 0.5;
  const neck: P2[] = [[cx + 150, cy - 90], [hx - 40, hy - 40], [hx + 10, hy + 30], [cx + 240, cy + 20]];
  p.gradFill(neck, body, mul(body, SH), d.light);
  p.inkRing(neck, 13, thick);
  p.stroke([[cx + 160, cy - 96], [hx - 50, hy - 52]], 26, dark); // mane
  // ears
  for (const [ex, ang, col] of [[hx - 30, -18, farLeg], [hx - 5, 8, body]] as [number, number, string][]) {
    const e = ellP(ex + Math.sin(rad(ang)) * 70, hy - 110, 26, 88, ang);
    p.gradFill(e, col, mul(col, SH), d.light); p.inkRing(e, 11, thick);
    p.poly(ellP(ex + Math.sin(rad(ang)) * 70, hy - 104, 10, 60, ang), "#d7b7ae", 0);
  }
  const head = ellP(hx + 40, hy + 10, 120, 64, 32 + hd * 25);
  p.gradFill(head, body, mul(body, SH), d.light);
  p.inkRing(head, 13, thick);
  const mz = hd * 25;
  p.poly(ellP(hx + 120 + Math.sin(rad(mz)) * -20, hy + 64 + mz * 2.2, 56, 46, 32 + mz), pale, 11);
  p.dot(hx + 140, hy + 66 + mz * 2.2, 8);
  p.dot(hx + 10, hy - 6 + mz * 0.8, 11);
  // body
  const bp = ellP(cx, cy, 262, 116, -4, 56);
  p.gradFill(bp, body, mul(body, SH), d.light);
  p.clip(bp, () => p.poly(ellP(cx + 10, cy + 112, 200, 60), pale, 0));
  p.inkRing(bp, 14, thick);
  // saddle blanket
  const bl: P2[] = [[cx - 110, cy - 112], [cx + 90, cy - 118], [cx + 110, cy + 30], [cx - 120, cy + 34]];
  p.gradFill(bl, "#b8433a", mul("#b8433a", SH), d.light);
  p.inkRing(bl, 9, thick);
  for (let i = 0; i < 6; i++) p.stroke([[cx - 108 + i * 42, cy + 32], [cx - 108 + i * 42, cy + 48]], 7, "#e8c45a");
  // near legs over the body
  leg(cx - 120, 0.0, true); leg(cx + 200, 0.5, true);
  // rider: the seated side view (swing mode) with the hips on the blanket
  if (d.rider) {
    const g = p.g, HH = 2 * headBlob(5, 118, 1).b, k = 1;
    g.save();
    g.translate(cx - 20 - 300 * k, cy - 120 - (733 + 0.12 * HH) * k);
    g.scale(k, k);
    bodySide(new Pen(g), d.rider.o, { expr: d.rider.expr, mode: "swing", pose: 0.1, light: d.light, seed: 3, blink: d.rider.blink });
    g.restore();
  }
};

/** vulture silhouette on a 400 x 200 canvas, flap 0..1 */
export const fxBird = (p: Pen, flap: number) => {
  const w = 30 + 50 * Math.sin(flap * Math.PI * 2);
  p.poly([[200, 110], [120, 110 - w], [20, 90 - w * 0.6], [110, 118], [200, 132], [290, 118], [380, 90 - w * 0.6], [280, 110 - w]], "#2a2228", 0);
  p.ell(200, 118, 26, 14, "#2a2228", 0);
};

/** two silver coins in an open palm-sized card, 220 x 160 */
export const fxCoins = (p: Pen, glint: number) => {
  for (const [x, y] of [[80, 92], [140, 74]] as P2[]) {
    p.ell(x, y, 44, 44, "#d9dde0", 7);
    p.ell(x, y, 30, 30, null, 4);
    p.dot(x - 14 + glint * 6, y - 14, 6, "#ffffff");
  }
};

/** clay oil jar tipped by `tilt` (deg) with a golden stream when pouring; 300 x 500 canvas, jar at the top */
export const fxJar = (p: Pen, tilt: number, pour: boolean) => {
  const g = p.g;
  if (pour) { p.line([[178, 120], [190, 260], [196, 480]], "#e9b54a", 14, false); p.stroke([[178, 120], [190, 260], [196, 480]], 6, "#fff0b0"); }
  g.save(); g.translate(130, 110); g.rotate(rad(tilt)); g.translate(-130, -110);
  const jar = new Pen(g);
  jar.ell(110, 120, 62, 72, "#c46a3c", 9);
  jar.poly([[90, 40], [130, 40], [126, 60], [94, 60]], "#a9572f", 8);
  jar.stroke([[70, 110], [150, 110]], 6, shade("#c46a3c", 0.7));
  g.restore();
};

/** soft dust puff 300 x 300 (t 0..1) */
export const fxDust = (p: Pen, t: number) => {
  for (let i = 0; i < 6; i++) {
    const a = rad(150 + i * 45), d = 30 + 90 * t, r = (40 + 18 * (i % 2)) * (1 - 0.5 * t);
    p.ell(150 + d * Math.cos(a), 200 + d * 0.4 * Math.sin(a), r, r * 0.75, `rgba(226,196,150,${(0.85 * (1 - t)).toFixed(3)})`, 0);
  }
};
