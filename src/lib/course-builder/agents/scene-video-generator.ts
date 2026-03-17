// ============================================
// RYLVO - Scene Video Generator Agent
// Generates video code for individual scenes
// ============================================

import { Scene, SceneType } from '../types';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

interface SceneVideoContext {
  scene: Scene;
  sectionTitle: string;
  audioUrl?: string;
  audioDataUri?: string;
}

interface SceneVideoCode {
  componentCode: string;  // The React component code for this scene
  componentName: string;  // e.g., "IntroScene", "ConceptScene"
}

const SCENE_TYPE_VISUAL_GUIDELINES = {
  introduction: {
    background: 'gradient with brand colors',
    elements: ['title card', 'engaging hook text', 'subtle animation'],
    style: 'bold, attention-grabbing',
  },
  concept: {
    background: 'clean, minimal',
    elements: ['key definitions', 'diagrams', 'bullet points'],
    style: 'clear, educational',
  },
  example: {
    background: 'code editor or real-world context',
    elements: ['code blocks', 'demonstrations', 'annotations'],
    style: 'practical, hands-on',
  },
  practice: {
    background: 'interactive workspace',
    elements: ['exercises', 'challenges', 'step-by-step guides'],
    style: 'engaging, interactive',
  },
  summary: {
    background: 'recap theme',
    elements: ['key takeaways', 'bullet points', 'next steps'],
    style: 'concise, memorable',
  },
};

export async function generateSceneVideoCode(context: SceneVideoContext): Promise<SceneVideoCode> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  
  if (!apiKey) {
    throw new Error('OpenRouter API key not configured');
  }

  const { scene, sectionTitle, audioUrl } = context;
  const guidelines = SCENE_TYPE_VISUAL_GUIDELINES[scene.type];
  const componentName = `${scene.type.charAt(0).toUpperCase() + scene.type.slice(1)}Scene`;

  const prompt = `You are an expert at creating educational video components using React and Remotion.

Your task is to generate a SINGLE SCENE component for a video course.

SCENE CONTEXT:
Section: ${sectionTitle}
Scene: ${scene.title}
Type: ${scene.type}
Duration: ${scene.duration} frames (at 30fps)
Script: ${scene.script}

VISUAL GUIDELINES FOR ${scene.type.toUpperCase()}:
Background: ${guidelines.background}
Key Elements: ${guidelines.elements.join(', ')}
Style: ${guidelines.style}

AUDIO INTEGRATION:
${audioUrl ? `- Audio will be provided: ${audioUrl}
- Include: <Audio src={audioUrl} />` : '- No audio for this scene'}

CRITICAL RULES:
1. Create a component named "${componentName}"
2. Export as named export: export const ${componentName} = () => { ... }
3. Use Remotion hooks: useCurrentFrame, useVideoConfig
4. ALWAYS get fps: const { fps } = useVideoConfig();
5. ALWAYS pass fps to spring(): spring({ fps, frame, ... })
6. Duration MUST be exactly ${scene.duration} frames
7. Use AbsoluteFill for full-screen layout
8. Keep animations smooth and purposeful
9. Match the visual style for ${scene.type} scenes
10. Sync text appearance with narration timing

COMPONENT STRUCTURE:
import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, spring, AbsoluteFill, Audio } from 'remotion';

export const ${componentName} = ({ audioUrl }: { audioUrl?: string }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  
  // Your animations and visual logic here
  
  return (
    <AbsoluteFill style={{ background: '...' }}>
      {audioUrl && <Audio src={audioUrl} />}
      {/* Your visual elements */}
    </AbsoluteFill>
  );
};

Generate ONLY the component code. No JSON wrapper, no markdown, just the TypeScript/React code.`;

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
        'X-Title': 'Rylvo Scene Video Generator',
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
        max_tokens: 3000,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenRouter API error: ${error}`);
    }

    const data = await response.json();
    let componentCode = data.choices[0]?.message?.content;

    if (!componentCode) {
      throw new Error('No content in API response');
    }

    // Clean up markdown code blocks if present
    componentCode = componentCode.trim();
    if (componentCode.startsWith('```typescript') || componentCode.startsWith('```tsx')) {
      componentCode = componentCode.replace(/```(?:typescript|tsx)\n?/g, '').replace(/```\n?$/g, '');
    } else if (componentCode.startsWith('```')) {
      componentCode = componentCode.replace(/```\n?/g, '').replace(/```\n?$/g, '');
    }

    return {
      componentCode,
      componentName,
    };
  } catch (error) {
    console.error('Scene video generation error:', error);
    throw error;
  }
}

// Generate the master composition that sequences all scenes
export function generateSceneComposition(
  scenes: Scene[],
  sceneComponents: Map<string, string>
): string {
  const imports = Array.from(sceneComponents.keys())
    .map(name => `import { ${name} } from './${name}';`)
    .join('\n');

  let currentFrame = 0;
  const sequences = scenes.map((scene, index) => {
    const componentName = sceneComponents.get(scene.id);
    const startFrame = currentFrame;
    currentFrame += scene.duration;
    
    const audioUrl = scene.audio?.audioUrl || '';
    
    return `  <Sequence from={${startFrame}} durationInFrames={${scene.duration}}>
    ${index > 0 && scene.transition ? `<TransitionSeries.Transition timing={spring({ fps, frame: frame - ${startFrame}, config: { damping: 100 } })} />` : ''}
    <${componentName} audioUrl="${audioUrl}" />
  </Sequence>`;
  }).join('\n');

  return `import React from 'react';
import { useCurrentFrame, useVideoConfig, AbsoluteFill, Sequence, spring } from 'remotion';
${imports}

export const VideoScene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  
  return (
    <AbsoluteFill style={{ background: '#000' }}>
${sequences}
    </AbsoluteFill>
  );
};
`;
}
