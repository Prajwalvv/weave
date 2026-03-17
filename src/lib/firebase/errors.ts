export class FirebaseError extends Error {
  constructor(
    message: string,
    public code?: string,
    public originalError?: any
  ) {
    super(message);
    this.name = 'FirebaseError';
  }
}

export const handleFirebaseError = (error: any): FirebaseError => {
  if (error instanceof FirebaseError) {
    return error;
  }

  const code = error?.code || 'unknown';
  const message = error?.message || 'An unknown error occurred';

  switch (code) {
    case 'permission-denied':
      return new FirebaseError(
        'You do not have permission to perform this action',
        code,
        error
      );
    case 'not-found':
      return new FirebaseError(
        'The requested resource was not found',
        code,
        error
      );
    case 'already-exists':
      return new FirebaseError(
        'The resource already exists',
        code,
        error
      );
    case 'unauthenticated':
      return new FirebaseError(
        'You must be signed in to perform this action',
        code,
        error
      );
    default:
      return new FirebaseError(message, code, error);
  }
};
