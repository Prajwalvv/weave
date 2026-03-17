// ============================================
// RYLVO - Course Builder Types
// ============================================

export type CourseDetailLevel = 'quick' | 'standard' | 'comprehensive' | 'deep-dive';

export const COURSE_DETAIL_LEVELS = {
  quick: {
    name: 'Quick Overview',
    description: 'Essential concepts only',
    chapters: '2-3 chapters',
    sectionsPerChapter: '2-3 sections',
  },
  standard: {
    name: 'Standard Course',
    description: 'Balanced depth and breadth',
    chapters: '3-5 chapters',
    sectionsPerChapter: '3-4 sections',
  },
  comprehensive: {
    name: 'Comprehensive',
    description: 'In-depth coverage',
    chapters: '5-7 chapters',
    sectionsPerChapter: '4-6 sections',
  },
  'deep-dive': {
    name: 'Deep Dive',
    description: 'Expert-level detail',
    chapters: '7-10 chapters',
    sectionsPerChapter: '5-8 sections',
  },
} as const;

export interface CourseRequest {
  topic: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  detailLevel: CourseDetailLevel;
  goals?: string[];
}

export interface WordTimestamp {
  word: string;
  startTime: number;  // milliseconds
  endTime: number;    // milliseconds
  startFrame: number; // calculated from fps
  endFrame: number;
}

export interface SyncPoint {
  id: string;
  type: 'word' | 'phrase' | 'sentence' | 'visual_cue';
  trigger: string;
  frame: number;
  time: number;  // milliseconds
  action: SyncAction;
}

export interface SyncAction {
  type: 'show_text' | 'show_image' | 'highlight_code' | 'transition' | 'animate';
  target: string;
  animation?: string;
  duration?: number;
}

export interface AudioData {
  audioBuffer: Buffer | null;
  audioUrl?: string;
  audioDataUri?: string;  // Base64 data URI for Sandpack iframe compatibility
  duration: number;        // milliseconds
  durationInFrames: number;
  characterCount: number;
  words: WordTimestamp[];
  syncPoints: SyncPoint[];
}

export type SceneType = 'introduction' | 'concept' | 'example' | 'practice' | 'summary';

export interface VisualElement {
  type: 'background' | 'diagram' | 'code' | '3d' | 'text' | 'chart' | 'avatar';
  config: Record<string, any>;
}

export interface TransitionConfig {
  type: 'fade' | 'slide' | 'zoom' | 'none';
  duration: number;  // in frames
}

export interface InteractionOption {
  id: string;
  label: string;
  isCorrect?: boolean;
  feedback?: string;
  action: 'continue' | 'jump_to_timestamp' | 'jump_to_scene';
  targetId?: string;
}

export interface InteractionEvent {
  id: string;
  type: 'quiz' | 'poll' | 'info_card' | 'branching_choice';
  triggerFrame: number; // Frame number to pause at
  question?: string;
  options: InteractionOption[];
  allowSkip: boolean;
}

export interface Scene {
  id: string;
  title: string;
  type: SceneType;
  script: string;  // Focused narration for this scene
  audio?: AudioData;
  duration: number;  // in frames
  visualElements: {
    background: string;
    mainContent: VisualElement[];
    annotations?: string[];
  };
  components: Record<string, string>;  // Component files (filename -> code)
  interactions?: InteractionEvent[];   // Points where video pauses for user input
  transition?: TransitionConfig;
  order: number;
}

export interface CourseSection {
  id: string;
  title: string;
  duration: string;
  learningObjectives: string[];
  content: string;
  // Legacy single-scene support (deprecated)
  script?: string;
  audio?: AudioData;
  videoCode?: {
    files: Record<string, string>;
    dependencies: Record<string, string>;
    duration: number;
    fps: number;
  };
  // New multi-scene support
  scenes?: Scene[];
}

export interface CourseChapter {
  id: string;
  title: string;
  description: string;
  sections: CourseSection[];
}

export interface CourseStructure {
  id: string;
  title: string;
  description: string;
  level: string;
  estimatedDuration: string;
  chapters: CourseChapter[];
}

export interface GenerationProgress {
  stage: 'curriculum' | 'scripts' | 'audio' | 'sync' | 'videos' | 'complete';
  currentStep: string;
  progress: number;
  totalSteps: number;
}

export interface CourseGenerationResult {
  structure: CourseStructure;
  progress: GenerationProgress;
  error?: string;
}
