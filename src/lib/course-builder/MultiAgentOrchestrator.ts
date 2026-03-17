// ============================================
// RYLVO - Multi-Agent Orchestrator
// Thin coordinator that delegates to specialized agents
// ============================================

import { CourseRequest, CourseStructure, CourseGenerationResult, GenerationProgress } from './types';
import {
  CurriculumAgent,
  ScriptAgent,
  AudioAgent,
  VideoAgent,
  CompositionAgent,
  EvaluatorAgent,
  CorrectorAgent,
  AgentContext,
  AgentProgress,
  AgentError,
} from '../agents';

// Maximum attempts for video generation with validation/correction loop
const MAX_VIDEO_GENERATION_ATTEMPTS = 3;

export class MultiAgentOrchestrator {
  private curriculumAgent: CurriculumAgent;
  private scriptAgent: ScriptAgent;
  private audioAgent: AudioAgent;
  private videoAgent: VideoAgent;
  private compositionAgent: CompositionAgent;
  private evaluatorAgent: EvaluatorAgent;
  private correctorAgent: CorrectorAgent;

  private progress: GenerationProgress = {
    stage: 'curriculum',
    currentStep: 'Initializing...',
    progress: 0,
    totalSteps: 0,
  };

  private onProgressUpdate?: (progress: GenerationProgress) => void;
  private fastMode: boolean;

  constructor(onProgressUpdate?: (progress: GenerationProgress) => void, fastMode: boolean = true) {
    this.onProgressUpdate = onProgressUpdate;
    this.fastMode = fastMode;

    const agentContext: AgentContext = {
      progressCallback: this.handleAgentProgress.bind(this),
      errorHandler: this.handleAgentError.bind(this),
    };

    this.curriculumAgent = new CurriculumAgent(agentContext);
    this.scriptAgent = new ScriptAgent(agentContext);
    this.audioAgent = new AudioAgent(agentContext);
    this.videoAgent = new VideoAgent(agentContext);
    this.compositionAgent = new CompositionAgent(agentContext);
    this.evaluatorAgent = new EvaluatorAgent(agentContext);
    this.correctorAgent = new CorrectorAgent(agentContext);
  }

  private handleAgentProgress(agentProgress: AgentProgress) {
    this.updateProgress({
      stage: agentProgress.stage as any,
      currentStep: `[${agentProgress.agentName}] ${agentProgress.message}`,
      progress: agentProgress.progress,
      totalSteps: agentProgress.total,
    });
  }

  private handleAgentError(agentError: AgentError) {
    console.error(`[${agentError.agentName}] Error:`, agentError.error);
    console.error('Context:', agentError.context);

    if (!agentError.recoverable) {
      this.updateProgress({
        stage: 'complete',
        currentStep: `Error in ${agentError.agentName}: ${agentError.error.message}`,
        progress: 0,
        totalSteps: 1,
      });
    }
  }

  private updateProgress(update: Partial<GenerationProgress>) {
    this.progress = { ...this.progress, ...update };
    this.onProgressUpdate?.(this.progress);
  }

