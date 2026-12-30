import { collection, deleteDoc, doc, documentId, DocumentData, DocumentSnapshot, getDoc, getDocs, limit, orderBy, query, setDoc, startAfter, updateDoc, where } from 'firebase/firestore';
import { db } from './config';

/**
 * Review data model used by UI and API responses
 */
export interface ReviewRecord {
  id: string;
  productId: string;
  userId: string;
  username: string;
  userImage: string;
  rating: number;
  comment: string;
  createdAt: Date;
  lastUpdatedAt: Date | null;
}

export interface ReviewsPageCursor {
  createdAt: string;
  id: string;
}

export interface ReviewsPageResult {
  success: boolean;
  items: ReviewRecord[];
  cursor: ReviewsPageCursor | null;
  hasMore: boolean;
  error?: string;
  code?: string;
}

export interface ReviewMutationResult {
  success: boolean;
  review?: ReviewRecord;
  error?: string;
  code?: string;
}

export interface DeleteReviewResult {
  success: boolean;
  error?: string;
  code?: string;
}

export interface AddReviewPayload {
  rating: number;
  comment: string;
  username?: string;
  userImage?: string;
}

const mapDate = (value: any): Date | null => {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const normalizeRating = (value: any): number | null => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return null;
  const rounded = Math.round(numeric);
  if (rounded < 1 || rounded > 5) return null;
  return rounded;
};

const mapReviewSnapshot = (docSnap: DocumentSnapshot<DocumentData>): ReviewRecord => {
  const data = docSnap.data() || {};
  const createdAt = mapDate(data.createdAt) || new Date();
  const lastUpdatedAt = mapDate(data.lastUpdatedAt);

  return {
    id: docSnap.id,
    productId: String(data.productId || ""),
    userId: String(data.userId || ""),
    username: data.username || "Anonymous",
    userImage: data.userImage || "",
    rating: Number(data.rating) || 0,
    comment: data.comment || "",
    createdAt,
    lastUpdatedAt: lastUpdatedAt ?? null,
  };
};

/**
 * Load paginated reviews for a product (createdAt DESC)
 */
// NOTE: Firestore requires a composite index for this query:
// Collection: reviews
// Fields: productId (ASC), createdAt (DESC), __name__ (DESC)
export const getProductReviews = async (
  productId: string,
  cursor: ReviewsPageCursor | null = null,
  limitSize = 10
): Promise<ReviewsPageResult> => {
  if (!productId) {
    return { success: false, items: [], cursor: null, hasMore: false, error: "Missing productId", code: "MISSING_PRODUCT" };
  }

  const pageSize = typeof limitSize === "number" && limitSize > 0 ? limitSize : 10;

  try {
    const constraints: any[] = [
      where("productId", "==", productId),
      orderBy("createdAt", "desc"),
      orderBy(documentId(), "desc"),
    ];

    if (cursor?.createdAt && cursor?.id) {
      const cursorDate = new Date(cursor.createdAt);
      constraints.push(startAfter(cursorDate, cursor.id));
    }

    constraints.push(limit(pageSize));

    const snapshot = await getDocs(query(collection(db, "reviews"), ...constraints));
    const items = snapshot.docs.map(mapReviewSnapshot);
    const lastDoc = snapshot.docs[snapshot.docs.length - 1] || null;
    const lastCreatedAt = lastDoc ? mapDate(lastDoc.data().createdAt) : null;
    const nextCursor = lastDoc && lastCreatedAt
      ? { createdAt: lastCreatedAt.toISOString(), id: lastDoc.id }
      : null;

    return {
      success: true,
      items,
      cursor: nextCursor,
      hasMore: snapshot.docs.length === pageSize,
    };
  } catch (error: any) {
    return {
      success: false,
      items: [],
      cursor: null,
      hasMore: false,
      error: error?.message || "Failed to load reviews",
      code: "LOAD_FAILED",
    };
  }
};

/**
 * Add a new review for a product. Enforces one-review-per-user-per-product.
 */
