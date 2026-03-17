// ============================================
// RYLVO - Course Store (Zustand)
// ============================================

import { create } from 'zustand';
import { Course as FirestoreCourse } from '@/types/course';

export interface Course {
  id: string;
  title: string;
  description: string;
  chapters: number;
  progress: number;
  createdAt: string;
}

interface CourseState {
  // State
  courses: FirestoreCourse[];
  currentCourseId: string | null;
  
  // Actions
  setCourses: (courses: FirestoreCourse[]) => void;
  addCourse: (course: FirestoreCourse) => void;
  updateCourse: (courseId: string, updates: Partial<FirestoreCourse>) => void;
  removeCourse: (courseId: string) => void;
  setCurrentCourse: (courseId: string | null) => void;
}

export const useCourseStore = create<CourseState>((set) => ({
  courses: [],
  currentCourseId: null,
  
  setCourses: (courses) =>
    set({ courses }),
  
  addCourse: (course) =>
    set((state) => ({
      courses: [course, ...state.courses],
    })),
  
  updateCourse: (courseId, updates) =>
    set((state) => ({
      courses: state.courses.map((course) =>
        course.id === courseId ? { ...course, ...updates } : course
      ),
    })),
  
  removeCourse: (courseId) =>
    set((state) => ({
      courses: state.courses.filter((course) => course.id !== courseId),
      currentCourseId: state.currentCourseId === courseId ? null : state.currentCourseId,
    })),
  
  setCurrentCourse: (courseId) =>
    set({ currentCourseId: courseId }),
}));
