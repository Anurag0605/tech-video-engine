export type ThemeMode = "light" | "dark";

export type VisualPreset =
  | "editorial-paper"
  | "obsidian-blueprint"
  | "slate-studio"
  | "warm-sand"
  | "midnight-mono";

export type Complexity = "simple" | "medium" | "complex";

export type MotionStyle = "slide" | "scale" | "wipe" | "snap";

export type BgPattern = "dots" | "blueprint" | "hatch" | "ruled" | "terminal";

export type NodeStatus = "neutral" | "healthy" | "overloaded" | "fast" | "accent";

export type Tone = "danger" | "fast" | "accent";

export type IconName =
  | "users"
  | "server"
  | "database"
  | "zap"
  | "layers"
  | "cpu"
  | "shield"
  | "globe"
  | "box"
  | "brain"
  | "clock"
  | "alert";

export interface HookSceneData {
  type: "hook";
  narration: string;
  variant?: "editorial" | "alert-card" | "stat-split";
  kicker?: string;
  headline: string;
  highlightWord?: string;
  badge?: {
    label: string;
    value: string;
    tone: Tone;
  };
}

export interface ArchNode {
  id: string;
  label: string;
  sublabel?: string;
  icon: IconName;
  status: NodeStatus;
  /** 15 to 85 (percentage of diagram width) */
  x: number;
  /** 15 to 72 (percentage of diagram height) */
  y: number;
}

export interface ArchEdge {
  from: string;
  to: string;
  label?: string;
  tone?: Tone | "neutral";
  dashed?: boolean;
  packetCount?: number;
  speed?: "slow" | "normal" | "fast";
}

export interface ArchitectureSceneData {
  type: "architecture";
  narration: string;
  title: string;
  subtitle?: string;
  nodes: ArchNode[];
  edges: ArchEdge[];
  metric?: {
    label: string;
    value: string;
    tone: Tone;
  };
}

export interface CompareCard {
  label: string;
  badge: string;
  /** Exact narration word where the narrator starts talking about this card */
  cue?: string;
  tone: Tone;
  points: string[];
  barPercent?: number;
}

export interface CompareSceneData {
  type: "compare";
  narration: string;
  title: string;
  top: CompareCard;
  bottom: CompareCard;
}

export interface CodeSceneData {
  type: "code";
  narration: string;
  title: string;
  filename: string;
  lines: string[];
  highlightLines: number[];
  captionNote?: string;
}

export interface TimelineStep {
  step: string;
  title: string;
  /** Exact narration word where the narrator starts talking about this step */
  cue?: string;
  detail: string;
  tag?: string;
  tone?: Tone | "neutral";
}

export interface TimelineSceneData {
  type: "timeline";
  narration: string;
  title: string;
  subtitle?: string;
  steps: TimelineStep[];
}

export interface MetricItem {
  label: string;
  value: string;
  barPercent: number;
  tone: Tone;
  note?: string;
}

export interface MetricSpotlightSceneData {
  type: "metric-spotlight";
  narration: string;
  kicker?: string;
  title: string;
  heroValue: string;
  heroLabel: string;
  heroTone?: Tone;
  comparisons?: MetricItem[];
}

export interface DeepDiveItem {
  title: string;
  badge: string;
  /** Exact narration word where the narrator starts talking about this card */
  cue?: string;
  detail: string;
  icon: IconName;
  tone: Tone;
}

export interface DeepDiveCardsSceneData {
  type: "deep-dive-cards";
  narration: string;
  title: string;
  subtitle?: string;
  items: DeepDiveItem[];
}

export interface InterviewOption {
  key: string;
  text: string;
}

export interface InterviewHookSceneData {
  type: "interview-hook";
  narration: string;
  takeaway: string;
  highlightWord?: string;
  questionLabel?: string;
  question: string;
  options: InterviewOption[];
  cta: string;
}

