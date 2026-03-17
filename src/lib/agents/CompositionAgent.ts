// ============================================
// RYLVO - Composition Agent
// Specialized agent for scene sequencing and final video assembly
// ============================================

import { BaseAgent, AgentContext } from './BaseAgent';
import { Scene } from '../course-builder/types';

export interface VideoCode {
  files: Record<string, string>;
  dependencies: Record<string, string>;
  duration: number;
  fps: number;
}

export class CompositionAgent extends BaseAgent {
  constructor(context: AgentContext = {}) {
    super('CompositionAgent', context);
  }

  async composeScenes(
    scenes: Scene[],
    sceneComponents: Map<string, string>
  ): Promise<VideoCode> {
    this.reportProgress('composition', 0, 1, 'Composing final video...');

    const files: Record<string, string> = {};
    let totalDuration = 0;

    // Add individual scene components
    // CRITICAL: Use audio duration when available for perfect sync
    for (const scene of scenes) {
      const componentName = sceneComponents.get(scene.id);
      if (componentName && scene.components) {
        const componentCode = scene.components[`${componentName}.tsx`];
        if (componentCode) {
          files[`/${componentName}.tsx`] = componentCode;
          // Use actual audio duration if available, otherwise fall back to scene duration
          const sceneDuration = scene.audio?.durationInFrames || scene.duration;
          totalDuration += sceneDuration;
        }
      }
    }

    // Generate master composition
    const masterComposition = this.generateMasterComponent(scenes, sceneComponents);
    files['/VideoScene.tsx'] = masterComposition;

    this.reportProgress('composition', 1, 1, 'Composition complete');

    return {
      files,
      dependencies: {
        'react': '18.2.0',
        'remotion': '4.0.100',
        '@remotion/player': '4.0.100',
      },
      duration: totalDuration,
      fps: 30,
    };
  }

  generateMasterComponent(
    scenes: Scene[],
    sceneComponents: Map<string, string>
  ): string {
    const imports = Array.from(sceneComponents.values())
      .filter((name, index, self) => self.indexOf(name) === index) // unique
      .map(name => `import { ${name} } from './${name}';`)
      .join('\n');

    // Build audio map: sceneId -> placeholder that will be replaced at runtime
    const audioMap: Record<string, { startFrame: number; placeholder: string }> = {};
    let currentFrame = 0;
    
    const sequences = scenes.map((scene, index) => {
      const componentName = sceneComponents.get(scene.id);
      if (!componentName) return '';

      // CRITICAL: Use audio duration for scene timing to ensure perfect sync
      const sceneDuration = scene.audio?.durationInFrames || scene.duration;
      const startFrame = currentFrame;
      currentFrame += sceneDuration;
      
      // Use placeholder format that SandpackVideoPlayer will replace with actual data URI
      // Format: __AUDIO_PLACEHOLDER__{sceneId}__
      // Only set placeholder if scene has valid audio
      const hasAudio = scene.audio?.audioUrl && scene.audio.audioUrl.trim() !== '';
      const audioPlaceholder = hasAudio ? `__AUDIO_PLACEHOLDER__${scene.id}__` : '';
      
      if (hasAudio) {
        audioMap[scene.id] = { startFrame, placeholder: audioPlaceholder };
      }
      
      // Add transition if not the first scene
      const transition = index > 0 && scene.transition
        ? `    {/* Transition: ${scene.transition.type} */}\n`
        : '';

      // Only pass audioUrl prop if there's actually audio
      const audioUrlProp = hasAudio ? ` audioUrl="${audioPlaceholder}"` : '';
      
      return `${transition}  <Sequence from={${startFrame}} durationInFrames={${sceneDuration}}>
    <${componentName}${audioUrlProp} />
  </Sequence>`;
    }).filter(Boolean).join('\n');

    // Generate audio sequences that play at correct frame offsets
    // These are injected separately so audio is part of Remotion's timeline
    // IMPORTANT: Only generate Audio elements for scenes that actually have audio
    let audioSequences = '';
    let frameOffset = 0;
    let hasAnyAudio = false;
    
    for (const scene of scenes) {
      // CRITICAL: Use audio duration for scene timing to ensure perfect sync
      const sceneDuration = scene.audio?.durationInFrames || scene.duration;
      
      // Only add audio sequence if the scene has a valid audioUrl
      if (scene.audio?.audioUrl && scene.audio.audioUrl.trim() !== '') {
        const placeholder = `__AUDIO_PLACEHOLDER__${scene.id}__`;
        audioSequences += `
      <Sequence from={${frameOffset}} durationInFrames={${sceneDuration}}>
        <Audio src="${placeholder}" />
      </Sequence>`;
        hasAnyAudio = true;
      }
      frameOffset += sceneDuration;
    }
    
    // If no audio at all, don't include Audio import or sequences
    if (!hasAnyAudio) {
      audioSequences = '';
    }

    return `import React from 'react';
import { useCurrentFrame, useVideoConfig, AbsoluteFill, Sequence, Audio } from 'remotion';
${imports}

export const VideoScene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* Audio tracks - synced with video timeline */}${audioSequences}
      
      {/* Visual scenes */}
${sequences}
    </AbsoluteFill>
  );
};
`;
  }

  async addTransitions(scenes: Scene[]): Promise<Scene[]> {
    // Add default transitions between scenes if not specified
    return scenes.map((scene, index) => {
      if (index === 0) return scene;

      if (!scene.transition) {
        scene.transition = {
          type: 'fade',
          duration: 15, // 0.5 seconds at 30fps
        };
      }

      return scene;
    });
  }

  calculateTotalDuration(scenes: Scene[]): number {
    return scenes.reduce((total, scene) => total + scene.duration, 0);
  }

  async validateComposition(videoCode: VideoCode): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    if (!videoCode.files['/VideoScene.tsx']) {
      errors.push('Master VideoScene.tsx is missing');
    }

    if (videoCode.duration <= 0) {
      errors.push('Total duration must be greater than 0');
    }

    if (videoCode.fps !== 30) {
      errors.push('FPS must be 30');
    }

    const masterCode = videoCode.files['/VideoScene.tsx'];
    if (masterCode && !masterCode.includes('export const VideoScene')) {
      errors.push('VideoScene must be a named export');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
