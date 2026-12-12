import React from "react";
import { Video } from "@remotion/media";
import { Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import type { Tap } from "../app-clips";
import { C, easeOut, mix, prog } from "../theme";

/** Viewport the app was recorded at (CSS px). */
export const APP_W = 390;
export const APP_H = 822;

/**
 * A recording of the real app, sized to the 390×822 recording viewport.
 * Holds the first frame until `startAt`, plays the clip at `rate`, then holds
 * `last` (or the final video frame's poster) and draws a touch ring on every tap.
 * Timing uses the real (unslowed) frame: the clip runs at true speed.
 */
export const AppScreen: React.FC<{
  src: string;
  first: string;
  last?: string;
  frames: number;
  taps: Tap[];
  startAt: number;
  rate?: number;
  trimEnd?: number;
}> = ({ src, first, last, frames, taps, startAt, rate = 1, trimEnd }) => {
  const raw = useCurrentFrame();
  const local = raw - startAt;
  const used = trimEnd ?? frames;
  const length = Math.floor(used / rate);
  return (
    <div style={{ position: "relative", width: APP_W, height: APP_H, overflow: "hidden" }}>
      <Img
        src={staticFile(local >= length && last ? last : first)}
        style={{ position: "absolute", inset: 0, width: APP_W, height: APP_H }}
      />
      <Sequence from={startAt} durationInFrames={length} layout="none">
        <Video
          src={staticFile(src)}
          playbackRate={rate}
          muted
          style={{ position: "absolute", inset: 0, width: APP_W, height: APP_H }}
        />
      </Sequence>
      {taps.map((t, i) => {
        const at = t.frame / rate;
        const k = prog(local, at - 2, at + 14, easeOut);
        if (local < at - 2 || local > at + 16) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: t.x - 26,
              top: t.y - 26,
              width: 52,
              height: 52,
              borderRadius: 999,
              backgroundColor: "rgba(79,70,229,0.25)",
              border: `3px solid ${C.accent}`,
              scale: String(mix(0.4, 1.3, k)),
              opacity: 1 - k * 0.9,
            }}
          />
        );
      })}
    </div>
  );
};
