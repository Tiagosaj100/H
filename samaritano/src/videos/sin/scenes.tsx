// One component per scene type of voice/sin.json; each receives the local frame, the scene length and the line's word times.
import React from "react";
import { INK, FONT, Tag, Bubble, Thought, Cross, Dust, pop, smooth, clamp01, lerp, hash, TAGC } from "./kit";
import { Person, JAKE, JESUS, PETER, PAUL, SAUL, DAVID, PROPHET, DISC, UMP, GIRL, GUY2, GIRL2, OTHER, Pose, Expr } from "./Person";
import { Room, Street, Dark, Village, Ballpark, Palace, Sea, SeaFront, seaY, Sunrise, Flat } from "./bgs";
import type { Sc } from "./timeline";

export type SceneProps = { f: number; dur: number; sc: Sc; wordAt: (w: string) => number; talkOn: boolean; t: number };

const serif = "Georgia, 'DejaVu Serif', serif";

// ---------- props ----------
const BibleBook: React.FC<{ f: number; refTxt: string; hl: string }> = ({ f, refTxt, hl }) => {
  const k = pop(f, 10), hlk = clamp01((f - 14) / 14);
  return (
    <g transform={`translate(960 600) scale(${0.85 + 0.15 * k})`}>
      <path d="M -720 -300 Q -360 -350 0 -290 Q 360 -350 720 -300 L 740 330 Q 360 290 0 350 Q -360 290 -740 330 Z" fill="#6b3f26" stroke={INK} strokeWidth={6} />
      <path d="M -680 -290 Q -340 -330 -10 -270 L -10 330 Q -340 280 -690 310 Z" fill="#fbf6ea" stroke={INK} strokeWidth={5} />
      <path d="M 680 -290 Q 340 -330 10 -270 L 10 330 Q 340 280 690 310 Z" fill="#fbf6ea" stroke={INK} strokeWidth={5} />
      {Array.from({ length: 11 }, (_, i) => <g key={i}><line x1={-620} y1={-220 + i * 46} x2={-80} y2={-214 + i * 46} stroke="#b8ad98" strokeWidth={7} strokeLinecap="round" /><line x1={80} y1={-214 + i * 46} x2={620 - (i === 10 ? 200 : 0)} y2={-220 + i * 46} stroke="#b8ad98" strokeWidth={7} strokeLinecap="round" /></g>)}
      <rect x={-560} y={-360} width={36} height={120} fill="#c8323c" />
      <rect x={70} y={50} width={560 * hlk} height={56} fill="#ffe14d" opacity={0.85} />
      <text x={90} y={90} fontFamily={serif} fontSize={36} fontStyle="italic" fill="#3a2a1a" opacity={hlk}>{hl}</text>
      <g transform={`translate(0 -400) scale(${pop(f - 4, 9)})`}>
        <rect x={-(refTxt.length * 34 + 80) / 2} y={-46} width={refTxt.length * 34 + 80} height={92} rx={18} fill="#24345f" stroke={INK} strokeWidth={6} />
        <rect x={-(refTxt.length * 34 + 80) / 2 + 8} y={-38} width={refTxt.length * 34 + 64} height={76} rx={14} fill="none" stroke="#d9b45a" strokeWidth={3} />
        <text x={0} y={18} textAnchor="middle" fontFamily={serif} fontWeight={700} fontSize={50} fill="#fff" letterSpacing={2}>{refTxt}</text>
      </g>
    </g>
  );
};

const Car: React.FC<{ f: number; x: number; y: number }> = ({ f, x, y }) => (
  <g transform={`translate(${x} ${y + Math.sin(f * 0.7) * 1.5})`}>
    <path d="M -330 -40 L -300 -130 Q -280 -170 -220 -175 L 120 -175 Q 180 -170 220 -120 L 280 -60 L 330 -50 Q 360 -45 360 0 L 360 30 L -350 30 L -350 -10 Z" fill="#d6443c" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <path d="M -270 -60 L -250 -140 L -60 -140 L -60 -60 Z M -30 -60 L -30 -140 L 110 -140 Q 150 -138 180 -100 L 210 -60 Z" fill="#a9dbf5" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    {[-210, 220].map((wx) => <g key={wx} transform={`translate(${wx} 30) rotate(${f * 14})`}><circle r={62} fill="#2a2a33" stroke={INK} strokeWidth={6} /><circle r={30} fill="#c9ccd6" stroke={INK} strokeWidth={4} /><line x1={-30} y1={0} x2={30} y2={0} stroke={INK} strokeWidth={4} /></g>)}
    <rect x={330} y={-36} width={26} height={20} rx={6} fill="#ffe27a" stroke={INK} strokeWidth={3} />
  </g>
);
const GpsScreen: React.FC<{ x: number; y: number; s: number; text: string; f: number; red?: boolean }> = ({ x, y, s, text, f, red }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-300} y={-190} width={600} height={380} rx={40} fill="#1b1d26" stroke={INK} strokeWidth={8} />
    <rect x={-262} y={-152} width={524} height={304} rx={18} fill="#d9eef9" />
    <path d="M -262 60 Q -60 0 30 -152" stroke="#9aa6b2" strokeWidth={40} fill="none" />
    <path d="M -262 60 Q -60 0 30 -152" stroke="#ffffff" strokeWidth={6} strokeDasharray="20 18" fill="none" />
    <path d="M 0 40 L -30 100 L 0 84 L 30 100 Z" fill="#2f7dd8" stroke={INK} strokeWidth={4} transform={`rotate(${Math.sin(f * 0.15) * 25} 0 70)`} />
    {text && <g><rect x={-250} y={-150} width={500} height={84} rx={14} fill={red ? "#e8484f" : "#2f7dd8"} /><text x={0} y={-94} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={text.length > 14 ? 40 : 50} fill="#fff">{text.slice(0, Math.max(1, Math.floor(f * 1.2)))}</text></g>}
  </g>
);

