import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  completeGoogleRedirectIfPending,
  subscribeToAuthChanges,
} from '../firebase/authService';
import { ensureUserDocument, getUserProfile } from '../firebase/firestoreService';

const AuthContext = createContext(null);

function getOtpStorageKey(uid) {
  return `pathwise_otp_verified_${uid}`;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState('student');
  const [otpVerified, setOtpVerified] = useState(false);
  const [loading, setLoading] = useState(true);

  const markOtpVerified = useCallback((uid) => {
    if (!uid) return;
    sessionStorage.setItem(getOtpStorageKey(uid), 'true');
    setOtpVerified(true);
  }, []);

  const refreshProfile = useCallback(async (firebaseUser = user) => {
    if (!firebaseUser) {
      setProfile(null);
      setRole('student');
      return null;
    }
    try {
      const prof =
        (await getUserProfile(firebaseUser.uid)) ||
        (await ensureUserDocument(firebaseUser));
      setProfile(prof);
      setRole(prof?.role === 'admin' ? 'admin' : 'student');
      return prof;
    } catch {
      setProfile(null);
      setRole('student');
      return null;
    }
  }, [user]);

  useEffect(() => {
    completeGoogleRedirectIfPending().catch(() => null);
    const unsubscribe = subscribeToAuthChanges(async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setOtpVerified(true);
        await refreshProfile(currentUser);
      } else {
        Object.keys(sessionStorage).forEach((key) => {
          if (key.startsWith('pathwise_otp_verified_')) {
            sessionStorage.removeItem(key);
          }
        });
        setOtpVerified(false);
        setProfile(null);
        setRole('student');
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [refreshProfile]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role,
        otpVerified,
        markOtpVerified,
        loading,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return ctx;
}
