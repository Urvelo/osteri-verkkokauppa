import { collection, getDocs, query, where } from 'firebase/firestore/lite';

export async function getCustomerOrders(db, userId) {
  const snapshot = await getDocs(query(
    collection(db, 'orders'),
    where('userId', '==', userId),
  ));

  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
}
