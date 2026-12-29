import { deleteDoc, doc, DocumentData, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { usernameKey } from '@/utils/shop';
import { db } from './config';

interface UpdateUserDataResponse { success: boolean; error?: string }

/**
 * Get user data from Firestore
 * @param uid - User ID
 * @returns Promise with user data or null if not found
 */
export const getUserData = async (
  uid: string
): Promise<DocumentData | null> => {
  try {
    const docRef = doc(db, "Users", uid);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return docSnap.data();
    }

    console.log("No such user!");
    return null;
  } catch (error) {
    console.error("Error getting user data:", error);
    return null;
  }
};

/**
 * Generic helper to update partial user data in Firestore
 */
export const updateUserData = async (
  userId: string,
  data: Record<string, any>
): Promise<UpdateUserDataResponse> => {
  if (!userId) {
    return { success: false, error: "Missing userId" };
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { success: false, error: "Invalid data payload" };
  }

  try {
    const payload: Record<string, any> = { ...data };

    if (Object.prototype.hasOwnProperty.call(payload, "preferredCategories")) {
      payload.preferredCategories = Array.isArray(payload.preferredCategories)
        ? payload.preferredCategories.map((category) => String(category))
        : [];
    }

    if (!Object.prototype.hasOwnProperty.call(payload, "updatedAt")) {
      payload.updatedAt = new Date();
    }

    const userRef = doc(db, "Users", userId);
    await updateDoc(userRef, payload);
    return { success: true };
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || "Failed to update user data",
    };
  }
};

/**
 * Check if username already exists in Firestore
 * @param username - Username to check
 * @returns Promise with boolean indicating if username exists
 */
export const checkUsernameExists = async (
  username: string
): Promise<boolean> => {
  try {
    const snapshot = await getDoc(doc(db, "usernames", usernameKey(username)));
    return snapshot.exists();
  } catch (error) {
    console.error("Error checking username:", error);
    return false;
  }
};

/** Reserve a username for a user (best effort). */
export const claimUsername = async (username: string, uid: string, previous?: string): Promise<void> => {
  try {
    await setDoc(doc(db, "usernames", usernameKey(username)), { uid });
    if (previous && usernameKey(previous) !== usernameKey(username)) {
      await deleteDoc(doc(db, "usernames", usernameKey(previous)));
    }
  } catch (error) {
    console.warn("Could not reserve username:", error);
  }
};
