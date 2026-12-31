import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export interface GoogleAuthCredentialPayload {
  idToken: string;
  email: string;
  displayName: string;
}

export async function signInWithGoogleForIdToken(): Promise<GoogleAuthCredentialPayload> {
  const result = await signInWithPopup(firebaseAuth, googleProvider);
  const idToken = await result.user.getIdToken(true);
  return {
    idToken,
    email: result.user.email ?? '',
    displayName: result.user.displayName ?? '',
  };
}

export async function signOutGoogle(): Promise<void> {
  try {
    await signOut(firebaseAuth);
  } catch {
    // Ignore sign-out errors if user signed in via access key only
  }
}
