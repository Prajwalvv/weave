export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  createdAt: Date;
  updatedAt: Date;
  preferences?: {
    defaultAspectRatio?: '16:9' | '9:16' | '1:1' | '4:3';
    theme?: 'light' | 'dark';
  };
  stats?: {
    totalCourses: number;
    totalSections: number;
    totalVideosGenerated: number;
  };
}

export interface CreateUserProfileInput {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
}
