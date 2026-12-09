// Backgrounds (1920x1080 SVG): living room, suburb street, dark fear room, Bible village, ballpark, palace, stormy sea, sunrise, flat color cards.
import React from "react";
import { INK, hash, Dust } from "./kit";

const sw = 5;
export const Room: React.FC<{ night?: boolean; f: number; clock?: string; sofa?: boolean }> = ({ night, f, clock, sofa = true }) => (
  <g>
    <rect width={1920} height={1080} fill={night ? "#a99a92" : "#efe2cc"} />
    {Array.from({ length: 16 }, (_, i) => <rect key={i} x={i * 124} y={0} width={62} height={760} fill={night ? "#a39389" : "#e9dbc3"} />)}
    <rect x={0} y={740} width={1920} height={22} fill={night ? "#7a6a64" : "#d8c4a4"} stroke={INK} strokeWidth={4} />
    <rect x={0} y={760} width={1920} height={320} fill={night ? "#6e5241" : "#b98b5e"} />
    {Array.from({ length: 7 }, (_, i) => <line key={i} x1={0} y1={800 + i * 46} x2={1920} y2={800 + i * 46} stroke={night ? "#5e4536" : "#a77a50"} strokeWidth={4} />)}
    {/* window */}
    <g transform="translate(1360 110)">
      <rect width={420} height={330} fill={night ? "#1d2747" : "#9fd0f2"} stroke={INK} strokeWidth={sw} />
      {night ? <><circle cx={320} cy={80} r={34} fill="#f3eccb" />{Array.from({ length: 14 }, (_, i) => <circle key={i} cx={hash(i) * 400 + 10} cy={hash(i + 5) * 300 + 10} r={2.5} fill="#fff" opacity={0.5 + 0.5 * Math.sin(f * 0.1 + i)} />)}</>
        : <><ellipse cx={120} cy={90} rx={60} ry={24} fill="#fff" /><ellipse cx={300} cy={150} rx={50} ry={20} fill="#fff" /></>}
      <rect x={-20} y={300} width={460} height={40} fill="#e6d3b3" stroke={INK} strokeWidth={sw} />
      <line x1={210} y1={0} x2={210} y2={300} stroke={INK} strokeWidth={sw} />
      <line x1={0} y1={150} x2={420} y2={150} stroke={INK} strokeWidth={sw} />
      <path d="M -40 -20 L 120 -20 Q 60 160 70 320 L -40 320 Z" fill="#d9584f" stroke={INK} strokeWidth={sw} />
      <path d="M 460 -20 L 300 -20 Q 360 160 350 320 L 460 320 Z" fill="#d9584f" stroke={INK} strokeWidth={sw} />
    </g>
    {/* picture frame + cross */}
    <g transform="translate(250 170)"><rect width={190} height={150} fill="#f7efe0" stroke={INK} strokeWidth={sw} /><path d="M 20 130 L 70 70 L 110 110 L 140 80 L 175 130 Z" fill="#6aa86a" stroke={INK} strokeWidth={3} /><circle cx={145} cy={45} r={16} fill="#f3c24a" /></g>
    <g transform="translate(560 200)"><rect x={-9} y={0} width={18} height={110} fill="#8a5a32" stroke={INK} strokeWidth={4} /><rect x={-38} y={26} width={76} height={18} fill="#8a5a32" stroke={INK} strokeWidth={4} /></g>
    {/* plant */}
    <g transform="translate(1720 760)"><path d="M -10 -60 Q -80 -160 -40 -250 M 0 -60 Q 10 -200 60 -260 M 6 -60 Q 90 -140 110 -200" stroke="#3f8a4a" strokeWidth={14} fill="none" strokeLinecap="round" /><path d="M -50 -70 L 50 -70 L 36 0 L -36 0 Z" fill="#c8693f" stroke={INK} strokeWidth={sw} /></g>
    {sofa && <g transform="translate(960 760)">
      <rect x={-420} y={-250} width={840} height={170} rx={40} fill="#3e5f95" stroke={INK} strokeWidth={sw} />
      <rect x={-460} y={-130} width={920} height={110} rx={30} fill="#4a6ea8" stroke={INK} strokeWidth={sw} />
      <rect x={-500} y={-200} width={100} height={190} rx={36} fill="#3e5f95" stroke={INK} strokeWidth={sw} />
      <rect x={400} y={-200} width={100} height={190} rx={36} fill="#3e5f95" stroke={INK} strokeWidth={sw} />
      <line x1={0} y1={-128} x2={0} y2={-24} stroke={INK} strokeWidth={4} />
    </g>}
    {night && <><rect width={1920} height={1080} fill="#1a2140" opacity={0.42} /><circle cx={300} cy={600} r={420} fill="#ffcf8a" opacity={0.10} /></>}
    {clock && <g transform="translate(1570 500)"><rect x={-110} y={-44} width={220} height={78} rx={14} fill="#16192a" stroke={INK} strokeWidth={sw} /><text x={0} y={16} textAnchor="middle" fontFamily="Inter" fontWeight={800} fontSize={48} fill="#5ee0ff">{clock}</text></g>}
  </g>
);