export interface QueueFlowSceneData {
  type: "queue-flow";
  narration: string;
  title: string;
  subtitle?: string;
  incomingLabel: string;
  incomingRate: string;
  bucketLabel: string;
  bucketCapacity: number;
  fillRatio: number; // 0.3 to 1.0 (visual pressure level)
  outflowLabel: string;
  outflowRate: string;
  droppedLabel?: string;
  droppedCount?: string;
  callout?: string;
}

export interface ChartSeries {
  label: string;
  tone: Tone;
  /** 6 to 10 normalized Y values from 0 to 100 */
  points: number[];
  annotation?: string;
  annotationIndex?: number;
}

export interface AnnotatedChartSceneData {
  type: "annotated-chart";
  narration: string;
  kicker?: string;
  title: string;
  yAxisLabel: string;
  xAxisLabel: string;
  series: ChartSeries[];
  takeawayBadge?: {
    label: string;
    value: string;
    tone: Tone;
  };
}

export interface OutroSceneData {
  type: "outro";
  narration: string;
  punchline: string;
  highlightWord?: string;
  cta?: string;
}

export type SceneData =
  | HookSceneData
  | ArchitectureSceneData
  | CompareSceneData
  | CodeSceneData
  | TimelineSceneData
  | MetricSpotlightSceneData
  | DeepDiveCardsSceneData
  | QueueFlowSceneData
  | AnnotatedChartSceneData
  | InterviewHookSceneData
  | OutroSceneData;

export interface SocialPoll {
  question: string;
  options: string[];
}

export interface VideoScript {
  id: string;
  title: string;
  category?: string;
  complexity?: Complexity;
  learningObjective?: string;
  channelHandle?: string;
  theme?: ThemeMode;
  visualPreset?: VisualPreset | "auto";
  voice?: string;
  pronunciations?: Record<string, string>;
  keywords?: string[];
  social: {
    youtubeTitle: string;
    youtubeDescription?: string;
    thumbnailText?: string;
    alternativeHooks?: string[];
    coverHeadline?: string;
    caption: string;
    pinnedComment?: string;
    poll?: SocialPoll;
    hashtags: string[];
  };
  scenes: SceneData[];
}

export interface WordTiming {
  text: string;
  startSec: number;
  endSec: number;
}

export interface SceneTiming {
  startFrame: number;
  durationInFrames: number;
  audioFile?: string;
}

export interface RenderedVideoProps {
  script: VideoScript;
  audioFile?: string;
  sfxFile?: string;
  sceneTimings: SceneTiming[];
  words: WordTiming[];
  totalDurationInFrames: number;
  resolvedPreset?: VisualPreset;
}

export const DEFAULT_BRAND_HANDLE = "@stacktheory";

export const COMPLEXITY_PROFILES: Record<
  Complexity,
  {
    minDurationSec: number;
    targetDurationSec: number;
    maxDurationSec: number;
    sceneGapSec: number;
    transitionFrames: number;
    label: string;
  }
> = {
  simple: {
    minDurationSec: 45,
    targetDurationSec: 49,
    maxDurationSec: 55,
    sceneGapSec: 0.2,
    transitionFrames: 10,
    label: "Crisp · 45–55s",
  },
  medium: {
    minDurationSec: 48,
    targetDurationSec: 56,
    maxDurationSec: 63,
    sceneGapSec: 0.25,
    transitionFrames: 12,
    label: "Standard · 50–62s",
  },
  complex: {
    minDurationSec: 55,
    targetDurationSec: 64,
    maxDurationSec: 70,
    sceneGapSec: 0.3,
    transitionFrames: 14,
    label: "Deep Dive · 58–70s",
  },
};

export const STUDIO = {
  graphite: "#17191B",
  graphiteSurface: "#1F2225",
  graphiteElevated: "#262A2E",
  ivory: "#F2F0EA",
  white: "#FFFFFF",
  grey: "#A5A5A0",
  greyDark: "#5F6368",
  burntOrange: "#C66A43",
  sage: "#668C83",
} as const;

