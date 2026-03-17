import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  where,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from './config';
import { getUserCoursesPath } from './collections';
import { courseConverter } from './converters';
import { handleFirebaseError } from './errors';
import { incrementUserStats } from './userService';
import {
  Course,
  CreateCourseInput,
  UpdateCourseInput,
  ChatMessage,
  CourseChapter,
} from '@/types/course';

export const createCourse = async (
  userId: string,
  input: CreateCourseInput
): Promise<Course> => {
  try {
    const coursesRef = collection(db, getUserCoursesPath(userId));
    const newCourseRef = doc(coursesRef).withConverter(courseConverter);

    const now = new Date();
    const course: Course = {
      id: newCourseRef.id,
      userId,
      title: input.title,
      description: input.description,
      chapters: [],
      chatHistory: [],
      aspectRatio: input.aspectRatio || '16:9',
      status: 'draft',
      createdAt: now,
      updatedAt: now,
      tags: input.tags || [],
      icon: input.icon || 'book',
    };

    await setDoc(newCourseRef, course);
    await incrementUserStats(userId, 'totalCourses', 1);

    return course;
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const getCourse = async (
  userId: string,
  courseId: string
): Promise<Course | null> => {
  try {
    const courseRef = doc(
      db,
      getUserCoursesPath(userId),
      courseId
    ).withConverter(courseConverter);
    const courseSnap = await getDoc(courseRef);

    if (!courseSnap.exists()) {
      return null;
    }

    return courseSnap.data();
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const getUserCourses = async (
  userId: string,
  options?: {
    limitCount?: number;
    orderByField?: 'createdAt' | 'updatedAt' | 'title';
    orderDirection?: 'asc' | 'desc';
  }
): Promise<Course[]> => {
  try {
    const coursesRef = collection(db, getUserCoursesPath(userId)).withConverter(
      courseConverter
    );

    let q = query(coursesRef);

    if (options?.orderByField) {
      q = query(
        q,
        orderBy(options.orderByField, options.orderDirection || 'desc')
      );
    } else {
      q = query(q, orderBy('updatedAt', 'desc'));
    }

    if (options?.limitCount) {
      q = query(q, limit(options.limitCount));
    }

    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => doc.data());
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

// Helper to remove undefined values (Firestore doesn't accept undefined)
const removeUndefined = (obj: any): any => {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => removeUndefined(item));
  }
  if (typeof obj === 'object' && !(obj instanceof Timestamp)) {
    const result: any = {};
    for (const key in obj) {
      if (obj[key] !== undefined) {
        result[key] = removeUndefined(obj[key]);
      }
    }
    return result;
  }
  return obj;
};

// Helper to clean chapter data for Firestore
const cleanChaptersForFirestore = (chapters: CourseChapter[]): any[] => {
  return chapters.map(chapter => ({
    id: chapter.id,
    title: chapter.title,
    description: chapter.description,
    order: chapter.order,
    sections: chapter.sections.map(section => {
      const sectionData: any = {
        id: section.id,
        title: section.title,
        description: section.description,
        duration: section.duration,
        order: section.order,
      };
      
      if (section.script) {
        sectionData.script = section.script;
      }
      
      if (section.audio) {
        sectionData.audio = {
          audioUrl: section.audio.audioUrl || null,
          duration: section.audio.duration || 0,
          durationInFrames: section.audio.durationInFrames || 0,
        };
      }
      
      if (section.videoCode) {
        sectionData.videoCode = {
          files: section.videoCode.files || {},
          dependencies: section.videoCode.dependencies || {},
          duration: section.videoCode.duration || 300,
          fps: section.videoCode.fps || 30,
        };
      }
      
      if (section.scenes && section.scenes.length > 0) {
        sectionData.scenes = section.scenes.map(scene => {
          const sceneData: any = {
            id: scene.id,
            title: scene.title || '',
            type: scene.type || 'content',
            script: scene.script || '',
            duration: scene.duration || 0,
            order: scene.order || 0,
          };
          
          if (scene.audio) {
            sceneData.audio = {
              audioUrl: scene.audio.audioUrl || null,
              duration: scene.audio.duration || 0,
              durationInFrames: scene.audio.durationInFrames || 0,
            };
          }
          
          if (scene.visualElements) sceneData.visualElements = scene.visualElements;
          if (scene.components) sceneData.components = scene.components;
          if (scene.transition) sceneData.transition = scene.transition;
          
          return sceneData;
        });
      }
      
      return sectionData;
    }),
  }));
};

export const updateCourse = async (
  userId: string,
  courseId: string,
  updates: UpdateCourseInput
): Promise<void> => {
  try {
    const courseRef = doc(db, getUserCoursesPath(userId), courseId);
    
    const updateData: any = {
      updatedAt: serverTimestamp(),
    };

    // Handle chapters specially to clean the data
    if (updates.chapters) {
      updateData.chapters = cleanChaptersForFirestore(updates.chapters);
      console.log('[courseService] Saving chapters with videoCode:', 
        updateData.chapters[0]?.sections?.[0]?.videoCode ? 'YES' : 'NO');
    }

    if (updates.chatHistory) {
      updateData.chatHistory = updates.chatHistory.map(msg => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp instanceof Date 
          ? Timestamp.fromDate(msg.timestamp)
          : msg.timestamp,
      }));
    }
    
    // Copy other simple fields
    if (updates.title) updateData.title = updates.title;
    if (updates.description) updateData.description = updates.description;
    if (updates.status) updateData.status = updates.status;
    if (updates.thumbnail) updateData.thumbnail = updates.thumbnail;
    if (updates.tags) updateData.tags = updates.tags;
    if (updates.icon) updateData.icon = updates.icon;

    // Remove any remaining undefined values
    const cleanedData = removeUndefined(updateData);
    
    await updateDoc(courseRef, cleanedData);
    console.log('[courseService] Course updated successfully');
  } catch (error) {
    console.error('[courseService] Error updating course:', error);
    throw handleFirebaseError(error);
  }
};

export const deleteCourse = async (
  userId: string,
  courseId: string
): Promise<void> => {
  try {
    const courseRef = doc(db, getUserCoursesPath(userId), courseId);
    await deleteDoc(courseRef);
    await incrementUserStats(userId, 'totalCourses', -1);
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const addChatMessage = async (
  userId: string,
  courseId: string,
  message: Omit<ChatMessage, 'id' | 'timestamp'>
): Promise<void> => {
  try {
    const course = await getCourse(userId, courseId);
    if (!course) {
      throw new Error('Course not found');
    }

    const newMessage: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...message,
      timestamp: new Date(),
    };

    const updatedChatHistory = [...course.chatHistory, newMessage];

    await updateCourse(userId, courseId, {
      chatHistory: updatedChatHistory,
    });
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const updateCourseChapters = async (
  userId: string,
  courseId: string,
  chapters: CourseChapter[]
): Promise<void> => {
  try {
    const totalSections = chapters.reduce(
      (sum, chapter) => sum + chapter.sections.length,
      0
    );

    await updateCourse(userId, courseId, { chapters });

    const course = await getCourse(userId, courseId);
    if (course) {
      const previousSections = course.chapters.reduce(
        (sum, chapter) => sum + chapter.sections.length,
        0
      );
      const sectionDiff = totalSections - previousSections;
      
      if (sectionDiff !== 0) {
        await incrementUserStats(userId, 'totalSections', sectionDiff);
      }
    }
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const updateCourseStatus = async (
  userId: string,
  courseId: string,
  status: 'draft' | 'generating' | 'completed'
): Promise<void> => {
  try {
    await updateCourse(userId, courseId, { status });
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const searchCourses = async (
  userId: string,
  searchTerm: string
): Promise<Course[]> => {
  try {
    const courses = await getUserCourses(userId);
    
    const lowerSearchTerm = searchTerm.toLowerCase();
    return courses.filter(
      (course) =>
        course.title.toLowerCase().includes(lowerSearchTerm) ||
        course.description.toLowerCase().includes(lowerSearchTerm) ||
        course.tags?.some((tag) => tag.toLowerCase().includes(lowerSearchTerm))
    );
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const getCoursesByStatus = async (
  userId: string,
  status: 'draft' | 'generating' | 'completed'
): Promise<Course[]> => {
  try {
    const coursesRef = collection(db, getUserCoursesPath(userId)).withConverter(
      courseConverter
    );

    const q = query(
      coursesRef,
      where('status', '==', status),
      orderBy('updatedAt', 'desc')
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => doc.data());
  } catch (error) {
    throw handleFirebaseError(error);
  }
};
