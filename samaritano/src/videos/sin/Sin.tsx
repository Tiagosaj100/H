// "The Sin You Keep Repeating": flat-2D explainer, 1920x1080. One scene per narration line (voice/sin.json), hard cuts,
// slow push-in on every scene, pop-up tags on key words and big yellow word-by-word captions.
import React from "react";
import { AbsoluteFill, useCurrentFrame, getInputProps } from "remotion";
import { LINES, CAPS, VOICE_TOTAL } from "./timeline";
import { SCENES } from "./scenes";
import { FPS, INK, FONT, Vignette, hash } from "./kit";

export const SIN_FRAMES = Math.ceil((VOICE_TOTAL + 0.6) * FPS);
const START = LINES.map((l, i) => (i === 0 ? 0 : Math.round((l.a - 0.1) * FPS)));
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");

const Captions: React.FC<{ f: number }> = ({ f }) => {
  const t = f / FPS; const c = CAPS.find((x) => t >= x.a && t < x.b + 0.04);
  if (!c) return null;
  const age = t - c.a; const k = Math.min(1, age / 0.08);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 880, display: "flex", justifyContent: "center" }}>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 76, color: "#ffd23f", textTransform: "uppercase", letterSpacing: 1,
        WebkitTextStroke: `14px ${INK}`, paintOrder: "stroke fill", textShadow: "0 6px 0 rgba(0,0,0,0.35)", transform: `scale(${0.85 + 0.15 * k})` }}>{c.text}</div>
    </div>
  );
};

export const SinLong: React.FC = () => {
  const f = useCurrentFrame();
  const nocaps = (getInputProps() as { nocaps?: boolean }).nocaps;
  let i = 0; while (i + 1 < LINES.length && f >= START[i + 1]) i++;
  const line = LINES[i]; const a = START[i]; const b = i + 1 < LINES.length ? START[i + 1] : SIN_FRAMES;
  const lf = f - a, dur = b - a;
  const Scene = SCENES[line.sc.s] ?? SCENES.room;
  const wordAt = (w: string) => {
    const n = norm(w); const hit = line.words.find(([x]) => norm(x) === n) ?? line.words.find(([x]) => norm(x).startsWith(n));
    return hit ? Math.round(hit[1] * FPS) - a : 6;
  };
  const talkOn = f / FPS >= line.a && f / FPS <= line.b;
  // slow push-in, alternating focus a little left/right per scene
  const z = 1 + 0.055 * (lf / Math.max(1, dur)); const fx = 960 + (hash(i) - 0.5) * 240, fy = 520;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: "absolute" }}>
        <g transform={`translate(${fx} ${fy}) scale(${z}) translate(${-fx} ${-fy})`}>
          <Scene f={lf} dur={dur} sc={line.sc} wordAt={wordAt} talkOn={talkOn} t={f} />
        </g>
        <Vignette k={0.32} />
      </svg>
      {!nocaps && <Captions f={f} />}
    </AbsoluteFill>
  );
};
