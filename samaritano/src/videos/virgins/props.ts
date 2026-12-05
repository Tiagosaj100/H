// Effect cards only this story needs: the wedding invitation (icons appear one by one), sleep Zzz, the first aid kit.
import { Pen, INK } from "./toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;

/** the invitation on a 1600 x 1000 canvas; k = how many icons are showing (0..3) and the clock wobble phase */
export const fxInvite = (p: Pen, k: number, wob: number) => {
  const g = p.g;
  p.poly([[40, 40], [1560, 40], [1560, 960], [40, 960]], "#fbf3e2", 14);
  g.strokeStyle = "#c9a24a"; g.lineWidth = 8; g.strokeRect(80, 80, 1440, 840); g.lineWidth = 3; g.strokeRect(100, 100, 1400, 800);
  // two rings at the top
  for (const [x, c] of [[730, "#e8c45a"], [870, "#d9dde0"]] as [number, string][]) { p.ell(x, 230, 78, 78, null, 18); g.strokeStyle = c; g.lineWidth = 12; g.beginPath(); g.arc(x, 230, 78, 0, Math.PI * 2); g.stroke(); }
  p.poly([[800, 128], [830, 150], [800, 178], [770, 150]], "#bfe6ff", 6);
  // flourish line
  g.strokeStyle = "#c9a24a"; g.lineWidth = 5; g.beginPath(); g.moveTo(420, 360); g.bezierCurveTo(600, 330, 1000, 390, 1180, 360); g.stroke();
  const slot = (i: number, draw: (cx: number, cy: number) => void) => {
    const a = Math.max(0, Math.min(1, k - i)); if (a <= 0) return;
    const s = 0.6 + 0.4 * (1 - (1 - a) ** 3), cx = 360 + i * 440, cy = 640;
    g.save(); g.globalAlpha = Math.min(1, a * 1.6); g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy);
    p.ell(cx, cy, 170, 170, "#fff8ea", 8); draw(cx, cy); g.restore();
  };
  slot(0, (cx, cy) => { // a lantern, glowing
    const gr = g.createRadialGradient(cx, cy, 10, cx, cy, 150); gr.addColorStop(0, "rgba(255,226,120,0.9)"); gr.addColorStop(1, "rgba(255,210,100,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 150, 0, Math.PI * 2); g.fill();
    p.arc(cx, cy - 78, 34, 30, 180, 360, 9);
    p.poly([[cx - 52, cy - 78], [cx + 52, cy - 78], [cx + 52, cy - 54], [cx - 52, cy - 54]], "#3a3f4a", 8);
    p.poly([[cx - 44, cy - 54], [cx + 44, cy - 54], [cx + 44, cy + 60], [cx - 44, cy + 60]], "#fff3b8", 8);
    p.poly([[cx - 52, cy + 60], [cx + 52, cy + 60], [cx + 52, cy + 86], [cx - 52, cy + 86]], "#3a3f4a", 8);
  });
  slot(1, (cx, cy) => { // the double door, a little open, light inside
    p.poly([[cx - 90, cy + 100], [cx - 90, cy - 60], [cx, cy - 120], [cx + 90, cy - 60], [cx + 90, cy + 100]], "#ffd98a", 8);
    p.poly([[cx - 90, cy + 100], [cx - 90, cy - 60], [cx - 20, cy - 98], [cx - 30, cy + 100]], "#8a5534", 8);
    p.poly([[cx + 90, cy + 100], [cx + 90, cy - 60], [cx + 20, cy - 98], [cx + 30, cy + 100]], "#8a5534", 8);
    p.dot(cx - 42, cy + 10, 9, "#e8c45a"); p.dot(cx + 42, cy + 10, 9, "#e8c45a");
  });
  slot(2, (cx, cy) => { // a clock with a question mark
    const w = Math.sin(wob * Math.PI * 2) * 8;
    g.save(); g.translate(cx, cy); g.rotate(rad(w)); g.translate(-cx, -cy);
    p.ell(cx, cy, 110, 110, "#ffffff", 10);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.stroke([[cx + Math.cos(a) * 88, cy + Math.sin(a) * 88], [cx + Math.cos(a) * 100, cy + Math.sin(a) * 100]], 6); }
    g.fillStyle = "#c0353a"; g.font = "bold 150px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", cx, cy + 8);
    g.restore();
  });
  void INK;
};

/** floating Zzz on a 300 x 300 canvas, t 0..1 rises and fades */
export const fxZzz = (p: Pen, t: number) => {
  const g = p.g; g.font = "bold 90px Inter, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  for (let i = 0; i < 3; i++) {
    const u = (t + i / 3) % 1, a = Math.sin(u * Math.PI);
    g.globalAlpha = a; g.lineWidth = 12; g.strokeStyle = "#241726"; g.fillStyle = "#ffffff";
    const x = 90 + u * 120, y = 250 - u * 200, s = 0.55 + 0.45 * u;
    g.save(); g.translate(x, y); g.scale(s, s); g.strokeText("Z", 0, 0); g.fillText("Z", 0, 0); g.restore();
  }
  g.globalAlpha = 1;
};

/** a white first aid kit with a red cross, 300 x 220 */
export const fxKit = (p: Pen) => {
  p.poly([[20, 40], [280, 40], [280, 210], [20, 210]], "#f7f3ea", 9);
  p.poly([[110, 18], [190, 18], [190, 40], [110, 40]], "#d9d4cc", 7);
  p.poly([[130, 80], [170, 80], [170, 110], [200, 110], [200, 150], [170, 150], [170, 180], [130, 180], [130, 150], [100, 150], [100, 110], [130, 110]], "#e2453c", 5);
};

/** a small glowing halo (additive), 256 x 256 */
export const fxHalo = (p: Pen, col = "255,226,140") => {
  const g = p.g, gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(0.3, `rgba(${col},0.45)`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
};
export type { P2 };
