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

export const SceneFrame: React.FC<SceneFrameProps> = ({
  motionStyle,
  transitionFrames,
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const inDur = Math.max(6, transitionFrames);
  const outDur = Math.max(5, Math.round(transitionFrames * 0.65));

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
  let transform = "none";

  switch (motionStyle) {
    case "slide":
      transform = `translateY(${interpolate(enter, [0, 1], [24, 0])}px)`;
      break;
    case "scale":
      transform = `scale(${interpolate(enter, [0, 1], [0.965, 1])})`;
      break;
    case "wipe":
      transform = `translateX(${interpolate(enter, [0, 1], [28, 0])}px)`;
      break;
    case "snap":
      transform = `translateY(${interpolate(enter, [0, 1], [14, 0])}px) scale(${interpolate(enter, [0, 1], [0.985, 1])})`;
      break;
  }

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
