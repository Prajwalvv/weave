// ============================================
// RYLVO - Chat Panel Component with Firestore
// ============================================

'use client';

import { useRef, useEffect, useCallback } from 'react';
import { useChatStore } from '@/lib/store/chatStore';
import { useVideoStore } from '@/lib/store/videoStore';
import { useCourseStore } from '@/lib/store/courseStore';
import { useAuth } from '@/contexts/AuthContext';
import { useCourse } from '@/hooks';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';

const RylvoLogo = () => (
  <div className="flex items-center gap-2">
    <div className="w-8 h-8 rounded-lg bg-safety-orange flex items-center justify-center">
      <span className="text-graphite-900 font-bold text-sm">R</span>
    </div>
    <span className="text-paper-white font-semibold text-lg">RYLVO</span>
  </div>
);

export const ChatPanelWithFirestore: React.FC = () => {
  const { user } = useAuth();
  const { messages, isLoading, addMessage, setIsLoading, clearMessages } = useChatStore();
  const { isGenerating, setIsGenerating, setVideoConfig, setError, setCourseChapters } = useVideoStore();
  const { currentCourseId } = useCourseStore();
  const { course, addChatMessage: saveMessageToFirestore } = useCourse(currentCourseId);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (course?.chatHistory) {
      clearMessages();
      course.chatHistory.forEach(msg => {
        addMessage({ role: msg.role as 'user' | 'assistant', content: msg.content });
      });
    }
  }, [course?.id]);

  const handleSend = useCallback(async (content: string, detailLevel: 'quick' | 'standard' | 'comprehensive' | 'deep-dive' = 'standard') => {
    if (!user || !currentCourseId) {
      setError('Please sign in and select a course first');
      return;
    }

    addMessage({ role: 'user', content });
    
    await saveMessageToFirestore({
      role: 'user',
      content,
    });

    setIsLoading(true);
    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          topic: content,
          level: 'beginner',
          detailLevel: detailLevel,
          goals: [],
          courseId: currentCourseId,
          userId: user.uid,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Course generation failed');
      }

      const generatedCourse = data.course;

      setCourseChapters(generatedCourse.chapters);

      const firstSection = generatedCourse.chapters[0]?.sections[0];
      if (firstSection?.videoCode) {
        setVideoConfig(
          firstSection.videoCode.duration,
          firstSection.videoCode.fps,
          firstSection.videoCode.files,
          firstSection.videoCode.dependencies,
          generatedCourse.title
        );
      }

      const assistantMessage = `✨ "${generatedCourse.title}" is ready! Your personalized course with ${generatedCourse.chapters.length} chapters has been generated. Click any section below to generate and watch its video.`;
      
      addMessage({
        role: 'assistant',
        content: assistantMessage,
      });

      await saveMessageToFirestore({
        role: 'assistant',
        content: assistantMessage,
      });

    } catch (error) {
      console.error('Generation error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Something went wrong';
      
      setError(errorMessage);
      const assistantErrorMessage = `❌ Sorry, I couldn't generate that. ${errorMessage}. Please try again.`;
      
      addMessage({
        role: 'assistant',
        content: assistantErrorMessage,
      });

      await saveMessageToFirestore({
        role: 'assistant',
        content: assistantErrorMessage,
      });
    } finally {
      setIsLoading(false);
      setIsGenerating(false);
    }
  }, [user, currentCourseId, addMessage, saveMessageToFirestore, setIsLoading, setIsGenerating, setVideoConfig, setError, setCourseChapters]);

  return (
    <div className="flex flex-col h-full bg-graphite-900">
      <div className="p-4 md:p-5 border-b border-graphite-700/50 bg-gradient-to-b from-graphite-800/30 to-transparent">
        <RylvoLogo />
        <p className="text-cloud-zinc/70 text-xs md:text-sm mt-2">
          Personalized AI Course Generator
        </p>
        {!user && (
          <p className="text-safety-orange text-xs mt-2">
            Please sign in to save your courses
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-safety-orange/20 to-safety-orange/5 flex items-center justify-center mb-4 border border-safety-orange/30">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-safety-orange">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <h3 className="text-paper-white font-semibold text-base md:text-lg mb-2">
              Start Your Learning Journey
            </h3>
            <p className="text-cloud-zinc/70 text-sm md:text-base max-w-sm">
              Tell me what you want to learn, and I'll create a personalized video course just for you.
            </p>
          </div>
        ) : (
          <>
            {messages.map((message, index) => (
              <ChatMessage key={index} message={message} />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <div className="border-t border-graphite-700/50 bg-gradient-to-t from-graphite-800/30 to-transparent">
        <ChatInput onSend={handleSend} disabled={isLoading || isGenerating} />
      </div>
    </div>
  );
};
