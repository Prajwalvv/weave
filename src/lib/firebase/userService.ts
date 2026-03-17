import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { db } from './config';
import { COLLECTIONS } from './collections';
import { userProfileConverter } from './converters';
import { handleFirebaseError } from './errors';
import { UserProfile, CreateUserProfileInput } from '@/types/user';

export const createUserProfile = async (
  input: CreateUserProfileInput
): Promise<UserProfile> => {
  try {
    const userRef = doc(db, COLLECTIONS.USERS, input.uid).withConverter(
      userProfileConverter
    );

    const now = new Date();
    const profile: UserProfile = {
      uid: input.uid,
      email: input.email,
      displayName: input.displayName,
      photoURL: input.photoURL,
      createdAt: now,
      updatedAt: now,
      preferences: {
        defaultAspectRatio: '16:9',
        theme: 'dark',
      },
      stats: {
        totalCourses: 0,
        totalSections: 0,
        totalVideosGenerated: 0,
      },
    };

    await setDoc(userRef, profile);
    return profile;
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  try {
    const userRef = doc(db, COLLECTIONS.USERS, uid).withConverter(
      userProfileConverter
    );
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      return null;
    }

    return userSnap.data();
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const updateUserProfile = async (
  uid: string,
  updates: Partial<Omit<UserProfile, 'uid' | 'createdAt'>>
): Promise<void> => {
  try {
    const userRef = doc(db, COLLECTIONS.USERS, uid);
    await updateDoc(userRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const incrementUserStats = async (
  uid: string,
  stat: 'totalCourses' | 'totalSections' | 'totalVideosGenerated',
  value: number = 1
): Promise<void> => {
  try {
    const userRef = doc(db, COLLECTIONS.USERS, uid);
    await updateDoc(userRef, {
      [`stats.${stat}`]: increment(value),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw handleFirebaseError(error);
  }
};

export const getOrCreateUserProfile = async (
  input: CreateUserProfileInput
): Promise<UserProfile> => {
  try {
    const existingProfile = await getUserProfile(input.uid);
    if (existingProfile) {
      return existingProfile;
    }
    return await createUserProfile(input);
  } catch (error) {
    throw handleFirebaseError(error);
  }
};
