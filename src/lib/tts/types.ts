export interface TTSVoice {
  id: string;
  name: string;
  language: string;
  gender: 'male' | 'female' | 'neutral';
  provider: 'google' | 'coqui';
}

export interface TTSOptions {
  voice?: string;
  speed?: number;
  pitch?: number;
  volumeGainDb?: number;
  sampleRateHertz?: number;
}

export interface TTSResponse {
  audioContent: Buffer;
  duration: number;
  characterCount: number;
  provider: string;
}

export interface TTSService {
  synthesize(text: string, options?: TTSOptions): Promise<TTSResponse>;
  listVoices(): Promise<TTSVoice[]>;
  getProvider(): string;
}

export type TTSProvider = 'google' | 'coqui' | 'auto';

export interface TTSConfig {
  provider: TTSProvider;
  googleCloudApiKey?: string;
  coquiApiUrl?: string;
  defaultVoice?: string;
  defaultSpeed?: number;
}