const Door: React.FC<{ f: number; dur: number; closing?: boolean; x?: number }> = ({ f, closing, x = 1140 }) => {
  const shut = closing ? smooth((f - 8) / 26) : 0;
  return (
    <g transform={`translate(${x} 780)`}>
      <rect x={-210} y={-620} width={420} height={620} fill={INK} />
      <defs><radialGradient id="dl" cx="50%" cy="40%" r="70%"><stop offset="0%" stopColor="#fffdf2" /><stop offset="100%" stopColor="#ffe8a6" /></radialGradient></defs>
      <rect x={-190} y={-600} width={380} height={600} fill="url(#dl)" />
      <path d={`M -190 0 L -700 300 L 700 300 L 190 0 Z`} fill="#fff3c4" opacity={0.35 * (1 - shut)} />
      <rect x={-190} y={-600} width={380 * shut} height={600} fill="#6b4630" stroke={INK} strokeWidth={5} />
      <path d="M -250 0 L -250 -560 Q -250 -700 0 -700 Q 250 -700 250 -560 L 250 0" fill="none" stroke="#f1e2c4" strokeWidth={46} />
      <path d="M -250 0 L -250 -560 Q -250 -700 0 -700 Q 250 -700 250 -560 L 250 0" fill="none" stroke={INK} strokeWidth={6} />
      <circle cx={0} cy={-300} r={520} fill="#fff3c4" opacity={0.10 * (1 - shut)} />
    </g>
  );
};

const Scoreboard: React.FC<{ n: number; f: number; out?: boolean }> = ({ n, out }) => (
  <g transform="translate(1440 230)">
    <rect x={-320} y={-150} width={640} height={300} rx={20} fill="#1d3b2a" stroke={INK} strokeWidth={6} />
    <text x={0} y={-80} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={50} fill="#fff">STRIKES</text>
    {[0, 1, 2].map((i) => <circle key={i} cx={-160 + i * 160} cy={20} r={52} fill={i < n ? "#ff5a4a" : "#0e2418"} stroke="#fff" strokeWidth={5} />)}
    {out && <text x={0} y={128} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={64} fill="#ffd23f">OUT!</text>}
  </g>
);

const Counter: React.FC<{ f: number; to: string }> = ({ f, to }) => {
  const k = pop(f, 10);
  let label = to;
  if (to === "77") { const v = Math.min(77, Math.round(7 + 70 * smooth(f / 26))); label = String(v); }
  if (to === "inf") label = f < 10 ? "77" : "∞";
  const col = to === "inf" ? "#2fbf71" : to === "77" ? "#ffd23f" : "#f4f4f4";
  return (
    <g transform={`translate(960 520) scale(${k * (to === "inf" ? 1 + 0.06 * Math.sin(f * 0.2) : 1)})`}>
      {to === "inf" && Array.from({ length: 16 }, (_, i) => <rect key={i} x={-8} y={-480} width={16} height={120} fill="#2fbf71" opacity={0.35} transform={`rotate(${i * 22.5 + f})`} />)}
      <circle r={300} fill="#fff" stroke={INK} strokeWidth={10} />
      <circle r={268} fill={col} stroke={INK} strokeWidth={6} />
      <text y={label === "∞" ? 110 : 90} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={label === "∞" ? 340 : 260} fill={INK}>{label}</text>
      {to === "inf" && f >= 10 && <Cross f={f} at={1000} x={0} y={0} />}
    </g>
  );
};

