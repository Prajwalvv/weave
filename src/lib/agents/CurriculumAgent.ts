// ============================================
// RYLVO - Curriculum Agent
// Specialized agent for course structure generation
// ============================================

import { BaseAgent, AgentContext } from './BaseAgent';
import { CourseRequest, CourseStructure, COURSE_DETAIL_LEVELS, Scene } from '../course-builder/types';
import { CURRICULUM_GENERATOR_PROMPT } from '../course-builder/prompts';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

function parseDurationToFrames(duration: string): number {
  const match = duration.match(/(\d+)\s*(min|sec|second|minute)/i);
  if (!match) return 300;
  
  const value = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  
  if (unit.startsWith('min')) {
    return value * 60 * 30;
  } else {
    return value * 30;
  }
}

export class CurriculumAgent extends BaseAgent {
  constructor(context: AgentContext = {}) {
    super('CurriculumAgent', context);
  }

  async generateCurriculum(request: CourseRequest): Promise<CourseStructure> {
    this.reportProgress('curriculum', 0, 1, 'Designing course curriculum...');

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error('OpenRouter API key not configured');
    }

    const detailConfig = COURSE_DETAIL_LEVELS[request.detailLevel];
    
    const prompt = CURRICULUM_GENERATOR_PROMPT
      .replace('{topic}', request.topic)
      .replace('{level}', request.level)
      .replace('{detailLevel}', detailConfig.name)
      .replace('{chapterRange}', detailConfig.chapters)
      .replace('{sectionRange}', detailConfig.sectionsPerChapter)
      .replace('{goals}', request.goals?.join(', ') || 'General understanding');

    try {
      const structure = await this.retry(async () => {
        const response = await fetch(OPENROUTER_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
            'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
            'X-Title': 'Rylvo Curriculum Agent',
          },
          body: JSON.stringify({
            model: 'anthropic/claude-3.5-sonnet',
            messages: [{ role: 'user', content: prompt }],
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

        return this.parseAndStructureCurriculum(content);
      });

      this.reportProgress('curriculum', 1, 1, 'Curriculum created successfully');
      return structure;
    } catch (error) {
      this.handleError(error as Error, { request }, false);
      throw error;
    }
  }

  private parseAndStructureCurriculum(content: string): CourseStructure {
    let jsonStr = content.trim();
    if (jsonStr.startsWith('```json')) {
      jsonStr = jsonStr.replace(/```json\n?/g, '').replace(/```\n?$/g, '');
    } else if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/```\n?/g, '').replace(/```\n?$/g, '');
    }

    const curriculum = JSON.parse(jsonStr);

    const structure: CourseStructure = {
      id: `course-${Date.now()}`,
      title: curriculum.title,
      description: curriculum.description,
      level: curriculum.level,
      estimatedDuration: curriculum.estimatedDuration,
      chapters: curriculum.chapters.map((chapter: any, chapterIndex: number) => ({
        id: chapter.id || `chapter-${chapterIndex + 1}`,
        title: chapter.title,
        description: chapter.description,
        sections: chapter.sections.map((section: any, sectionIndex: number) => ({
          id: section.id || `section-${chapterIndex + 1}-${sectionIndex + 1}`,
          title: section.title,
          duration: section.duration,
          learningObjectives: section.learningObjectives,
          content: section.content,
          scenes: section.scenes?.map((scene: any, sceneIndex: number) => ({
            id: scene.id || `scene-${chapterIndex + 1}-${sectionIndex + 1}-${sceneIndex + 1}`,
            title: scene.title,
            type: scene.type || 'concept',
            script: '',
            duration: parseDurationToFrames(scene.duration),
            visualElements: {
              background: 'gradient',
              mainContent: [],
              annotations: [],
            },
            components: {},
            transition: sceneIndex > 0 ? { type: 'fade', duration: 15 } : undefined,
            order: sceneIndex,
          })),
        })),
      })),
    };

    return structure;
  }

  async validateStructure(structure: CourseStructure): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    if (!structure.title || structure.title.length < 3) {
      errors.push('Course title is too short');
    }

    if (!structure.chapters || structure.chapters.length === 0) {
      errors.push('Course must have at least one chapter');
    }

    for (const chapter of structure.chapters) {
      if (!chapter.sections || chapter.sections.length === 0) {
        errors.push(`Chapter "${chapter.title}" has no sections`);
      }

      for (const section of chapter.sections) {
        if (section.scenes && section.scenes.length > 0) {
          if (section.scenes.length < 2) {
            errors.push(`Section "${section.title}" should have at least 2 scenes`);
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
