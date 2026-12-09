import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Person, JAKE, JESUS, PETER, PAUL, SAUL, DAVID, PROPHET, UMP, GIRL, GUY2, GIRL2, Pose, Expr } from "./Person";
export const SinTest: React.FC = () => {
  const t = useCurrentFrame();
  const looks = [JAKE, JESUS, PETER, PAUL, SAUL, DAVID, PROPHET, UMP, GIRL, GUY2, GIRL2];
  const poses: Pose[] = ["idle", "wave", "point", "think", "shrug", "worried", "phone", "pray", "kneel", "open", "heart"];
  const ex: Expr[] = ["happy", "smile", "neutral", "worried", "shock", "sad", "angry", "proud", "calm", "happy", "smile"];
  return (
    <AbsoluteFill style={{ background: "#f3ead8" }}>
      <svg viewBox="0 0 1920 1080" width={1920} height={1080}>
        {looks.map((l, i) => <Person key={i} look={l} x={110 + (i % 6) * 330} y={i < 6 ? 500 : 1040} s={0.95} pose={poses[i]} expr={ex[i]} t={t} seed={i} talk={i === 1} />)}
      </svg>
    </AbsoluteFill>
  );
};
