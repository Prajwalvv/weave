import {
  collection,
  doc,
  onSnapshot,
  query,
  orderBy,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from './config';
import { getUserCoursesPath } from './collections';
import { courseConverter, userProfileConverter } from './converters';
import { handleFirebaseError } from './errors';
import { Course } from '@/types/course';
import { UserProfile } from '@/types/user';

export const subscribeToUserProfile = (
  userId: string,
  onUpdate: (profile: UserProfile | null) => void,
  onError?: (error: Error) => void
): Unsubscribe => {
  try {
    const userRef = doc(db, 'users', userId).withConverter(userProfileConverter);

    return onSnapshot(
      userRef,
      (snapshot) => {
        if (snapshot.exists()) {
          onUpdate(snapshot.data());
        } else {
          onUpdate(null);
        }
      },
      (error) => {
        const handledError = handleFirebaseError(error);
        if (onError) {
          onError(handledError);
        } else {
          console.error('User profile subscription error:', handledError);
        }
      }
    );
  } catch (error) {
    const handledError = handleFirebaseError(error);
    if (onError) {
      onError(handledError);
    }
    return () => {};
  }
};

export const subscribeToCourse = (
  userId: string,
  courseId: string,
  onUpdate: (course: Course | null) => void,
  onError?: (error: Error) => void
): Unsubscribe => {
  try {
    const courseRef = doc(
      db,
      getUserCoursesPath(userId),
      courseId
    ).withConverter(courseConverter);

    return onSnapshot(
      courseRef,
      (snapshot) => {
        if (snapshot.exists()) {
          onUpdate(snapshot.data());
        } else {
          onUpdate(null);
        }
      },
      (error) => {
        const handledError = handleFirebaseError(error);
        if (onError) {
          onError(handledError);
        } else {
          console.error('Course subscription error:', handledError);
        }
      }
    );
  } catch (error) {
    const handledError = handleFirebaseError(error);
    if (onError) {
      onError(handledError);
    }
    return () => {};
  }
};

export const subscribeToUserCourses = (
  userId: string,
  onUpdate: (courses: Course[]) => void,
  onError?: (error: Error) => void
): Unsubscribe => {
  try {
    const coursesRef = collection(db, getUserCoursesPath(userId)).withConverter(
      courseConverter
    );

    const q = query(coursesRef, orderBy('updatedAt', 'desc'));

    return onSnapshot(
      q,
      (snapshot) => {
        const courses = snapshot.docs.map((doc) => doc.data());
        onUpdate(courses);
      },
      (error) => {
        const handledError = handleFirebaseError(error);
        if (onError) {
          onError(handledError);
        } else {
          console.error('Courses subscription error:', handledError);
        }
      }
    );
  } catch (error) {
    const handledError = handleFirebaseError(error);
    if (onError) {
      onError(handledError);
    }
    return () => {};
  }
};

export const subscribeToCourseChatHistory = (
  userId: string,
  courseId: string,
  onUpdate: (messages: Course['chatHistory']) => void,
  onError?: (error: Error) => void
): Unsubscribe => {
  return subscribeToCourse(
    userId,
    courseId,
    (course) => {
      if (course) {
        onUpdate(course.chatHistory);
      } else {
        onUpdate([]);
      }
    },
    onError
  );
};
