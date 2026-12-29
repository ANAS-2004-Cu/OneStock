import { collection, DocumentData, getDocs, query, where } from 'firebase/firestore';
import { db } from './config';

// Orders are created and cancelled by the server (see server/src/orders.js).
interface OrdersResponse { success: boolean; orders: DocumentData[]; error?: string }

/**
 * Fetch orders for a specific user from Orders collection
 */
export const fetchUserOrders = async (userId: string): Promise<OrdersResponse> => {
  if (!userId) {
    return { success: false, orders: [], error: "Missing userId" };
  }

  try {
    const ordersRef = collection(db, "Orders");
    const userOrdersQuery = query(ordersRef, where("userId", "==", userId));
    const snapshot = await getDocs(userOrdersQuery);

    const orders = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() || {}),
    }));

    return { success: true, orders };
  } catch (error: any) {
    return {
      success: false,
      orders: [],
      error: error?.message || "Failed to load user orders",
    };
  }
};
