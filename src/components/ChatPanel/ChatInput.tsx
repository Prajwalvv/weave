// ============================================
// RYLVO - Chat Input Component
// ============================================

'use client';

import { useState, useCallback, KeyboardEvent } from 'react';
import { CourseDetailLevel } from '@/lib/course-builder/types';
import { DetailLevelSelector } from './DetailLevelSelector';

interface ChatInputProps {
  onSend: (message: string, detailLevel: CourseDetailLevel) => void;
  disabled?: boolean;
  placeholder?: string;
}

const SendIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
  </svg>
);

export const ChatInput: React.FC<ChatInputProps> = ({
  onSend,
  disabled = false,
  placeholder = 'What do you want to learn today?',
}) => {
  const [input, setInput] = useState('');
  const [detailLevel, setDetailLevel] = useState<CourseDetailLevel>('standard');

  const handleSend = useCallback(() => {
    if (input.trim() && !disabled) {
      onSend(input.trim(), detailLevel);
      setInput('');
    }
  }, [input, onSend, disabled, detailLevel]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-graphite-700/50 p-4 md:p-5 bg-gradient-to-t from-graphite-800/20 to-transparent space-y-4">
      {/* Detail Level Selector */}
      <DetailLevelSelector value={detailLevel} onChange={setDetailLevel} />
      
      {/* Input Field */}
      <div className="flex items-end gap-3 bg-graphite-800/80 border border-graphite-700/50 rounded-2xl p-2.5 shadow-lg">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={1}
          className="flex-1 bg-transparent text-paper-white placeholder-cloud-zinc/40 
                     resize-none outline-none px-3 py-2.5 text-sm max-h-32
                     disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ minHeight: '44px' }}
        />
        <button
          onClick={handleSend}
          disabled={disabled || !input.trim()}
          className="w-11 h-11 rounded-full bg-safety-orange hover:bg-safety-orange/90 
                     flex items-center justify-center transition-all text-graphite-900
                     disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-safety-orange
                     shrink-0 shadow-md hover:shadow-lg hover:scale-105 active:scale-95"
        >
          <SendIcon />
        </button>
      </div>
      <p className="text-xs text-cloud-zinc/40 mt-3 text-center">
        Press Enter to send • Shift+Enter for new line
      </p>
    </div>
  );
};

export default ChatInput;
