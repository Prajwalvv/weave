// ============================================
// RYLVO - Course Library Component with Firestore
// ============================================

'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useCourses } from '@/hooks';
import { useCourseStore } from '@/lib/store/courseStore';
import { Course } from '@/types/course';

interface CourseLibraryWithFirestoreProps {
  onCourseSelect: (courseId: string) => void;
  onNewCourse: () => void;
  isOpen: boolean;
  onToggle: () => void;
}

export const CourseLibraryWithFirestore: React.FC<CourseLibraryWithFirestoreProps> = ({
  onCourseSelect,
  onNewCourse,
  isOpen,
  onToggle,
}) => {
  const { user } = useAuth();
  const { courses, loading, error, searchCourses } = useCourses();
  const { currentCourseId, setCourses } = useCourseStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredCourses, setFilteredCourses] = useState<Course[]>([]);

  useEffect(() => {
    if (courses) {
      setCourses(courses);
      setFilteredCourses(courses);
    }
  }, [courses, setCourses]);

  const handleSearch = async (term: string) => {
    setSearchTerm(term);
    if (!term.trim()) {
      setFilteredCourses(courses);
      return;
    }
    const results = await searchCourses(term);
    setFilteredCourses(results);
  };

  const getProgressPercentage = (course: Course) => {
    if (!course.chapters || course.chapters.length === 0) return 0;
    const totalSections = course.chapters.reduce((sum, ch) => sum + ch.sections.length, 0);
    const completedSections = course.chapters.reduce(
      (sum, ch) => sum + ch.sections.filter(s => s.videoCode).length,
      0
    );
    return totalSections > 0 ? Math.round((completedSections / totalSections) * 100) : 0;
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="h-full flex flex-col bg-graphite-900 border-r border-graphite-700 relative">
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
      
      <div className="p-4 border-b border-graphite-700/50">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-paper-white font-semibold text-lg">My Courses</h2>
          <button
            onClick={onNewCourse}
            className="w-8 h-8 rounded-lg bg-safety-orange hover:bg-safety-orange/80 flex items-center justify-center transition-colors"
            title="New Course"
            disabled={!user}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>
        
        <div className="relative">
          <input
            type="text"
            placeholder="Search courses..."
            value={searchTerm}
            onChange={(e) => handleSearch(e.target.value)}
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
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {!user ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="w-12 h-12 rounded-xl bg-safety-orange/10 border border-safety-orange/30 flex items-center justify-center mb-3">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-safety-orange">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <p className="text-cloud-zinc text-sm">Sign in to view your courses</p>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-8 h-8 border-2 border-safety-orange/30 border-t-safety-orange rounded-full animate-spin" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="w-12 h-12 rounded-xl bg-graphite-800 border border-graphite-700 flex items-center justify-center mb-3">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-cloud-zinc">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
            </div>
            <p className="text-cloud-zinc text-sm mb-2">
              {searchTerm ? 'No courses found' : 'No courses yet'}
            </p>
            {!searchTerm && (
              <>
                <p className="text-cloud-zinc/60 text-xs mb-4">
                  Start by creating your first course
                </p>
                <button
                  onClick={onNewCourse}
                  disabled={!user}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-safety-orange text-graphite-900 rounded-lg font-medium hover:bg-safety-orange/90 transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Create New Course
                </button>
              </>
            )}
          </div>
        ) : (
          filteredCourses.map((course) => {
            const progress = getProgressPercentage(course);
            const isActive = course.id === currentCourseId;
            
            return (
              <button
                key={course.id}
                onClick={() => onCourseSelect(course.id)}
                className={`w-full text-left p-3 rounded-lg transition-all ${
                  isActive
                    ? 'bg-safety-orange/10 border border-safety-orange/30'
                    : 'bg-graphite-800 border border-graphite-700 hover:border-graphite-600'
                }`}
              >
                <h3 className={`font-medium text-sm mb-1 line-clamp-2 ${
                  isActive ? 'text-safety-orange' : 'text-paper-white'
                }`}>
                  {course.title}
                </h3>
                <p className="text-cloud-zinc/70 text-xs mb-2 line-clamp-1">
                  {course.description}
                </p>
                
                <div className="flex items-center justify-between text-xs">
                  <span className="text-cloud-zinc/60">
                    {course.chapters.length} {course.chapters.length === 1 ? 'chapter' : 'chapters'}
                  </span>
                  <span className="text-cloud-zinc/60">
                    {formatDate(course.createdAt)}
                  </span>
                </div>
                
                <div className="mt-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-cloud-zinc/60 text-xs">Progress</span>
                    <span className={`text-xs font-medium ${
                      progress === 100 ? 'text-neon-sprout' : 'text-cloud-zinc'
                    }`}>
                      {progress}%
                    </span>
                  </div>
                  <div className="w-full h-1 bg-graphite-700 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all ${
                        progress === 100 ? 'bg-neon-sprout' : 'bg-safety-orange'
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
