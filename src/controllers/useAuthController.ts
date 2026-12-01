/**
 * MVC Controller — Firebase Authentication & Admin Role State
 * Listens to Google Sign-In state, resolves verified admin privileges, and syncs user profiles.
 */
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AuthUserSummary } from '../models/types';
import {
  auth,
  PRIMARY_ADMIN_EMAIL,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from '../services/firebaseService';
import { checkIsAdminDoc, ensureUserProfile } from '../services/pharmacyService';

export function useAuthController() {
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    void testFirestoreConnection();

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      const summary: AuthUserSummary = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName,
        emailVerified: firebaseUser.emailVerified,
      };
      setUser(summary);

      // Admin access is granted either to PRIMARY_ADMIN_EMAIL or any UID in Firestore `admins/`
      const emailAdmin =
        firebaseUser.email === PRIMARY_ADMIN_EMAIL &&
        firebaseUser.emailVerified;
      const docAdmin = await checkIsAdminDoc(firebaseUser.uid);
      setIsAdmin(emailAdmin || docAdmin);

      await ensureUserProfile(
        firebaseUser.uid,
        firebaseUser.email || 'user@nourishbloom.co.ke',
        firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'Customer',
        firebaseUser.emailVerified,
      );

      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  const signIn = async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error('Sign in cancelled or failed:', error);
    }
  };

  const signOut = async () => {
    await signOutUser();
  };

  return {
    user,
    authReady,
    isAdmin,
    signIn,
    signOut,
  };
}
