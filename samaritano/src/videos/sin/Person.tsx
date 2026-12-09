// Flat cartoon person (SVG): big head with shine eyes, rounded torso, tube arms with elbows, poses and expressions.
// Origin is between the feet; an adult is ~430 units tall. Everything idles: breathing bob, blinks, talking mouth.
import React from "react";
import { INK, hash } from "./kit";

export type Pose = "idle" | "wave" | "point" | "think" | "shrug" | "worried" | "phone" | "pray" | "kneel" | "reach" | "open" | "stop" | "mic"
  | "count" | "harp" | "hide" | "sad" | "proud" | "talk" | "heart" | "relief" | "walk" | "hips" | "swim" | "cross";
export type Expr = "happy" | "smile" | "neutral" | "worried" | "shock" | "sad" | "angry" | "proud" | "calm";
export type Look = {
  skin: string; hair?: "short" | "long" | "curly" | "bald" | "bun" | "messy" | "none"; hairCol?: string; beard?: string; turban?: string; crown?: boolean;
  shirt: string; shirt2?: string; pants?: string; robe?: boolean; sash?: string; mantle?: string; shoes?: string; glasses?: boolean; female?: boolean; hood?: boolean;
};
export type PersonProps = { look: Look; x: number; y: number; s?: number; flip?: boolean; pose?: Pose; expr?: Expr; talk?: boolean; t: number; seed?: number; tilt?: number; lookX?: number };

const darker = (hex: string, k = 0.78) => {
  const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
};
const D = Math.PI / 180;

// arm angles (deg) measured from straight down, + = away from the body; [upper, forearm]
const ARMS: Record<Pose, [[number, number], [number, number]]> = {
  idle: [[8, 4], [8, 4]], wave: [[8, 4], [150, 175]], point: [[10, 5], [88, 88]], think: [[12, -40], [22, -158]], shrug: [[48, 122], [48, 122]],
  worried: [[16, -160], [16, -160]], phone: [[8, 4], [12, -132]], pray: [[22, -150], [22, -150]], kneel: [[20, -150], [20, -150]],
  reach: [[10, 5], [105, 98]], open: [[112, 140], [112, 140]], stop: [[8, 4], [62, 168]], mic: [[8, 4], [64, 92]], count: [[10, 5], [26, -168]],
  harp: [[14, -112], [14, -118]], hide: [[14, -172], [14, -172]], sad: [[4, 2], [4, 2]], proud: [[40, -52], [40, -52]], talk: [[10, 6], [36, 70]],
  heart: [[14, -148], [14, -148]], relief: [[150, 168], [150, 168]], walk: [[14, 8], [14, 8]], hips: [[40, -52], [40, -52]], swim: [[150, 170], [120, 150]],
  cross: [[30, -120], [30, -120]],
};

