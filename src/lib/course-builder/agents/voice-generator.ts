// ============================================
// RYLVO - Voice Generator Agent
// Generates audio from script using TTS
// AUDIO-FIRST PIPELINE: This runs BEFORE video generation
// ============================================

import { AudioData, WordTimestamp, SyncPoint } from '../types';
import { getTTSManager } from '@/lib/tts';
import fs from 'fs/promises';
import path from 'path';

// MP3 duration extraction - parse MP3 frame headers
function getMP3Duration(buffer: Buffer): number {
  try {
    // MP3 frame header parsing for accurate duration
    const bitrates: Record<number, number[]> = {
      1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0], // MPEG1 Layer 3
      2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0],    // MPEG2 Layer 3
    };
    const sampleRates: Record<number, number[]> = {
      1: [44100, 48000, 32000, 0], // MPEG1
      2: [22050, 24000, 16000, 0], // MPEG2
    };

    let totalFrames = 0;
    let totalSamples = 0;
    let sampleRate = 44100;
    let i = 0;

    // Skip ID3v2 tag if present
    if (buffer.length >= 10 && buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) {
      const tagSize = ((buffer[6] & 0x7f) << 21) | ((buffer[7] & 0x7f) << 14) | 
                      ((buffer[8] & 0x7f) << 7) | (buffer[9] & 0x7f);
      i = 10 + tagSize;
    }

    // Parse MP3 frames
    while (i < buffer.length - 4) {
      // Look for frame sync (11 bits set)
      if (buffer[i] === 0xff && (buffer[i + 1] & 0xe0) === 0xe0) {
        const header = buffer.readUInt32BE(i);
        const mpegVersion = (header >> 19) & 0x03; // 00=2.5, 01=reserved, 10=2, 11=1
        const layer = (header >> 17) & 0x03;       // 01=Layer III
        const bitrateIndex = (header >> 12) & 0x0f;
        const sampleRateIndex = (header >> 10) & 0x03;
        const padding = (header >> 9) & 0x01;

        if (layer === 1 && bitrateIndex !== 0 && bitrateIndex !== 15 && sampleRateIndex !== 3) {
          const version = mpegVersion === 3 ? 1 : 2;
          const bitrate = bitrates[version]?.[bitrateIndex] || 128;
          sampleRate = sampleRates[version]?.[sampleRateIndex] || 44100;
          const samplesPerFrame = version === 1 ? 1152 : 576;
          const frameSize = Math.floor((samplesPerFrame * bitrate * 1000 / 8) / sampleRate) + padding;

          if (frameSize > 0 && i + frameSize <= buffer.length) {
            totalFrames++;
            totalSamples += samplesPerFrame;
            i += frameSize;
            continue;
          }
        }
      }
      i++;
    }

    if (totalFrames > 0 && sampleRate > 0) {
      const durationSeconds = totalSamples / sampleRate;
      console.log(`[VoiceGenerator] MP3 parsed: ${totalFrames} frames, ${durationSeconds.toFixed(2)}s at ${sampleRate}Hz`);
      return durationSeconds * 1000; // Return milliseconds
    }

    // Fallback: estimate from file size (assuming ~128kbps average)
    const estimatedDuration = (buffer.length * 8) / (128 * 1000) * 1000;
    console.log(`[VoiceGenerator] MP3 duration estimated from size: ${(estimatedDuration/1000).toFixed(2)}s`);
    return estimatedDuration;
  } catch (error) {
    console.error('[VoiceGenerator] MP3 duration parsing failed:', error);
    // Fallback estimate
    return (buffer.length * 8) / (128 * 1000) * 1000;
  }
}

const FPS = 30;

interface VoiceContext {
  sectionId: string;
  sectionTitle: string;
  script: string;
}

export async function generateVoice(context: VoiceContext): Promise<AudioData> {
  const ttsManager = getTTSManager();

  try {
    // Generate audio from script
    const result = await ttsManager.synthesize(context.script, {
      speed: 1.0,
    });

    // CRITICAL: Get ACTUAL audio duration from MP3 buffer, not estimate
    const actualDurationMs = getMP3Duration(result.audioContent);
    const durationMs = actualDurationMs > 0 ? actualDurationMs : estimateDurationFromText(context.script);
    const durationInFrames = Math.ceil((durationMs / 1000) * FPS);
    
    console.log(`[VoiceGenerator] Audio duration - Actual: ${actualDurationMs.toFixed(0)}ms, Frames: ${durationInFrames} @ ${FPS}fps`);

    // Generate word timestamps (estimated based on text length)
    const words = generateWordTimestamps(context.script, durationMs);

    // Generate sync points from script analysis
    const syncPoints = generateSyncPoints(context.script, words);

    // Save audio to public folder for local backup
    const fileName = `speech-${Date.now()}-${Math.random().toString(36).substring(7)}.mp3`;
    const audioDir = path.join(process.cwd(), 'public', 'audio');
    
    // Ensure directory exists
    try {
      await fs.access(audioDir);
    } catch {
      await fs.mkdir(audioDir, { recursive: true });
    }

    const filePath = path.join(audioDir, fileName);
    await fs.writeFile(filePath, result.audioContent);
    
    // Create local URL for fallback
    const localAudioUrl = `/audio/${fileName}`;
    
    // IMPORTANT: Create data URI for Sandpack (iframe can't access public folder)
    const base64Audio = result.audioContent.toString('base64');
    const audioDataUri = `data:audio/mpeg;base64,${base64Audio}`;
    
    // Try to upload to Firebase Storage for persistence
    let audioUrl = localAudioUrl;
    try {
      const uploadResponse = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/api/audio/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 'system', // Will be replaced with actual user ID when available
          courseId: context.sectionId.split('-')[0] || 'default',
          sectionId: context.sectionId,
          audioBase64: base64Audio,
        }),
      });
      
      if (uploadResponse.ok) {
        const uploadData = await uploadResponse.json();
        if (uploadData.audioUrl) {
          audioUrl = uploadData.audioUrl;
          console.log('[VoiceGenerator] Audio uploaded to Firebase Storage:', audioUrl);
        }
      } else {
        console.warn('[VoiceGenerator] Firebase upload failed, using local URL');
      }
    } catch (uploadError) {
      console.warn('[VoiceGenerator] Firebase upload error, using local URL:', uploadError);
    }

    return {
      audioBuffer: result.audioContent,
      audioUrl,
      audioDataUri,
      duration: durationMs,
      durationInFrames,
      characterCount: result.characterCount,
      words,
      syncPoints,
    } as AudioData;
  } catch (error) {
    console.error('Voice generation error:', error);
    throw error;
  }
}