const House: React.FC<{ x: number; w: number; h: number; col: string; roof: string }> = ({ x, w, h, col, roof }) => (
  <g transform={`translate(${x} 700)`}>
    <rect x={0} y={-h} width={w} height={h} fill={col} stroke={INK} strokeWidth={sw} />
    <path d={`M -24 ${-h} L ${w / 2} ${-h - w * 0.42} L ${w + 24} ${-h} Z`} fill={roof} stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
    <rect x={w * 0.42} y={-110} width={w * 0.18} height={110} fill="#7a4a2e" stroke={INK} strokeWidth={4} />
    {[0.12, 0.68].map((k) => <g key={k}><rect x={w * k} y={-h + 40} width={w * 0.2} height={70} fill="#bfe3f7" stroke={INK} strokeWidth={4} /><line x1={w * (k + 0.1)} y1={-h + 40} x2={w * (k + 0.1)} y2={-h + 110} stroke={INK} strokeWidth={3} /></g>)}
    <rect x={-10} y={-24} width={w + 20} height={24} fill="#f3efe6" stroke={INK} strokeWidth={4} />
  </g>
);
export const Street: React.FC<{ f: number }> = ({ f }) => (
  <g>
    <rect width={1920} height={1080} fill="#a8d6f2" />
    <ellipse cx={300 + (f * 0.2) % 400} cy={140} rx={110} ry={34} fill="#fff" /><ellipse cx={1400 + (f * 0.15) % 300} cy={200} rx={90} ry={28} fill="#fff" />
    {[[-40, 300, 260, "#e9d7b0", "#8a4a3a"], [330, 260, 230, "#b7d1e8", "#4a5a7a"], [660, 320, 280, "#f2e6d0", "#6b3a2e"], [1060, 280, 240, "#d7e8c8", "#5a6a4a"], [1420, 300, 260, "#f0d0c0", "#7a3a3a"], [1780, 260, 230, "#e3dcef", "#4a4060"]].map(([x, w, h, c, r], i) => <House key={i} x={x as number} w={w as number} h={h as number} col={c as string} roof={r as string} />)}
    {[180, 620, 1010, 1380, 1760].map((x, i) => <g key={i} transform={`translate(${x} 700)`}><rect x={-10} y={-120} width={20} height={120} fill="#7a5232" stroke={INK} strokeWidth={4} /><circle cx={0} cy={-170} r={70} fill="#5aa05a" stroke={INK} strokeWidth={sw} /></g>)}
    <rect x={0} y={700} width={1920} height={30} fill="#6aa84f" stroke={INK} strokeWidth={4} />
    <rect x={0} y={730} width={1920} height={150} fill="#d8d4cc" />
    {Array.from({ length: 12 }, (_, i) => <line key={i} x1={i * 170} y1={730} x2={i * 170 - 30} y2={880} stroke="#bdb8ae" strokeWidth={4} />)}
    <rect x={0} y={880} width={1920} height={200} fill="#5a5d66" />
    {Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 210 + 40} y={970} width={110} height={14} fill="#f2f2f2" />)}
  </g>
);

export const Dark: React.FC<{ f: number; eyes?: boolean }> = ({ f, eyes = true }) => (
  <g>
    <defs><radialGradient id="dk" cx="50%" cy="55%" r="80%"><stop offset="0%" stopColor="#3a2560" /><stop offset="100%" stopColor="#120a22" /></radialGradient></defs>
    <rect width={1920} height={1080} fill="url(#dk)" />
    <path d="M 0 700 Q 300 560 600 690 T 1200 660 T 1920 700 L 1920 1080 L 0 1080 Z" fill="#1d1233" />
    <path d="M 0 560 Q 160 380 340 520 Q 420 300 600 470 L 600 1080 L 0 1080 Z" fill="#24163e" opacity={0.8} />
    <path d="M 1920 520 Q 1700 360 1560 500 Q 1460 330 1320 480 L 1320 1080 L 1920 1080 Z" fill="#24163e" opacity={0.8} />
    {eyes && [[260, 420], [1640, 380], [1460, 600], [420, 640]].map(([x, y], i) => {
      const bl = ((f + i * 37) % 130) < 5; const g = 0.6 + 0.4 * Math.sin(f * 0.08 + i);
      return <g key={i} opacity={g}>{[-22, 22].map((dx) => <ellipse key={dx} cx={x + dx} cy={y} rx={14} ry={bl ? 1 : 7} fill="#ff3340" />)}<ellipse cx={x} cy={y} rx={70} ry={30} fill="#ff2030" opacity={0.10} /></g>;
    })}
    <Dust f={f} />
  </g>
);