const Scroll: React.FC<{ x: number; y: number; s?: number; label?: string; rot?: number }> = ({ x, y, s = 1, label, rot = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <rect x={-110} y={-70} width={220} height={140} fill="#f3e2b8" stroke={INK} strokeWidth={5} />
    <rect x={-130} y={-80} width={30} height={160} rx={14} fill="#d9b77a" stroke={INK} strokeWidth={5} />
    <rect x={100} y={-80} width={30} height={160} rx={14} fill="#d9b77a" stroke={INK} strokeWidth={5} />
    {label && <text x={0} y={12} textAnchor="middle" fontFamily={serif} fontWeight={700} fontSize={30} fill="#4a321c">{label}</text>}
  </g>
);

const Heart: React.FC<{ x: number; y: number; s: number; col?: string; stone?: boolean; glow?: boolean; f: number }> = ({ x, y, s, col = "#e8484f", stone, glow, f }) => (
  <g transform={`translate(${x} ${y}) scale(${s * (glow ? 1 + 0.05 * Math.sin(f * 0.25) : 1)})`}>
    {glow && <circle r={160} fill={col} opacity={0.2} />}
    <path d="M 0 110 C -200 -20 -140 -170 0 -80 C 140 -170 200 -20 0 110 Z" fill={stone ? "#8d8f99" : col} stroke={INK} strokeWidth={8} />
    {stone && <><path d="M -40 -70 L -10 -20 L -50 20 L -20 60" fill="none" stroke={INK} strokeWidth={6} /><circle cx={60} cy={-30} r={10} fill="#6d6f79" /><circle cx={-80} cy={-10} r={14} fill="#6d6f79" /></>}
    {!stone && <ellipse cx={-60} cy={-60} rx={26} ry={16} fill="#fff" opacity={0.45} transform="rotate(-30 -60 -60)" />}
  </g>
);

const Crown: React.FC<{ x: number; y: number; s?: number; rot?: number }> = ({ x, y, s = 1, rot = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}><path d="M -110 40 L -120 -80 L -60 -20 L 0 -100 L 60 -20 L 120 -80 L 110 40 Z" fill="#f6c437" stroke={INK} strokeWidth={8} strokeLinejoin="round" /><circle cx={0} cy={0} r={16} fill="#e8484f" stroke={INK} strokeWidth={5} /><circle cx={-60} cy={14} r={10} fill="#3d7cc9" stroke={INK} strokeWidth={4} /><circle cx={60} cy={14} r={10} fill="#2fbf71" stroke={INK} strokeWidth={4} /></g>
);

const Rays: React.FC<{ f: number; col: string; x?: number; y?: number }> = ({ f, col, x = 960, y = 540 }) => (
  <g transform={`translate(${x} ${y}) rotate(${f * 0.4})`}>{Array.from({ length: 18 }, (_, i) => <path key={i} d="M 0 0 L -60 -1200 L 60 -1200 Z" fill={col} opacity={0.12} transform={`rotate(${i * 20})`} />)}</g>
);

const Big: React.FC<{ f: number; label: string; color: string; y?: number; size?: number }> = ({ f, label, color, y = 520, size = 170 }) => {
  const k = pop(f, 10); const [bg, fg] = TAGC[color] ?? TAGC.yellow;
  const w = label.length * size * 0.68 + size * 1.2, h = size * 1.6;
  return (
    <g transform={`translate(960 ${y}) rotate(-3) scale(${k})`}>
      <rect x={-w / 2 + 12} y={-h / 2 + 16} width={w} height={h} rx={40} fill="rgba(0,0,0,0.35)" />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={40} fill={bg} stroke={INK} strokeWidth={12} />
      <text x={0} y={size * 0.36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={size} fill={fg}>{label}</text>
    </g>
  );
};

// ---------- tag placement ----------
const TAG_SPOTS: Record<string, [number, number][]> = {
  room: [[1360, 200], [600, 160]], dark: [[960, 200], [1300, 330]], door: [[620, 220], [620, 360]], calendar: [[1420, 300]], bible: [[960, 130]],
  umpire: [[600, 230]], counter: [[960, 120]], paul: [[1380, 230]], car: [[960, 170]], versus: [[960, 780]], saul: [[1420, 200]], david: [[1420, 200]],
  sea: [[1360, 220]], sunrise: [[960, 200]], meter: [[960, 170]], default: [[960, 180], [960, 320]],
};

const SceneTags: React.FC<SceneProps> = ({ f, sc, wordAt }) => {
  const tags: [string, string, string][] = sc.tags ?? [];
  const spots = TAG_SPOTS[sc.s] ?? TAG_SPOTS.default;
  return <>{tags.map(([w, label, col], i) => { const [x, y] = spots[i % spots.length]; return <Tag key={i} f={f} at={wordAt(w) - 2} x={x} y={y + (i >= spots.length ? 130 : 0)} label={label} color={col} size={56} />; })}</>;
};

// ---------- scenes ----------
const jakePose = (p?: string): [Pose, Expr] => {
  switch (p) {
    case "phone": return ["phone", "worried"]; case "worried": return ["worried", "worried"]; case "shrug": return ["shrug", "neutral"];
    case "point": return ["point", "smile"]; case "think": return ["think", "neutral"]; case "stop": return ["stop", "shock"];
    case "lean": return ["talk", "smile"]; case "sad": return ["sad", "sad"]; case "sit": return ["idle", "calm"]; case "heart": return ["heart", "smile"];
    case "phone2": return ["phone", "smile"]; case "talk": return ["talk", "smile"]; case "relief": return ["relief", "happy"]; default: return ["idle", "smile"];
  }
};

const RoomScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t, talkOn, wordAt } = p;
  const night = sc.v === "night"; const [pose, expr] = jakePose(sc.pose);
  const sit = night && ["phone", "worried", "sit", "heart", "sad"].includes(sc.pose ?? "");
  return (
    <g>
      <Room night={night} f={t} clock={sc.clock} sofa={sit || night} />
      <Person look={JAKE} x={960} y={sit ? 1010 : 900} s={sit ? 1.3 : 1.35} pose={pose} expr={expr} t={t} talk={false} />
      {sc.thought === "scale" && <Thought f={f} at={8} x={1380} y={330}><g transform="scale(0.8)"><line x1={0} y1={-60} x2={0} y2={70} stroke={INK} strokeWidth={8} /><line x1={-110} y1={-50 + Math.sin(f * 0.1) * 10} x2={110} y2={-50 - Math.sin(f * 0.1) * 10} stroke="#c99a3c" strokeWidth={10} /><path d="M -150 0 L -70 0 L -110 -50 Z M 70 0 L 150 0 L 110 -50 Z" fill="#f6c437" stroke={INK} strokeWidth={5} /><path d="M -125 -24 c -10 -14 6 -22 14 -10 c 8 -12 24 -4 14 10 l -14 14 z" fill="#e8484f" /><text x={110} y={-14} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={36} fill={INK}>X</text></g></Thought>}
      {sc.thought === "q" && <><Tag f={f} at={6} x={1250} y={300} label="?" color="white" size={80} /><Tag f={f} at={12} x={1380} y={230} label="?" color="white" size={64} /></>}
      {sc.bubble && <Bubble f={f} at={6} x={1300} y={300} tx={1040} ty={420} label={sc.bubble} />}
      <SceneTags {...p} />
    </g>
  );
};

const StreetScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const people = [GIRL, GUY2, GIRL2];
  return (
    <g>
      <Street f={t} />
      <Person look={JAKE} x={430} y={960} s={1.25} pose="mic" expr="smile" t={t} />
      {people.map((l, i) => <Person key={i} look={l} x={900 + i * 330} y={960} s={1.25} pose={sc.who === i + 1 ? "talk" : "idle"} expr={sc.who === i + 1 ? "proud" : "neutral"} talk={sc.who === i + 1} t={t} seed={i + 2} />)}
      {sc.bubble && <Bubble f={f} at={4} x={Math.min(1500, 900 + (sc.who - 1) * 330)} y={250} tx={900 + (sc.who - 1) * 330} ty={480} label={sc.bubble} />}
      <SceneTags {...p} />
    </g>
  );
};

const DarkScene: React.FC<SceneProps> = (p) => {
  const { sc, t } = p; const [pose, expr] = jakePose(sc.pose);
  return (
    <g>
      <Dark f={t} />
      <circle cx={960} cy={760} r={330} fill="#7a6cff" opacity={0.10} />
      <Person look={sc.who === "other" ? OTHER : JAKE} x={960} y={920} s={1.2} pose={pose} expr={sc.who === "other" ? "neutral" : expr} t={t} />
      <SceneTags {...p} />
    </g>
  );
};

const DoorScene: React.FC<SceneProps> = (p) => {
  const { f, dur, sc, t } = p; const closing = sc.v === "closing";
  const j = sc.jake as string | undefined;
  const walkX = j === "walk" ? lerp(380, 820, smooth(f / dur)) : j === "reach" ? 700 : j === "hug" ? lerp(760, 960, smooth(f / 20)) : 640;
  return (
    <g>
      <Dark f={t} eyes={closing} />
      <Door f={f} dur={dur} closing={closing} />
      {!closing && <Person look={JESUS} x={j === "hug" ? 1030 : 1480} y={900} s={1.25} pose={j === "hug" ? "open" : "open"} expr="smile" t={t} seed={4} flip />}
      {closing && j !== "other" && <Person look={JESUS} x={1480} y={900} s={1.25} pose="idle" expr="sad" t={t} seed={4} flip />}
      {j === "walk" && <Person look={JAKE} x={walkX} y={920} s={1.2} pose="walk" expr="calm" t={t} />}
      {j === "reach" && <Person look={JAKE} x={walkX} y={920} s={1.2} pose="reach" expr="worried" t={t} />}
      {j === "hug" && <Person look={JAKE} x={walkX} y={930} s={1.2} pose="open" expr="happy" t={t} />}
      {j === "stand" && <Person look={JAKE} x={640} y={920} s={1.2} pose="idle" expr="calm" t={t} />}
      {j === "other" && <Person look={OTHER} x={520} y={920} s={1.2} pose="walk" expr="neutral" t={t} flip />}
      <SceneTags {...p} />
    </g>
  );
};

const BibleScene: React.FC<SceneProps> = (p) => (
  <g><Flat col="#4a3a22" f={p.t} /><BibleBook f={p.f} refTxt={p.sc.ref} hl={p.sc.hl ?? ""} /><SceneTags {...p} /></g>
);

const CalendarScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const days = ["MON", "TUE", "WED", "THU", "FRI"]; const isNew = !!sc.new;
  const idx = Math.min(days.length - 1, Math.floor(f / 12));
  return (
    <g>
      <Flat col={isNew ? "#3a5a2a" : "#3a2440"} f={t} />
      <g transform="translate(960 560)">
        <rect x={-260} y={-300} width={520} height={600} rx={30} fill="#fff" stroke={INK} strokeWidth={8} />
        <rect x={-260} y={-300} width={520} height={130} rx={30} fill="#e8484f" stroke={INK} strokeWidth={8} />
        {[-150, 150].map((x) => <rect key={x} x={x - 14} y={-340} width={28} height={80} rx={12} fill="#888" stroke={INK} strokeWidth={5} />)}
        <text y={-210} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={70} fill="#fff">{days[idx]}</text>
        <text y={110} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={isNew ? 150 : 110} fill={isNew ? "#2fbf71" : "#e8484f"}>{isNew ? "NEW" : "AGAIN"}</text>
        {f % 12 < 5 && f > 6 && <path d={`M -260 -170 L 260 -170 L 260 ${-170 + (f % 12) * 40} Q 0 ${-120 + (f % 12) * 60} -260 ${-170 + (f % 12) * 20} Z`} fill="#f2f2f2" stroke={INK} strokeWidth={5} />}
      </g>
      <SceneTags {...p} />
    </g>
  );
};

const UmpireScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t, wordAt } = p;
  let n = sc.n ?? 0;
  if (sc.syncStrikes) { n = 0; for (const w of ["one...", "two...", "three..."]) if (f >= wordAt(w) - 2) n++; }
  const calling = sc.syncStrikes ? [wordAt("one..."), wordAt("two..."), wordAt("three...")].some((a) => f >= a - 2 && f < a + 10) : !!sc.out;
  return (
    <g>
      <Ballpark f={t} />
      <Scoreboard n={n} f={f} out={sc.out} />
      <Person look={UMP} x={760} y={980} s={1.45} pose={sc.out ? "point" : calling ? "reach" : "hips"} expr={sc.out ? "angry" : "neutral"} t={t} talk={calling} />
      {sc.syncStrikes && ["one...", "two...", "three..."].map((w, i) => <Tag key={i} f={f} at={wordAt(w) - 2} x={420 + i * 0} y={250 + i * 150} label={`STRIKE ${i + 1}!`} color="white" size={60} rot={-4 + i * 3} />)}
      <SceneTags {...p} />
    </g>
  );
};

const VillageScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p;
  const pp: Pose = sc.peter === "count" ? "count" : sc.peter === "ask" ? "talk" : "idle";
  return (
    <g>
      <Village f={t} />
      <Person look={DISC} x={250} y={930} s={1.05} pose="idle" expr="neutral" t={t} seed={7} />
      <Person look={PETER} x={700} y={950} s={1.35} pose={pp} expr={sc.peter === "count" ? "worried" : "neutral"} talk={sc.peter === "ask"} t={t} seed={1} />
      <Person look={JESUS} x={1250} y={950} s={1.35} pose={sc.jesus === "talk" ? "talk" : "idle"} expr="smile" talk={sc.jesus === "talk"} t={t} seed={2} flip />
      {sc.peter === "count" && <g>{[0, 1, 2, 3].map((i) => <Tag key={i} f={f} at={6 + i * 6} x={560 + i * 90} y={330 - i * 30} label={String(i + 1)} color="white" size={46} />)}</g>}
      {sc.bubble && <Bubble f={f} at={5} x={sc.jesus === "talk" ? 1250 : 720} y={260} tx={sc.jesus === "talk" ? 1250 : 700} ty={480} label={sc.bubble} />}
      <SceneTags {...p} />
    </g>
  );
};

const CounterScene: React.FC<SceneProps> = (p) => (
  <g><Flat col={p.sc.to === "inf" ? "#1f5a3a" : "#24345f"} f={p.t} /><Counter f={p.f} to={p.sc.to} /><SceneTags {...p} /></g>
);

const PaulScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p;
  const fl = 1 + Math.sin(t * 0.4) * 0.06 + Math.sin(t * 1.3) * 0.03;
  return (
    <g>
      <rect width={1920} height={1080} fill="#3b2b2a" />
      {Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => <rect key={`${r}${c}`} x={c * 230 - (r % 2) * 115} y={r * 100} width={226} height={96} fill="#4a3632" stroke="#2c201e" strokeWidth={4} />))}
      <circle cx={1180} cy={560} r={520 * fl} fill="#ffb54a" opacity={0.14} />
      <rect x={0} y={800} width={1920} height={280} fill="#2a1e1c" />
      <Person look={PAUL} x={820} y={940} s={1.35} pose={sc.writing ? "point" : sc.sad ? "hide" : "talk"} expr={sc.sad ? "sad" : "neutral"} t={t} talk={!sc.writing && !sc.sad} />
      <rect x={880} y={660} width={560} height={40} fill="#7a4a2a" stroke={INK} strokeWidth={5} />
      <rect x={930} y={700} width={24} height={240} fill="#6a3e22" stroke={INK} strokeWidth={4} /><rect x={1360} y={700} width={24} height={240} fill="#6a3e22" stroke={INK} strokeWidth={4} />
      <Scroll x={1100} y={630} s={0.9} />
      <g transform="translate(1320 600)"><rect x={-18} y={-10} width={36} height={60} fill="#f3ead2" stroke={INK} strokeWidth={4} /><path d={`M 0 -12 Q ${-14 * fl} -40 0 ${-62 * fl} Q ${14 * fl} -40 0 -12 Z`} fill="#ffb02e" stroke={INK} strokeWidth={3} /></g>
      {sc.writing && <path d={`M 1050 600 l ${30 + Math.sin(t * 0.8) * 20} ${-60}`} stroke="#f2f2f2" strokeWidth={6} strokeLinecap="round" />}
      <SceneTags {...p} />
    </g>
  );
};

const ScrollsScene: React.FC<SceneProps> = (p) => {
  const books = ["ROMANS", "1 CORINTH.", "2 CORINTH.", "GALATIANS", "EPHESIANS", "PHILIPPIANS", "COLOSSIANS", "1 THESS.", "2 THESS.", "1 TIMOTHY", "2 TIMOTHY", "TITUS", "PHILEMON"];
  return (
    <g><Flat col="#5a4a1e" f={p.t} />
      {books.map((b, i) => { const k = pop(p.f - i * 3, 9); if (k <= 0) return null; return <Scroll key={b} x={260 + (i % 5) * 350} y={240 + Math.floor(i / 5) * 260} s={k * 1.0} label={b} rot={(hash(i) - 0.5) * 12} />; })}
      <Tag f={p.f} at={30} x={960} y={90} label="13 LETTERS" color="yellow" size={64} />
    </g>
  );
};

const CarScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const off = (t * 18) % 400;
  const thr = sc.throw ? clamp01((f - 10) / 26) : 0;
  return (
    <g>
      <rect width={1920} height={1080} fill="#9fd3f2" />
      <path d="M 0 520 Q 300 400 700 500 T 1400 470 T 1920 500 L 1920 700 L 0 700 Z" fill="#8cc070" />
      {Array.from({ length: 7 }, (_, i) => { const x = ((i * 400 - off * 1.2) % 2400 + 2400) % 2400 - 200; return <g key={i} transform={`translate(${x} 640)`}><rect x={-10} y={-100} width={20} height={100} fill="#7a5232" /><circle cy={-140} r={60} fill="#5aa05a" stroke={INK} strokeWidth={5} /></g>; })}
      <rect x={0} y={690} width={1920} height={390} fill="#4d5058" />
      {Array.from({ length: 8 }, (_, i) => <rect key={i} x={((i * 300 - off * 3) % 2400 + 2400) % 2400 - 200} y={880} width={150} height={16} fill="#f2d24a" />)}
      <Car f={t} x={sc.turn ? 960 + Math.sin(f * 0.12) * 30 : 960} y={830} />
      {!sc.throw && <GpsScreen x={1500} y={300} s={0.75} text={sc.gps ?? ""} f={f} red={sc.gps === "TURN AROUND"} />}
      {sc.throw && <g transform={`translate(${lerp(1080, 1700, thr)} ${700 - Math.sin(thr * Math.PI) * 420 + thr * 300}) rotate(${thr * 540})`}><GpsScreen x={0} y={0} s={0.35} text="" f={f} /></g>}
      <SceneTags {...p} />
    </g>
  );
};