export interface ThemeTokens {
  preset: VisualPreset;
  mode: ThemeMode;
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  gridDot: string;
  codeBg: string;
  codeText: string;
  codeMuted: string;
  captionBg: string;
  captionText: string;
  accentDanger: string;
  accentFast: string;
  accentPrimary: string;
  bgPattern: BgPattern;
  motionStyle: MotionStyle;
}

export const VISUAL_PRESETS: Record<VisualPreset, ThemeTokens> = {
  "editorial-paper": {
    preset: "editorial-paper",
    mode: "light",
    bg: "#F2F0EA",
    surface: "#FFFFFF",
    surfaceAlt: "#EAE6DD",
    text: "#17191B",
    textMuted: "#5F6368",
    border: "rgba(23, 25, 27, 0.11)",
    borderStrong: "rgba(23, 25, 27, 0.20)",
    gridDot: "rgba(23, 25, 27, 0.10)",
    codeBg: "#17191B",
    codeText: "#F2F0EA",
    codeMuted: "#A5A5A0",
    captionBg: "rgba(23, 25, 27, 0.94)",
    captionText: "#F2F0EA",
    accentDanger: "#C66A43",
    accentFast: "#4F7D73",
    accentPrimary: "#C66A43",
    bgPattern: "dots",
    motionStyle: "slide",
  },
  "obsidian-blueprint": {
    preset: "obsidian-blueprint",
    mode: "dark",
    bg: "#17191B",
    surface: "#202326",
    surfaceAlt: "#1B1E21",
    text: "#F2F0EA",
    textMuted: "#A5A5A0",
    border: "rgba(242, 240, 234, 0.10)",
    borderStrong: "rgba(242, 240, 234, 0.20)",
    gridDot: "rgba(165, 165, 160, 0.11)",
    codeBg: "#111315",
    codeText: "#F2F0EA",
    codeMuted: "#A5A5A0",
    captionBg: "rgba(15, 17, 19, 0.94)",
    captionText: "#FFFFFF",
    accentDanger: "#D4754B",
    accentFast: "#6FA396",
    accentPrimary: "#D4754B",
    bgPattern: "blueprint",
    motionStyle: "scale",
  },
  "slate-studio": {
    preset: "slate-studio",
    mode: "dark",
    bg: "#141618",
    surface: "#1E2125",
    surfaceAlt: "#181B1E",
    text: "#F2F0EA",
    textMuted: "#A5A5A0",
    border: "rgba(242, 240, 234, 0.10)",
    borderStrong: "rgba(242, 240, 234, 0.20)",
    gridDot: "rgba(165, 165, 160, 0.10)",
    codeBg: "#0E1012",
    codeText: "#F2F0EA",
    codeMuted: "#9A9A95",
    captionBg: "rgba(14, 16, 18, 0.94)",
    captionText: "#FFFFFF",
    accentDanger: "#D4754B",
    accentFast: "#6FA396",
    accentPrimary: "#C66A43",
    bgPattern: "dots",
    motionStyle: "wipe",
  },
  "warm-sand": {
    preset: "warm-sand",
    mode: "light",
    bg: "#F6F3EC",
    surface: "#FFFFFF",
    surfaceAlt: "#ECE7DC",
    text: "#17191B",
    textMuted: "#606366",
    border: "rgba(23, 25, 27, 0.11)",
    borderStrong: "rgba(23, 25, 27, 0.20)",
    gridDot: "rgba(23, 25, 27, 0.08)",
    codeBg: "#17191B",
    codeText: "#F2F0EA",
    codeMuted: "#A5A5A0",
    captionBg: "rgba(23, 25, 27, 0.94)",
    captionText: "#FFFFFF",
    accentDanger: "#C66A43",
    accentFast: "#4F7D73",
    accentPrimary: "#C66A43",
    bgPattern: "ruled",
    motionStyle: "snap",
  },
  "midnight-mono": {
    preset: "midnight-mono",
    mode: "dark",
    bg: "#111315",
    surface: "#1B1E21",
    surfaceAlt: "#15181A",
    text: "#F2F0EA",
    textMuted: "#A5A5A0",
    border: "rgba(242, 240, 234, 0.10)",
    borderStrong: "rgba(242, 240, 234, 0.20)",
    gridDot: "rgba(165, 165, 160, 0.10)",
    codeBg: "#0B0D0F",
    codeText: "#F2F0EA",
    codeMuted: "#9A9A95",
    captionBg: "rgba(11, 13, 15, 0.94)",
    captionText: "#FFFFFF",
    accentDanger: "#D4754B",
    accentFast: "#6FA396",
    accentPrimary: "#6FA396",
    bgPattern: "terminal",
    motionStyle: "snap",
  },
};

