import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  createCourse,
  getCourse,
  getUserCourses,
  updateCourse,
  deleteCourse,
  addChatMessage,
  updateCourseChapters,
  updateCourseStatus,
  searchCourses,
  getCoursesByStatus,
  subscribeToUserCourses,
  subscribeToCourse,
} from '@/lib/firebase';
import {
  Course,
  CreateCourseInput,
  UpdateCourseInput,
  ChatMessage,
  CourseChapter,
} from '@/types/course';

export const useCourses = () => {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setCourses([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToUserCourses(
      user.uid,
      (updatedCourses) => {
        setCourses(updatedCourses);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const create = useCallback(
    async (input: CreateCourseInput): Promise<Course | null> => {
      if (!user) {
        setError('User not authenticated');
        return null;
      }

      try {
        setError(null);
        const course = await createCourse(user.uid, input);
        return course;
      } catch (err: any) {
        setError(err.message);
        return null;
      }
    },
    [user]
  );

  const update = useCallback(
    async (courseId: string, updates: UpdateCourseInput): Promise<boolean> => {
      if (!user) {
        setError('User not authenticated');
        return false;
      }

      try {
        setError(null);
        await updateCourse(user.uid, courseId, updates);
        return true;
      } catch (err: any) {
        setError(err.message);
        return false;
      }
    },
    [user]
  );

  const remove = useCallback(
    async (courseId: string): Promise<boolean> => {
      if (!user) {
        setError('User not authenticated');
        return false;
      }

      try {
        setError(null);
        await deleteCourse(user.uid, courseId);
        return true;
      } catch (err: any) {
        setError(err.message);
        return false;
      }
    },
    [user]
  );

  const search = useCallback(
    async (searchTerm: string): Promise<Course[]> => {
      if (!user) return [];

      try {
        setError(null);
        return await searchCourses(user.uid, searchTerm);
      } catch (err: any) {
        setError(err.message);
        return [];
      }
    },
    [user]
  );

  const getByStatus = useCallback(
    async (status: 'draft' | 'generating' | 'completed'): Promise<Course[]> => {
      if (!user) return [];

      try {
        setError(null);
        return await getCoursesByStatus(user.uid, status);
      } catch (err: any) {
        setError(err.message);
        return [];
      }
    },
    [user]
  );

  return {
    courses,
    loading,
    error,
    createCourse: create,
    updateCourse: update,
    deleteCourse: remove,
    searchCourses: search,
    getCoursesByStatus: getByStatus,
  };
};

export const useCourse = (courseId: string | null) => {
  const { user } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !courseId) {
      setCourse(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToCourse(
      user.uid,
      courseId,
      (updatedCourse) => {
        setCourse(updatedCourse);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, courseId]);

  const addMessage = useCallback(
    async (message: Omit<ChatMessage, 'id' | 'timestamp'>): Promise<boolean> => {
      if (!user || !courseId) {
        setError('User not authenticated or course not selected');
        return false;
      }

      try {
        setError(null);
        await addChatMessage(user.uid, courseId, message);
        return true;
      } catch (err: any) {
        setError(err.message);
        return false;
      }
    },
    [user, courseId]
  );

  const updateChapters = useCallback(
    async (chapters: CourseChapter[]): Promise<boolean> => {
      if (!user || !courseId) {
        setError('User not authenticated or course not selected');
        return false;
      }

      try {
        setError(null);
        await updateCourseChapters(user.uid, courseId, chapters);
        return true;
      } catch (err: any) {
        setError(err.message);
        return false;
      }
    },
    [user, courseId]
  );

  const updateStatus = useCallback(
    async (status: 'draft' | 'generating' | 'completed'): Promise<boolean> => {
      if (!user || !courseId) {
        setError('User not authenticated or course not selected');
        return false;
      }

      try {
        setError(null);
        await updateCourseStatus(user.uid, courseId, status);
        return true;
      } catch (err: any) {
        setError(err.message);
        return false;
      }
    },
    [user, courseId]
  );

  return {
    course,
    loading,
    error,
    addChatMessage: addMessage,
    updateChapters,
    updateStatus,
  };
};