  /**
   * Generate a video component with validation and automatic correction.
   * Corrects errors in-place (up to MAX_VIDEO_GENERATION_ATTEMPTS correction cycles).
   * Only regenerates from scratch if correction completely fails.
   * Falls back to a safe placeholder component if all else fails.
   */
  private async generateValidatedComponent(
    scene: import('./types').Scene,
    sectionTitle: string,
    audioUrl?: string,
    onProgress?: (attempt: number, status: string) => void
  ): Promise<{ componentCode: string; componentName: string }> {
    const componentName = `${scene.type.charAt(0).toUpperCase() + scene.type.slice(1)}Scene`;
    
    try {
      onProgress?.(1, 'Generating...');
      
      // Generate the component ONCE
      const generated = await this.videoAgent.generateSceneComponent(
        scene,
        sectionTitle,
        audioUrl
      );

      let currentCode = generated.componentCode;
      
      // Correction loop - fix errors in-place, don't regenerate
      for (let attempt = 1; attempt <= MAX_VIDEO_GENERATION_ATTEMPTS; attempt++) {
        onProgress?.(attempt, 'Validating...');
        
        // Validate current code
        const validation = await this.evaluatorAgent.validateCode(
          currentCode,
          generated.componentName
        );

        if (validation.valid) {
          console.log(`[Orchestrator] Component "${scene.title}" validated after ${attempt} correction(s)`);
          return {
            componentCode: currentCode,
            componentName: generated.componentName,
          };
        }

        // Log validation errors
        console.warn(`[Orchestrator] Validation failed for "${scene.title}" (correction ${attempt}):`, 
          validation.errors.map(e => e.message)
        );

        // Try to correct the code IN-PLACE
        onProgress?.(attempt, `Fixing ${validation.errors.length} error(s)...`);
        const correction = await this.correctorAgent.correctCode(
          currentCode,
          validation,
          generated.componentName
        );

        if (correction.success) {
          // Update current code with corrections and re-validate
          currentCode = correction.correctedCode;
          console.log(`[Orchestrator] Applied ${correction.fixesApplied.length} fixes, re-validating...`);
          // Continue loop to re-validate the corrected code
        } else if (correction.remainingErrors.length < validation.errors.length) {
          // Partial success - some errors fixed, continue with corrected code
          currentCode = correction.correctedCode;
          console.log(`[Orchestrator] Partial fix: ${validation.errors.length - correction.remainingErrors.length} errors fixed, ${correction.remainingErrors.length} remain`);
        } else {
          // No progress made, break out
          console.warn(`[Orchestrator] Correction made no progress for "${scene.title}"`);
          break;
        }
      }

      // Final validation after all correction attempts
      const finalValidation = await this.evaluatorAgent.validateCode(currentCode, generated.componentName);
      if (finalValidation.valid) {
        return {
          componentCode: currentCode,
          componentName: generated.componentName,
        };
      }

      // Corrections didn't fully fix it - use fallback
      console.warn(`[Orchestrator] Corrections incomplete for "${scene.title}", using fallback`);
    } catch (error) {
      console.error(`[Orchestrator] Error generating "${scene.title}":`, error);
    }

    // All attempts failed - return a safe fallback component
    onProgress?.(MAX_VIDEO_GENERATION_ATTEMPTS, 'Using fallback...');
    return {
      componentCode: this.generateFallbackComponent(scene, componentName, audioUrl),
      componentName,
    };
  }

  /**
   * Generate a safe fallback component that will always render without errors.
   * Shows a simple title card with the scene information.
   */
  private generateFallbackComponent(
    scene: import('./types').Scene,
    componentName: string,
    audioUrl?: string
  ): string {
    const audioImport = audioUrl ? ', Audio' : '';
    const audioElement = audioUrl ? `\n      {audioUrl && <Audio src={audioUrl} />}` : '';
    
    return `import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, AbsoluteFill${audioImport} } from 'remotion';

export const ${componentName} = ({ audioUrl }: { audioUrl?: string }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  
  const opacity = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: 'clamp' });
  const titleY = interpolate(frame, [0, 20], [20, 0], { extrapolateRight: 'clamp' });
  
  return (
    <AbsoluteFill style={{
      background: '#000000',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'system-ui, sans-serif',
    }}>${audioElement}
      <div style={{
        opacity,
        transform: \`translateY(\${titleY}px)\`,
        textAlign: 'center',
        padding: '40px',
      }}>
        <h1 style={{
          color: '#99FB40',
          fontSize: '48px',
          fontWeight: 'bold',
          marginBottom: '20px',
        }}>
          ${scene.title.replace(/'/g, "\\'")}
        </h1>
        <p style={{
          color: 'rgba(255, 255, 255, 0.6)',
          fontSize: '24px',
          maxWidth: '600px',
        }}>
          ${scene.type.charAt(0).toUpperCase() + scene.type.slice(1)}
        </p>
      </div>
    </AbsoluteFill>
  );
};
`;
  }

