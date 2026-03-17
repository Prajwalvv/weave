export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

export interface VideoCode {
  files: Record<string, string>;
  dependencies: Record<string, string>;
  duration: number;
  fps: number;
}

export interface AudioData {
  audioUrl: string;
  audioDataUri?: string;  // Base64 data URI for Sandpack iframe
  duration: number;
  durationInFrames: number;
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
  transition?: TransitionConfig;
  order: number;
}

export interface CourseSection {
  id: string;
  title: string;
  description: string;
  duration: number;
  // Legacy single-scene support (deprecated)
  script?: string;
  audio?: AudioData;
  videoCode?: VideoCode;
  // New multi-scene support
  scenes?: Scene[];
  order: number;
}

export interface CourseChapter {
  id: string;
  title: string;
  description: string;
  sections: CourseSection[];
  order: number;
}

export interface Course {
  id: string;
  userId: string;
  title: string;
  description: string;
  chapters: CourseChapter[];
  chatHistory: ChatMessage[];
  aspectRatio: '16:9' | '9:16' | '1:1' | '4:3';
  status: 'draft' | 'generating' | 'completed';
  createdAt: Date;
  updatedAt: Date;
  thumbnail?: string;
  tags?: string[];
  icon?: string;
}

export interface CreateCourseInput {
  title: string;
  description: string;
  aspectRatio?: '16:9' | '9:16' | '1:1' | '4:3';
  tags?: string[];
  icon?: string;
}

export interface UpdateCourseInput {
  title?: string;
  description?: string;
  chapters?: CourseChapter[];
  chatHistory?: ChatMessage[];
  status?: 'draft' | 'generating' | 'completed';
  thumbnail?: string;
  tags?: string[];
  icon?: string;
}