function estimateDurationFromText(text: string): number {
  // Average speaking rate: ~150 words per minute
  // Average word length: ~5 characters
  const wordCount = text.split(/\s+/).length;
  const durationMinutes = wordCount / 150;
  return durationMinutes * 60 * 1000; // Convert to milliseconds
}

function generateWordTimestamps(script: string, totalDuration: number): WordTimestamp[] {
  const words = script.split(/\s+/).filter(w => w.length > 0);
  const timestamps: WordTimestamp[] = [];
  
  if (words.length === 0) return timestamps;
  
  // Calculate time per word with slight variations based on word length
  // Longer words take slightly more time to speak
  const avgWordLength = words.reduce((sum, w) => sum + w.length, 0) / words.length;
  const baseTimePerWord = totalDuration / words.length;
  
  let currentTime = 0;
  
  for (const word of words) {
    // Adjust time based on word length relative to average
    const wordLengthFactor = word.length / avgWordLength;
    const adjustedTimePerWord = baseTimePerWord * (0.7 + 0.3 * wordLengthFactor);
    
    const startTime = currentTime;
    const endTime = currentTime + adjustedTimePerWord;
    const startFrame = Math.floor((startTime / 1000) * FPS);
    const endFrame = Math.floor((endTime / 1000) * FPS);
    
    timestamps.push({
      word: word.replace(/[.,!?;:'"]/g, ''), // Clean punctuation
      startTime,
      endTime,
      startFrame,
      endFrame,
    });
    
    currentTime = endTime;
  }
  
  return timestamps;
}

function generateSyncPoints(script: string, words: WordTimestamp[]): SyncPoint[] {
  const syncPoints: SyncPoint[] = [];
  
  // Keywords that trigger visual changes
  const visualTriggers: Record<string, { type: SyncPoint['action']['type']; animation?: string }> = {
    'first': { type: 'show_text', animation: 'fade_in' },
    'second': { type: 'show_text', animation: 'fade_in' },
    'third': { type: 'show_text', animation: 'fade_in' },
    'next': { type: 'transition', animation: 'slide' },
    'now': { type: 'show_text', animation: 'pop' },
    'look': { type: 'show_image', animation: 'zoom_in' },
    'see': { type: 'show_image', animation: 'fade_in' },
    'show': { type: 'show_image', animation: 'fade_in' },
    'example': { type: 'show_image', animation: 'slide_in' },
    'code': { type: 'highlight_code', animation: 'highlight' },
    'function': { type: 'highlight_code', animation: 'highlight' },
    'import': { type: 'highlight_code', animation: 'highlight' },
    'component': { type: 'highlight_code', animation: 'highlight' },
    'finally': { type: 'transition', animation: 'fade' },
    'conclusion': { type: 'transition', animation: 'fade' },
    'summary': { type: 'transition', animation: 'fade' },
  };
  
  let syncId = 0;
  
  for (const wordData of words) {
    const lowerWord = wordData.word.toLowerCase();
    
    if (visualTriggers[lowerWord]) {
      const trigger = visualTriggers[lowerWord];
      
      syncPoints.push({
        id: `sync-${syncId++}`,
        type: 'word',
        trigger: wordData.word,
        frame: wordData.startFrame,
        time: wordData.startTime,
        action: {
          type: trigger.type,
          target: `element-${syncId}`,
          animation: trigger.animation,
          duration: 30, // 1 second at 30fps
        },
      });
    }
  }
  
  // Add sentence-based sync points (every sentence gets a potential visual change)
  const sentences = script.split(/[.!?]+/).filter(s => s.trim().length > 0);
  let sentenceStartFrame = 0;
  const framesPerSentence = Math.floor(words[words.length - 1]?.endFrame || 0) / sentences.length;
  
  sentences.forEach((sentence, index) => {
    if (index > 0) { // Skip first sentence
      syncPoints.push({
        id: `sync-sentence-${index}`,
        type: 'sentence',
        trigger: sentence.trim().split(' ').slice(0, 3).join(' ') + '...',
        frame: sentenceStartFrame,
        time: (sentenceStartFrame / FPS) * 1000,
        action: {
          type: 'animate',
          target: `sentence-${index}`,
          animation: 'fade_in',
          duration: 15,
        },
      });
    }
    sentenceStartFrame += framesPerSentence;
  });
  
  return syncPoints.sort((a, b) => a.frame - b.frame);
}

export async function generateVoiceWithRetry(
  context: VoiceContext,
  maxRetries: number = 3
): Promise<AudioData> {
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await generateVoice(context);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.warn(`Voice generation attempt ${attempt} failed:`, lastError.message);
      
      if (attempt < maxRetries) {
        // Wait before retry (exponential backoff)
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }
  }
  
  throw lastError || new Error('Voice generation failed after retries');
}
