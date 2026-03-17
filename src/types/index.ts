// ============================================
// RYLVO - Type Definitions
// ============================================

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  videoCode?: string; // Generated code (hidden from user)
}

export interface VideoConfig {
  component: string; // The React component code as string
  duration: number; // Duration in frames
  fps: number;
}

export interface GenerationState {
  isGenerating: boolean;
  error: string | null;
  currentCode: string | null;
}

export interface ChatState {
  messages: Message[];
  isLoading: boolean;
}

// Agent response format
export interface AgentResponse {
  component: string;
  duration: number;
  fps: number;
}

export * from './course';
export * from './user';
