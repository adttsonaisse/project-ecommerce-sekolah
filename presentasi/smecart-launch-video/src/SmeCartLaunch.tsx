import React from "react";
import { Audio } from "@remotion/media";
import { linearTiming, springTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { iris } from "@remotion/transitions/iris";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { AbsoluteFill, Sequence, staticFile, Track } from "remotion";
import { CHECKOUT_CLIP, ORDER_CLIP } from "./app-clips";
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
// Hook 0 · Brand 117 · Order 219 · Checkout 466 · Pickup 728 · Outlets 890 · Outro 1037 · end 1187
// SFX frames = scene start + (moment inside the scene × SLOW from theme.ts).
// Tap clicks follow the taps logged while recording the real app (demo/record.mjs):
// a tap is logged ~8 frames before the click lands.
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
        <TransitionSeries.Sequence name="3 Order" durationInFrames={265}>
          <Order />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={springTiming({ durationInFrames: 18, config: { damping: 200 } })}
        />
        <TransitionSeries.Sequence name="4 Checkout" durationInFrames={280}>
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
            durationInFrames={1187}
            volume={(f) => Math.min(1, f / 10, (1187 - f) / 45) * 0.25}
          />
        </Track>
      ) : null}

      <Sequence name="SFX" layout="none">
        <Audio name="Break bell" src={`${SFX}ding.wav`} from={4} volume={0.3} />
        <Audio name="To brand" src={`${SFX}whoosh.wav`} from={112} volume={0.25} />
        <Audio name="To order" src={`${SFX}whoosh.wav`} from={214} volume={0.25} />
        <Audio name="To checkout" src={`${SFX}whoosh.wav`} from={461} volume={0.25} />
        <Audio name="Ready ping" src={`${SFX}ding.wav`} from={817} volume={0.4} />
        <Audio name="To outlets" src={`${SFX}whoosh.wav`} from={885} volume={0.25} />
        <Audio name="School pill" src={`${SFX}switch.wav`} from={1077} volume={0.4} />
      </Sequence>
      {/* Generated from the recorded taps, so not editable one by one in Studio. */}
      <Sequence name="Tap clicks" layout="none">
        {ORDER_CLIP.taps.map((t, i) => (
          <Audio key={`o${i}`} src={`${SFX}mouse-click.wav`} from={219 + 28 + t.frame + 8} volume={0.45} />
        ))}
        {CHECKOUT_CLIP.taps.map((t, i) => (
          <Audio key={`c${i}`} src={`${SFX}mouse-click.wav`} from={Math.round(466 + 30 + (t.frame + 8) / 1.2)} volume={0.45} />
        ))}
      </Sequence>
    </AbsoluteFill>
  );
};
