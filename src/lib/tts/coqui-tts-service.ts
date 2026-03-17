import { TTSService, TTSOptions, TTSResponse, TTSVoice } from './types';

export class CoquiTTSService implements TTSService {
  private baseUrl: string;

  constructor(baseUrl: string = 'http://localhost:5002') {
    this.baseUrl = baseUrl;
  }

  async synthesize(text: string, options: TTSOptions = {}): Promise<TTSResponse> {
    const startTime = Date.now();

    try {
      const requestBody = {
        text,
        speaker_wav: options.voice || null,
        language: 'en',
        speed: options.speed || 1.0,
      };

      const response = await fetch(`${this.baseUrl}/api/tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`Coqui TTS API error: ${response.statusText}`);
      }

      const audioContent = Buffer.from(await response.arrayBuffer());
      const duration = Date.now() - startTime;

      return {
        audioContent,
        duration,
        characterCount: text.length,
        provider: 'coqui'
      };
    } catch (error) {
      throw new Error(`Coqui TTS synthesis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async listVoices(): Promise<TTSVoice[]> {
    return [
      { id: 'default', name: 'Default Voice', language: 'en', gender: 'neutral', provider: 'coqui' },
    ];
  }

  getProvider(): string {
    return 'coqui';
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        method: 'GET',
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