  async generateCourse(request: CourseRequest): Promise<CourseGenerationResult> {
    try {
      // ========================================
      // STEP 1: Curriculum Agent - Generate course structure
      // ========================================
      this.updateProgress({
        stage: 'curriculum',
        currentStep: 'Designing course curriculum...',
        progress: 0,
        totalSteps: 1,
      });

      const structure = await this.curriculumAgent.generateCurriculum(request);

      // Validate curriculum structure
      const validation = await this.curriculumAgent.validateStructure(structure);
      if (!validation.valid) {
        console.warn('Curriculum validation warnings:', validation.errors);
      }

      this.updateProgress({
        currentStep: 'Curriculum created successfully',
        progress: 1,
      });

      // If fast mode, skip content generation
      if (this.fastMode) {
        this.updateProgress({
          stage: 'complete',
          currentStep: 'Course structure ready!',
          progress: 1,
          totalSteps: 1,
        });

        return {
          structure,
          progress: this.progress,
        };
      }

      // ========================================
      // FULL MODE: Generate all content
      // ========================================
      const totalSections = structure.chapters.reduce(
        (sum, chapter) => sum + chapter.sections.length,
        0
      );

      let completedSteps = 1;
      const totalSteps = 1 + (totalSections * 3); // curriculum + (script + audio + video) per section

      // ========================================
      // STEP 2: Script Agent - Generate scripts for all scenes
      // ========================================
      this.updateProgress({
        stage: 'scripts',
        currentStep: 'Writing educational scripts...',
        progress: completedSteps,
        totalSteps,
      });

      for (const chapter of structure.chapters) {
        for (const section of chapter.sections) {
          // Scene-based script generation
          if (section.scenes && section.scenes.length > 0) {
            let previousScript = '';
            for (const scene of section.scenes) {
              const sceneScript = await this.scriptAgent.generateSceneScript({
                courseTitle: structure.title,
                chapterTitle: chapter.title,
                sectionTitle: section.title,
                scene,
                previousSceneScript: previousScript,
              });
              scene.script = sceneScript;
              previousScript = sceneScript;
            }
            // Combine for legacy compatibility
            section.script = section.scenes.map(s => s.script).join('\n\n');
          } else {
            // Legacy: Single script for entire section
            const script = await this.scriptAgent.generateSectionScript({
              courseTitle: structure.title,
              chapterTitle: chapter.title,
              section,
            });
            section.script = script;
          }

          completedSteps++;
          this.updateProgress({ progress: completedSteps });
        }
      }

      // ========================================
      // STEP 3: Audio Agent - Generate audio for all scenes
      // ========================================
      this.updateProgress({
        stage: 'audio',
        currentStep: 'Generating voice narration...',
        progress: completedSteps,
      });

      for (const chapter of structure.chapters) {
        for (const section of chapter.sections) {
          // Scene-based audio generation
          if (section.scenes && section.scenes.length > 0) {
            for (const scene of section.scenes) {
              if (!scene.script) continue;

              try {
                scene.audio = await this.audioAgent.generateAudio(scene.script, {
                  sceneId: scene.id,
                  sectionTitle: `${section.title} - ${scene.title}`,
                  script: scene.script,
                });
                
                // CRITICAL: Update scene duration to match actual audio duration
                if (scene.audio?.durationInFrames && scene.audio.durationInFrames > 0) {
                  console.log(`[Orchestrator] Scene "${scene.title}" duration: ${scene.duration} -> ${scene.audio.durationInFrames} frames`);
                  scene.duration = scene.audio.durationInFrames;
                }
              } catch (error) {
                console.error(`Audio generation failed for scene ${scene.title}:`, error);
              }
            }
          } else {
            // Legacy: Single audio for entire section
            if (section.script) {
              try {
                section.audio = await this.audioAgent.generateAudio(section.script, {
                  sceneId: section.id,
                  sectionTitle: section.title,
                  script: section.script,
                });
              } catch (error) {
                console.error(`Audio generation failed for ${section.title}:`, error);
              }
            }
          }

          completedSteps++;
          this.updateProgress({ progress: completedSteps });
        }
      }

      // ========================================
      // STEP 4: Video Agent + Composition Agent - Generate video components
      // ========================================
      this.updateProgress({
        stage: 'videos',
        currentStep: 'Generating video content...',
        progress: completedSteps,
      });

      for (const chapter of structure.chapters) {
        for (const section of chapter.sections) {
          // Scene-based video generation with validation/correction
          if (section.scenes && section.scenes.length > 0) {
            const sceneComponents = new Map<string, string>();

            // Generate component for each scene with validation
            for (const scene of section.scenes) {
              if (!scene.script) continue;

              try {
                const validatedComponent = await this.generateValidatedComponent(
                  scene,
                  section.title,
                  scene.audio?.audioUrl
                );

                sceneComponents.set(scene.id, validatedComponent.componentName);
                scene.components = {
                  [`${validatedComponent.componentName}.tsx`]: validatedComponent.componentCode,
                };
              } catch (error) {
                console.error(`Video generation failed for scene ${scene.title}:`, error);
              }
            }

            // Compose all scenes into final video
            section.videoCode = await this.compositionAgent.composeScenes(
              section.scenes,
              sceneComponents
            );

            // Validate and correct the final composition
            const compositionValidation = await this.evaluatorAgent.validateComposition(section.videoCode.files);
            if (!compositionValidation.valid) {
              console.warn(`Composition validation errors for ${section.title}:`, compositionValidation.errors);
              
              const correctionResult = await this.correctorAgent.correctComposition(
                section.videoCode.files,
                compositionValidation
              );
              
              if (correctionResult.success) {
                section.videoCode.files = correctionResult.files;
                console.log(`[Orchestrator] Applied ${correctionResult.fixesApplied.length} fixes to ${section.title} composition`);
              }
            }
          } else {
            // Legacy: Generate single video component
            // (Keep old video-generator logic for backward compatibility)
            console.warn('Legacy single-video generation not yet migrated to agents');
          }

          completedSteps++;
          this.updateProgress({ progress: completedSteps });
        }
      }

      // ========================================
      // Complete
      // ========================================
      this.updateProgress({
        stage: 'complete',
        currentStep: 'Course generation complete!',
        progress: totalSteps,
      });

      return {
        structure,
        progress: this.progress,
      };
    } catch (error) {
      console.error('Course generation error:', error);
      return {
        structure: {} as CourseStructure,
        progress: this.progress,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async generateSingleSection(
    courseTitle: string,
    chapterTitle: string,
    sectionId: string,
    structure: CourseStructure,
    onProgress?: (stage: string, percent: number, detail: string) => void
  ): Promise<CourseStructure> {
    const reportProgress = (stage: string, percent: number, detail: string) => {
      console.log(`[MultiAgentOrchestrator] ${stage} (${percent}%): ${detail}`);
      if (onProgress) {
        onProgress(stage, percent, detail);
      }
    };

    // Find the section
    for (const chapter of structure.chapters) {
      const section = chapter.sections.find((s) => s.id === sectionId);
      
      if (section) {
        // Create default scenes if none exist
        if (!section.scenes || section.scenes.length === 0) {
          reportProgress('Creating Scenes', 5, 'Setting up default scenes...');
          section.scenes = [
            {
              id: `${sectionId}-scene-1`,
              title: 'Introduction',
              type: 'introduction' as const,
              script: '',
              duration: 300,
              visualElements: { background: 'gradient', mainContent: [], annotations: [] },
              components: {},
              order: 0,
            },
            {
              id: `${sectionId}-scene-2`,
              title: 'Main Content',
              type: 'concept' as const,
              script: '',
              duration: 600,
              visualElements: { background: 'gradient', mainContent: [], annotations: [] },
              components: {},
              order: 1,
            },
            {
              id: `${sectionId}-scene-3`,
              title: 'Summary',
              type: 'summary' as const,
              script: '',
              duration: 300,
              visualElements: { background: 'gradient', mainContent: [], annotations: [] },
              components: {},
              order: 2,
            },
          ];
        }

        const totalScenes = section.scenes.length;
        reportProgress('Generating Scripts', 10, `Writing scripts for ${totalScenes} scenes...`);

        // Generate scripts
        let previousScript = '';
        for (let i = 0; i < section.scenes.length; i++) {
          const scene = section.scenes[i];
          const scriptPercent = 10 + Math.round((i / totalScenes) * 25);
          reportProgress('Generating Scripts', scriptPercent, `Writing script for "${scene.title}" (${i + 1}/${totalScenes})...`);
          
          scene.script = await this.scriptAgent.generateSceneScript({
            courseTitle,
            chapterTitle: chapter.title,
            sectionTitle: section.title,
            scene,
            previousSceneScript: previousScript,
          });
          previousScript = scene.script;
        }

        reportProgress('Generating Audio', 35, 'Converting scripts to speech...');

        // Generate audio
        for (let i = 0; i < section.scenes.length; i++) {
          const scene = section.scenes[i];
          if (scene.script) {
            const audioPercent = 35 + Math.round((i / totalScenes) * 25);
            reportProgress('Generating Audio', audioPercent, `Creating audio for "${scene.title}" (${i + 1}/${totalScenes})...`);
            
            scene.audio = await this.audioAgent.generateAudio(scene.script, {
              sceneId: scene.id,
              sectionTitle: `${section.title} - ${scene.title}`,
              script: scene.script,
            });
            
            // CRITICAL: Update scene duration to match actual audio duration
            // This ensures video and audio end at exactly the same time
            if (scene.audio?.durationInFrames && scene.audio.durationInFrames > 0) {
              console.log(`[Orchestrator] Updating scene "${scene.title}" duration: ${scene.duration} -> ${scene.audio.durationInFrames} frames`);
              scene.duration = scene.audio.durationInFrames;
            }
          }
        }

        reportProgress('Generating Visuals', 60, 'Creating video components...');

        // Generate video components with validation/correction loop
        const sceneComponents = new Map<string, string>();
        for (let i = 0; i < section.scenes.length; i++) {
          const scene = section.scenes[i];
          if (scene.script) {
            const visualPercent = 60 + Math.round((i / totalScenes) * 20);
            reportProgress('Generating Visuals', visualPercent, `Creating visuals for "${scene.title}" (${i + 1}/${totalScenes})...`);
            
            // Generate with validation/correction loop
            const validatedComponent = await this.generateValidatedComponent(
              scene,
              section.title,
              scene.audio?.audioUrl,
              (attempt, status) => {
                reportProgress('Generating Visuals', visualPercent, 
                  `${scene.title}: ${status} (attempt ${attempt}/${MAX_VIDEO_GENERATION_ATTEMPTS})`
                );
              }
            );
            
            sceneComponents.set(scene.id, validatedComponent.componentName);
            scene.components = {
              [`${validatedComponent.componentName}.tsx`]: validatedComponent.componentCode,
            };
          }
        }

        reportProgress('Composing Video', 82, 'Assembling final video...');

        // Compose final video
        section.videoCode = await this.compositionAgent.composeScenes(
          section.scenes,
          sceneComponents
        );

        // Validate and correct the final composition
        reportProgress('Validating', 88, 'Validating final composition...');
        const compositionValidation = await this.evaluatorAgent.validateComposition(section.videoCode.files);
        
        if (!compositionValidation.valid) {
          reportProgress('Correcting', 90, `Fixing ${compositionValidation.errors.length} composition issues...`);
          const correctionResult = await this.correctorAgent.correctComposition(
            section.videoCode.files,
            compositionValidation
          );
          
          if (correctionResult.success) {
            section.videoCode.files = correctionResult.files;
            console.log(`[Orchestrator] Applied ${correctionResult.fixesApplied.length} fixes to composition`);
          } else {
            console.warn('[Orchestrator] Some composition issues could not be fixed automatically');
          }
        }
        
        // Copy first scene's audio to section level for easy access
        const firstSceneWithAudio = section.scenes.find(s => s.audio?.audioDataUri);
        if (firstSceneWithAudio?.audio) {
          section.audio = firstSceneWithAudio.audio;
          reportProgress('Finalizing', 95, 'Setting up audio...');
        }

        reportProgress('Complete', 100, 'Video ready!');
        break;
      }
    }

    return structure;
  }
}
