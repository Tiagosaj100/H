import React from "react";
import { Composition } from "remotion";
import { SamaritanShort, SAMARITAN_FRAMES } from "./videos/samaritan/Samaritan";
// Cada desenho novo: copie templates/pisa/ (2D) para src/videos/<nome>/, renomeie e registre aqui.
export const Root: React.FC = () => (
  <>
    <Composition id="Samaritan" component={SamaritanShort} durationInFrames={SAMARITAN_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
