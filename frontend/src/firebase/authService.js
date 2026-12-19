import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import { ensureUserDocument } from './firestoreService';

/**
 * Register a new student account with email/password and initialize their users/{uid} profile.
 */
export async function signUpWithEmail(email, password, displayName) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName) {
    await updateProfile(credential.user, { displayName });
  }
  await ensureUserDocument(credential.user, displayName);
  return credential.user;
}

/**
 * Sign in an existing user with email and password.
 */
export async function signInWithEmail(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  await ensureUserDocument(credential.user);
  return credential.user;
}

/**
 * Sign in with Google popup (with automatic redirect fallback if browser blocks popups)
 * and ensure users/{uid} document exists.
 */
export async function signInWithGoogle() {
  const startedAt = Date.now();
  try {
    const result = await signInWithPopup(auth, googleProvider);
    await ensureUserDocument(result.user);
    return result.user;
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    if (
      err?.code === 'auth/popup-blocked' ||
      (err?.code === 'auth/popup-closed-by-user' && elapsedMs < 800)
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    if (err?.code === 'auth/popup-closed-by-user') {
      throw new Error('Google sign-in window was closed before completing sign-in.');
    }
    throw err;
  }
}

/**
 * Finalize Google redirect sign-in if the user just returned from signInWithRedirect.
 */
export async function completeGoogleRedirectIfPending() {
  const result = await getRedirectResult(auth);
  if (result?.user) {
    await ensureUserDocument(result.user);
    return result.user;
  }
  return null;
}

/**
 * Send a Firebase password reset email.
 */
export async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email);
}

/**
 * Sign out the current user.
 */
export async function logout() {
  await signOut(auth);
}

/**
 * Subscribe to Firebase Auth state changes.
 */
export function subscribeToAuthChanges(callback) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Reauthenticate the current user before destructive account deletion.
 */
export async function reauthenticateCurrentUser(password = '') {
  const user = auth.currentUser;
  if (!user) throw new Error('No authenticated user found.');

  const usesPassword = user.providerData?.some(
    (p) => p.providerId === 'password'
  );
  if (usesPassword) {
    if (!password) {
      throw new Error('Please enter your current password to confirm deletion.');
    }
    const cred = EmailAuthProvider.credential(user.email, password);
    await reauthenticateWithCredential(user, cred);
    return;
  }

  await reauthenticateWithPopup(user, googleProvider);
}

/**
 * Permanently delete the currently authenticated Firebase Auth user.
 */
export async function deleteCurrentAuthUser() {
  const user = auth.currentUser;
  if (!user) throw new Error('No authenticated user found.');
  await deleteUser(user);
}