export const Village: React.FC<{ f: number }> = ({ f }) => (
  <g>
    <rect width={1920} height={1080} fill="#f1e7c8" />
    <circle cx={1580} cy={190} r={80} fill="#fbe49a" />
    <path d="M 0 560 Q 400 440 900 540 T 1920 520 L 1920 1080 L 0 1080 Z" fill="#b9c98a" />
    {[[120, 220, 170], [420, 260, 200], [1380, 240, 180], [1660, 280, 220]].map(([x, w, h], i) => <g key={i} transform={`translate(${x} 700)`}><rect x={0} y={-h} width={w} height={h} fill="#dcb47c" stroke={INK} strokeWidth={sw} /><rect x={-8} y={-h - 16} width={w + 16} height={20} fill="#c99d63" stroke={INK} strokeWidth={4} /><rect x={w * 0.4} y={-80} width={w * 0.22} height={80} rx={20} fill="#6b4a2e" stroke={INK} strokeWidth={4} /><rect x={w * 0.12} y={-h + 40} width={34} height={34} fill="#6b4a2e" stroke={INK} strokeWidth={3} /></g>)}
    <g transform="translate(980 700)"><path d="M 0 0 Q -10 -150 10 -300" stroke="#8a6238" strokeWidth={22} fill="none" /><path d="M 10 -300 Q -90 -330 -150 -260 M 10 -300 Q 110 -340 160 -270 M 10 -300 Q -40 -380 -110 -380 M 10 -300 Q 70 -390 140 -370" stroke="#4f8a3f" strokeWidth={26} fill="none" strokeLinecap="round" /></g>
    <rect x={0} y={700} width={1920} height={380} fill="#e2c48f" />
    <path d="M 0 760 Q 960 720 1920 770" stroke="#d2b07a" strokeWidth={10} fill="none" />
  </g>
);

export const Ballpark: React.FC<{ f: number }> = ({ f }) => (
  <g>
    <rect width={1920} height={1080} fill="#8ecbf0" />
    <rect x={0} y={330} width={1920} height={150} fill="#2f5a3a" stroke={INK} strokeWidth={sw} />
    {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={i * 50 + 20} cy={300 - hash(i) * 20} r={16} fill={["#e8484f", "#3d7cc9", "#f2c53d", "#f4f4f4"][i % 4]} stroke={INK} strokeWidth={3} />)}
    <rect x={0} y={480} width={1920} height={600} fill="#5fae4f" />
    {Array.from({ length: 8 }, (_, i) => <rect key={i} x={i * 240} y={480} width={120} height={600} fill="#56a347" />)}
    <path d="M 960 1080 L 420 760 Q 960 560 1500 760 Z" fill="#c98a52" stroke={INK} strokeWidth={4} />
    <path d="M 930 1010 L 990 1010 L 990 1040 L 960 1060 L 930 1040 Z" fill="#fff" stroke={INK} strokeWidth={4} />
  </g>
);

export const Palace: React.FC<{ f: number; night?: boolean }> = ({ night }) => (
  <g>
    <rect width={1920} height={1080} fill={night ? "#3a3058" : "#e9dcc2"} />
    {[180, 560, 1360, 1740].map((x) => <g key={x}><rect x={x - 50} y={80} width={100} height={680} fill={night ? "#5a5078" : "#f4ecd9"} stroke={INK} strokeWidth={sw} /><rect x={x - 70} y={60} width={140} height={34} fill={night ? "#6a6088" : "#e2d5b8"} stroke={INK} strokeWidth={sw} /><rect x={x - 70} y={740} width={140} height={30} fill={night ? "#6a6088" : "#e2d5b8"} stroke={INK} strokeWidth={sw} /></g>)}
    <path d="M 760 760 L 1160 760 L 1300 1080 L 620 1080 Z" fill="#b8323a" stroke={INK} strokeWidth={4} />
    <rect x={0} y={760} width={1920} height={320} fill={night ? "#2b2444" : "#cdb995"} />
    <path d="M 760 760 L 1160 760 L 1300 1080 L 620 1080 Z" fill="#b8323a" stroke={INK} strokeWidth={4} />
    <g transform="translate(960 160)"><rect x={-160} y={0} width={320} height={60} rx={10} fill="#7a3d9a" stroke={INK} strokeWidth={4} /><path d="M -160 60 L -120 200 L -80 60 M 160 60 L 120 200 L 80 60" fill="#7a3d9a" stroke={INK} strokeWidth={4} /></g>
    {night && <><circle cx={960} cy={400} r={500} fill="#ffcf8a" opacity={0.08} /></>}
  </g>
);

