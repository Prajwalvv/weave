import { TTSService, TTSProvider, TTSConfig, TTSOptions, TTSResponse, TTSVoice } from './types';
import { GoogleTTSService } from './google-tts-service';
import { CoquiTTSService } from './coqui-tts-service';

export class TTSManager {
  private googleService?: GoogleTTSService;
  private coquiService?: CoquiTTSService;
  private config: TTSConfig;
  private activeProvider: TTSProvider;

  constructor(config: TTSConfig) {
    this.config = config;
    this.activeProvider = config.provider;
    this.initializeServices();
  }

  private initializeServices() {
    if (this.config.googleCloudApiKey) {
      this.googleService = new GoogleTTSService(this.config.googleCloudApiKey);
    }

    if (this.config.coquiApiUrl) {
      this.coquiService = new CoquiTTSService(this.config.coquiApiUrl);
    }
  }

  async synthesize(text: string, options?: TTSOptions): Promise<TTSResponse> {
    const service = await this.getActiveService();
    
    if (!service) {
      throw new Error('No TTS service available. Please configure at least one provider.');
    }

    try {
      return await service.synthesize(text, options);
    } catch (error) {
      console.error(`TTS synthesis failed with ${service.getProvider()}:`, error);
      
      if (this.activeProvider === 'auto') {
        const fallbackService = await this.getFallbackService(service);
        if (fallbackService) {
          console.log(`Falling back to ${fallbackService.getProvider()}`);
          return await fallbackService.synthesize(text, options);
        }
      }
      
      throw error;
    }
  }

  async listVoices(): Promise<TTSVoice[]> {
    const service = await this.getActiveService();
    
    if (!service) {
      return [];
    }

    return service.listVoices();
  }

  async getActiveService(): Promise<TTSService | null> {
    if (this.activeProvider === 'google' && this.googleService) {
      return this.googleService;
    }

    if (this.activeProvider === 'coqui' && this.coquiService) {
      const isHealthy = await this.coquiService.healthCheck();
      if (isHealthy) {
        return this.coquiService;
      }
      console.warn('Coqui TTS service is not healthy');
      
      if (this.googleService) {
        console.log('Falling back to Google TTS');
        return this.googleService;
      }
      return null;
    }

    if (this.activeProvider === 'auto') {
      if (this.coquiService) {
        const isHealthy = await this.coquiService.healthCheck();
        if (isHealthy) {
          return this.coquiService;
        }
      }
      
      if (this.googleService) {
        return this.googleService;
      }
    }

    return null;
  }

  private async getFallbackService(currentService: TTSService): Promise<TTSService | null> {
    const currentProvider = currentService.getProvider();
    
    if (currentProvider === 'coqui' && this.googleService) {
      return this.googleService;
    }
    
    if (currentProvider === 'google' && this.coquiService) {
      const isHealthy = await this.coquiService.healthCheck();
      if (isHealthy) {
        return this.coquiService;
      }
    }
    
    return null;
  }

  setProvider(provider: TTSProvider) {
    this.activeProvider = provider;
  }

  getProvider(): TTSProvider {
    return this.activeProvider;
  }

  async getStatus() {
    const status = {
      activeProvider: this.activeProvider,
      google: {
        configured: !!this.googleService,
        available: !!this.googleService
      },
      coqui: {
        configured: !!this.coquiService,
        available: false
      }
    };

    if (this.coquiService) {
      status.coqui.available = await this.coquiService.healthCheck();
    }

    return status;
  }
}

let ttsManagerInstance: TTSManager | null = null;

export function getTTSManager(): TTSManager {
  if (!ttsManagerInstance) {
    const config: TTSConfig = {
      provider: (process.env.TTS_PROVIDER as TTSProvider) || 'auto',
      googleCloudApiKey: process.env.GOOGLE_CLOUD_TTS_API_KEY,
      coquiApiUrl: process.env.COQUI_TTS_URL || 'http://localhost:5002',
      defaultVoice: process.env.TTS_DEFAULT_VOICE,
      defaultSpeed: parseFloat(process.env.TTS_DEFAULT_SPEED || '1.0')
    };

    ttsManagerInstance = new TTSManager(config);
  }

  return ttsManagerInstance;
}

export function resetTTSManager() {
  ttsManagerInstance = null;
}
