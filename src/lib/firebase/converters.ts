import {
  DocumentData,
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  SnapshotOptions,
  Timestamp,
} from 'firebase/firestore';
import { Course, ChatMessage, CourseChapter } from '@/types/course';
import { UserProfile } from '@/types/user';

const timestampToDate = (timestamp: any): Date => {
  if (timestamp instanceof Timestamp) {
    return timestamp.toDate();
  }
  if (timestamp instanceof Date) {
    return timestamp;
  }
  if (typeof timestamp === 'string') {
    return new Date(timestamp);
  }
  return new Date();
};

const convertChatMessages = (messages: any[]): ChatMessage[] => {
  if (!Array.isArray(messages)) return [];
  return messages.map(msg => ({
    ...msg,
    timestamp: timestampToDate(msg.timestamp),
  }));
};

// Helper to remove undefined values (Firestore doesn't accept undefined)
const removeUndefined = <T extends Record<string, any>>(obj: T): T => {
  const result: any = {};
  for (const key in obj) {
    const value = obj[key];
    if (value !== undefined) {
      // Check if it's a Timestamp (has toDate method)
      const isTimestamp = value && typeof value === 'object' && typeof value.toDate === 'function';
      
      if (value !== null && typeof value === 'object' && !Array.isArray(value) && !isTimestamp) {
        result[key] = removeUndefined(value);
      } else if (Array.isArray(value)) {
        result[key] = value.map((item: any) => 
          item !== null && typeof item === 'object' ? removeUndefined(item) : item
        );
      } else {
        result[key] = value;
      }
    }
  }
  return result;
};

export const courseConverter: FirestoreDataConverter<Course> = {
  toFirestore(course: Course): DocumentData {
    const data = {
      userId: course.userId,
      title: course.title,
      description: course.description,
      chapters: course.chapters.map(chapter => ({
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
          
          // Only include audio if it exists
          if (section.audio) {
            sectionData.audio = {
              audioUrl: section.audio.audioUrl || null,
              duration: section.audio.duration || 0,
              durationInFrames: section.audio.durationInFrames || 0,
            };
          }
          
          // Only include videoCode if it exists
          if (section.videoCode) {
            sectionData.videoCode = {
              files: section.videoCode.files || {},
              dependencies: section.videoCode.dependencies || {},
              duration: section.videoCode.duration || 300,
              fps: section.videoCode.fps || 30,
            };
          }
          
          // Only include scenes if they exist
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
              
              if (scene.visualElements) {
                sceneData.visualElements = scene.visualElements;
              }
              if (scene.components) {
                sceneData.components = scene.components;
              }
              if (scene.transition) {
                sceneData.transition = scene.transition;
              }
              
              return sceneData;
            });
          }
          
          // Include legacy script if it exists
          if (section.script) {
            sectionData.script = section.script;
          }
          
          return sectionData;
        }),
      })),
      chatHistory: course.chatHistory.map(msg => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: Timestamp.fromDate(msg.timestamp),
      })),
      aspectRatio: course.aspectRatio || '16:9',
      status: course.status || 'draft',
      createdAt: Timestamp.fromDate(course.createdAt),
      updatedAt: Timestamp.fromDate(course.updatedAt),
      thumbnail: course.thumbnail || null,
      tags: course.tags || [],
      icon: course.icon || 'book',
    };
    
    return removeUndefined(data);
  },

  fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options: SnapshotOptions
  ): Course {
    const data = snapshot.data(options);
    
    // Properly restore chapters with all nested data including videoCode and scenes
    const chapters = (data.chapters || []).map((chapter: any) => ({
      id: chapter.id,
      title: chapter.title,
      description: chapter.description,
      order: chapter.order,
      sections: (chapter.sections || []).map((section: any) => {
        const sectionData: any = {
          id: section.id,
          title: section.title,
          description: section.description,
          duration: section.duration,
          order: section.order,
        };
        
        // Restore script if exists
        if (section.script) {
          sectionData.script = section.script;
        }
        
        // Restore audio data
        if (section.audio) {
          sectionData.audio = {
            audioUrl: section.audio.audioUrl || '',
            duration: section.audio.duration || 0,
            durationInFrames: section.audio.durationInFrames || 0,
            audioBuffer: null,
            characterCount: 0,
            words: [],
            syncPoints: [],
          };
        }
        
        // CRITICAL: Restore videoCode for persistence
        if (section.videoCode) {
          sectionData.videoCode = {
            files: section.videoCode.files || {},
            dependencies: section.videoCode.dependencies || {},
            duration: section.videoCode.duration || 300,
            fps: section.videoCode.fps || 30,
          };
        }
        
        // Restore scenes with all their data
        if (section.scenes && section.scenes.length > 0) {
          sectionData.scenes = section.scenes.map((scene: any) => ({
            id: scene.id,
            title: scene.title || '',
            type: scene.type || 'content',
            script: scene.script || '',
            duration: scene.duration || 0,
            order: scene.order || 0,
            visualElements: scene.visualElements || { background: '', mainContent: [], annotations: [] },
            components: scene.components || {},
            transition: scene.transition,
            audio: scene.audio ? {
              audioUrl: scene.audio.audioUrl || '',
              duration: scene.audio.duration || 0,
              durationInFrames: scene.audio.durationInFrames || 0,
              audioBuffer: null,
              characterCount: 0,
              words: [],
              syncPoints: [],
            } : undefined,
          }));
        }
        
        return sectionData;
      }),
    }));
    
    return {
      id: snapshot.id,
      userId: data.userId,
      title: data.title,
      description: data.description,
      chapters,
      chatHistory: convertChatMessages(data.chatHistory || []),
      aspectRatio: data.aspectRatio || '16:9',
      status: data.status || 'draft',
      createdAt: timestampToDate(data.createdAt),
      updatedAt: timestampToDate(data.updatedAt),
      thumbnail: data.thumbnail,
      tags: data.tags || [],
    };
  },
};

export const userProfileConverter: FirestoreDataConverter<UserProfile> = {
  toFirestore(profile: UserProfile): DocumentData {
    return {
      email: profile.email,
      displayName: profile.displayName,
      photoURL: profile.photoURL || null,
      createdAt: Timestamp.fromDate(profile.createdAt),
      updatedAt: Timestamp.fromDate(profile.updatedAt),
      preferences: profile.preferences || {},
      stats: profile.stats || {
        totalCourses: 0,
        totalSections: 0,
        totalVideosGenerated: 0,
      },
    };
  },

  fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options: SnapshotOptions
  ): UserProfile {
    const data = snapshot.data(options);
    return {
      uid: snapshot.id,
      email: data.email,
      displayName: data.displayName,
      photoURL: data.photoURL,
      createdAt: timestampToDate(data.createdAt),
      updatedAt: timestampToDate(data.updatedAt),
      preferences: data.preferences,
      stats: data.stats || {
        totalCourses: 0,
        totalSections: 0,
        totalVideosGenerated: 0,
      },
    };
  },
};