const GpsScene: React.FC<SceneProps> = (p) => (
  <g><Flat col="#24345f" f={p.t} /><GpsScreen x={960} y={540} s={1.6} text={p.sc.text} f={p.f} red={!!p.sc.cross} />{p.sc.cross && <Cross f={p.f} at={18} x={960} y={540} s={260} />}<SceneTags {...p} /></g>
);

const VersusScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const showB = !!sc.b;
  return (
    <g>
      <rect width={960} height={1080} fill={sc.ac === "green" ? "#1f5a3a" : "#5a1e24"} />
      <rect x={960} width={960} height={1080} fill={showB ? (sc.bc === "green" ? "#1f5a3a" : "#5a1e24") : "#1b1b28"} />
      <Dust f={t} n={18} />
      <rect x={950} width={20} height={1080} fill={INK} />
      {sc.kings ? <>
        <Person look={SAUL} x={480} y={900} s={1.25} pose="proud" expr="proud" t={t} />
        <Person look={DAVID} x={1440} y={900} s={1.25} pose="kneel" expr="sad" t={t} seed={3} />
      </> : <>
        <Heart x={480} y={560} s={1.2} f={t} glow={sc.ac === "green"} stone={sc.ac !== "green"} col="#2fbf71" />
        {showB && <Heart x={1440} y={560} s={1.2} f={t} stone={sc.bc !== "green"} glow={sc.bc === "green"} />}
      </>}
      <Tag f={f} at={2} x={480} y={170} label={sc.a} color={sc.ac} size={66} rot={-3} />
      {showB && <Tag f={f} at={sc.a === "STRUGGLING" ? 4 : 10} x={1440} y={170} label={sc.b} color={sc.bc} size={66} rot={3} />}
      <g transform={`translate(960 540) scale(${pop(f - 6)})`}><circle r={70} fill="#ffd23f" stroke={INK} strokeWidth={8} /><text y={24} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={60} fill={INK}>VS</text></g>
      <SceneTags {...p} />
    </g>
  );
};

const WoundScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const heal = sc.heal;
  return (
    <g>
      <Flat col={heal ? "#1f5a3a" : "#5a1e24"} f={t} />
      <g transform="translate(960 560) rotate(-12)">
        <rect x={-560} y={-130} width={1120} height={260} rx={130} fill="#f0c4a2" stroke={INK} strokeWidth={8} />
        {heal ? <>
          <rect x={-200} y={-150} width={400} height={300} rx={40} fill="#f6dcb4" stroke={INK} strokeWidth={7} />
          <rect x={-90} y={-90} width={180} height={180} rx={20} fill="#fff7e6" stroke={INK} strokeWidth={5} />
          {[[-160, -110], [160, -110], [-160, 110], [160, 110]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={8} fill="#d9b88a" />)}
          {Array.from({ length: 5 }, (_, i) => { const a = (f * 0.05 + i * 1.26); return <path key={i} d="M 0 -22 L 6 -6 L 22 0 L 6 6 L 0 22 L -6 6 L -22 0 L -6 -6 Z" fill="#fff6a8" transform={`translate(${Math.cos(a) * 280} ${Math.sin(a) * 180}) scale(${0.8 + 0.4 * Math.sin(f * 0.3 + i)})`} />; })}
        </> : <>
          <path d="M -170 -40 Q -60 -90 40 -30 Q 150 20 180 -10 Q 120 70 0 50 Q -120 40 -170 -40 Z" fill="#b8323a" stroke={INK} strokeWidth={6} />
          <path d="M -120 -20 Q -20 -50 80 0" stroke="#7a1a22" strokeWidth={8} fill="none" />
        </>}
      </g>
      <Tag f={f} at={4} x={960} y={190} label={heal ? "HEALING" : "UNTREATED"} color={heal ? "green" : "red"} size={66} />
    </g>
  );
};

const StoneScene: React.FC<SceneProps> = (p) => (
  <g><Flat col="#2a2a3a" f={p.t} /><Heart x={960} y={560} s={2.2} f={p.t} stone />
    {[0, 1, 2].map((i) => <text key={i} x={1250 + i * 70} y={330 - i * 70 - (p.t * 0.6 % 30)} fontFamily={FONT} fontWeight={900} fontSize={60 + i * 16} fill="#c9c9d6" opacity={clamp01((p.f - i * 8) / 8)}>Z</text>)}
    <Tag f={p.f} at={10} x={960} y={150} label="STOPPED CARING" color="red" size={60} />
  </g>
);

const StampScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const at = sc.done ? -20 : 26; const k = clamp01((f - at) / 5);
  return (
    <g>
      <Flat col="#24345f" f={t} />
      <g transform="translate(960 560) rotate(-2)">
        <rect x={-380} y={-420} width={760} height={840} fill="#f7f1e2" stroke={INK} strokeWidth={8} />
        <text y={-300} textAnchor="middle" fontFamily={serif} fontWeight={700} fontSize={64} fill="#3a2a1a">VERDICT</text>
        {Array.from({ length: 7 }, (_, i) => <line key={i} x1={-300} y1={-200 + i * 60} x2={300 - (i % 3) * 60} y2={-200 + i * 60} stroke="#c9bfa8" strokeWidth={8} strokeLinecap="round" />)}
        <g transform="translate(0 260) rotate(-8)"><rect x={-300} y={-70} width={600} height={140} rx={14} fill="none" stroke="#c8323c" strokeWidth={12} /><text y={30} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={88} fill="#c8323c">CONDEMNED</text></g>
        {k > 0 && <g transform={`translate(0 120) rotate(10) scale(${lerp(1.8, 1, k)})`} opacity={k}><rect x={-330} y={-90} width={660} height={180} rx={18} fill="rgba(47,191,113,0.15)" stroke="#2fbf71" strokeWidth={14} /><text y={36} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={110} fill="#2fbf71">CANCELED</text></g>}
      </g>
      <SceneTags {...p} />
    </g>
  );
};

