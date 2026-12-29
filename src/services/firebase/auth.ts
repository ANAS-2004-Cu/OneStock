import { createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, UserCredential } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from './config';
import { claimUsername } from './users';

interface Result { success: boolean; error?: string }
type SignInResponse = Result & { userId?: string };
type SignUpResponse = Result & { userId?: string; verificationSent?: boolean; verificationError?: string };

/**
 * Sign out the currently authenticated user
 * @returns Promise with success status or error message
 */
export const signOutUser = async (): Promise<Result> => {
  try {
    await signOut(auth);
    return { success: true };
  } catch (error: any) {
    let errorMessage = "An error occurred while signing out";

    switch (error.code) {
      case "auth/network-request-failed":
        errorMessage = "Please check your internet connection";
        break;
      default:
        errorMessage = error.message || "Failed to sign out";
    }

    return { success: false, error: errorMessage };
  }
};

/**
 * Sign in user with email and password
 * @param email - User email
 * @param password - User password
 * @returns Promise with success status, user data, or error message
 */
export const signIn = async (
  email: string,
  password: string
): Promise<SignInResponse> => {
  try {
    const userCredential: UserCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );
    return { success: true, userId: userCredential.user.uid };
  } catch (error: any) {
    let errorMessage = "An error occurred during login";

    switch (error.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        errorMessage = "Invalid email or password";
        break;
      case "auth/invalid-email":
        errorMessage = "Invalid email address";
        break;
      case "auth/user-disabled":
        errorMessage = "This account has been disabled";
        break;
      case "auth/too-many-requests":
        errorMessage = "Too many attempts. Please try again later";
        break;
      case "auth/network-request-failed":
        errorMessage = "Please check your internet connection";
        break;
      default:
        errorMessage = "Invalid email or password";
    }

    return { success: false, error: errorMessage };
  }
};

/**
 * Reset user password by sending reset email
 * @param email - User email address
 * @returns Promise with success status or error message
 */
export const resetPassword = async (
  email: string
): Promise<Result> => {
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return { success: true };
  } catch (error: any) {
    let errorMessage = "An error occurred while sending reset email";

    switch (error.code) {
      case "auth/user-not-found":
        errorMessage = "No account found with this email address";
        break;
      case "auth/invalid-email":
        errorMessage = "Invalid email address";
        break;
      case "auth/network-request-failed":
        errorMessage = "Please check your internet connection";
        break;
      default:
        errorMessage = "Failed to send reset email. Please try again";
    }

    return { success: false, error: errorMessage };
  }
};

/**
 * Sign up new user with email and password
 * @param email - User email
 * @param password - User password
 * @param userData - Additional user data to store
 * @returns Promise with success status, userId, and verification info
 */
export const signUp = async (
  email: string,
  password: string,
  userData: Record<string, any> = {}
): Promise<SignUpResponse> => {
  try {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );
    const user = userCredential.user;

    // Save additional user data to Firestore
    await setDoc(doc(db, "Users", user.uid), {
      email: user.email,
      uid: user.uid,
      createdAt: new Date(),
      emailVerified: user.emailVerified || false,
      ...userData,
    });

    if (userData.username) {
      await claimUsername(String(userData.username), user.uid);
    }

    // Send verification email
    try {
      await sendEmailVerification(user);
      return { success: true, userId: user.uid, verificationSent: true };
    } catch (e: any) {
      // Non-fatal; still return success but note failure
      return {
        success: true,
        userId: user.uid,
        verificationSent: false,
        verificationError: e.message,
      };
    }
  } catch (error: any) {
    return { success: false, error: error.message };
  }
};