export const addProductReview = async (
  productId: string,
  userId: string,
  reviewPayload: AddReviewPayload
): Promise<ReviewMutationResult> => {
  if (!userId) {
    return { success: false, error: "Missing userId", code: "MISSING_USER" };
  }

  if (!productId) {
    return { success: false, error: "Missing productId", code: "MISSING_PRODUCT" };
  }

  const normalizedRating = normalizeRating(reviewPayload.rating);
  const trimmedComment = (reviewPayload.comment || "").trim();

  if (!normalizedRating) {
    return { success: false, error: "Rating must be between 1 and 5", code: "INVALID_RATING" };
  }

  if (!trimmedComment) {
    return { success: false, error: "Comment is required", code: "INVALID_COMMENT" };
  }

  try {
    const existingQuery = query(
      collection(db, "reviews"),
      where("productId", "==", productId),
      where("userId", "==", userId),
      limit(1)
    );

    const existingSnap = await getDocs(existingQuery);

    if (!existingSnap.empty) {
      return {
        success: false,
        error: "You already reviewed this product",
        code: "REVIEW_EXISTS",
        review: mapReviewSnapshot(existingSnap.docs[0]),
      };
    }

    const now = new Date();
    const record = {
      productId,
      userId,
      username: reviewPayload.username || "Anonymous",
      userImage: reviewPayload.userImage || "",
      rating: normalizedRating,
      comment: trimmedComment,
      createdAt: now,
      lastUpdatedAt: null,
    };

    // One document per customer and product (firestore.rules).
    const docRef = doc(db, "reviews", `${productId}__${userId}`);
    await setDoc(docRef, record);

    return {
      success: true,
      review: {
        id: docRef.id,
        ...record,
      },
    };
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || "Failed to add review",
      code: "CREATE_FAILED",
    };
  }
};

/**
 * Update an existing review (owner only)
 */
export const updateProductReview = async (
  reviewId: string,
  userId: string,
  updatedPayload: Partial<AddReviewPayload>
): Promise<ReviewMutationResult> => {
  if (!userId) {
    return { success: false, error: "Missing userId", code: "MISSING_USER" };
  }

  if (!reviewId) {
    return { success: false, error: "Missing reviewId", code: "MISSING_REVIEW" };
  }

  try {
    const reviewRef = doc(db, "reviews", reviewId);
    const reviewSnap = await getDoc(reviewRef);

    if (!reviewSnap.exists()) {
      return { success: false, error: "Review not found", code: "REVIEW_NOT_FOUND" };
    }

    const existing = mapReviewSnapshot(reviewSnap);

    if (existing.userId !== userId) {
      return { success: false, error: "You can only edit your own review", code: "FORBIDDEN" };
    }

    const nextRating = updatedPayload.rating !== undefined ? normalizeRating(updatedPayload.rating) : normalizeRating(existing.rating);
    if (!nextRating) {
      return { success: false, error: "Rating must be between 1 and 5", code: "INVALID_RATING" };
    }

    const nextComment = updatedPayload.comment !== undefined
      ? (updatedPayload.comment || "").trim()
      : existing.comment;

    if (!nextComment) {
      return { success: false, error: "Comment is required", code: "INVALID_COMMENT" };
    }

    const updateData = {
      rating: nextRating,
      comment: nextComment,
      lastUpdatedAt: new Date(),
    };

    await updateDoc(reviewRef, updateData);

    return {
      success: true,
      review: {
        ...existing,
        ...updateData,
      },
    };
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || "Failed to update review",
      code: "UPDATE_FAILED",
    };
  }
};

/**
 * Delete a review (owner only)
 */
export const deleteProductReview = async (
  reviewId: string,
  userId: string
): Promise<DeleteReviewResult> => {
  if (!userId) {
    return { success: false, error: "Missing userId", code: "MISSING_USER" };
  }

  if (!reviewId) {
    return { success: false, error: "Missing reviewId", code: "MISSING_REVIEW" };
  }

  try {
    const reviewRef = doc(db, "reviews", reviewId);
    const reviewSnap = await getDoc(reviewRef);

    if (!reviewSnap.exists()) {
      return { success: false, error: "Review not found", code: "REVIEW_NOT_FOUND" };
    }

    const existing = mapReviewSnapshot(reviewSnap);

    if (existing.userId !== userId) {
      return { success: false, error: "You can only delete your own review", code: "FORBIDDEN" };
    }

    await deleteDoc(reviewRef);

    return { success: true };
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || "Failed to delete review",
      code: "DELETE_FAILED",
    };
  }
};
