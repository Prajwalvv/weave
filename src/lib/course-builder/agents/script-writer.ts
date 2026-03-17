// ============================================
// RYLVO - Script Writer Agent
// ============================================

import { CourseSection, Scene, SceneType } from '../types';
import { SCRIPT_WRITER_PROMPT } from '../prompts';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

interface ScriptContext {
  courseTitle: string;
  chapterTitle: string;
  section: CourseSection;
}

// Generate script for a single scene
export async function generateSceneScript(
  courseTitle: string,
  chapterTitle: string,
  sectionTitle: string,
  scene: Scene,
  previousSceneScript?: string
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  
  if (!apiKey) {
    throw new Error('OpenRouter API key not configured');
  }

  const sceneTypeDescriptions = {
    introduction: 'Hook the learner with an engaging opening. Set context and create curiosity.',
    concept: 'Explain the core idea clearly with definitions and key principles.',
    example: 'Demonstrate practical application with real-world examples or code.',
    practice: 'Guide through hands-on exercises or interactive elements.',
    summary: 'Recap key takeaways and connect to next steps.',
  };

  const prompt = `You are an expert educational content writer creating a focused script for ONE SCENE of a video course.

CONTEXT:
Course: ${courseTitle}
Chapter: ${chapterTitle}
Section: ${sectionTitle}
Scene: ${scene.title}
Scene Type: ${scene.type}
Duration: ${Math.round(scene.duration / 30)} seconds

SCENE PURPOSE:
${sceneTypeDescriptions[scene.type]}

${previousSceneScript ? `PREVIOUS SCENE SCRIPT (for continuity):
${previousSceneScript.substring(0, 200)}...

` : ''}IMPORTANT RULES:
1. Write ONLY for this specific scene - stay focused
2. Match the scene type (${scene.type})
3. Keep it concise - aim for ~${Math.round((scene.duration / 30) * 2.5)} words
4. Use conversational, engaging tone
5. If not the first scene, create smooth transition from previous content
6. End with a natural transition point to the next scene

Write the script for this scene. Return ONLY the script text, no formatting or metadata.`;

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
        'X-Title': 'Rylvo Scene Script Writer',
      },
      body: JSON.stringify({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.8,
        max_tokens: 1000,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenRouter API error: ${error}`);
    }

    const data = await response.json();
    const script = data.choices[0]?.message?.content;

    if (!script) {
      throw new Error('No script in API response');
    }

    return script.trim();
  } catch (error) {
    console.error('Scene script generation error:', error);
    throw error;
  }
}

// Legacy function: Generate script for entire section (deprecated - use scene-based approach)
export async function generateScript(context: ScriptContext): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  
  if (!apiKey) {
    throw new Error('OpenRouter API key not configured');
  }

  const prompt = SCRIPT_WRITER_PROMPT
    .replace('{courseTitle}', context.courseTitle)
    .replace('{chapterTitle}', context.chapterTitle)
    .replace('{sectionTitle}', context.section.title)
    .replace('{duration}', context.section.duration)
    .replace('{objectives}', context.section.learningObjectives.join(', '))
    .replace('{content}', context.section.content);

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
        'X-Title': 'Rylvo Script Writer',
      },
      body: JSON.stringify({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.8,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenRouter API error: ${error}`);
    }

    const data = await response.json();
    const script = data.choices[0]?.message?.content;

    if (!script) {
      throw new Error('No script in API response');
    }

    return script.trim();
  } catch (error) {
    console.error('Script generation error:', error);
    throw error;
  }
}
