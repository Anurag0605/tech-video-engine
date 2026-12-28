import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { MotionStyle } from "../types";

interface SceneFrameProps {
  motionStyle: MotionStyle;
  transitionFrames: number;
  children: React.ReactNode;
}

const easeOut = Easing.out(Easing.cubic);
const easeIn = Easing.in(Easing.cubic);

/**
 * Connected camera-driven scene transition (push-in / pull-out).
 * Avoids generic PowerPoint slide wipes or hard fade-to-black cuts.
 */
export const SceneFrame: React.FC<SceneFrameProps> = ({
  motionStyle,
  transitionFrames,
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const inDur = Math.max(6, Math.min(11, transitionFrames));
  const outDur = Math.max(4, Math.round(inDur * 0.6));

  const enter = interpolate(frame, [0, inDur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeOut,
  });

  const exit = interpolate(
    frame,
    [Math.max(inDur, durationInFrames - outDur), durationInFrames],
    [1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: easeIn,
    }
  );

  const opacity = Math.min(enter, exit);

  // Camera push-in on entry, gentle pull-through on exit
  const enterScale =
    motionStyle === "scale" || motionStyle === "snap"
      ? interpolate(enter, [0, 1], [0.965, 1])
      : interpolate(enter, [0, 1], [0.98, 1]);
  const exitScale = interpolate(exit, [0, 1], [1.02, 1]);
  const scale = exit < 1 ? exitScale : enterScale;

  const translateY =
    motionStyle === "slide"
      ? interpolate(enter, [0, 1], [16, 0])
      : interpolate(enter, [0, 1], [8, 0]);

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `scale(${scale}) translateY(${translateY}px)`,
        transformOrigin: "50% 45%",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
