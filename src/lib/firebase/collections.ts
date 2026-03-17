export const COLLECTIONS = {
  USERS: 'users',
  COURSES: 'courses',
} as const;

export const getCoursePath = (userId: string, courseId: string) => 
  `${COLLECTIONS.USERS}/${userId}/${COLLECTIONS.COURSES}/${courseId}`;

export const getUserCoursesPath = (userId: string) => 
  `${COLLECTIONS.USERS}/${userId}/${COLLECTIONS.COURSES}`;
