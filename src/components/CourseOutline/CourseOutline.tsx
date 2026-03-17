// ============================================
// RYLVO - Course Outline Component
// ============================================

'use client';

import { useState } from 'react';
import type { CourseSection, CourseChapter } from '@/lib/course-builder';

export interface CourseOutlineProps {
  chapters: CourseChapter[];
  currentChapterId?: string;
  currentSectionId?: string;
  onSectionSelect?: (chapterId: string, sectionId: string) => void;
}

export const CourseOutline: React.FC<CourseOutlineProps> = ({
  chapters,
  currentChapterId,
  currentSectionId,
  onSectionSelect,
}) => {
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(
    new Set(chapters.map((c) => c.id))
  );

  const toggleChapter = (chapterId: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) {
        next.delete(chapterId);
      } else {
        next.add(chapterId);
      }
      return next;
    });
  };

  if (chapters.length === 0) {
    return null;
  }

  return (
    <div className="bg-graphite-900 border border-graphite-700/50 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="p-4 md:p-5 border-b border-graphite-700/50 bg-gradient-to-b from-graphite-800/30 to-transparent">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-safety-orange/20 flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-safety-orange">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </div>
          <div>
            <h2 className="text-paper-white font-semibold text-base md:text-lg">Course Curriculum</h2>
            <p className="text-cloud-zinc/70 text-xs md:text-sm">
              {chapters.length} {chapters.length === 1 ? 'Chapter' : 'Chapters'}
            </p>
          </div>
        </div>
      </div>

      {/* Chapters List */}
      <div className="divide-y divide-graphite-700/30">
        {chapters.map((chapter, chapterIndex) => {
          const isExpanded = expandedChapters.has(chapter.id);
          const isCurrentChapter = currentChapterId === chapter.id;

          return (
            <div key={chapter.id} className="bg-graphite-900/50">
              {/* Chapter Header */}
              <button
                onClick={() => toggleChapter(chapter.id)}
                className="w-full p-4 md:p-5 flex items-start gap-3 hover:bg-graphite-800/30 transition-colors text-left"
              >
                {/* Chapter Number */}
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isCurrentChapter 
                    ? 'bg-safety-orange text-graphite-900' 
                    : 'bg-graphite-800 text-cloud-zinc'
                }`}>
                  <span className="text-sm font-bold">{chapterIndex + 1}</span>
                </div>

                {/* Chapter Info */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-paper-white font-medium text-sm md:text-base mb-1">
                    {chapter.title}
                  </h3>
                  <p className="text-cloud-zinc/70 text-xs md:text-sm line-clamp-2">
                    {chapter.description}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-cloud-zinc/50 text-xs">
                      {chapter.sections.length} {chapter.sections.length === 1 ? 'Section' : 'Sections'}
                    </span>
                  </div>
                </div>

                {/* Expand Icon */}
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className={`text-cloud-zinc shrink-0 transition-transform ${
                    isExpanded ? 'rotate-180' : ''
                  }`}
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {/* Sections List */}
              {isExpanded && (
                <div className="bg-graphite-800/20 border-t border-graphite-700/30">
                  {chapter.sections.map((section, sectionIndex) => {
                    const isCurrentSection = currentSectionId === section.id;

                    return (
                      <button
                        key={section.id}
                        onClick={() => onSectionSelect?.(chapter.id, section.id)}
                        className={`w-full p-4 pl-16 md:pl-20 flex items-start gap-3 hover:bg-graphite-800/40 transition-colors text-left border-l-2 ${
                          isCurrentSection
                            ? 'border-safety-orange bg-graphite-800/40'
                            : 'border-transparent'
                        }`}
                      >
                        {/* Section Number */}
                        <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-xs font-medium ${
                          isCurrentSection
                            ? 'bg-safety-orange/20 text-safety-orange'
                            : 'bg-graphite-700/50 text-cloud-zinc/70'
                        }`}>
                          {sectionIndex + 1}
                        </div>

                        {/* Section Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className={`font-medium text-sm ${
                              isCurrentSection ? 'text-paper-white' : 'text-cloud-zinc'
                            }`}>
                              {section.title}
                            </h4>
                            {section.duration && (
                              <span className="text-cloud-zinc/50 text-xs">
                                {section.duration}
                              </span>
                            )}
                          </div>
                          <p className="text-cloud-zinc/60 text-xs line-clamp-3">
                            {section.content}
                          </p>
                        </div>

                        {/* Play Icon for Current Section */}
                        {isCurrentSection && (
                          <div className="w-6 h-6 rounded-full bg-safety-orange flex items-center justify-center shrink-0">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-graphite-900">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CourseOutline;
