import { TTSService, TTSOptions, TTSResponse, TTSVoice } from './types';

export class GoogleTTSService implements TTSService {
  private apiKey: string;
  private endpoint = 'https://texttospeech.googleapis.com/v1';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async synthesize(text: string, options: TTSOptions = {}): Promise<TTSResponse> {
    const startTime = Date.now();

    try {
      const requestBody = {
        input: { text },
        voice: {
          languageCode: 'en-US',
          name: options.voice || 'en-US-Journey-F',
          ssmlGender: 'NEUTRAL'
        },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: options.speed || 1.0,
          pitch: options.pitch || 0.0,
          volumeGainDb: options.volumeGainDb || 0.0,
          sampleRateHertz: options.sampleRateHertz || 24000
        }
      };

      const response = await fetch(
        `${this.endpoint}/text:synthesize?key=${this.apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Google TTS API error: ${error.error?.message || response.statusText}`);
      }

      const data = await response.json();
      const audioContent = Buffer.from(data.audioContent, 'base64');
      const duration = Date.now() - startTime;

      return {
        audioContent,
        duration,
        characterCount: text.length,
        provider: 'google'
      };
    } catch (error) {
      throw new Error(`Google TTS synthesis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async listVoices(): Promise<TTSVoice[]> {
    try {
      const response = await fetch(
        `${this.endpoint}/voices?key=${this.apiKey}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch voices: ${response.statusText}`);
      }

      const data = await response.json();
      
      return data.voices
        .filter((v: any) => v.name.includes('Journey') || v.name.includes('Neural2') || v.name.includes('Studio'))
        .map((voice: any) => ({
          id: voice.name,
          name: voice.name,
          language: voice.languageCodes[0],
          gender: voice.ssmlGender.toLowerCase() as 'male' | 'female' | 'neutral',
          provider: 'google' as const
        }));
    } catch (error) {
      console.error('Failed to list Google TTS voices:', error);
      return this.getDefaultVoices();
    }
  }

  getProvider(): string {
    return 'google';
  }

  private getDefaultVoices(): TTSVoice[] {
    return [
      { id: 'en-US-Journey-D', name: 'en-US-Journey-D (Flash)', language: 'en-US', gender: 'male', provider: 'google' },
      { id: 'en-US-Journey-F', name: 'en-US-Journey-F (Flash)', language: 'en-US', gender: 'female', provider: 'google' },
      { id: 'en-US-Journey-O', name: 'en-US-Journey-O (Flash)', language: 'en-US', gender: 'female', provider: 'google' },
      { id: 'en-US-Neural2-A', name: 'en-US-Neural2-A', language: 'en-US', gender: 'male', provider: 'google' },
      { id: 'en-US-Neural2-C', name: 'en-US-Neural2-C', language: 'en-US', gender: 'female', provider: 'google' },
      { id: 'en-US-Neural2-D', name: 'en-US-Neural2-D', language: 'en-US', gender: 'male', provider: 'google' },
      { id: 'en-US-Neural2-E', name: 'en-US-Neural2-E', language: 'en-US', gender: 'female', provider: 'google' },
      { id: 'en-US-Neural2-F', name: 'en-US-Neural2-F', language: 'en-US', gender: 'female', provider: 'google' },
      { id: 'en-US-Neural2-J', name: 'en-US-Neural2-J', language: 'en-US', gender: 'male', provider: 'google' },
    ];
  }
}
