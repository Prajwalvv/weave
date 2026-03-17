// ============================================
// RYLVO - Firebase Storage Service
// Handles audio file uploads to Firebase Storage
// ============================================

import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from './config';

/**
 * Upload audio buffer to Firebase Storage
 * @param userId - User ID for organizing files
 * @param courseId - Course ID for organizing files
 * @param sectionId - Section ID for the audio
 * @param audioBuffer - Audio data as Buffer
 * @returns Download URL for the uploaded audio
 */
export const uploadAudio = async (
  userId: string,
  courseId: string,
  sectionId: string,
  audioBuffer: Buffer
): Promise<string> => {
  if (!storage) {
    throw new Error('Firebase Storage not initialized');
  }

  const fileName = `${sectionId}-${Date.now()}.mp3`;
  const filePath = `users/${userId}/courses/${courseId}/audio/${fileName}`;
  const storageRef = ref(storage, filePath);

  // Convert Buffer to Uint8Array for Firebase
  const uint8Array = new Uint8Array(audioBuffer);
  
  // Upload the file
  const snapshot = await uploadBytes(storageRef, uint8Array, {
    contentType: 'audio/mpeg',
  });

  // Get the download URL
  const downloadUrl = await getDownloadURL(snapshot.ref);
  
  console.log('[StorageService] Audio uploaded:', downloadUrl);
  return downloadUrl;
};

/**
 * Upload audio from base64 data URI to Firebase Storage
 * @param userId - User ID for organizing files
 * @param courseId - Course ID for organizing files
 * @param sectionId - Section ID for the audio
 * @param dataUri - Base64 data URI (e.g., "data:audio/mpeg;base64,...")
 * @returns Download URL for the uploaded audio
 */
export const uploadAudioFromDataUri = async (
  userId: string,
  courseId: string,
  sectionId: string,
  dataUri: string
): Promise<string> => {
  if (!storage) {
    throw new Error('Firebase Storage not initialized');
  }

  // Extract base64 data from data URI
  const base64Data = dataUri.split(',')[1];
  if (!base64Data) {
    throw new Error('Invalid data URI format');
  }

  // Convert base64 to Buffer
  const buffer = Buffer.from(base64Data, 'base64');
  
  return uploadAudio(userId, courseId, sectionId, buffer);
};

/**
 * Delete audio file from Firebase Storage
 * @param audioUrl - The download URL of the audio to delete
 */
export const deleteAudio = async (audioUrl: string): Promise<void> => {
  if (!storage) {
    throw new Error('Firebase Storage not initialized');
  }

  try {
    // Extract the path from the URL
    const storageRef = ref(storage, audioUrl);
    await deleteObject(storageRef);
    console.log('[StorageService] Audio deleted:', audioUrl);
  } catch (error) {
    console.error('[StorageService] Failed to delete audio:', error);
    // Don't throw - file might already be deleted
  }
};

/**
 * Delete all audio files for a course
 * @param userId - User ID
 * @param courseId - Course ID
 */
export const deleteAllCourseAudio = async (
  userId: string,
  courseId: string
): Promise<void> => {
  // Note: Firebase Storage doesn't support listing files in client SDK
  // This would need to be done via Cloud Functions or Admin SDK
  // For now, we'll handle this by deleting individual files when sections are deleted
  console.log('[StorageService] deleteAllCourseAudio not implemented for client SDK');
};
