import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { Background } from "./components/Background";
import { Captions } from "./components/Captions";
import { ProgressBar } from "./components/ProgressBar";
import { SceneFrame } from "./components/SceneFrame";
import { ArchitectureFlowScene } from "./scenes/ArchitectureFlowScene";
import { CodeSpotlightScene } from "./scenes/CodeSpotlightScene";
import { DeepDiveCardsScene } from "./scenes/DeepDiveCardsScene";
import { HookScene } from "./scenes/HookScene";
import { InterviewHookScene } from "./scenes/InterviewHookScene";
import { MetricSpotlightScene } from "./scenes/MetricSpotlightScene";
import { PayoffOutroScene } from "./scenes/PayoffOutroScene";
import { SplitCompareScene } from "./scenes/SplitCompareScene";
import { TimelineScene } from "./scenes/TimelineScene";
import {
  COMPLEXITY_PROFILES,
  DEFAULT_BRAND_HANDLE,
  getPresetTokens,
  RenderedVideoProps,
  resolveVisualPreset,
  SceneData,
  VisualPreset,
  WordTiming,
} from "./types";
import { getSceneLocalWords } from "./utils/speechSync";

const renderScene = (
  scene: SceneData,
  handle: string,
  preset: VisualPreset,
  sceneWords: WordTiming[]
) => {
  switch (scene.type) {
    case "hook":
      return <HookScene data={scene} preset={preset} />;
    case "architecture":
      return <ArchitectureFlowScene data={scene} preset={preset} sceneWords={sceneWords} />;
    case "compare":
      return <SplitCompareScene data={scene} preset={preset} sceneWords={sceneWords} />;
    case "code":
      return <CodeSpotlightScene data={scene} preset={preset} sceneWords={sceneWords} />;
    case "timeline":
      return <TimelineScene data={scene} preset={preset} sceneWords={sceneWords} />;
    case "metric-spotlight":
      return <MetricSpotlightScene data={scene} preset={preset} />;
    case "deep-dive-cards":
      return <DeepDiveCardsScene data={scene} preset={preset} sceneWords={sceneWords} />;
    case "interview-hook":
      return (
        <InterviewHookScene
          data={scene}
          handle={handle}
          preset={preset}
          sceneWords={sceneWords}
        />
      );
    case "outro":
      return <PayoffOutroScene data={scene} handle={handle} preset={preset} />;
  }
};

export const VideoComposition: React.FC<RenderedVideoProps> = ({
  script,
  audioFile,
  sfxFile,
  sceneTimings,
  words,
  resolvedPreset,
}) => {
  const { fps } = useVideoConfig();
  const preset = resolvedPreset ?? resolveVisualPreset(script);
  const tokens = getPresetTokens(preset);
  const handle = script.channelHandle || DEFAULT_BRAND_HANDLE;
  const complexity = script.complexity ?? "medium";
  const profile = COMPLEXITY_PROFILES[complexity] ?? COMPLEXITY_PROFILES.medium;

  return (
    <AbsoluteFill>
      <Background preset={preset} />
      <ProgressBar handle={handle} category={script.category} preset={preset} />

      {audioFile && <Audio src={staticFile(audioFile)} volume={1} />}

      {script.scenes.map((scene, idx) => {
        const timing = sceneTimings[idx];
        if (!timing || timing.durationInFrames <= 0) return null;

        const sceneStartSec = timing.startFrame / fps;
        const sceneEndSec = (timing.startFrame + timing.durationInFrames) / fps;
        const sceneWords = getSceneLocalWords(words, sceneStartSec, sceneEndSec);

        return (
          <Sequence
            key={`${scene.type}-${idx}`}
            from={timing.startFrame}
            durationInFrames={timing.durationInFrames}
          >
            {timing.audioFile && <Audio src={staticFile(timing.audioFile)} volume={1} />}
            {idx > 0 && sfxFile && <Audio src={staticFile(sfxFile)} volume={0.14} />}
            <SceneFrame
              motionStyle={tokens.motionStyle}
              transitionFrames={profile.transitionFrames}
            >
              {renderScene(scene, handle, preset, sceneWords)}
            </SceneFrame>
          </Sequence>
        );
      })}

      <Captions words={words} keywords={script.keywords} preset={preset} />
    </AbsoluteFill>
  );
};
