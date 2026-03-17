// ============================================
// RYLVO - Streaming Section Generation API Route
// Uses Server-Sent Events to stream progress updates
// ============================================

import { NextRequest } from 'next/server';
import { MultiAgentOrchestrator } from '@/lib/course-builder/MultiAgentOrchestrator';
import type { CourseStructure } from '@/lib/course-builder';

// Estimated time per stage (in seconds)
const STAGE_TIMES: Record<string, number> = {
  'Creating Scenes': 3,
  'Generating Scripts': 20,
  'Generating Audio': 25,
  'Generating Visuals': 30,
  'Composing Video': 10,
  'Finalizing': 5,
  'Complete': 0,
};

// Helper to strip audioBuffer from structure before JSON serialization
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
          audioBuffer: null,
        } : undefined,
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
  const encoder = new TextEncoder();
  
  // Create a readable stream for SSE
  const stream = new ReadableStream({
    async start(controller) {
      const sendProgress = (stage: string, percent: number, detail: string) => {
        // Calculate estimated time remaining based on current stage
        const stageOrder = Object.keys(STAGE_TIMES);
        const currentIndex = stageOrder.indexOf(stage);
        let estimatedTimeRemaining = 0;
        
        if (currentIndex >= 0) {
          // Add remaining time for current stage based on percent
          const currentStageTime = STAGE_TIMES[stage] || 0;
          const remainingInCurrentStage = currentStageTime * (1 - percent / 100);
          estimatedTimeRemaining += remainingInCurrentStage;
          
          // Add time for all subsequent stages
          for (let i = currentIndex + 1; i < stageOrder.length; i++) {
            estimatedTimeRemaining += STAGE_TIMES[stageOrder[i]] || 0;
          }
        }

        const data = JSON.stringify({
          type: 'progress',
          stage,
          percent: Math.round(percent),
          detail,
          estimatedTimeRemaining: Math.round(estimatedTimeRemaining),
        });
        try {
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        } catch (err) {
          // Controller may be closed if client disconnected - log but don't throw
          console.log(`[SSE] Progress send skipped (client disconnected): ${stage} ${percent}%`);
        }
      };

      try {
        const body = await request.json();
        const { courseTitle, chapterTitle, sectionId, structure } = body;

        if (!courseTitle || !chapterTitle || !sectionId || !structure) {
          const errorData = JSON.stringify({ type: 'error', error: 'Missing required fields' });
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
          controller.close();
          return;
        }

        if (!process.env.OPENROUTER_API_KEY) {
          const errorData = JSON.stringify({ type: 'error', error: 'OpenRouter API key not configured' });
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
          controller.close();
          return;
        }

        sendProgress('Initializing', 0, 'Setting up generation pipeline...');

        // Create orchestrator with progress callback
        const orchestrator = new MultiAgentOrchestrator();

        try {
          const updatedStructure = await orchestrator.generateSingleSection(
            courseTitle,
            chapterTitle,
            sectionId,
            structure as CourseStructure,
            // Progress callback - this gets called by the orchestrator
            (stage: string, percent: number, detail: string) => {
              try {
                sendProgress(stage, percent, detail);
              } catch (progressErr) {
                console.error('Error sending progress:', progressErr);
              }
            }
          );

          const cleanStructure = stripAudioBuffers(updatedStructure);

          const completeData = JSON.stringify({
            type: 'complete',
            success: true,
            structure: cleanStructure,
          });
          try {
            controller.enqueue(encoder.encode(`data: ${completeData}\n\n`));
          } catch (e) {
            console.log('[SSE] Complete message skipped (client disconnected)');
          }
        } catch (genError) {
          console.error('Generation error:', genError);
          const errorData = JSON.stringify({
            type: 'error',
            error: genError instanceof Error ? genError.message : 'Video generation failed',
          });
          try {
            controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
          } catch (e) {
            console.log('[SSE] Error message skipped (client disconnected)');
          }
        }

      } catch (error) {
        console.error('Section generation error:', error);
        try {
          const errorData = JSON.stringify({
            type: 'error',
            error: error instanceof Error ? error.message : 'An unexpected error occurred',
          });
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
        } catch (e) {
          console.error('Failed to send error to client:', e);
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
