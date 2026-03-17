import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getUserProfile,
  updateUserProfile,
  subscribeToUserProfile,
} from '@/lib/firebase';
import { UserProfile } from '@/types/user';

export const useUserProfile = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToUserProfile(
      user.uid,
      (updatedProfile) => {
        setProfile(updatedProfile);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const update = useCallback(
    async (updates: Partial<Omit<UserProfile, 'uid' | 'createdAt'>>): Promise<boolean> => {
      if (!user) {
        setError('User not authenticated');
        return false;
      }

      try {
        setError(null);
        await updateUserProfile(user.uid, updates);
        return true;
      } catch (err: any) {
        setError(err.message);
        return false;
      }
    },
    [user]
  );

  return {
    profile,
    loading,
    error,
    updateProfile: update,
  };
};