const BigScene: React.FC<SceneProps> = (p) => {
  const col = p.sc.color as string; const bg = col === "red" ? "#5a1e24" : col === "green" ? "#1f5a3a" : "#24345f";
  return <g><Flat col={bg} f={p.t} /><Rays f={p.t} col={TAGC[col]?.[0] ?? "#fff"} /><Big f={p.f} label={p.sc.label} color={col} /></g>;
};

const KingsScene: React.FC<SceneProps> = (p) => (
  <g><Palace f={p.t} />
    <Person look={SAUL} x={620} y={950} s={1.4} pose="hips" expr="proud" t={p.t} />
    <Person look={DAVID} x={1300} y={950} s={1.4} pose="idle" expr="smile" t={p.t} seed={3} flip />
    <Tag f={p.f} at={6} x={620} y={240} label="KING SAUL" color="white" size={54} />
    <Tag f={p.f} at={14} x={1300} y={240} label="KING DAVID" color="white" size={54} />
  </g>
);

const SaulScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p;
  return (
    <g><Palace f={t} />
      {sc.prophet && <Person look={PROPHET} x={520} y={950} s={1.3} pose="point" expr="angry" t={t} seed={5} />}
      {!sc.prophet && Array.from({ length: 4 }, (_, i) => <Person key={i} look={[DISC, GUY2, OTHER, DISC][i]} x={180 + i * 150} y={980} s={0.95} pose="idle" expr="neutral" t={t} seed={i + 9} />)}
      <Person look={SAUL} x={1220} y={950} s={1.4} pose={sc.bubble ? "shrug" : sc.pose === "proud" ? "hips" : "point"} expr={sc.bubble ? "worried" : "proud"} talk={!!sc.bubble} t={t} flip />
      {sc.bubble && <Bubble f={f} at={4} x={1250} y={250} tx={1220} ty={480} label={sc.bubble} size={50} />}
      {sc.cross && <Cross f={f} at={10} x={1220} y={620} s={300} />}
      <SceneTags {...p} />
    </g>
  );
};

const DavidScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const pose: Pose = sc.pose === "kneel" ? "kneel" : sc.pose === "harp" ? "harp" : sc.pose === "hide" ? "hide" : "idle";
  return (
    <g><Palace f={t} night />
      {sc.prophet && <Person look={PROPHET} x={560} y={950} s={1.3} pose="point" expr="angry" t={t} seed={5} />}
      {sc.heart && <circle cx={1200} cy={600} r={340} fill="#ffd27a" opacity={0.18 + 0.05 * Math.sin(t * 0.2)} />}
      <Person look={DAVID} x={sc.prophet ? 1260 : 960} y={950} s={1.4} pose={pose} expr={pose === "kneel" ? "sad" : pose === "harp" ? "calm" : pose === "hide" ? "worried" : "neutral"} talk={!!sc.bubble} t={t} seed={3} flip={!!sc.prophet} />
      {sc.heart && <Heart x={960} y={260} s={0.5} f={t} glow />}
      {sc.bubble && <Bubble f={f} at={4} x={1300} y={260} tx={1260} ty={520} label={sc.bubble} size={54} />}
      <SceneTags {...p} />
    </g>
  );
};

const CrownScene: React.FC<SceneProps> = (p) => {
  const k = clamp01((p.f - 6) / 28);
  return (
    <g><Palace f={p.t} night />
      <Person look={{ ...SAUL, crown: false }} x={960} y={950} s={1.4} pose="sad" expr="sad" t={p.t} />
      <Crown x={960 + k * 380} y={lerp(470, 900, smooth(k * 1.4))} s={0.7} rot={k * 420} />
      <Tag f={p.f} at={10} x={960} y={200} label="KINGDOM LOST" color="red" size={60} />
    </g>
  );
};

const SeaScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const st = sc.stage as number;
  const px = 820; const sink = st >= 2 ? (st === 2 ? Math.min(160, 40 + f * 2) : st === 3 ? 170 : 120) : 0;
  const py = seaY(px, t) + 20 + sink;
  return (
    <g><Sea f={t} />
      <g transform={`translate(240 ${seaY(240, t) - 10}) rotate(${Math.sin(t * 0.06) * 4})`}><path d="M -200 -40 L 200 -40 L 150 40 L -150 40 Z" fill="#7a4a2a" stroke={INK} strokeWidth={6} /><rect x={-6} y={-300} width={12} height={260} fill="#6a3e22" /><path d="M 6 -290 L 150 -80 L 6 -80 Z" fill="#e9dcc2" stroke={INK} strokeWidth={4} /></g>
      {st >= 4 ? <>
        <Person look={PETER} x={960} y={seaY(960, t) + 150} s={1.25} pose="reach" expr="worried" t={t} seed={1} />
        <SeaFront f={t} />
        <Person look={JESUS} x={1160} y={seaY(1160, t) + 40} s={1.25} pose="reach" expr="calm" t={t} seed={2} flip />
      </> : <>
        {st >= 2 && <Person look={PETER} x={px + 40} y={py + 60} s={1.25} pose="swim" expr="shock" t={t} seed={1} talk={st === 3} />}
        <SeaFront f={t} />
        {st < 2 && <Person look={PETER} x={px + (st === 0 ? f * 1.2 : 40)} y={seaY(px, t) + 40} s={1.25} pose="walk" expr={st === 1 ? "worried" : "smile"} t={t} seed={1} />}
        <Person look={JESUS} x={1440} y={seaY(1440, t) + 40} s={1.25} pose={st >= 2 ? "reach" : "open"} expr="calm" t={t} seed={2} flip />
      </>}
      {sc.bubble && <Bubble f={f} at={4} x={820} y={220} tx={850} ty={400} label={sc.bubble} />}
      {sc.cross && <><Tag f={f} at={4} x={420} y={260} label={sc.cross} color="white" size={56} /><Cross f={f} at={12} x={420} y={260} s={120} /></>}
      <SceneTags {...p} />
    </g>
  );
};

