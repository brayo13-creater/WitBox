import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { UserPublic } from '../types/witbox';

const DEFAULT_AVATAR = '/src/assets/images/avatar_creator_1_1796722944276.jpg';
const BOOTSTRAPPED_ADMIN_EMAIL = 'briankirungi51@gmail.com';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserPublic | null;
  authReady: boolean;
  isAdmin: boolean;
  isVerified: boolean;
  isSuspended: boolean;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, username: string, displayName: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshAuthAndProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeUsername(raw: string, uid: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 24);
  if (cleaned.length >= 3) return cleaned;
  return `wit_${uid.slice(0, 8)}`;
}

async function ensureUserDocuments(user: User, preferredUsername?: string, preferredDisplayName?: string): Promise<UserPublic> {
  const userRef = doc(db, 'users', user.uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
  }

  if (snap.exists()) {
    return snap.data() as UserPublic;
  }

  const displayName = (preferredDisplayName || user.displayName || user.email?.split('@')[0] || 'WitBox Creator').slice(0, 60);
  const username = sanitizeUsername(preferredUsername || displayName, user.uid);
  const avatarUrl = (user.photoURL && user.photoURL.length <= 500) ? user.photoURL : DEFAULT_AVATAR;

  const publicPayload = {
    uid: user.uid,
    username,
    displayName,
    bio: 'Watching, laughing, and sharing on WitBox.',
    avatarUrl,
    followersCount: 0,
    followingCount: 0,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, publicPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  if (user.email) {
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    try {
      await setDoc(privateRef, {
        uid: user.uid,
        email: user.email.slice(0, 254),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/private/info`);
    }
  }

  const createdSnap = await getDoc(userRef);
  return createdSnap.data() as UserPublic;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublic | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const loadUserContext = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }

    try {
      const userProfile = await ensureUserDocuments(user);
      setProfile(userProfile);

      if (user.email === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified) {
        setIsAdmin(true);
      } else {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        setIsAdmin(adminSnap.exists());
      }
    } catch (err) {
      console.error('Failed loading user profile context:', err);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await loadUserContext(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserContext]);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    await loadUserContext(cred.user);
  };

  const loginWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await loadUserContext(cred.user);
  };

  const registerWithEmail = async (
    email: string,
    password: string,
    username: string,
    displayName: string,
  ) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, {
      displayName: displayName.trim().slice(0, 60),
    });
    await sendEmailVerification(cred.user);
    const createdProfile = await ensureUserDocuments(cred.user, username, displayName);
    setProfile(createdProfile);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshAuthAndProfile = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setFirebaseUser(auth.currentUser);
    await loadUserContext(auth.currentUser);
  };

  const logout = async () => {
    await firebaseSignOut(auth);
    setProfile(null);
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        isAdmin,
        isVerified: Boolean(firebaseUser?.emailVerified),
        isSuspended: profile?.status === 'suspended',
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        resendVerification,
        refreshAuthAndProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
