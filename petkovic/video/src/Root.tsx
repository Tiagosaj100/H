import type {FC} from 'react';
import {Composition} from 'remotion';
import {Petkovic} from './Petkovic';
import timing from './timing.json';

export const RemotionRoot: FC = () => (
  <Composition
    id="Petkovic"
    component={Petkovic}
    durationInFrames={Math.ceil(timing.duration * 30)}
    fps={30}
    width={1920}
    height={1080}
  />
);