const BoatScene: React.FC<SceneProps> = (p) => {
  const { t } = p;
  return (
    <g><Sea f={t} />
      <g transform={`translate(960 ${seaY(960, t) + 40}) rotate(${Math.sin(t * 0.06) * 3})`}>
        {[-260, -90, 80, 250].map((x, i) => <Person key={i} look={[DISC, OTHER, DISC, GUY2][i]} x={x} y={-30} s={1.0} pose={i % 2 ? "shrug" : "worried"} expr="shock" t={t} seed={i + 11} />)}
        <path d="M -480 -60 L 480 -60 L 380 90 L -380 90 Z" fill="#7a4a2a" stroke={INK} strokeWidth={7} />
        <path d="M -460 -30 L 460 -30" stroke="#5a3418" strokeWidth={8} />
      </g>
      <Tag f={p.f} at={8} x={960} y={190} label="EVERYBODY SAW IT" color="white" size={56} />
    </g>
  );
};

const SunriseScene: React.FC<SceneProps> = (p) => (
  <g><Sunrise f={p.f} dur={p.dur} />{p.sc.jake && <Person look={JAKE} x={1400} y={980} s={1.2} pose="relief" expr="happy" t={p.t} />}<SceneTags {...p} /></g>
);

const MeterScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const lvl = sc.empty ? Math.max(0, 1 - f / 30) : 1;
  const days = ["MON", "TUE", "WED"]; const d = sc.empty ? days[Math.min(2, Math.floor(f / 12))] : "MONTH";
  return (
    <g><Flat col="#24345f" f={t} />
      <g transform="translate(960 560)">
        <rect x={-420} y={-180} width={800} height={360} rx={50} fill="#1b1d26" stroke={INK} strokeWidth={10} />
        <rect x={390} y={-70} width={60} height={140} rx={16} fill="#1b1d26" stroke={INK} strokeWidth={8} />
        <rect x={-390} y={-150} width={740 * lvl} height={300} rx={34} fill={lvl > 0.5 ? "#2fbf71" : lvl > 0.2 ? "#ffd23f" : "#e8484f"} />
        <text x={-20} y={30} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={84} fill="#fff">FORGIVENESS</text>
      </g>
      <Tag f={f} at={2} x={960} y={810} label={d} color="white" size={64} />
      <SceneTags {...p} />
    </g>
  );
};

const CrossScene: React.FC<SceneProps> = (p) => {
  const { f, sc, t } = p; const words: string[] = sc.words ?? [];
  return (
    <g><Flat col="#4a3a22" f={t} />
      {sc.clean && <Rays f={t} col="#ffe9a8" x={960} y={480} />}
      <circle cx={960} cy={480} r={sc.clean ? 380 : 300} fill="#ffe7a0" opacity={sc.clean ? 0.3 : 0.15} />
      <g transform="translate(960 560)"><rect x={-40} y={-420} width={80} height={760} fill="#8a5a32" stroke={INK} strokeWidth={8} /><rect x={-260} y={-280} width={520} height={80} fill="#8a5a32" stroke={INK} strokeWidth={8} /></g>
      {words.map((w, i) => {
        const a = (i / words.length) * Math.PI * 2; const pull = clamp01((f - 30 - i * 3) / 20);
        const x = 960 + Math.cos(a) * 560 * (1 - pull), y = 540 + Math.sin(a) * 330 * (1 - pull);
        return <g key={w} opacity={1 - pull}><Tag f={f} at={2 + i * 3} x={x} y={y} label={w} color="white" size={50} /></g>;
      })}
      {sc.clean && <Tag f={f} at={6} x={960} y={120} label="PURIFIED" color="green" size={64} />}
    </g>
  );
};

const EndScene: React.FC<SceneProps> = (p) => {
  const { f, t } = p;
  return (
    <g><Room f={t} sofa={false} />
      <Person look={JAKE} x={760} y={920} s={1.35} pose="wave" expr="happy" t={t} />
      <g transform={`translate(1340 470) scale(${pop(f - 6)})`}><rect x={-230} y={-64} width={460} height={128} rx={30} fill="#ffd23f" stroke={INK} strokeWidth={8} /><text y={24} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={68} fill={INK}>SHARE →</text></g>
      <text x={1340} y={620} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={52} fill={INK} opacity={clamp01((f - 14) / 10)}>God bless you</text>
    </g>
  );
};

export const SCENES: Record<string, React.FC<SceneProps>> = {
  room: RoomScene, street: StreetScene, dark: DarkScene, door: DoorScene, bible: BibleScene, calendar: CalendarScene, umpire: UmpireScene,
  village: VillageScene, counter: CounterScene, paul: PaulScene, scrolls: ScrollsScene, car: CarScene, gps: GpsScene, versus: VersusScene,
  wound: WoundScene, stoneheart: StoneScene, stamp: StampScene, bigtag: BigScene, kings: KingsScene, saul: SaulScene, david: DavidScene,
  crown: CrownScene, sea: SeaScene, boat: BoatScene, sunrise: SunriseScene, meter: MeterScene, cross: CrossScene, end: EndScene,
};
