import React from "react";
import { Composition } from "remotion";
import sampleTopic from "../topics/load-balancer.json";
import { RenderedVideoProps, resolveVisualPreset, VideoScript } from "./types";
import { RedisWorldComposition } from "./RedisWorldComposition";
import { VideoComposition } from "./VideoComposition";

const FPS = 30;

const defaultScript = sampleTopic as VideoScript;
const defaultDurationPerScene = 180;
const defaultTimings = defaultScript.scenes.map((_, i) => ({
  startFrame: i * defaultDurationPerScene,
  durationInFrames: defaultDurationPerScene,
}));

const defaultProps: RenderedVideoProps = {
  script: defaultScript,
  sceneTimings: defaultTimings,
  words: [],
  totalDurationInFrames: defaultScript.scenes.length * defaultDurationPerScene,
  resolvedPreset: resolveVisualPreset(defaultScript),
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TechShort"
        component={VideoComposition as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={defaultProps.totalDurationInFrames}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={defaultProps as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => {
          const typed = props as unknown as RenderedVideoProps;
          return {
            durationInFrames: Math.max(30, typed.totalDurationInFrames || 900),
          };
        }}
      />
      <Composition
        id="RedisWorld"
        component={RedisWorldComposition as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={1740}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ words: [], sceneTimings: [], sfxFiles: {} }}
        calculateMetadata={({ props }) => {
          const typed = props as { totalDurationInFrames?: number };
          return {
            durationInFrames: Math.max(30, typed.totalDurationInFrames || 1740),
          };
        }}
      />
    </>
  );
};