export const ALL_PRESET_NAMES = Object.keys(VISUAL_PRESETS) as VisualPreset[];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Resolve a visual preset for a script.
 * - Uses explicit `visualPreset` if valid.
 * - Otherwise picks deterministically from presets matching `theme` (or all 5 presets)
 *   so every topic gets a distinct, non-repetitive visual identity.
 */
export function resolveVisualPreset(
  script: Pick<VideoScript, "id" | "title" | "theme" | "visualPreset">
): VisualPreset {
  if (
    script.visualPreset &&
    script.visualPreset !== "auto" &&
    script.visualPreset in VISUAL_PRESETS
  ) {
    return script.visualPreset;
  }

  const candidates = script.theme
    ? ALL_PRESET_NAMES.filter((name) => VISUAL_PRESETS[name].mode === script.theme)
    : ALL_PRESET_NAMES;

  const pool = candidates.length > 0 ? candidates : ALL_PRESET_NAMES;
  const seed = `${script.id || ""}:${script.title || ""}`;
  return pool[hashString(seed) % pool.length];
}

export function getPresetTokens(preset: VisualPreset): ThemeTokens {
  return VISUAL_PRESETS[preset] ?? VISUAL_PRESETS["editorial-paper"];
}

export function getThemeTokens(modeOrPreset: ThemeMode | VisualPreset = "light"): ThemeTokens {
  if (modeOrPreset in VISUAL_PRESETS) {
    return VISUAL_PRESETS[modeOrPreset as VisualPreset];
  }
  return modeOrPreset === "dark"
    ? VISUAL_PRESETS["obsidian-blueprint"]
    : VISUAL_PRESETS["editorial-paper"];
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getTonePalette(
  tone: Tone | "neutral",
  modeOrPreset: ThemeMode | VisualPreset = "light"
) {
  const tokens = getThemeTokens(modeOrPreset);
  const isDark = tokens.mode === "dark";
  switch (tone) {
    case "danger":
      return {
        main: tokens.accentDanger,
        softBg: hexToRgba(tokens.accentDanger, isDark ? 0.16 : 0.11),
        border: hexToRgba(tokens.accentDanger, 0.55),
      };
    case "fast":
      return {
        main: tokens.accentFast,
        softBg: hexToRgba(tokens.accentFast, isDark ? 0.16 : 0.12),
        border: hexToRgba(tokens.accentFast, 0.55),
      };
    case "accent":
      return {
        main: tokens.accentPrimary,
        softBg: hexToRgba(tokens.accentPrimary, isDark ? 0.16 : 0.12),
        border: hexToRgba(tokens.accentPrimary, 0.55),
      };
    default:
      return {
        main: tokens.textMuted,
        softBg: isDark ? "rgba(165, 165, 160, 0.10)" : "rgba(23, 25, 27, 0.05)",
        border: isDark ? "rgba(165, 165, 160, 0.28)" : "rgba(23, 25, 27, 0.18)",
      };
  }
}

export const FONT_HEADLINE =
  '"Inter Tight", "Geist", "Helvetica Neue", -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
export const FONT_BODY =
  '"Inter", "Geist", "Helvetica Neue", -apple-system, BlinkMacSystemFont, sans-serif';
export const FONT_MONO =
  '"JetBrains Mono", "SF Mono", "Fira Code", Menlo, Monaco, monospace';
