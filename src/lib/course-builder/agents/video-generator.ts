// ============================================
// RYLVO - Video Code Generator Agent
// AUDIO-FIRST: Uses audio duration and sync timeline
// ============================================

import { VIDEO_CODE_GENERATOR_PROMPT } from '../prompts';
import { SyncTimeline } from './sync-generator';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

interface VideoContext {
  sectionTitle: string;
  duration: string;
  script: string;
  audioDurationFrames?: number;  // From TTS audio
  audioUrl?: string;             // Audio file URL (for direct access)
  audioDataUri?: string;         // Audio data URI (for Sandpack iframe)
  syncTimeline?: SyncTimeline;   // Frame-accurate sync data
}

interface VideoCode {
  files: Record<string, string>;
  dependencies: Record<string, string>;
  duration: number;
  fps: number;
}

export async function generateVideoCode(context: VideoContext): Promise<VideoCode> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  
  if (!apiKey) {
    throw new Error('OpenRouter API key not configured');
  }

  // Build sync info for prompt if available
  let syncInfo = '';
  if (context.audioDurationFrames) {
    const durationSeconds = (context.audioDurationFrames / 30).toFixed(1);
    syncInfo += `\n=== AUDIO-SYNC INFO (CRITICAL) ===\n`;
    syncInfo += `- EXACT audio duration: ${context.audioDurationFrames} frames (${durationSeconds}s at 30fps)\n`;
    syncInfo += `- Video duration in JSON output MUST be exactly: ${context.audioDurationFrames}\n`;
    syncInfo += `- This ensures audio and video end at the same time!\n`;
  }
  
  if (context.syncTimeline) {
    syncInfo += `\n=== SYNC TIMELINE (for visual transitions) ===\n`;
    for (const segment of context.syncTimeline.segments.slice(0, 8)) {
      const segmentText = segment.narration.length > 60 ? segment.narration.substring(0, 60) + '...' : segment.narration;
      syncInfo += `- Frame ${segment.startFrame}-${segment.endFrame}: "${segmentText}"\n`;
    }
    syncInfo += `\nAlign visual changes to these frame ranges for perfect lip-sync!\n`;
  }

  // Use placeholder for audio URL - actual audio will be injected by SandpackVideoPlayer
  // We don't pass actual base64 data to AI (too large), just tell it to use the placeholder
  const audioPlaceholder = context.audioUrl ? '__AUDIO_URL_PLACEHOLDER__' : '';
  
  const prompt = VIDEO_CODE_GENERATOR_PROMPT
    .replace('{script}', context.script)
    .replace('{sectionTitle}', context.sectionTitle)
    .replace('{duration}', context.duration)
    .replace('{syncInfo}', syncInfo)
    .replace('{audioUrl}', audioPlaceholder);

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
        'X-Title': 'Rylvo Video Generator',
      },
      body: JSON.stringify({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        max_tokens: 4000,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenRouter API error: ${error}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;

    if (!content) {
      throw new Error('No content in API response');
    }

    // Extract JSON from response
    let jsonStr = content.trim();
    if (jsonStr.startsWith('```json')) {
      jsonStr = jsonStr.replace(/```json\n?/g, '').replace(/```\n?$/g, '');
    } else if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/```\n?/g, '').replace(/```\n?$/g, '');
    }

    const videoCode = JSON.parse(jsonStr);

    return {
      files: videoCode.files || {},
      dependencies: videoCode.dependencies || {
        'react': '18.2.0',
        'remotion': '4.0.100',
        '@remotion/player': '4.0.100',
      },
      duration: videoCode.duration || 300,
      fps: videoCode.fps || 30,
    };
  } catch (error) {
    console.error('Video code generation error:', error);
    throw error;
  }
}