export const Person: React.FC<PersonProps> = ({ look, x, y, s = 1, flip, pose = "idle", expr = "neutral", talk, t, seed = 0, tilt = 0, lookX = 0 }) => {
  const L = look, ink = INK, sw = 5;
  const kneel = pose === "kneel" || pose === "pray" && false;
  const breathe = Math.sin((t + seed * 17) * 0.11) * 3;
  const blinkPh = (t + Math.floor(hash(seed + 3) * 90)) % 110; const blink = blinkPh < 4;
  const walkPh = pose === "walk" ? Math.sin(t * 0.35) : 0;
  const bodyY = (kneel ? 95 : 0) + (pose === "walk" ? -Math.abs(walkPh) * 6 : 0);
  // arms: wave/talk oscillate
  let [[lu, lf], [ru, rf]] = ARMS[pose];
  if (pose === "wave") { rf += Math.sin(t * 0.5) * 22; }
  if (pose === "talk") { rf += Math.sin(t * 0.3) * 14; ru += Math.sin(t * 0.3) * 6; }
  if (pose === "walk") { lu += walkPh * 22; ru -= walkPh * 22; lf = lu; rf = ru; }
  if (pose === "swim") { ru += Math.sin(t * 0.4) * 18; lu += Math.cos(t * 0.4) * 18; }
  const shoulderY = -238 + bodyY - breathe * 0.5;
  const arm = (side: -1 | 1, u: number, fa: number, front: boolean) => {
    const sx = side * 40, sy = shoulderY + 6;
    const ex = sx + side * Math.sin(u * D) * 64, ey = sy + Math.cos(u * D) * 64;
    const hx = ex + side * Math.sin(fa * D) * 58, hy = ey + Math.cos(fa * D) * 58;
    const col = L.robe && !L.mantle ? L.shirt : L.shirt2 ?? L.shirt;
    return (
      <g key={side + (front ? "f" : "b")}>
        <path d={`M ${sx} ${sy} L ${ex} ${ey} L ${hx} ${hy}`} fill="none" stroke={ink} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />
        <path d={`M ${sx} ${sy} L ${ex} ${ey} L ${hx} ${hy}`} fill="none" stroke={col} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={hx} cy={hy} r={12.5} fill={L.skin} stroke={ink} strokeWidth={sw} />
      </g>
    );
  };
  const hand = (side: -1 | 1, u: number, fa: number) => {
    const sx = side * 40, sy = shoulderY + 6;
    const ex = sx + side * Math.sin(u * D) * 64, ey = sy + Math.cos(u * D) * 64;
    return [ex + side * Math.sin(fa * D) * 58, ey + Math.cos(fa * D) * 58];
  };
  const [rhx, rhy] = hand(1, ru, rf);
  const [lhx, lhy] = hand(-1, lu, lf);
  // legs
  const legs = kneel ? (
    <g>
      <path d={`M -16 ${-110 + bodyY} L -18 ${-20} L 30 ${-12}`} fill="none" stroke={ink} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M -16 ${-110 + bodyY} L -18 ${-20} L 30 ${-12}`} fill="none" stroke={L.pants ?? "#3a4a6b"} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M 16 ${-110 + bodyY} L 40 ${-26} L 80 ${-14}`} fill="none" stroke={ink} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M 16 ${-110 + bodyY} L 40 ${-26} L 80 ${-14}`} fill="none" stroke={L.pants ?? "#3a4a6b"} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ) : (
    <g>
      {[-1, 1].map((sd) => {
        const sx = sd * 17, swing = sd * walkPh * 16;
        return (
          <g key={sd}>
            <path d={`M ${sx} ${-112 + bodyY} L ${sx + swing} -14`} stroke={ink} strokeWidth={31} strokeLinecap="round" />
            <path d={`M ${sx} ${-112 + bodyY} L ${sx + swing} -14`} stroke={L.robe ? L.skin : L.pants ?? "#3a4a6b"} strokeWidth={21} strokeLinecap="round" />
            <ellipse cx={sx + swing + sd * 8} cy={-6} rx={22} ry={11} fill={L.shoes ?? (L.robe ? "#8a5a32" : "#f2f2f2")} stroke={ink} strokeWidth={sw} />
          </g>
        );
      })}
    </g>
  );
  // torso
  const top = -262 + bodyY - breathe, bot = L.robe && !kneel ? -24 : -104 + bodyY;
  const tw = 48, bw = L.robe ? 62 : 50;
  const torso = `M ${-tw + 8} ${top} Q 0 ${top - 16} ${tw - 8} ${top} Q ${tw + 6} ${top + 10} ${tw + 2} ${top + 60} L ${bw} ${bot - 10} Q ${bw} ${bot} ${bw - 12} ${bot} L ${-bw + 12} ${bot} Q ${-bw} ${bot} ${-bw} ${bot - 10} L ${-tw - 2} ${top + 60} Q ${-tw - 6} ${top + 10} ${-tw + 8} ${top} Z`;
  // head
  const hy = -318 + bodyY - breathe + (pose === "sad" ? 8 : 0);
  const hx = 0;
  const headTilt = tilt + (pose === "think" ? -6 : 0) + (pose === "sad" ? 6 : 0) + (pose === "worried" ? 4 : 0);
  const ex = lookX * 4;
  const eyeY = hy + 4;
  const brows: Record<Expr, [number, number]> = { happy: [-4, 0], smile: [0, 0], neutral: [0, 0], worried: [10, -10], shock: [-10, 0], sad: [12, -12], angry: [-12, 12], proud: [-6, 4], calm: [0, 0] };
  const [bIn, bOut] = brows[expr];
  const mouthOpen = talk && Math.sin(t * 1.15 + seed) > -0.2;
  let mouth: React.ReactNode;
  const my = hy + 34;
  if (mouthOpen) mouth = <ellipse cx={hx + ex} cy={my + 2} rx={11} ry={9 + Math.abs(Math.sin(t * 0.9)) * 4} fill="#5a1d28" stroke={ink} strokeWidth={4} />;
  else if (expr === "happy") mouth = <path d={`M ${hx - 18} ${my - 4} Q ${hx} ${my + 22} ${hx + 18} ${my - 4} Z`} fill="#5a1d28" stroke={ink} strokeWidth={4} strokeLinejoin="round" />;
  else if (expr === "smile" || expr === "proud" || expr === "calm") mouth = <path d={`M ${hx - 15} ${my - 2} Q ${hx} ${my + 12} ${hx + 15} ${my - 2}`} fill="none" stroke={ink} strokeWidth={5} strokeLinecap="round" />;
  else if (expr === "shock") mouth = <ellipse cx={hx} cy={my + 4} rx={11} ry={15} fill="#5a1d28" stroke={ink} strokeWidth={4} />;
  else if (expr === "sad" || expr === "worried") mouth = <path d={`M ${hx - 13} ${my + 6} Q ${hx} ${my - 6} ${hx + 13} ${my + 6}`} fill="none" stroke={ink} strokeWidth={5} strokeLinecap="round" />;
  else if (expr === "angry") mouth = <path d={`M ${hx - 13} ${my + 4} L ${hx + 13} ${my + 2}`} stroke={ink} strokeWidth={5} strokeLinecap="round" />;
  else mouth = <path d={`M ${hx - 11} ${my + 2} L ${hx + 11} ${my + 2}`} stroke={ink} strokeWidth={5} strokeLinecap="round" />;
  const hc = L.hairCol ?? "#3b2a20";
  const hairBack = L.hair === "long" ? <path d={`M ${hx - 56} ${hy - 10} Q ${hx - 70} ${hy + 70} ${hx - 44} ${hy + 92} L ${hx + 44} ${hy + 92} Q ${hx + 70} ${hy + 70} ${hx + 56} ${hy - 10} Z`} fill={hc} stroke={ink} strokeWidth={sw} /> : null;
  let hairTop: React.ReactNode = null;
  if (L.hair === "short" || L.hair === "messy") hairTop = <path d={`M ${hx - 54} ${hy - 6} Q ${hx - 60} ${hy - 66} ${hx} ${hy - 68} Q ${hx + 60} ${hy - 66} ${hx + 54} ${hy - 6} Q ${hx + 40} ${hy - 36} ${hx + 10} ${hy - 34} Q ${hx - 10} ${hy - 22} ${hx - 28} ${hy - 32} Q ${hx - 44} ${hy - 26} ${hx - 54} ${hy - 6} Z`} fill={hc} stroke={ink} strokeWidth={sw} strokeLinejoin="round" />;
  if (L.hair === "long") hairTop = <path d={`M ${hx - 56} ${hy + 10} Q ${hx - 62} ${hy - 68} ${hx} ${hy - 68} Q ${hx + 62} ${hy - 68} ${hx + 56} ${hy + 10} Q ${hx + 44} ${hy - 30} ${hx + 4} ${hy - 40} Q ${hx - 40} ${hy - 30} ${hx - 56} ${hy + 10} Z`} fill={hc} stroke={ink} strokeWidth={sw} strokeLinejoin="round" />;
  if (L.hair === "curly") hairTop = <g>{Array.from({ length: 9 }, (_, i) => { const a = (-160 + i * 17.5) * D; return <circle key={i} cx={hx + Math.cos(a) * 50} cy={hy - 8 + Math.sin(a) * 52} r={20} fill={hc} stroke={ink} strokeWidth={4} />; })}<ellipse cx={hx} cy={hy - 40} rx={44} ry={26} fill={hc} /></g>;
  if (L.hair === "bun") hairTop = <g><circle cx={hx} cy={hy - 76} r={24} fill={hc} stroke={ink} strokeWidth={sw} /><path d={`M ${hx - 54} ${hy} Q ${hx - 60} ${hy - 66} ${hx} ${hy - 66} Q ${hx + 60} ${hy - 66} ${hx + 54} ${hy} Q ${hx + 30} ${hy - 40} ${hx} ${hy - 40} Q ${hx - 30} ${hy - 40} ${hx - 54} ${hy} Z`} fill={hc} stroke={ink} strokeWidth={sw} /></g>;
  if (L.hair === "bald") hairTop = <path d={`M ${hx - 55} ${hy + 4} Q ${hx - 58} ${hy - 20} ${hx - 46} ${hy - 30} L ${hx - 40} ${hy + 6} Z M ${hx + 55} ${hy + 4} Q ${hx + 58} ${hy - 20} ${hx + 46} ${hy - 30} L ${hx + 40} ${hy + 6} Z`} fill={hc} stroke={ink} strokeWidth={4} />;
  const turban = L.turban ? <g><path d={`M ${hx - 58} ${hy - 8} Q ${hx - 64} ${hy - 92} ${hx} ${hy - 96} Q ${hx + 64} ${hy - 92} ${hx + 58} ${hy - 8} Q ${hx} ${hy - 30} ${hx - 58} ${hy - 8} Z`} fill={L.turban} stroke={ink} strokeWidth={sw} />
    <path d={`M ${hx - 52} ${hy - 36} Q ${hx} ${hy - 60} ${hx + 52} ${hy - 36}`} fill="none" stroke={darker(L.turban, 0.8)} strokeWidth={6} /></g> : null;
  const hood = L.hood ? <path d={`M ${hx - 66} ${hy + 40} Q ${hx - 76} ${hy - 86} ${hx} ${hy - 88} Q ${hx + 76} ${hy - 86} ${hx + 66} ${hy + 40} L ${hx + 52} ${hy + 30} Q ${hx + 58} ${hy - 50} ${hx} ${hy - 58} Q ${hx - 58} ${hy - 50} ${hx - 52} ${hy + 30} Z`} fill={L.mantle ?? L.shirt} stroke={ink} strokeWidth={sw} /> : null;
  const crown = L.crown ? <g transform={`translate(${hx} ${hy - 62})`}><path d="M -40 10 L -44 -34 L -22 -12 L 0 -42 L 22 -12 L 44 -34 L 40 10 Z" fill="#f6c437" stroke={ink} strokeWidth={sw} strokeLinejoin="round" /><circle cx={0} cy={-6} r={6} fill="#e8484f" stroke={ink} strokeWidth={3} /></g> : null;
  const beard = L.beard ? <path d={`M ${hx - 52} ${hy + 6} Q ${hx - 50} ${hy + 96} ${hx} ${hy + 100} Q ${hx + 50} ${hy + 96} ${hx + 52} ${hy + 6} Q ${hx + 40} ${hy + 30} ${hx + 24} ${hy + 30} Q ${hx} ${hy + 22} ${hx - 24} ${hy + 30} Q ${hx - 40} ${hy + 30} ${hx - 52} ${hy + 6} Z`} fill={L.beard} stroke={ink} strokeWidth={sw} strokeLinejoin="round" /> : null;
  const mouthOnBeard = L.beard ? <ellipse cx={hx + ex} cy={my + 2} rx={mouthOpen ? 11 : 12} ry={mouthOpen ? 10 : 3} fill="#5a1d28" stroke={ink} strokeWidth={3} /> : mouth;
  const front = ["point", "reach", "phone", "pray", "worried", "think", "heart", "harp", "hide", "count", "mic", "cross"].includes(pose);
  const robeCol = L.shirt;
  const props: React.ReactNode[] = [];
  if (pose === "phone") props.push(<g key="ph" transform={`translate(${rhx - 12} ${rhy - 40}) rotate(-8)`}><rect width={30} height={52} rx={6} fill="#1b1d26" stroke={ink} strokeWidth={4} /><rect x={4} y={6} width={22} height={38} rx={3} fill="#9fd4ff" opacity={0.9} /></g>);
  if (pose === "mic") props.push(<g key="mic" transform={`translate(${rhx} ${rhy}) rotate(-35)`}><rect x={-6} y={-6} width={12} height={46} rx={5} fill="#222" stroke={ink} strokeWidth={3} /><circle cx={0} cy={-14} r={13} fill="#e8484f" stroke={ink} strokeWidth={4} /></g>);
  if (pose === "harp") props.push(<g key="harp" transform={`translate(${(rhx + lhx) / 2} ${(rhy + lhy) / 2 + 10})`}><path d="M -40 60 L -40 -60 Q 40 -70 46 20 L -40 60" fill="none" stroke="#c99a3c" strokeWidth={12} strokeLinejoin="round" /><path d="M -40 60 L -40 -60 Q 40 -70 46 20 L -40 60" fill="none" stroke={ink} strokeWidth={3} />{[-24, -8, 8, 24].map((xx) => <line key={xx} x1={xx} y1={-48 + (xx + 40) * 0.2} x2={xx} y2={50 - (xx + 40) * 0.3} stroke="#f3e1a8" strokeWidth={2} />)}</g>);
  if (pose === "heart") props.push(<g key="ht" transform={`translate(0 ${-205 + bodyY}) scale(${1 + Math.sin(t * 0.25) * 0.08})`}><circle r={52} fill="rgba(255,90,90,0.25)" /><path d="M 0 22 C -40 -6 -30 -40 0 -22 C 30 -40 40 -6 0 22 Z" fill="#e8484f" stroke={ink} strokeWidth={4} /></g>);
  return (
    <g transform={`translate(${x} ${y}) scale(${(flip ? -1 : 1) * s} ${s})`}>
      <ellipse cx={0} cy={0} rx={70} ry={13} fill="rgba(0,0,0,0.18)" />
      {!front && arm(-1, lu, lf, false)}
      {!front && arm(1, ru, rf, false)}
      {legs}
      {L.mantle && <path d={`M ${-tw - 8} ${top + 6} L ${-bw - 14} ${bot - 6} L ${-bw + 6} ${bot} L ${-tw + 14} ${top + 20} Z M ${tw + 8} ${top + 6} L ${bw + 14} ${bot - 6} L ${bw - 6} ${bot} L ${tw - 14} ${top + 20} Z`} fill={L.mantle} stroke={ink} strokeWidth={sw} strokeLinejoin="round" />}
      <path d={torso} fill={robeCol} stroke={ink} strokeWidth={sw} strokeLinejoin="round" />
      {L.robe && <path d={`M -6 ${top + 4} L -4 ${bot - 4}`} stroke={darker(robeCol, 0.86)} strokeWidth={4} />}
      {!L.robe && <path d={`M -22 ${top - 6} Q 0 ${top + 20} 22 ${top - 6}`} fill={L.skin} stroke={ink} strokeWidth={4} />}
      {L.sash && <path d={`M ${-tw + 4} ${top + 8} L ${tw - 4} ${top + 96} L ${tw - 8} ${top + 120} L ${-tw + 2} ${top + 30} Z`} fill={L.sash} stroke={ink} strokeWidth={4} strokeLinejoin="round" />}
      {L.robe && <rect x={-bw + 6} y={top + 128} width={2 * bw - 12} height={16} fill={L.sash ? "#e2b23a" : darker(robeCol, 0.7)} stroke={ink} strokeWidth={4} />}
      {L.hood && L.mantle && <path d={`M ${-tw + 4} ${top + 2} Q 0 ${top + 40} ${tw - 4} ${top + 2}`} fill="none" stroke={darker(L.mantle, 0.75)} strokeWidth={6} />}
      <g transform={`rotate(${headTilt} 0 ${hy + 50})`}>
        {hood}
        {hairBack}
        <ellipse cx={hx - 54} cy={hy + 6} rx={10} ry={14} fill={L.skin} stroke={ink} strokeWidth={4} />
        <ellipse cx={hx + 54} cy={hy + 6} rx={10} ry={14} fill={L.skin} stroke={ink} strokeWidth={4} />
        <path d={`M ${hx - 55} ${hy} Q ${hx - 56} ${hy - 62} ${hx} ${hy - 62} Q ${hx + 56} ${hy - 62} ${hx + 55} ${hy} Q ${hx + 54} ${hy + 60} ${hx} ${hy + 60} Q ${hx - 54} ${hy + 60} ${hx - 55} ${hy} Z`} fill={L.skin} stroke={ink} strokeWidth={sw} />
        {beard}
        {hairTop}
        {turban}
        {crown}
        {/* eyes */}
        {[-1, 1].map((sd) => (
          <g key={sd}>
            {blink ? <path d={`M ${hx + sd * 20 - 11} ${eyeY} Q ${hx + sd * 20} ${eyeY + 6} ${hx + sd * 20 + 11} ${eyeY}`} fill="none" stroke={ink} strokeWidth={4.5} strokeLinecap="round" />
              : expr === "happy" ? <path d={`M ${hx + sd * 20 - 11} ${eyeY + 3} Q ${hx + sd * 20} ${eyeY - 12} ${hx + sd * 20 + 11} ${eyeY + 3}`} fill="none" stroke={ink} strokeWidth={5} strokeLinecap="round" />
              : <g>
                <ellipse cx={hx + sd * 20} cy={eyeY} rx={11} ry={expr === "shock" ? 15 : 13} fill="#fff" stroke={ink} strokeWidth={4} />
                <circle cx={hx + sd * 20 + ex} cy={eyeY + 2} r={6.5} fill="#2a1f1a" />
                <circle cx={hx + sd * 20 + ex + 2.5} cy={eyeY - 1} r={2.2} fill="#fff" />
              </g>}
            <path d={`M ${hx + sd * 8} ${eyeY - 22 + (sd > 0 ? bIn : bIn) * 0.6} L ${hx + sd * 31} ${eyeY - 22 + bOut * 0.6 - 2}`} stroke={L.hairCol && L.hair !== "bald" ? hc : "#3b2a20"} strokeWidth={6} strokeLinecap="round" />
          </g>
        ))}
        {L.glasses && <g fill="none" stroke={ink} strokeWidth={4}><circle cx={hx - 20} cy={eyeY} r={16} /><circle cx={hx + 20} cy={eyeY} r={16} /><line x1={hx - 4} y1={eyeY} x2={hx + 4} y2={eyeY} /></g>}
        <path d={`M ${hx - 3} ${hy + 14} Q ${hx + 4} ${hy + 22} ${hx - 2} ${hy + 24}`} fill="none" stroke={darker(L.skin, 0.7)} strokeWidth={3.5} strokeLinecap="round" />
        {(expr === "worried" || expr === "shock") && <path d={`M ${hx + 46} ${hy - 30} q 6 10 0 16 q -6 -6 0 -16 z`} fill="#8fd0ff" stroke={ink} strokeWidth={2.5} />}
        {mouthOnBeard}
      </g>
      {front && arm(-1, lu, lf, true)}
      {front && arm(1, ru, rf, true)}
      {props}
    </g>
  );
};

// ---- cast ----
export const JAKE: Look = { skin: "#f2c7a5", hair: "short", hairCol: "#5a3a22", shirt: "#4f6fa8", pants: "#2e3d5c", shoes: "#f4f4f4" };
export const JESUS: Look = { skin: "#d9a57c", hair: "long", hairCol: "#4a2e1c", beard: "#4a2e1c", shirt: "#f5f1e6", robe: true, sash: "#3d7cc9" };
export const PETER: Look = { skin: "#c98f68", hair: "messy", hairCol: "#6b4a2e", beard: "#7a5634", shirt: "#4f8a58", robe: true, mantle: "#b98a4e" };
export const PAUL: Look = { skin: "#d39a72", hair: "bald", hairCol: "#3a2a20", beard: "#3a2a20", shirt: "#8a5a3a", robe: true, mantle: "#c9a86a" };
export const SAUL: Look = { skin: "#d2a07a", hair: "short", hairCol: "#2d201a", beard: "#2d201a", shirt: "#7a3d9a", robe: true, crown: true, mantle: "#c43c3c" };
export const DAVID: Look = { skin: "#e0ae84", hair: "curly", hairCol: "#a0522d", beard: "#a0522d", shirt: "#2f6fb0", robe: true, crown: true, mantle: "#e8b33b" };
export const PROPHET: Look = { skin: "#c7936b", hair: "none", turban: "#e9e2d0", beard: "#d9d4c8", shirt: "#5c4a7a", robe: true, mantle: "#8a7aa8" };
export const DISC: Look = { skin: "#b9805c", hair: "short", hairCol: "#2b1d14", beard: "#2b1d14", shirt: "#c9b28a", robe: true };
export const UMP: Look = { skin: "#e8b896", hair: "short", hairCol: "#222", shirt: "#1d2533", pants: "#6b7280", shoes: "#111" };
export const GIRL: Look = { skin: "#f0c4a2", hair: "long", hairCol: "#7a4a2a", shirt: "#3fa37a", pants: "#2b3a55", female: true };
export const GUY2: Look = { skin: "#7a4e33", hair: "short", hairCol: "#151010", shirt: "#8a5530", shirt2: "#8a5530", pants: "#3a3a3a" };
export const GIRL2: Look = { skin: "#9a6446", hair: "curly", hairCol: "#1d1410", shirt: "#f2c53d", pants: "#2e5a8a", female: true };
export const OTHER: Look = { skin: "#c48a62", hair: "short", hairCol: "#1a1210", shirt: "#7a5a3a", shirt2: "#6b4a2e", pants: "#2a2a2a" };
