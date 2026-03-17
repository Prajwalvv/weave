// ============================================
// RYLVO - Audio Agent
// Specialized agent for TTS coordination
// ============================================

import { BaseAgent, AgentContext } from './BaseAgent';
import { AudioData } from '../course-builder/types';
import { generateVoice } from '../course-builder/agents/voice-generator';

export interface AudioOptions {
  sceneId: string;
  sectionTitle: string;
  script: string;
  voiceSettings?: {
    provider?: 'auto' | 'google' | 'coqui';
    speed?: number;
    pitch?: number;
  };
}

export class AudioAgent extends BaseAgent {
  constructor(context: AgentContext = {}) {
    super('AudioAgent', context);
  }

  async generateAudio(script: string, options: AudioOptions): Promise<AudioData> {
    this.reportProgress('audio', 0, 1, `Generating audio: ${options.sectionTitle}`);

    try {
      const audio = await this.retry(async () => {
        return await generateVoice({
          sectionId: options.sceneId,
          sectionTitle: options.sectionTitle,
          script,
        });
      }, 3, 2000);

      this.reportProgress('audio', 1, 1, 'Audio generated successfully');
      return audio;
    } catch (error) {
      this.handleError(error as Error, { options }, true);
      
      // Return fallback audio metadata if generation fails
      return {
        audioBuffer: null,
        audioUrl: '',
        duration: this.estimateDuration(script),
        durationInFrames: this.estimateDurationInFrames(script),
        characterCount: script.length,
        words: [],
        syncPoints: [],
      };
    }
  }

  async selectProvider(): Promise<'coqui' | 'google'> {
    const provider = process.env.TTS_PROVIDER || 'auto';

    if (provider === 'google') return 'google';
    if (provider === 'coqui') return 'coqui';

    // Auto-select: Try Coqui first, fallback to Google
    try {
      const coquiUrl = process.env.COQUI_TTS_URL || 'http://localhost:5002';
      const response = await fetch(`${coquiUrl}/health`, { 
        method: 'GET',
        signal: AbortSignal.timeout(2000)
      });
      
      if (response.ok) {
        console.log('[AudioAgent] Using Coqui TTS (local)');
        return 'coqui';
      }
    } catch (error) {
      console.log('[AudioAgent] Coqui TTS unavailable, using Google Cloud TTS');
    }

    return 'google';
  }

  private estimateDuration(script: string): number {
    // ~150 words per minute = 2.5 words per second
    const wordCount = script.split(/\s+/).length;
    return (wordCount / 2.5) * 1000; // milliseconds
  }

  private estimateDurationInFrames(script: string): number {
    const durationMs = this.estimateDuration(script);
    return Math.round((durationMs / 1000) * 30); // 30fps
  }

  async cacheAudio(script: string, audioData: AudioData): Promise<void> {
    // TODO: Implement audio caching to avoid regenerating same scripts
    // Could use Redis or filesystem cache with script hash as key
  }

  async getAudioMetadata(audioUrl: string): Promise<{ duration: number; durationInFrames: number }> {
    // TODO: Extract actual audio duration from file
    // For now, return placeholder
    return {
      duration: 0,
      durationInFrames: 0,
    };
  }
}
