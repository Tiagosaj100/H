import React from "react";
import { Composition } from "remotion";
import { SamaritanShort, SAMARITAN_FRAMES } from "./videos/samaritan/Samaritan";
import { VirginsLong, VIRGINS_FRAMES } from "./videos/virgins/Virgins";
import { SinTest } from "./videos/sin/Test";
import { SinLong, SIN_FRAMES } from "./videos/sin/Sin";
import { WatchLong, WATCH_FRAMES } from "./videos/watch/Watch";
// Cada desenho novo: copie templates/pisa/ (2D) para src/videos/<nome>/, renomeie e registre aqui.
export const Root: React.FC = () => (
  <>
    <Composition id="Samaritan" component={SamaritanShort} durationInFrames={SAMARITAN_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Virgins" component={VirginsLong} durationInFrames={VIRGINS_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Watch" component={WatchLong} durationInFrames={WATCH_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Sin" component={SinLong} durationInFrames={SIN_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="SinTest" component={SinTest} durationInFrames={60} fps={30} width={1920} height={1080} />
  </>
);
