// ============================================
// RYLVO - Main Application Page
// ============================================

'use client';

import dynamic from 'next/dynamic';
import { ChatPanel } from '@/components/ChatPanel';
import { CourseOutline } from '@/components/CourseOutline';
import { ThemeToggle } from '@/components/ThemeToggle';
import { AuthModal, UserMenu } from '@/components/Auth';
import { useAuth } from '@/contexts/AuthContext';
import { useVideoStore } from '@/lib/store/videoStore';
import { useCourseStore } from '@/lib/store/courseStore';
import { useCourses } from '@/hooks';
import { updateCourseChapters } from '@/lib/firebase/courseService';
import { useState, useRef, useCallback, useEffect } from 'react';

import { ASPECT_RATIO_PRESETS, AspectRatioPreset } from '@/lib/store/videoStore';

// Dynamic import for SandpackVideoPlayer (executes AI code in virtual FS)
const SandpackVideoPlayer = dynamic(
  () => import('@/components/SandpackVideoPlayer').then((mod) => mod.SandpackVideoPlayer),
  { 
    ssr: false,
    loading: () => <VideoLoadingState />,
  }
);

// Loading state component
function VideoLoadingState() {
  return (
    <div className="h-full flex items-center justify-center bg-gradient-to-br from-graphite-900 via-graphite-900 to-graphite-800 border border-graphite-700/50">
      <div className="text-center">
        <div className="relative mb-6">
          <div className="w-16 h-16 border-4 border-safety-orange/30 rounded-full" />
          <div className="absolute inset-0 w-16 h-16 border-4 border-safety-orange border-t-transparent rounded-full animate-spin" />
        </div>
        <p className="text-paper-white font-medium text-base mb-2">Initializing AI Studio</p>
        <p className="text-cloud-zinc/60 text-sm">Setting up your learning environment...</p>
      </div>
    </div>
  );
}

