import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  updatePassword,
  deleteUser,
  verifyPasswordResetCode,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { auth, googleProvider, formatAuthErrorMessage } from '../firebase';
import {
  logActivity,
  purgeAllUserFirestoreData,
  saveUserProfile,
  updateUserProfileName,
} from '../services/firestoreService';

export interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  loading: boolean;
  authError: string | null;
  verificationEmailSent: boolean;
  passwordResetSent: boolean;
  signInWithEmail: (email: string, password: string) => Promise<UserCredential>;
  signUpWithEmail: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<UserCredential>;
  signInWithGoogle: () => Promise<UserCredential>;
  signOutUser: () => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  confirmResetPassword: (oobCode: string, newPassword: string) => Promise<void>;
  verifyResetCode: (oobCode: string) => Promise<string>;
  updateDisplayName: (fullName: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  clearAuthError: () => void;
  resetAuthFeedbackState: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [verificationEmailSent, setVerificationEmailSent] = useState(false);
  const [passwordResetSent, setPasswordResetSent] = useState(false);
  const googlePopupInFlightRef = useRef<Promise<UserCredential> | null>(null);

  // Persistent authenticated sessions: observe state transitions
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const resetAuthFeedbackState = useCallback(() => {
    setAuthError(null);
    setVerificationEmailSent(false);
    setPasswordResetSent(false);
  }, []);

  // 1. Email and Password Registration
  const signUpWithEmail = useCallback(
    async (email: string, password: string, fullName: string): Promise<UserCredential> => {
      setLoading(true);
      setAuthError(null);
      try {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);

        // Attach display name to genuine Firebase user profile
        if (fullName.trim()) {
          try {
            await updateProfile(credential.user, {
              displayName: fullName.trim(),
            });
          } catch (profileErr) {
            console.warn('Profile name assignment warning:', profileErr);
          }
        }

        // Persist initial user profile to Cloud Firestore
        try {
          await saveUserProfile(credential.user.uid, {
            fullName: fullName.trim() || credential.user.email?.split('@')[0] || 'Clinical Reviewer',
            email: credential.user.email || email.trim(),
          });
          void logActivity(credential.user.uid, 'account_created');
        } catch (firestoreErr) {
          console.warn('Initial Firestore user profile creation warning:', firestoreErr);
        }

        // Trigger email verification automatically upon registration
        try {
          await sendEmailVerification(credential.user);
          setVerificationEmailSent(true);
        } catch (verifyErr) {
          console.warn('Initial email verification send warning:', verifyErr);
        }

        setUser(auth.currentUser);
        return credential;
      } catch (err) {
        const msg = formatAuthErrorMessage(err);
        setAuthError(msg);
        throw new Error(msg);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // 2. Email and Password Login
  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<UserCredential> => {
      setLoading(true);
      setAuthError(null);
      try {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        setUser(credential.user);
        return credential;
      } catch (err) {
        const msg = formatAuthErrorMessage(err);
        setAuthError(msg);
        throw new Error(msg);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // 3. Google Sign-In (Popup with account selection & concurrent-popup guard)
  const signInWithGoogle = useCallback(async (): Promise<UserCredential> => {
    if (googlePopupInFlightRef.current) {
      return googlePopupInFlightRef.current;
    }

    setLoading(true);
    setAuthError(null);

    const popupTask = (async () => {
      try {
        const credential = await signInWithPopup(auth, googleProvider);
        setUser(credential.user);
        try {
          await saveUserProfile(credential.user.uid, {
            fullName:
              credential.user.displayName ||
              credential.user.email?.split('@')[0] ||
              'Clinical Reviewer',
            email: credential.user.email || '',
          });
        } catch (firestoreErr) {
          console.warn('Google sign-in Firestore profile sync notice:', firestoreErr);
        }
        return credential;
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          setAuthError('Google sign-in popup was closed before completing authentication.');
          throw err;
        }
        const msg = formatAuthErrorMessage(err);
        setAuthError(msg);
        throw new Error(msg);
      } finally {
        googlePopupInFlightRef.current = null;
        setLoading(false);
      }
    })();

    googlePopupInFlightRef.current = popupTask;
    return popupTask;
  }, []);

  // 4. Secure Logout
  const signOutUser = useCallback(async (): Promise<void> => {
    setLoading(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setUser(null);
    } catch (err) {
      const msg = formatAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // 5. Email Verification Dispatch
  const sendVerificationEmail = useCallback(async (): Promise<void> => {
    if (!auth.currentUser) {
      throw new Error('No authenticated user session found.');
    }
    setLoading(true);
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setVerificationEmailSent(true);
    } catch (err) {
      const msg = formatAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // 6. Forgot Password: Send Reset Link
  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    setLoading(true);
    setAuthError(null);
    setPasswordResetSent(false);
    try {
      await sendPasswordResetEmail(auth, email.trim(), {
        url: window.location.origin,
      });
      setPasswordResetSent(true);
    } catch (err) {
      const msg = formatAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // 7. Verify Reset Code (oobCode)
  const verifyResetCode = useCallback(async (oobCode: string): Promise<string> => {
    setLoading(true);
    setAuthError(null);
    try {
      const email = await verifyPasswordResetCode(auth, oobCode);
      return email;
    } catch (err) {
      const msg = formatAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // 8. Confirm Password Reset with oobCode
  const confirmResetPassword = useCallback(
    async (oobCode: string, newPassword: string): Promise<void> => {
      setLoading(true);
      setAuthError(null);
      try {
        await confirmPasswordReset(auth, oobCode, newPassword);
      } catch (err) {
        const msg = formatAuthErrorMessage(err);
        setAuthError(msg);
        throw new Error(msg);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // 9. Update display name
  const updateDisplayName = useCallback(async (fullName: string): Promise<void> => {
    if (!auth.currentUser) throw new Error('Please sign in to update your profile.');
    setLoading(true);
    setAuthError(null);
    try {
      await updateProfile(auth.currentUser, { displayName: fullName.trim() });
      await updateUserProfileName(auth.currentUser.uid, fullName.trim()).catch((err) =>
        console.warn('Firestore display name sync notice:', err)
      );
      void logActivity(auth.currentUser.uid, 'account_updated', {
        changeDescription: 'display_name_updated',
      });
      setUser({ ...auth.currentUser });
    } catch (err) {
      const msg = formatAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // 10. Update Password
  const changePassword = useCallback(async (newPassword: string): Promise<void> => {
    if (!auth.currentUser) throw new Error('Please sign in to change your password.');
    setLoading(true);
    setAuthError(null);
    try {
      await updatePassword(auth.currentUser, newPassword);
    } catch (err) {
      const msg = formatAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // 11. Delete Account
  const deleteAccount = useCallback(async (): Promise<void> => {
    if (!auth.currentUser) throw new Error('Please sign in to delete your account.');
    setLoading(true);
    setAuthError(null);
    try {
      const uid = auth.currentUser.uid;
      await purgeAllUserFirestoreData(uid);
      await deleteUser(auth.currentUser);
      setUser(null);
    } catch (err) {
      const msg = formatAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      authReady,
      loading,
      authError,
      verificationEmailSent,
      passwordResetSent,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOutUser,
      sendVerificationEmail,
      sendPasswordReset,
      confirmResetPassword,
      verifyResetCode,
      updateDisplayName,
      changePassword,
      deleteAccount,
      clearAuthError,
      resetAuthFeedbackState,
    }),
    [
      user,
      authReady,
      loading,
      authError,
      verificationEmailSent,
      passwordResetSent,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOutUser,
      sendVerificationEmail,
      sendPasswordReset,
      confirmResetPassword,
      verifyResetCode,
      updateDisplayName,
      changePassword,
      deleteAccount,
      clearAuthError,
      resetAuthFeedbackState,
    ]
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
};

export function useFirebaseAuth(): FirebaseContextValue {
  const context = useContext(FirebaseContext);
  if (!context) {
    throw new Error('useFirebaseAuth must be used inside a FirebaseProvider');
  }
  return context;
}
