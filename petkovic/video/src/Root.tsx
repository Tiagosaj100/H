import type {FC} from 'react';
import {Composition} from 'remotion';
import {Petkovic} from './Petkovic';
import {TOTAL_FRAMES} from './timeline';

export const RemotionRoot: FC = () => (
  <Composition
    id="Petkovic"
    component={Petkovic}
    durationInFrames={TOTAL_FRAMES}
    fps={30}
    width={1920}
    height={1080}
  />
);