// Aspect ratio preview placeholder
function AspectRatioPreview({ aspectRatio }: { aspectRatio: AspectRatioPreset }) {
  const preset = ASPECT_RATIO_PRESETS[aspectRatio];
  const aspectValue = preset.width / preset.height;
  
  return (
    <div className="h-full flex items-start justify-center bg-gradient-to-br from-graphite-900 via-graphite-900 to-graphite-800 border border-graphite-700/50 pt-16 md:pt-20 pb-16 md:pb-20">
      <div className="text-center max-w-md px-6">
        {/* Main Icon */}
        <div className="flex items-center justify-center mb-6">
          <div className="relative">
            <div className="w-24 h-24 md:w-28 md:h-28 rounded-2xl bg-gradient-to-br from-safety-orange/20 to-safety-orange/5 flex items-center justify-center border border-safety-orange/30 backdrop-blur-sm">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-safety-orange">
                <rect x="2" y="2" width="20" height="20" rx="2" />
                <path d="M10 8l6 4-6 4V8z" fill="currentColor" />
              </svg>
            </div>
            <div className="absolute -bottom-2 -right-2 px-2.5 py-1 bg-safety-orange rounded-full">
              <span className="text-graphite-900 text-xs font-bold">{aspectRatio}</span>
            </div>
          </div>
        </div>
        
        {/* Info Text */}
        <h3 className="text-paper-white font-semibold text-base md:text-lg mb-2">Ready to Create Your Course</h3>
        <p className="text-cloud-zinc/80 text-sm md:text-base mb-4">
          Your videos will be generated in {preset.name} format
        </p>
        
        {/* Feature Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-graphite-800/50 border border-graphite-700 rounded-full">
          <div className="w-2 h-2 bg-neon-sprout rounded-full animate-pulse" />
          <span className="text-cloud-zinc text-xs">AI Studio Ready</span>
        </div>
      </div>
    </div>
  );
}

// Error state component
function ErrorState({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="h-full flex items-center justify-center bg-gradient-to-br from-graphite-900 via-graphite-900 to-graphite-800 border border-red-500/30">
      <div className="text-center max-w-sm px-6">
        <div className="w-20 h-20 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto mb-4">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-red-500">
            <circle cx="12" cy="12" r="10" strokeWidth="2" />
            <line x1="12" y1="8" x2="12" y2="12" strokeWidth="2" />
            <circle cx="12" cy="16" r="1" fill="currentColor" />
          </svg>
        </div>
        <h3 className="text-paper-white font-semibold text-lg mb-2">Something Went Wrong</h3>
        <p className="text-cloud-zinc/80 text-sm mb-6">{error}</p>
        {onRetry && (
          <button 
            onClick={onRetry}
            className="px-6 py-2.5 bg-safety-orange text-graphite-900 rounded-xl text-sm font-medium hover:bg-safety-orange/90 transition-all hover:scale-105"
          >
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const { 
    files, dependencies, duration, fps, aspectRatio, videoTitle, isGenerating, error, reset,
    courseChapters, currentChapterId, currentSectionId, setCurrentSection, 
    setVideoConfig, setCourseChapters, setIsGenerating, setError
  } = useVideoStore();
  const { currentCourseId, setCurrentCourse } = useCourseStore();
  const { courses, loading: coursesLoading } = useCourses();
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [generatingSection, setGeneratingSection] = useState<string | null>(null);
  const [generationProgress, setGenerationProgress] = useState<{
    stage: string;
    percent: number;
    detail: string;
    estimatedTimeRemaining: number;
  } | null>(null);
  
  // Elapsed time tracking for video generation
  const [generationStartTime, setGenerationStartTime] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  
  // Timer effect - counts up every second while generating
  useEffect(() => {
    if (!generationStartTime || !isGenerating) {
      setElapsedSeconds(0);
      return;
    }
    
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - generationStartTime) / 1000);
      setElapsedSeconds(elapsed);
    }, 1000);
    
    return () => clearInterval(interval);
  }, [generationStartTime, isGenerating]);
  
  // Mobile video panel height (resizable)
  const [videoHeight, setVideoHeight] = useState(35); // percentage of viewport
  const isDragging = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const handleDragStart = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    isDragging.current = true;
    e.preventDefault();
  }, []);
  
  const handleDrag = useCallback((e: TouchEvent | MouseEvent) => {
    if (!isDragging.current || !containerRef.current) return;
    
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const containerHeight = containerRef.current.offsetHeight;
    const newHeight = (clientY / containerHeight) * 100;
    
    // Clamp between 20% and 60%
    setVideoHeight(Math.min(60, Math.max(20, newHeight)));
  }, []);
  
  const handleDragEnd = useCallback(() => {
    isDragging.current = false;
  }, []);
  
  // Add event listeners for drag
  useEffect(() => {
    const onMove = (e: TouchEvent | MouseEvent) => handleDrag(e);
    const onEnd = () => handleDragEnd();
    
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('touchend', onEnd);
    
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [handleDrag, handleDragEnd]);

  // Determine what to render
  const renderVideoArea = () => {
    if (isGenerating) {
      // Show different message for section video generation vs course creation
      const isGeneratingSectionVideo = !!generatingSection;
      const progress = generationProgress;
      
      // Format elapsed time (counts up)
      const formatElapsed = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
      };
      
      return (
        <div className="h-full flex items-center justify-center bg-gradient-to-br from-graphite-900 via-graphite-900 to-graphite-800 border border-graphite-700/50">
          <div className="text-center flex flex-col items-center w-full max-w-md px-6">
            {/* Spinner */}
            <div className="relative w-16 h-16 mb-6">
              <div className="w-16 h-16 border-4 border-safety-orange/30 rounded-full" />
              <div className="absolute top-0 left-0 w-16 h-16 border-4 border-safety-orange border-t-transparent rounded-full animate-spin" />
            </div>
            
            {/* Title */}
            <p className="text-paper-white font-medium text-lg mb-2">
              {isGeneratingSectionVideo ? 'Generating Video' : 'Creating Your Course'}
            </p>
            
            {/* Progress bar and details - only show for section video generation */}
            {isGeneratingSectionVideo && progress && (
              <>
                {/* Stage name */}
                <p className="text-safety-orange font-medium text-sm mb-3">
                  {progress.stage}
                </p>
                
                {/* Progress bar */}
                <div className="w-full bg-graphite-700 rounded-full h-2 mb-3">
                  <div 
                    className="bg-safety-orange h-2 rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                
                {/* Progress details */}
                <div className="flex justify-between w-full text-xs text-cloud-zinc/60 mb-2">
                  <span>{progress.percent}% complete</span>
                  <span className="font-mono">{formatElapsed(elapsedSeconds)} elapsed</span>
                </div>
                
                {/* Current action detail */}
                <p className="text-cloud-zinc/80 text-sm">
                  {progress.detail}
                </p>
              </>
            )}
            
            {/* Fallback message when no progress data */}
            {(!isGeneratingSectionVideo || !progress) && (
              <p className="text-cloud-zinc/60 text-sm">
                {isGeneratingSectionVideo 
                  ? 'AI is creating your video content...' 
                  : 'AI is generating your personalized content...'}
              </p>
            )}
          </div>
        </div>
      );
    }

    if (error) {
      return <ErrorState error={error} onRetry={reset} />;
    }

    if (files) {
      // Get current section for audio data
      const currentSection = courseChapters
        ?.find(c => c.id === currentChapterId)
        ?.sections?.find(s => s.id === currentSectionId);
      
      // Build scene audio data array for multi-scene support
      // Each scene's audio plays at its correct frame offset in the composition
      const sceneAudioData: Array<{
        sceneId: string;
        audioUrl: string;
        audioDataUri?: string;
        startFrame: number;
        durationFrames: number;
      }> = [];
      
      let frameOffset = 0;
      const scenes = (currentSection as any)?.scenes || [];
      for (const scene of scenes) {
        if (scene.audio?.audioUrl) {
          sceneAudioData.push({
            sceneId: scene.id,
            audioUrl: scene.audio.audioUrl,
            audioDataUri: scene.audio.audioDataUri,
            startFrame: frameOffset,
            durationFrames: scene.duration || 300,
          });
        }
        frameOffset += scene.duration || 300;
      }
      
      // Fallback to section-level audio if no scene audio found
      let legacyAudioDataUri: string | undefined;
      let legacyAudioUrl: string | undefined;
      
      if (sceneAudioData.length === 0) {
        legacyAudioDataUri = (currentSection as any)?.audio?.audioDataUri;
        legacyAudioUrl = (currentSection as any)?.audio?.audioUrl;
      }
      
      // Debug logging
      console.log('[page.tsx] Current section:', currentSection?.id);
      console.log('[page.tsx] Scenes with audio:', sceneAudioData.length);
      console.log('[page.tsx] Legacy audio fallback:', !!legacyAudioUrl);
      
      // Regenerate handler - clears video and triggers re-generation
      const handleRegenerate = async () => {
        if (!currentSectionId || !currentChapterId) return;
        
        console.log('[page.tsx] Regenerating video for section:', currentSectionId);
        
        const chapter = courseChapters.find(c => c.id === currentChapterId);
        const section = chapter?.sections.find(s => s.id === currentSectionId);
        if (!section || !chapter) return;
        
        // Clear video config and start regeneration
        setVideoConfig(0, 30, {}, {}, videoTitle || 'Video Preview');
        setGeneratingSection(currentSectionId);
        setIsGenerating(true);
        setError(null);
        setGenerationStartTime(Date.now());
        setGenerationProgress({ stage: 'Regenerating', percent: 0, detail: 'Starting fresh generation...', estimatedTimeRemaining: 90 });
        
        try {
          const response = await fetch('/api/generate/section-stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              courseTitle: courseChapters[0]?.title || 'Course',
              chapterTitle: chapter.title,
              sectionId: currentSectionId,
              structure: { chapters: courseChapters },
            }),
          });
          
          if (!response.ok) throw new Error('Failed to start video regeneration');
          
          const reader = response.body?.getReader();
          const decoder = new TextDecoder();
          let data: any = null;
          let streamError: string | null = null;
          
          if (reader) {
            let buffer = '';
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';
              
              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  const jsonStr = line.slice(6).trim();
                  if (!jsonStr) continue;
                  
                  try {
                    const eventData = JSON.parse(jsonStr);
                    if (eventData.type === 'progress') {
                      setGenerationProgress({
                        stage: eventData.stage,
                        percent: eventData.percent,
                        detail: eventData.detail,
                        estimatedTimeRemaining: eventData.estimatedTimeRemaining,
                      });
                    } else if (eventData.type === 'complete') {
                      data = eventData;
                    } else if (eventData.type === 'error') {
                      streamError = eventData.error;
                    }
                  } catch (parseErr) {
                    console.warn('[page.tsx] Parse error:', parseErr);
                  }
                }
              }
            }
          }
          
          if (streamError) throw new Error(streamError);
          if (!data?.success) throw new Error(data?.error || 'Regeneration failed');
          
          // Update with new video
          const updatedChapters = data.structure.chapters;
          setCourseChapters(updatedChapters);
          
          const updatedSection = updatedChapters
            .find((c: any) => c.id === currentChapterId)
            ?.sections.find((s: any) => s.id === currentSectionId);
          
          if (updatedSection?.videoCode) {
            setVideoConfig(
              updatedSection.videoCode.duration,
              updatedSection.videoCode.fps,
              updatedSection.videoCode.files,
              updatedSection.videoCode.dependencies,
              updatedSection.title
            );
          }
        } catch (err) {
          console.error('[page.tsx] Regeneration error:', err);
          setError(err instanceof Error ? err.message : 'Regeneration failed');
        } finally {
          setGeneratingSection(null);
          setIsGenerating(false);
          setGenerationProgress(null);
          setGenerationStartTime(null);
        }
      };
      
      return (
        <SandpackVideoPlayer
          files={files}
          dependencies={dependencies}
          duration={duration}
          fps={fps}
          aspectRatio={aspectRatio}
          sceneAudioData={sceneAudioData}
          audioDataUri={legacyAudioDataUri}
          audioUrl={legacyAudioUrl}
          onError={(err: string) => console.error('Render error:', err)}
          onRegenerate={handleRegenerate}
        />
      );
    }

    // Show aspect ratio preview placeholder
    return <AspectRatioPreview aspectRatio={aspectRatio} />;
  };

  return (
    <div ref={containerRef} className="min-h-screen w-screen bg-graphite-900 flex flex-col md:flex-row">
      {/* Left Panel - Chat (on desktop) / Hidden on mobile until after video */}
      <aside className="hidden md:flex w-[380px] min-w-[320px] max-w-[420px] border-r border-graphite-700 h-screen sticky top-0 overflow-hidden">
        <ChatPanel />
      </aside>

      {/* Top Panel - Video Player (on mobile) / Right Panel (on desktop) */}
      <main 
        className="w-full md:flex-1 flex flex-col min-w-0 p-3 md:p-4"
      >
        {/* Header */}
        <div className="mb-3 md:mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-paper-white text-lg md:text-xl font-semibold truncate mb-1">
              {videoTitle || 'Video Preview'}
            </h1>
            <p className="text-cloud-zinc/70 text-xs md:text-sm flex items-center gap-2">
              {files ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-neon-sprout animate-pulse" />
                  Virtual Studio Active
                </>
              ) : (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-safety-orange" />
                  Ready to generate in {aspectRatio}
                </>
              )}
            </p>
          </div>
          
          {/* Download Settings & Status */}
          <div className="flex items-center gap-2">
            {/* Authentication */}
            {!authLoading && (
              <>
                {user ? (
                  <UserMenu />
                ) : (
                  <button
                    onClick={() => setShowAuthModal(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-safety-orange text-graphite-900 rounded-lg font-medium hover:bg-safety-orange/90 transition-all"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    <span className="hidden sm:inline">Sign In</span>
                  </button>
                )}
              </>
            )}
            
            {/* Theme Toggle */}
            <ThemeToggle />
            
            {/* Status Badge */}
            <div className="flex items-center gap-2 bg-graphite-800/60 border border-graphite-700/50 rounded-full px-3 py-1.5 shadow-sm">
              <span className={`w-2 h-2 rounded-full ${
                isGenerating ? 'bg-safety-orange animate-pulse' : 
                error ? 'bg-red-500' : 
                'bg-neon-sprout'
              }`} />
              <span className="text-cloud-zinc/90 text-xs font-medium">
                {isGenerating ? 'Generating...' : error ? 'Error' : 'Ready'}
              </span>
            </div>
          </div>
        </div>

        {/* Video Player Container */}
        <div className="flex-1 overflow-y-auto flex flex-col">
          <div className="flex flex-col gap-4 flex-1 p-1">
            {/* Video Preview */}
            <div className="w-full aspect-video min-h-[400px] bg-graphite-900 rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10">
              {renderVideoArea()}
            </div>
            
            {/* Course Outline - Show when chapters exist, even during section video generation */}
            {courseChapters.length > 0 && (!isGenerating || generatingSection) && (
              <div className="mb-8">
                <CourseOutline
                  chapters={courseChapters}
                  currentChapterId={currentChapterId || undefined}
                  currentSectionId={currentSectionId || undefined}
                  onSectionSelect={async (chapterId, sectionId) => {
                    setCurrentSection(chapterId, sectionId);
                    
                    const chapter = courseChapters.find(c => c.id === chapterId);
                    const section = chapter?.sections.find(s => s.id === sectionId);
                    
                    if (!section || !chapter) return;
                    
                    // If video already exists, load it
                    if (section.videoCode) {
                      setVideoConfig(
                        section.videoCode.duration,
                        section.videoCode.fps,
                        section.videoCode.files,
                        section.videoCode.dependencies,
                        section.title
                      );
                      return;
                    }
                    
                    // Generate video on-demand with streaming progress
                    console.log('[page.tsx] Starting video generation for section:', sectionId);
                    setGeneratingSection(sectionId);
                    setIsGenerating(true);
                    setError(null);
                    setGenerationStartTime(Date.now()); // Start the elapsed timer
                    setGenerationProgress({ stage: 'Initializing', percent: 0, detail: 'Starting...', estimatedTimeRemaining: 90 });
                    
                    try {
                      console.log('[page.tsx] Calling /api/generate/section-stream...');
                      const response = await fetch('/api/generate/section-stream', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          courseTitle: courseChapters[0]?.title || 'Course',
                          chapterTitle: chapter.title,
                          sectionId,
                          structure: { chapters: courseChapters },
                        }),
                      });
                      
                      if (!response.ok) {
                        throw new Error('Failed to start video generation');
                      }
                      
                      // Read the SSE stream
                      const reader = response.body?.getReader();
                      const decoder = new TextDecoder();
                      let data: any = null;
                      let streamError: string | null = null;
                      
                      if (reader) {
                        let buffer = '';
                        while (true) {
                          const { done, value } = await reader.read();
                          if (done) break;
                          
                          buffer += decoder.decode(value, { stream: true });
                          const lines = buffer.split('\n');
                          buffer = lines.pop() || ''; // Keep incomplete line in buffer
                          
                          for (const line of lines) {
                            if (line.startsWith('data: ')) {
                              const jsonStr = line.slice(6).trim();
                              if (!jsonStr) continue;
                              
                              try {
                                const eventData = JSON.parse(jsonStr);
                                
                                if (eventData.type === 'progress') {
                                  setGenerationProgress({
                                    stage: eventData.stage,
                                    percent: eventData.percent,
                                    detail: eventData.detail,
                                    estimatedTimeRemaining: eventData.estimatedTimeRemaining,
                                  });
                                } else if (eventData.type === 'complete') {
                                  data = eventData;
                                } else if (eventData.type === 'error') {
                                  streamError = eventData.error;
                                }
                              } catch (parseErr) {
                                console.warn('[page.tsx] Failed to parse SSE event:', jsonStr, parseErr);
                              }
                            }
                          }
                        }
                      }
                      
                      console.log('[page.tsx] Stream complete, data:', data, 'error:', streamError);
                      
                      // Check for stream error first
                      if (streamError) {
                        throw new Error(streamError);
                      }
                      
                      if (!data) {
                        throw new Error('No response received from video generation');
                      }
                      
                      if (!data.success) {
                        throw new Error(data.error || data.details || 'Failed to generate video');
                      }
                      
                      // Update courseChapters with the returned structure (includes audio data)
                      const updatedChapters = data.structure.chapters;
                      setCourseChapters(updatedChapters);
                      
                      // Save to Firestore so video persists across page refreshes
                      // Strip audioDataUri to avoid Firestore document size limits (1MB)
                      // The audioUrl points to Firebase Storage (or local /public/audio/ as fallback)
                      if (user && currentCourseId) {
                        try {
                          console.log('[page.tsx] Saving video data to Firestore...');
                          const targetSection = updatedChapters[0]?.sections?.find((s: any) => s.id === sectionId);
                          console.log('[page.tsx] Section videoCode exists:', !!targetSection?.videoCode);
                          console.log('[page.tsx] VideoCode files count:', targetSection?.videoCode?.files ? Object.keys(targetSection.videoCode.files).length : 0);
                          
                          const chaptersForFirestore = updatedChapters.map((ch: any) => ({
                            ...ch,
                            sections: ch.sections.map((sec: any) => ({
                              ...sec,
                              // Keep videoCode for persistence
                              videoCode: sec.videoCode,
                              // Keep audio but strip the large base64 data URI
                              audio: sec.audio ? {
                                audioUrl: sec.audio.audioUrl,
                                duration: sec.audio.duration,
                                durationInFrames: sec.audio.durationInFrames,
                              } : undefined,
                              // Strip audioDataUri from scenes too
                              scenes: sec.scenes?.map((scene: any) => ({
                                ...scene,
                                audio: scene.audio ? {
                                  audioUrl: scene.audio.audioUrl,
                                  duration: scene.audio.duration,
                                  durationInFrames: scene.audio.durationInFrames,
                                } : undefined,
                              })),
                            })),
                          }));
                          
                          // Log what we're saving
                          const savedSection = chaptersForFirestore[0]?.sections?.find((s: any) => s.id === sectionId);
                          console.log('[page.tsx] Saving section with videoCode:', !!savedSection?.videoCode);
                          
                          await updateCourseChapters(user.uid, currentCourseId, chaptersForFirestore);
                          console.log('[page.tsx] Video data saved to Firestore successfully');
                        } catch (saveErr) {
                          console.error('[page.tsx] Failed to save video to Firestore:', saveErr);
                          // Don't throw - video still works locally, just won't persist
                        }
                      }
                      
                      // Update the section with video code
                      const updatedSection = updatedChapters
                        .find((c: any) => c.id === chapterId)?.sections
                        .find((s: any) => s.id === sectionId);
                      
                      if (updatedSection?.videoCode) {
                        setVideoConfig(
                          updatedSection.videoCode.duration,
                          updatedSection.videoCode.fps,
                          updatedSection.videoCode.files,
                          updatedSection.videoCode.dependencies,
                          updatedSection.title
                        );
                      }
                    } catch (err) {
                      console.error('Video generation error:', err);
                      setError(err instanceof Error ? err.message : 'Failed to generate video');
                    } finally {
                      setGeneratingSection(null);
                      setIsGenerating(false);
                      setGenerationProgress(null);
                      setGenerationStartTime(null); // Reset the timer
                    }
                  }}
                />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Resize Handle - Mobile Only */}
      <div 
        className="md:hidden w-full h-6 flex items-center justify-center cursor-ns-resize bg-graphite-700 border-y border-graphite-600 touch-none select-none"
        onMouseDown={handleDragStart}
        onTouchStart={handleDragStart}
      >
        <div className="w-12 h-1 bg-cloud-zinc/40 rounded-full" />
      </div>

      {/* Bottom Panel - Chat (on mobile only) */}
      <aside className="md:hidden w-full flex-1 overflow-hidden">
        <ChatPanel />
      </aside>

      {/* Authentication Modal */}
      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </div>
  );
}
