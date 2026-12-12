import React from "react";
import { Audio } from "@remotion/media";
import { linearTiming, springTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { iris } from "@remotion/transitions/iris";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { AbsoluteFill, Sequence, staticFile, Track } from "remotion";
import { Brand } from "./scenes/Brand";
import { Checkout } from "./scenes/Checkout";
import { Hook } from "./scenes/Hook";
import { Order } from "./scenes/Order";
import { Outlets } from "./scenes/Outlets";
import { Outro } from "./scenes/Outro";
import { Pickup } from "./scenes/Pickup";

export type SmeCartLaunchProps = {
  school: string;
  /** Background music file in public/, or "" for none. */
  music: string;
  /** Seconds to skip into the music file so the beat re-enters on the brand reveal. */
  musicStart: number;
};

const SFX = "https://remotion.media/";

// Scene starts (global frames) follow from the durations below minus 18-frame transitions:
// Hook 0 · Brand 117 · Order 219 · Checkout 396 · Pickup 563 · Outlets 725 · Outro 872 · end 1022
// SFX frames = scene start + (moment inside the scene × SLOW from theme.ts).
export const SmeCartLaunch: React.FC<SmeCartLaunchProps> = ({
  school,
  music,
  musicStart,
}) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#0F172A" }}>
      <TransitionSeries>
        <TransitionSeries.Sequence name="1 Hook" durationInFrames={135}>
          <Hook />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={iris({ width: 1080, height: 1920 })}
          timing={linearTiming({ durationInFrames: 18 })}
        />
        <TransitionSeries.Sequence name="2 Brand" durationInFrames={120}>
          <Brand />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          timing={springTiming({ durationInFrames: 18, config: { damping: 200 } })}
        />
        <TransitionSeries.Sequence name="3 Order" durationInFrames={195}>
          <Order />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={springTiming({ durationInFrames: 18, config: { damping: 200 } })}
        />
        <TransitionSeries.Sequence name="4 Checkout" durationInFrames={185}>
          <Checkout />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-bottom" })}
          timing={linearTiming({ durationInFrames: 18 })}
        />
        <TransitionSeries.Sequence name="5 Pickup" durationInFrames={180}>
          <Pickup />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          timing={springTiming({ durationInFrames: 18, config: { damping: 200 } })}
        />
        <TransitionSeries.Sequence name="6 Outlets" durationInFrames={165}>
          <Outlets />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 18 })}
        />
        <TransitionSeries.Sequence name="7 Outro" durationInFrames={150}>
          <Outro school={school} />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      {music ? (
        <Track name="Music">
          <Audio
            name="Background music"
            src={staticFile(music)}
            trimBefore={Math.round(musicStart * 30)}
            durationInFrames={1022}
            volume={(f) => Math.min(1, f / 10, (1022 - f) / 45) * 0.45}
          />
        </Track>
      ) : null}

      <Sequence name="SFX" layout="none">
        <Audio name="Break bell" src={`${SFX}ding.wav`} from={4} volume={0.3} />
        <Audio name="To brand" src={`${SFX}whoosh.wav`} from={112} volume={0.25} />
        <Audio name="To order" src={`${SFX}whoosh.wav`} from={214} volume={0.25} />
        <Audio name="Tap add" src={`${SFX}mouse-click.wav`} from={323} volume={0.6} />
        <Audio name="To checkout" src={`${SFX}whoosh.wav`} from={391} volume={0.25} />
        <Audio name="Place order" src={`${SFX}mouse-click.wav`} from={427} volume={0.6} />
        <Audio name="Split" src={`${SFX}whoosh.wav`} from={497} volume={0.25} />
        <Audio name="Ready ping" src={`${SFX}ding.wav`} from={641} volume={0.4} />
        <Audio name="To outlets" src={`${SFX}whoosh.wav`} from={720} volume={0.25} />
        <Audio name="School pill" src={`${SFX}switch.wav`} from={912} volume={0.4} />
      </Sequence>
    </AbsoluteFill>
  );
};
