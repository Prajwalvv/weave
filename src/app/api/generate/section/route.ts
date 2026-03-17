// ============================================
// RYLVO - Single Section Generation API Route
// ============================================

import { NextRequest, NextResponse } from 'next/server';
import { MultiAgentOrchestrator } from '@/lib/course-builder/MultiAgentOrchestrator';
import type { CourseStructure } from '@/lib/course-builder';

// Helper to strip audioBuffer from structure before JSON serialization
// audioBuffer is a large Buffer that would cause massive JSON responses
function stripAudioBuffers(structure: CourseStructure): CourseStructure {
  return {
    ...structure,
    chapters: structure.chapters.map(chapter => ({
      ...chapter,
      sections: chapter.sections.map(section => ({
        ...section,
        audio: section.audio ? {
          audioUrl: section.audio.audioUrl,
          audioDataUri: section.audio.audioDataUri,
          duration: section.audio.duration,
          durationInFrames: section.audio.durationInFrames,
          characterCount: section.audio.characterCount,
          words: section.audio.words,
          syncPoints: section.audio.syncPoints,
          audioBuffer: null,  // Strip the buffer - it's huge and not needed for frontend
        } : undefined,
        // Also strip audio buffers from scenes
        scenes: section.scenes?.map(scene => ({
          ...scene,
          audio: scene.audio ? {
            audioUrl: scene.audio.audioUrl,
            audioDataUri: scene.audio.audioDataUri,
            duration: scene.audio.duration,
            durationInFrames: scene.audio.durationInFrames,
            characterCount: scene.audio.characterCount,
            words: scene.audio.words,
            syncPoints: scene.audio.syncPoints,
            audioBuffer: null,
          } : undefined,
        })),
      })),
    })),
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { courseTitle, chapterTitle, sectionId, structure } = body;

    if (!courseTitle || !chapterTitle || !sectionId || !structure) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Check for API key
    if (!process.env.OPENROUTER_API_KEY) {
      return NextResponse.json(
        { error: 'OpenRouter API key not configured' },
        { status: 500 }
      );
    }

    // Generate single section using multi-agent system
    const orchestrator = new MultiAgentOrchestrator();
    const updatedStructure = await orchestrator.generateSingleSection(
      courseTitle,
      chapterTitle,
      sectionId,
      structure as CourseStructure
    );

    // Strip audioBuffer before sending response (it's huge and causes JSON issues)
    const cleanStructure = stripAudioBuffers(updatedStructure);

    return NextResponse.json({
      success: true,
      structure: cleanStructure,
    });
  } catch (error) {
    console.error('Section generation error:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack');

    if (error instanceof Error) {
      return NextResponse.json(
        { error: 'Section generation failed', details: error.message, stack: error.stack },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'An unexpected error occurred', details: String(error) },
      { status: 500 }
    );
  }
}
