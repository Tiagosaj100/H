// Flat-2D explainer kit: palette, easing, pop-up tags, speech bubbles, big word cards, captions.
import React from "react";

export const FPS = 30;
export const INK = "#211a2c";
export const FONT = "Inter, 'Inter Display', sans-serif";
export const TAGC: Record<string, [string, string]> = {
  yellow: ["#ffd23f", INK], red: ["#e8484f", "#ffffff"], green: ["#2fbf71", "#ffffff"], white: ["#ffffff", INK], blue: ["#24345f", "#ffffff"],
};

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** overshooting pop 0 -> 1 over ~9 frames (back-out) */
export const pop = (f: number, d = 9) => {
  if (f <= 0) return 0; if (f >= d) return 1;
  const t = f / d, c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
/** deterministic hash noise */
export const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** sticker label: rounded box, thick ink border, slight tilt, pops in at frame `at` */
export const Tag: React.FC<{ f: number; at: number; x: number; y: number; label: string; color?: string; size?: number; rot?: number }> = ({ f, at, x, y, label, color = "yellow", size = 54, rot }) => {
  const k = pop(f - at); if (k <= 0) return null;
  const [bg, fg] = TAGC[color] ?? TAGC.yellow;
  const w = label.length * size * 0.66 + size * 1.1, h = size * 1.55;
  const r = rot ?? (hash(label.length + x) - 0.5) * 7;
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${k})`}>
      <rect x={-w / 2 + 6} y={-h / 2 + 8} width={w} height={h} rx={h * 0.28} fill="rgba(0,0,0,0.28)" />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h * 0.28} fill={bg} stroke={INK} strokeWidth={6} />
      <text x={0} y={size * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={size} fill={fg} letterSpacing={1}>{label}</text>
    </g>
  );
};

/** white speech balloon with a tail pointing to (tx, ty) */
export const Bubble: React.FC<{ f: number; at: number; x: number; y: number; tx: number; ty: number; label: string; size?: number }> = ({ f, at, x, y, tx, ty, label, size = 56 }) => {
  const k = pop(f - at); if (k <= 0) return null;
  const w = label.length * size * 0.64 + size * 1.4, h = size * 1.9;
  const dx = (tx - x) * 0.55, dy = Math.max(h / 2 + 10, (ty - y) * 0.6);
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d={`M ${-w * 0.08} ${h / 2 - 6} L ${dx} ${dy} L ${w * 0.1} ${h / 2 - 6} Z`} fill="#fff" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h * 0.45} fill="#fff" stroke={INK} strokeWidth={6} />
      <rect x={-w * 0.12} y={h / 2 - 12} width={w * 0.26} height={12} fill="#fff" />
      <text x={0} y={size * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={size} fill={INK}>{label}</text>
    </g>
  );
};

/** thought cloud with a small icon inside */
export const Thought: React.FC<{ f: number; at: number; x: number; y: number; children?: React.ReactNode }> = ({ f, at, x, y, children }) => {
  const k = pop(f - at, 12); if (k <= 0) return null;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <circle cx={-150} cy={190} r={14} fill="#fff" stroke={INK} strokeWidth={5} />
      <circle cx={-110} cy={150} r={22} fill="#fff" stroke={INK} strokeWidth={5} />
      <path d="M -160 40 C -200 -40 -110 -110 -40 -80 C 0 -140 120 -130 140 -60 C 220 -50 220 60 150 80 C 140 140 30 150 0 110 C -50 150 -170 120 -160 40 Z" fill="#fff" stroke={INK} strokeWidth={6} />
      <g transform="translate(-10 0)">{children}</g>
    </g>
  );
};

/** red X drawn across something, strokes grow in */
export const Cross: React.FC<{ f: number; at: number; x: number; y: number; s?: number }> = ({ f, at, x, y, s = 200 }) => {
  const a = clamp01((f - at) / 6), b = clamp01((f - at - 5) / 6); if (a <= 0) return null;
  return (
    <g transform={`translate(${x} ${y})`} strokeLinecap="round">
      <line x1={-s} y1={-s} x2={-s + 2 * s * a} y2={-s + 2 * s * a} stroke={INK} strokeWidth={44} />
      <line x1={-s} y1={-s} x2={-s + 2 * s * a} y2={-s + 2 * s * a} stroke="#e23b45" strokeWidth={30} />
      {b > 0 && <><line x1={s} y1={-s} x2={s - 2 * s * b} y2={-s + 2 * s * b} stroke={INK} strokeWidth={44} />
        <line x1={s} y1={-s} x2={s - 2 * s * b} y2={-s + 2 * s * b} stroke="#e23b45" strokeWidth={30} /></>}
    </g>
  );
};

/** drifting soft dust dots (the reference's dark-scene particles) */
export const Dust: React.FC<{ f: number; n?: number; col?: string; seed?: number }> = ({ f, n = 26, col = "rgba(255,255,255,0.16)", seed = 1 }) => (
  <g>{Array.from({ length: n }, (_, i) => {
    const x = (hash(i * 3 + seed) * 1920 + f * (0.3 + hash(i + 9) * 0.6)) % 1920;
    const y = (hash(i * 7 + seed) * 1080 - f * (0.25 + hash(i + 4) * 0.5) + 2160) % 1080;
    return <circle key={i} cx={x} cy={y} r={3 + hash(i * 5) * 7} fill={col} />;
  })}</g>
);

/** radial vignette */
export const Vignette: React.FC<{ k?: number }> = ({ k = 0.4 }) => (
  <>
    <defs><radialGradient id="vig" cx="50%" cy="50%" r="75%"><stop offset="55%" stopColor="#000" stopOpacity={0} /><stop offset="100%" stopColor="#000" stopOpacity={k} /></radialGradient></defs>
    <rect width={1920} height={1080} fill="url(#vig)" />
  </>
);
