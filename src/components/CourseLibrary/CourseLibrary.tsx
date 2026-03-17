// ============================================
// RYLVO - Course Library Component
// ============================================

'use client';

import { useState } from 'react';
import { Course } from '@/types/course';

interface CourseLibraryProps {
  courses: Course[];
  currentCourseId?: string;
  onCourseSelect: (courseId: string) => void;
  onNewCourse: () => void;
  isOpen: boolean;
  onToggle: () => void;
}

const getProgressPercentage = (course: Course): number => {
  if (!course.chapters || course.chapters.length === 0) return 0;
  const totalSections = course.chapters.reduce((sum, ch) => sum + ch.sections.length, 0);
  const completedSections = course.chapters.reduce(
    (sum, ch) => sum + ch.sections.filter(s => s.videoCode).length,
    0
  );
  return totalSections > 0 ? Math.round((completedSections / totalSections) * 100) : 0;
};

export const CourseLibrary: React.FC<CourseLibraryProps> = ({
  courses,
  currentCourseId,
  onCourseSelect,
  onNewCourse,
  isOpen,
  onToggle,
}) => {
  const [showCourses, setShowCourses] = useState(false);

  return (
    <div className="h-full flex flex-col bg-graphite-900 border-r border-graphite-700 relative">
      {/* Close Button */}
      <button
        onClick={onToggle}
        className="absolute top-4 right-4 z-10 w-8 h-8 rounded-lg bg-graphite-800 hover:bg-graphite-700 flex items-center justify-center transition-colors"
        title="Close Library"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-cloud-zinc">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
      
      {/* Header with Dropdown Toggle */}
      <div className="p-4 border-b border-graphite-700/50">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowCourses(!showCourses)}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <div className="w-8 h-8 rounded-lg bg-safety-orange flex items-center justify-center">
              <span className="text-graphite-900 font-bold text-sm">R</span>
            </div>
            <div className="flex flex-col items-start">
              <div className="flex items-center gap-1">
                <span className="text-paper-white font-semibold text-lg">
                  {showCourses ? 'My Courses' : 'RYLVO'}
                </span>
                <svg 
                  width="16" 
                  height="16" 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  stroke="currentColor" 
                  strokeWidth="2"
                  className={`text-cloud-zinc transition-transform ${showCourses ? 'rotate-180' : ''}`}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </div>
              <p className="text-cloud-zinc/60 text-xs">
                {showCourses ? `${courses.length} course${courses.length !== 1 ? 's' : ''}` : 'Personalized AI Course Generator'}
              </p>
            </div>
          </button>
          
          {showCourses && (
            <button
              onClick={onNewCourse}
              className="w-8 h-8 rounded-lg bg-safety-orange hover:bg-safety-orange/80 flex items-center justify-center transition-colors"
              title="New Course"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
          )}
        </div>
        
        {/* Search - only show when courses view is active */}
        {showCourses && (
          <div className="relative mt-4">
            <input
              type="text"
              placeholder="Search courses..."
              className="w-full bg-graphite-800 border border-graphite-700 rounded-lg px-3 py-2 text-sm text-paper-white placeholder-cloud-zinc/50 focus:outline-none focus:border-safety-orange/50"
            />
            <svg 
              width="16" 
              height="16" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-cloud-zinc/50"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
          </div>
        )}
      </div>

      {/* Course List - only show when courses view is active */}
      {showCourses && (
        <>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {courses.length === 0 ? (
              <div className="text-center py-12 px-4">
                <div className="w-16 h-16 rounded-full bg-graphite-800 flex items-center justify-center mx-auto mb-4">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-cloud-zinc/50">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                </div>
                <p className="text-cloud-zinc/70 text-sm mb-2">No courses yet</p>
                <p className="text-cloud-zinc/50 text-xs mb-4">Start by creating your first course</p>
                <button
                  onClick={onNewCourse}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-safety-orange text-graphite-900 rounded-lg font-medium hover:bg-safety-orange/90 transition-all hover:scale-105"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
                  <button
                    key={course.id}
                    onClick={() => {
                      onCourseSelect(course.id);
                      setShowCourses(false);
                    }}
                    className={`w-full text-left p-3 rounded-lg transition-all ${
                      isActive
                        ? 'bg-safety-orange/20 border-2 border-safety-orange'
                        : 'bg-graphite-800/50 border-2 border-transparent hover:border-graphite-600 hover:bg-graphite-800'
                    }`}
                  >
                    <h3 className={`font-medium text-sm mb-1 line-clamp-2 ${
                      isActive ? '' : 'text-paper-white'
                    }`}
                    style={isActive ? { color: 'var(--accent-text)' } : undefined}>
                      {course.title}
                    </h3>
                    
                    <p className="text-cloud-zinc/60 text-xs mb-2 line-clamp-1">
                      {course.description}
                    </p>
                    
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-cloud-zinc/50">
                        {chapterCount} {chapterCount === 1 ? 'chapter' : 'chapters'}
                      </span>
                      
                      {/* Progress Bar */}
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1 bg-graphite-700 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-safety-orange rounded-full transition-all"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className="text-cloud-zinc/50">{progress}%</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer Stats */}
          <div className="p-4 border-t border-graphite-700/50">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-graphite-800/50 rounded-lg p-3">
                <div className="text-safety-orange text-xl font-bold">{courses.length}</div>
                <div className="text-cloud-zinc/60 text-xs">Total Courses</div>
              </div>
              <div className="bg-graphite-800/50 rounded-lg p-3">
                <div className="text-neon-sprout text-xl font-bold">
                  {courses.filter(c => getProgressPercentage(c) === 100).length}
                </div>
                <div className="text-cloud-zinc/60 text-xs">Completed</div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