export const Sea: React.FC<{ f: number; storm?: boolean }> = ({ f, storm = true }) => {
  const flash = storm && (f % 150) > 140 ? 0.35 : 0;
  return (
    <g>
      <rect width={1920} height={1080} fill="#1e2a4a" />
      {Array.from({ length: 5 }, (_, i) => <ellipse key={i} cx={(i * 480 + f * 0.6) % 2200 - 140} cy={120 + (i % 2) * 60} rx={260} ry={60} fill="#2c3a5e" />)}
      {[0, 1, 2, 3].map((r) => {
        const y = 560 + r * 130, a = 26 + r * 6, ph = f * (0.06 + r * 0.015) + r;
        let d = `M -40 ${y}`; for (let x = -40; x <= 1980; x += 40) d += ` L ${x} ${y + Math.sin(x * 0.012 + ph) * a}`;
        d += ` L 1980 1080 L -40 1080 Z`;
        return <path key={r} d={d} fill={["#2b4d7a", "#24426c", "#1d375c", "#172d4d"][r]} stroke="#9cc6ee" strokeWidth={4} strokeOpacity={0.5} />;
      })}
      <rect width={1920} height={1080} fill="#fff" opacity={flash} />
    </g>
  );
};
/** translucent front wave band drawn over a swimmer so the lower body is under water */
export const SeaFront: React.FC<{ f: number }> = ({ f }) => {
  const y = 640, ph = f * 0.07 + 2; let d = `M -40 ${y}`;
  for (let x = -40; x <= 1980; x += 40) d += ` L ${x} ${y + Math.sin(x * 0.011 + ph) * 22}`;
  d += " L 1980 1080 L -40 1080 Z";
  return <path d={d} fill="#24426c" fillOpacity={1} stroke="#9cc6ee" strokeWidth={5} strokeOpacity={0.6} />;
};
/** sea surface y at x (front-most wave row 0) to sit people in the water */
export const seaY = (x: number, f: number) => 560 + Math.sin(x * 0.012 + f * 0.06) * 26;

export const Sunrise: React.FC<{ f: number; dur: number }> = ({ f, dur }) => {
  const k = Math.min(1, f / Math.max(1, dur));
  return (
    <g>
      <defs><linearGradient id="sr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6a7fc0" /><stop offset="55%" stopColor="#f6a37a" /><stop offset="100%" stopColor="#ffd98a" /></linearGradient></defs>
      <rect width={1920} height={1080} fill="url(#sr)" />
      <circle cx={960} cy={760 - k * 160} r={150} fill="#fff1b0" /><circle cx={960} cy={760 - k * 160} r={260} fill="#fff1b0" opacity={0.25} />
      {Array.from({ length: 14 }, (_, i) => <line key={i} x1={960} y1={760 - k * 160} x2={960 + Math.cos(i * 0.45 + Math.PI) * 1400} y2={760 - k * 160 + Math.sin(i * 0.45 + Math.PI) * 1400} stroke="#fff6cf" strokeWidth={30} opacity={0.12} />)}
      {[[0, 220, 180], [200, 260, 220], [460, 240, 170], [1220, 260, 200], [1480, 230, 180], [1700, 260, 220]].map(([x, w, h], i) => <g key={i} transform={`translate(${x} 780)`}><rect y={-h} width={w} height={h} fill="#3a2f4f" /><path d={`M -20 ${-h} L ${w / 2} ${-h - w * 0.4} L ${w + 20} ${-h} Z`} fill="#3a2f4f" /><rect x={w * 0.2} y={-h + 50} width={30} height={30} fill="#ffd27a" opacity={0.8} /></g>)}
      <rect x={0} y={780} width={1920} height={300} fill="#2e2540" />
    </g>
  );
};

export const Flat: React.FC<{ col: string; f: number; dust?: boolean }> = ({ col, f, dust = true }) => (
  <g>
    <defs><radialGradient id={`fl${col.slice(1)}`} cx="50%" cy="45%" r="75%"><stop offset="0%" stopColor={col} /><stop offset="100%" stopColor="#0b0b14" /></radialGradient></defs>
    <rect width={1920} height={1080} fill={`url(#fl${col.slice(1)})`} />
    {dust && <Dust f={f} n={20} />}
  </g>
);
