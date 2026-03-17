// ============================================
// RYLVO - Script Agent
// Specialized agent for script generation
// ============================================

import { BaseAgent, AgentContext } from './BaseAgent';
import { CourseSection, Scene } from '../course-builder/types';
import { SCRIPT_WRITER_PROMPT } from '../course-builder/prompts';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

interface ScriptContext {
  courseTitle: string;
  chapterTitle: string;
  section: CourseSection;
}

interface SceneScriptContext {
  courseTitle: string;
  chapterTitle: string;
  sectionTitle: string;
  scene: Scene;
  previousSceneScript?: string;
}

export class ScriptAgent extends BaseAgent {
  constructor(context: AgentContext = {}) {
    super('ScriptAgent', context);
  }

  async generateSectionScript(context: ScriptContext): Promise<string> {
    this.reportProgress('script', 0, 1, `Writing script: ${context.section.title}`);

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
      const script = await this.retry(async () => {
        const response = await fetch(OPENROUTER_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
            'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
            'X-Title': 'Rylvo Script Agent',
          },
          body: JSON.stringify({
            model: 'anthropic/claude-3.5-sonnet',
            messages: [{ role: 'user', content: prompt }],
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
      });

      this.reportProgress('script', 1, 1, 'Script completed');
      return script;
    } catch (error) {
      this.handleError(error as Error, { context }, false);
      throw error;
    }
  }

  async generateSceneScript(context: SceneScriptContext): Promise<string> {
    this.reportProgress('scene-script', 0, 1, `Writing scene: ${context.scene.title}`);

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
Course: ${context.courseTitle}
Chapter: ${context.chapterTitle}
Section: ${context.sectionTitle}
Scene: ${context.scene.title}
Scene Type: ${context.scene.type}
Duration: ${Math.round(context.scene.duration / 30)} seconds

SCENE PURPOSE:
${sceneTypeDescriptions[context.scene.type]}

${context.previousSceneScript ? `PREVIOUS SCENE SCRIPT (for continuity):
${context.previousSceneScript.substring(0, 200)}...

` : ''}IMPORTANT RULES:
1. Write ONLY for this specific scene - stay focused
2. Match the scene type (${context.scene.type})
3. Keep it concise - aim for ~${Math.round((context.scene.duration / 30) * 2.5)} words
4. Use conversational, engaging tone
5. If not the first scene, create smooth transition from previous content
6. End with a natural transition point to the next scene

Write the script for this scene. Return ONLY the script text, no formatting or metadata.`;

    try {
      const script = await this.retry(async () => {
        const response = await fetch(OPENROUTER_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
            'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
            'X-Title': 'Rylvo Script Agent',
          },
          body: JSON.stringify({
            model: 'anthropic/claude-3.5-sonnet',
            messages: [{ role: 'user', content: prompt }],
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
      });

      this.reportProgress('scene-script', 1, 1, 'Scene script completed');
      return script;
    } catch (error) {
      this.handleError(error as Error, { context }, false);
      throw error;
    }
  }

  async validateScriptLength(script: string, targetDurationSeconds: number): Promise<{ valid: boolean; wordCount: number; estimatedDuration: number }> {
    const wordCount = script.split(/\s+/).length;
    const estimatedDuration = wordCount / 2.5; // ~150 words per minute = 2.5 words per second
    const tolerance = 0.2; // 20% tolerance

    const minDuration = targetDurationSeconds * (1 - tolerance);
    const maxDuration = targetDurationSeconds * (1 + tolerance);

    return {
      valid: estimatedDuration >= minDuration && estimatedDuration <= maxDuration,
      wordCount,
      estimatedDuration,
    };
  }
}
