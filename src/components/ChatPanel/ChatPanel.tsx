// ============================================
// RYLVO - Chat Panel Component
// ============================================

'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { useChatStore } from '@/lib/store/chatStore';
import { useVideoStore } from '@/lib/store/videoStore';
import { useCourseStore } from '@/lib/store/courseStore';
import { useCourses, useCourse } from '@/hooks';
import { useAuth } from '@/contexts/AuthContext';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { NewCourseModal } from '@/components/CourseLibrary/NewCourseModal';
import { DeleteCourseModal } from '@/components/CourseLibrary/DeleteCourseModal';
import { Course, ChatMessage as ChatMessageType } from '@/types/course';
import { updateCourse } from '@/lib/firebase/courseService';

const getProgressPercentage = (course: Course): number => {
  if (!course.chapters || course.chapters.length === 0) return 0;
  const totalSections = course.chapters.reduce((sum, ch) => sum + ch.sections.length, 0);
  const completedSections = course.chapters.reduce(
    (sum, ch) => sum + ch.sections.filter(s => s.videoCode).length,
    0
  );
  return totalSections > 0 ? Math.round((completedSections / totalSections) * 100) : 0;
};

export const ChatPanel: React.FC = () => {
  const { user } = useAuth();
  const { messages, isLoading, addMessage, setIsLoading } = useChatStore();
  const { isGenerating, setIsGenerating, setVideoConfig, setError, setCourseChapters } = useVideoStore();
  const { currentCourseId, setCurrentCourse } = useCourseStore();
  const { courses } = useCourses();
  const { course: selectedCourse, loading: courseLoading } = useCourse(currentCourseId);
  const { clearMessages } = useChatStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const [showCourses, setShowCourses] = useState(false);
  const [showNewCourseModal, setShowNewCourseModal] = useState(false);
  const [deleteModalCourse, setDeleteModalCourse] = useState<{ id: string; title: string } | null>(null);
  
  // Track which course we've already loaded to prevent re-running
  const loadedCourseIdRef = useRef<string | null>(null);

  // Load chat history and course chapters when a course is selected
  useEffect(() => {
    console.log('[ChatPanel] Effect triggered:', {
      courseLoading,
      selectedCourseId: selectedCourse?.id,
      loadedCourseIdRef: loadedCourseIdRef.current,
      hasChapters: selectedCourse?.chapters?.length,
    });
    
    // Wait for course to finish loading
    if (courseLoading) {
      console.log('[ChatPanel] Still loading, skipping...');
      return;
    }
    
    if (!selectedCourse) {
      console.log('[ChatPanel] No selected course, skipping...');
      // Don't reset the ref here - only reset when switching to a different course
      // This prevents re-loading when selectedCourse briefly becomes null during re-renders
      return;
    }
    
    // Skip if we've already loaded this course
    if (loadedCourseIdRef.current === selectedCourse.id) {
      console.log('[ChatPanel] Already loaded this course, skipping...');
      return;
    }
    
    console.log('[ChatPanel] Loading course:', selectedCourse.id);
    // Mark this course as loaded
    loadedCourseIdRef.current = selectedCourse.id;

    // Clear existing messages (but don't reset generating state - that's controlled by video generation)
    clearMessages();
    setError(null);
    
    // Load chat history
    if (selectedCourse.chatHistory && selectedCourse.chatHistory.length > 0) {
      selectedCourse.chatHistory.forEach(msg => {
        addMessage({ role: msg.role as 'user' | 'assistant', content: msg.content });
      });
    }
    
    // Load course chapters into video store
    // The loadedCourseIdRef guard above ensures this only runs once per course switch
    if (selectedCourse.chapters && selectedCourse.chapters.length > 0) {
      console.log('[ChatPanel] Loading chapters:', selectedCourse.chapters.length);
      console.log('[ChatPanel] First section videoCode:', selectedCourse.chapters[0]?.sections[0]?.videoCode ? 'EXISTS' : 'MISSING');
      
      setCourseChapters(selectedCourse.chapters as any);
      
      // Set the first chapter and section as current
      const firstChapter = selectedCourse.chapters[0];
      const firstSection = firstChapter?.sections[0];
      
      if (firstChapter && firstSection) {
        // Set current section in the store
        useVideoStore.getState().setCurrentSection(firstChapter.id, firstSection.id);
        
        // Load the first section's video if available
        if (firstSection.videoCode) {
          console.log('[ChatPanel] Loading existing video from Firestore');
          setVideoConfig(
            firstSection.videoCode.duration,
            firstSection.videoCode.fps,
            firstSection.videoCode.files,
            firstSection.videoCode.dependencies,
            selectedCourse.title
          );
        } else {
          console.log('[ChatPanel] No videoCode found for first section');
        }
      }
    } else {
      // Clear video state if no chapters
      setCourseChapters([]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourse?.id, courseLoading]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Handle sending a message
  const handleSend = useCallback(async (content: string, detailLevel: 'quick' | 'standard' | 'comprehensive' | 'deep-dive' = 'standard') => {
    // Check if user is logged in and has a course selected
    if (!user || !currentCourseId) {
      addMessage({
        role: 'assistant',
        content: '❌ Please sign in and select a course first to generate content.',
      });
      return;
    }

    // Add user message
    addMessage({ role: 'user', content });
    setIsLoading(true);
    setIsGenerating(true);
    setError(null);

    try {
      // Call the new course generation API
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          topic: content,
          level: 'beginner',
          detailLevel: detailLevel,
          goals: []
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Course generation failed');
      }

      const course = data.course;

      // Store the complete course structure in local state
      setCourseChapters(course.chapters);

      // Save the generated course content to Firestore
      const chatHistory: ChatMessageType[] = [
        {
          id: `msg_${Date.now()}_user`,
          role: 'user',
          content: content,
          timestamp: new Date(),
        },
        {
          id: `msg_${Date.now()}_assistant`,
          role: 'assistant',
          content: `✨ "${course.title}" is ready! Your personalized course with ${course.chapters.length} chapters has been generated.`,
          timestamp: new Date(),
        },
      ];

      await updateCourse(user.uid, currentCourseId, {
        title: course.title,
        description: course.description || `Learn about ${course.title}`,
        chapters: course.chapters,
        chatHistory: chatHistory,
        status: 'completed',
      });

      // Set the first section's video if available
      const firstSection = course.chapters[0]?.sections[0];
      if (firstSection?.videoCode) {
        setVideoConfig(
          firstSection.videoCode.duration,
          firstSection.videoCode.fps,
          firstSection.videoCode.files,
          firstSection.videoCode.dependencies,
          course.title
        );
      }

      // Add success message
      addMessage({
        role: 'assistant',
        content: `✨ "${course.title}" is ready! Your personalized course with ${course.chapters.length} chapters has been generated. Click any section below to generate and watch its video.`,
      });
    } catch (error) {
      console.error('Generation error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Something went wrong';
      
      setError(errorMessage);
      addMessage({
        role: 'assistant',
        content: `❌ Sorry, What do you want to learn today? ${errorMessage}. Please try again.`,
      });
    } finally {
      setIsLoading(false);
      setIsGenerating(false);
    }
  }, [user, currentCourseId, addMessage, setIsLoading, setIsGenerating, setVideoConfig, setError, setCourseChapters]);

  const currentCourse = courses.find(c => c.id === currentCourseId);

  return (
    <div className="flex flex-col h-full bg-graphite-900 relative overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-graphite-700/50 shrink-0">
        {/* Logo Row */}
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-safety-orange flex items-center justify-center">
            <span className="text-graphite-900 font-bold text-sm">R</span>
          </div>
          <div className="flex flex-col items-start">
            <span className="text-paper-white font-semibold text-lg">RYLVO</span>
            <p className="text-cloud-zinc/60 text-xs">Personalized AI Course Generator</p>
          </div>
        </div>
        
        {/* My Courses Button - Full Width */}
        <button
          onClick={() => setShowCourses(!showCourses)}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
            showCourses 
              ? 'bg-safety-orange text-graphite-900' 
              : 'bg-graphite-800 text-cloud-zinc hover:bg-graphite-700'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            <span className="truncate">
              {currentCourse ? currentCourse.title : 'My Courses'}
            </span>
            {!currentCourse && courses.length > 0 && (
              <span className={`px-1.5 py-0.5 rounded text-xs shrink-0 ${showCourses ? 'bg-graphite-900/20' : 'bg-safety-orange/20 text-safety-orange'}`}>
                {courses.length}
              </span>
            )}
          </div>
          <svg 
            width="16" 
            height="16" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="currentColor" 
            strokeWidth="2"
            className={`shrink-0 ml-2 transition-transform duration-200 ${showCourses ? 'rotate-180' : ''}`}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
      </div>

      {/* Courses Panel - Slides in from right */}
      <div 
        className={`absolute inset-0 top-[120px] bg-graphite-900 z-10 transition-transform duration-300 ease-in-out ${
          showCourses ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Courses Header */}
        <div className="p-4 border-b border-graphite-700/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCourses(false)}
              className="w-8 h-8 rounded-lg bg-graphite-800 hover:bg-graphite-700 flex items-center justify-center transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-cloud-zinc">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <div>
              <h2 className="text-paper-white font-semibold">My Courses</h2>
              <p className="text-cloud-zinc/60 text-xs">{courses.length} course{courses.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          
          <button
            onClick={() => {
              if (user) {
                setShowNewCourseModal(true);
              }
            }}
            className="w-8 h-8 rounded-lg bg-safety-orange hover:bg-safety-orange/80 flex items-center justify-center transition-colors"
            title="New Course"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>

        {/* Courses List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {courses.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-full bg-graphite-800 flex items-center justify-center mx-auto mb-4">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-cloud-zinc/50">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
              </div>
              <p className="text-cloud-zinc/70 text-sm mb-2">No courses yet</p>
              <p className="text-cloud-zinc/50 text-xs mb-4">Start by creating your first course</p>
              <button
                onClick={() => setShowNewCourseModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-safety-orange text-graphite-900 rounded-lg font-medium hover:bg-safety-orange/90 transition-all"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Create New Course
              </button>
            </div>
          ) : (
            courses.map((course) => {
              const isActive = course.id === currentCourseId;
              const progress = getProgressPercentage(course);
              const chapterCount = course.chapters?.length || 0;
                
              return (
                <div
                  key={course.id}
                  className={`relative group w-full text-left p-4 rounded-xl transition-all cursor-pointer ${
                    isActive
                      ? 'bg-safety-orange/20 border-2 border-safety-orange'
                      : 'bg-graphite-800/50 border-2 border-transparent hover:border-graphite-600 hover:bg-graphite-800'
                  }`}
                  onClick={() => {
                    setCurrentCourse(course.id);
                    setShowCourses(false);
                  }}
                >
                  {/* Delete Button - Shows on hover */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteModalCourse({ id: course.id, title: course.title });
                    }}
                    className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
                    title="Delete course"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-red-400">
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                  </button>

                  <h3 className={`font-medium text-base mb-2 line-clamp-2 pr-8 ${isActive ? 'text-safety-orange' : 'text-paper-white'}`}>
                    {course.title}
                  </h3>
                  <p className="text-cloud-zinc/60 text-xs mb-3 line-clamp-2">
                    {course.description || 'No description'}
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-cloud-zinc/50">
                      {chapterCount} {chapterCount === 1 ? 'chapter' : 'chapters'}
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-graphite-700 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-safety-orange rounded-full transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="text-cloud-zinc/50">{progress}%</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-3 md:p-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            {/* Animated Icon */}
            <div className="relative mb-6">
              <div className="w-20 h-20 md:w-24 md:h-24 rounded-3xl bg-gradient-to-br from-safety-orange/20 to-safety-orange/5 flex items-center justify-center backdrop-blur-sm border border-safety-orange/20">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-safety-orange">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
              </div>
              <div className="absolute -top-1 -right-1 w-6 h-6 bg-safety-orange rounded-full flex items-center justify-center">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-graphite-900">
                  <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                </svg>
              </div>
            </div>
            
            {/* Heading */}
            <h3 className="text-paper-white font-semibold mb-2 text-lg md:text-xl">Start Your Learning Journey</h3>
            <p className="text-cloud-zinc text-sm md:text-base max-w-[280px] mb-6">
              Tell me what you want to learn, and I&apos;ll create a personalized video course just for you.
            </p>
            
            {/* Feature Pills */}
            <div className="flex flex-wrap gap-2 justify-center max-w-[300px]">
              <div className="px-3 py-1.5 bg-graphite-800/50 border border-graphite-700 rounded-full text-xs text-cloud-zinc flex items-center gap-1.5">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-safety-orange">
                  <circle cx="12" cy="12" r="10" />
                </svg>
                AI-Powered
              </div>
              <div className="px-3 py-1.5 bg-graphite-800/50 border border-graphite-700 rounded-full text-xs text-cloud-zinc flex items-center gap-1.5">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-safety-orange">
                  <circle cx="12" cy="12" r="10" />
                </svg>
                Personalized
              </div>
              <div className="px-3 py-1.5 bg-graphite-800/50 border border-graphite-700 rounded-full text-xs text-cloud-zinc flex items-center gap-1.5">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-safety-orange">
                  <circle cx="12" cy="12" r="10" />
                </svg>
                Video-Based
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            
            {/* Loading indicator */}
            {(isLoading || isGenerating) && (
              <div className="flex justify-start mb-4">
                <div className="bg-graphite-700 rounded-2xl rounded-bl-sm px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 rounded-full bg-safety-orange animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-2 h-2 rounded-full bg-safety-orange animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-2 h-2 rounded-full bg-safety-orange animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                    <span className="text-sm text-cloud-zinc">Generating...</span>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input */}
      <ChatInput 
        onSend={handleSend} 
        disabled={isLoading || isGenerating}
      />

      {/* New Course Modal */}
      <NewCourseModal
        isOpen={showNewCourseModal}
        onClose={() => setShowNewCourseModal(false)}
        onCourseCreated={(courseId) => {
          setCurrentCourse(courseId);
          setShowCourses(false);
        }}
      />

      {/* Delete Course Modal */}
      <DeleteCourseModal
        isOpen={!!deleteModalCourse}
        onClose={() => setDeleteModalCourse(null)}
        courseId={deleteModalCourse?.id || ''}
        courseTitle={deleteModalCourse?.title || ''}
        onDeleted={() => {
          // Reset the loaded course ref if we deleted the current course
          if (deleteModalCourse?.id === currentCourseId) {
            loadedCourseIdRef.current = null;
          }
        }}
      />
    </div>
  );
};

export default ChatPanel;
