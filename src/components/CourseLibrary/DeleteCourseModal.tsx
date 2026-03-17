// ============================================
// RYLVO - Delete Course Confirmation Modal
// ============================================

'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { deleteCourse } from '@/lib/firebase/courseService';
import { useCourseStore } from '@/lib/store/courseStore';
import { useVideoStore } from '@/lib/store/videoStore';
import { useChatStore } from '@/lib/store/chatStore';

interface DeleteCourseModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: string;
  courseTitle: string;
  onDeleted?: () => void;
}

export const DeleteCourseModal: React.FC<DeleteCourseModalProps> = ({
  isOpen,
  onClose,
  courseId,
  courseTitle,
  onDeleted,
}) => {
  const { user } = useAuth();
  const { currentCourseId, setCurrentCourse, removeCourse } = useCourseStore();
  const { setCourseChapters } = useVideoStore();
  const { clearMessages } = useChatStore();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDelete = async () => {
    if (!user) {
      setError('You must be signed in to delete a course');
      return;
    }

    setIsDeleting(true);
    setError(null);

    try {
      // Delete from Firestore
      await deleteCourse(user.uid, courseId);

      // Remove from local store
      removeCourse(courseId);

      // If this was the current course, clear the state
      if (currentCourseId === courseId) {
        setCurrentCourse(null);
        setCourseChapters([]);
        clearMessages();
      }

      onDeleted?.();
      onClose();
    } catch (err) {
      console.error('Failed to delete course:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete course');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative bg-graphite-900 border border-graphite-700 rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl">
        {/* Warning Icon */}
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-red-500">
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
              <line x1="10" y1="11" x2="10" y2="17" />
              <line x1="14" y1="11" x2="14" y2="17" />
            </svg>
          </div>
        </div>

        {/* Title */}
        <h2 className="text-paper-white text-xl font-semibold text-center mb-2">
          Delete Course?
        </h2>

        {/* Description */}
        <p className="text-cloud-zinc text-sm text-center mb-2">
          Are you sure you want to delete
        </p>
        <p className="text-safety-orange font-medium text-center mb-4 truncate px-4">
          "{courseTitle}"
        </p>
        <p className="text-cloud-zinc/70 text-xs text-center mb-6">
          This action cannot be undone. All chapters, sections, videos, and chat history will be permanently deleted.
        </p>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
            <p className="text-red-400 text-sm text-center">{error}</p>
          </div>
        )}

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={isDeleting}
            className="flex-1 px-4 py-3 bg-graphite-800 text-cloud-zinc rounded-xl font-medium hover:bg-graphite-700 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className="flex-1 px-4 py-3 bg-red-500 text-white rounded-xl font-medium hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isDeleting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
                Delete
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
