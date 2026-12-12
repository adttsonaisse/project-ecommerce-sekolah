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
  /** Seconds to skip into the music file so the drop lands on the brand reveal. */
  musicStart: number;
};

const SFX = "https://remotion.media/";

// Scene starts (global frames) follow from the durations below minus 12-frame transitions:
// Hook 0 · Brand 75 · Order 150 · Checkout 270 · Pickup 375 · Outlets 480 · Outro 570 · end 666
export const SmeCartLaunch: React.FC<SmeCartLaunchProps> = ({
  school,
  music,
  musicStart,
}) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#0F172A" }}>
      <TransitionSeries>
        <TransitionSeries.Sequence name="1 Hook" durationInFrames={87}>
          <Hook />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={iris({ width: 1080, height: 1920 })}
          timing={linearTiming({ durationInFrames: 12 })}
        />
        <TransitionSeries.Sequence name="2 Brand" durationInFrames={87}>
          <Brand />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          timing={springTiming({ durationInFrames: 12, config: { damping: 200 } })}
        />
        <TransitionSeries.Sequence name="3 Order" durationInFrames={132}>
          <Order />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={springTiming({ durationInFrames: 12, config: { damping: 200 } })}
        />
        <TransitionSeries.Sequence name="4 Checkout" durationInFrames={117}>
          <Checkout />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-bottom" })}
          timing={linearTiming({ durationInFrames: 12 })}
        />
        <TransitionSeries.Sequence name="5 Pickup" durationInFrames={117}>
          <Pickup />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          timing={springTiming({ durationInFrames: 12, config: { damping: 200 } })}
        />
        <TransitionSeries.Sequence name="6 Outlets" durationInFrames={102}>
          <Outlets />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 12 })}
        />
        <TransitionSeries.Sequence name="7 Outro" durationInFrames={96}>
          <Outro school={school} />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      {music ? (
        <Track name="Music">
          <Audio
            name="Background music"
            src={staticFile(music)}
            trimBefore={Math.round(musicStart * 30)}
            durationInFrames={666}
            volume={(f) => Math.min(1, f / 10, (666 - f) / 30) * 0.8}
          />
        </Track>
      ) : null}

      <Sequence name="SFX" layout="none">
        <Audio name="Strike" src={`${SFX}whip.wav`} from={54} volume={0.45} />
        <Audio name="To brand" src={`${SFX}whoosh.wav`} from={70} volume={0.4} />
        <Audio name="To order" src={`${SFX}whoosh.wav`} from={146} volume={0.35} />
        <Audio name="Tap add" src={`${SFX}mouse-click.wav`} from={227} volume={0.8} />
        <Audio name="To checkout" src={`${SFX}whoosh.wav`} from={266} volume={0.35} />
        <Audio name="Place order" src={`${SFX}mouse-click.wav`} from={293} volume={0.8} />
        <Audio name="Split" src={`${SFX}whoosh.wav`} from={346} volume={0.35} />
        <Audio name="Ready ping" src={`${SFX}ding.wav`} from={433} volume={0.5} />
        <Audio name="To outlets" src={`${SFX}whoosh.wav`} from={476} volume={0.35} />
        <Audio name="School pill" src={`${SFX}switch.wav`} from={600} volume={0.5} />
      </Sequence>
    </AbsoluteFill>
  );
};
