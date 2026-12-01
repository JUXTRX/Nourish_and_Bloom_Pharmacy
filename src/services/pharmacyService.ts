import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  HERO_IMAGE_URL,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
} from '../models/catalogModel';
import {
  calculateOrderPointsEarned,
  computeLoyaltyTier,
  generateSafeId,
  sanitizeText,
} from '../models/pricingModel';
import {
  CartItem,
  ImportedProductInput,
  NotificationItem,
  Order,
  OrderStatus,
  PaymentMethod,
  Prescription,
  PrescriptionStatus,
  Product,
  Review,
  UserProfile,
} from '../models/types';
import {
  db,
  handleFirestoreError,
  OperationType,
} from './firebaseService';

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
  emailVerified: boolean,
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists() && emailVerified) {
      await setDoc(userRef, {
        uid,
        email: sanitizeText(email || 'user@nourishbloom.co.ke', 160),
        displayName: sanitizeText(
          displayName || email?.split('@')[0] || 'Customer',
          100,
        ),
        role: 'customer',
        loyaltyPoints: 0,
        loyaltyTier: 'Bronze',
        totalSpent: 0,
        emailNotifications: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function checkIsAdminDoc(uid: string): Promise<boolean> {
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export function subscribePublicProducts(
  isAdmin: boolean,
  onData: (products: Product[]) => void,
) {
  const prodQuery = isAdmin
    ? query(collection(db, 'products'))
    : query(collection(db, 'products'), where('active', '==', true));

  return onSnapshot(
    prodQuery,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Product));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    },
  );
}

export function subscribePublicReviews(onData: (reviews: Review[]) => void) {
  const revQuery = query(collection(db, 'reviews'), where('rating', '>=', 1));
  return onSnapshot(
    revQuery,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Review));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reviews');
    },
  );
}

export function subscribeUserScopedData(
  uid: string,
  isAdmin: boolean,
  callbacks: {
    onProfile: (p: UserProfile) => void;
    onPrescriptions: (list: Prescription[]) => void;
    onOrders: (list: Order[]) => void;
    onNotifications: (list: NotificationItem[]) => void;
    onCustomers?: (list: UserProfile[]) => void;
  },
): () => void {
  const unsubProfile = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (snap.exists()) callbacks.onProfile(snap.data() as UserProfile);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
    },
  );

  const rxQuery = isAdmin
    ? query(collection(db, 'prescriptions'))
    : query(collection(db, 'prescriptions'), where('userId', '==', uid));
  const unsubRx = onSnapshot(
    rxQuery,
    (snap) => {
      callbacks.onPrescriptions(snap.docs.map((d) => d.data() as Prescription));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'prescriptions');
    },
  );

  const ordQuery = isAdmin
    ? query(collection(db, 'orders'))
    : query(collection(db, 'orders'), where('userId', '==', uid));
  const unsubOrders = onSnapshot(
    ordQuery,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Order);
      list.sort((a, b) => (b.id > a.id ? 1 : -1));
      callbacks.onOrders(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    },
  );

  let personalNotifs: NotificationItem[] = [];
  let broadcastNotifs: NotificationItem[] = [];
  const syncNotifications = () => {
    const merged = [...personalNotifs, ...broadcastNotifs];
    merged.sort((a, b) => (b.id > a.id ? 1 : -1));
    callbacks.onNotifications(merged);
  };

  const unsubUserNotifs = onSnapshot(
    query(collection(db, 'notifications'), where('userId', '==', uid)),
    (snap) => {
      personalNotifs = snap.docs.map((d) => d.data() as NotificationItem);
      syncNotifications();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    },
  );

  const unsubPromoNotifs = onSnapshot(
    query(collection(db, 'notifications'), where('userId', '==', 'all')),
    (snap) => {
      broadcastNotifs = snap.docs.map((d) => d.data() as NotificationItem);
      syncNotifications();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    },
  );

  let unsubCustomers: (() => void) | undefined;
  if (isAdmin && callbacks.onCustomers) {
    unsubCustomers = onSnapshot(
      query(collection(db, 'users')),
      (snap) => {
        callbacks.onCustomers?.(snap.docs.map((d) => d.data() as UserProfile));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users');
      },
    );
  }

  return () => {
    unsubProfile();
    unsubRx();
    unsubOrders();
    unsubUserNotifs();
    unsubPromoNotifs();
    unsubCustomers?.();
  };
}

export async function seedDefaultCatalogIfEmpty(adminUid: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, 'products')));
  if (!snap.empty) return false;
  await seedDefaultCatalog(adminUid);
  return true;
}

export async function seedDefaultCatalog(adminUid: string): Promise<void> {
  const batch = writeBatch(db);
  INITIAL_PRODUCTS.forEach((p) => {
    batch.set(doc(db, 'products', p.id), {
      ...p,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
  INITIAL_REVIEWS.forEach((r) => {
    batch.set(doc(db, 'reviews', r.id), {
      ...r,
      userId: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
  batch.set(doc(db, 'notifications', 'promo-welcome-client-discount'), {
    id: 'promo-welcome-client-discount',
    userId: 'all',
    type: 'promo',
    title: 'Nourish & Bloom 10% Client Advantage',
    message:
      'Every online formulation reflects our 10% member system pricing, plus earn loyalty points on every KES spent.',
    read: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function createProductInFirestore(
  payload: ImportedProductInput,
): Promise<string> {
  const id = payload.id || generateSafeId('prod');
  const fallbackImg =
    INITIAL_PRODUCTS.find((p) => p.category === payload.category)?.imageUrl ||
    HERO_IMAGE_URL;
  try {
    await setDoc(doc(db, 'products', id), {
      id,
      name: sanitizeText(payload.name, 120),
      brand: sanitizeText(payload.brand, 80),
      category: payload.category,
      dosageOrSize: sanitizeText(payload.dosageOrSize, 80),
      description: sanitizeText(payload.description, 1000),
      price: Math.max(1, payload.price),
      stock: Math.max(0, Math.round(payload.stock)),
      requiresPrescription: payload.requiresPrescription,
      ratingAvg: 5.0,
      reviewCount: 0,
      imageUrl: fallbackImg,
      active: true,
      featured: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `products/${id}`);
  }
}

export async function syncProductBatchToFirestore(
  rows: ImportedProductInput[],
): Promise<void> {
  const chunkSize = 400;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((row) => {
      const id = row.id || generateSafeId('prod');
      const fallbackImg =
        INITIAL_PRODUCTS.find((p) => p.category === row.category)?.imageUrl ||
        HERO_IMAGE_URL;
      batch.set(doc(db, 'products', id), {
        id,
        name: sanitizeText(row.name, 120),
        brand: sanitizeText(row.brand, 80),
        category: row.category,
        dosageOrSize: sanitizeText(row.dosageOrSize, 80),
        description: sanitizeText(row.description, 1000),
        price: Math.max(1, row.price),
        stock: Math.max(0, Math.round(row.stock)),
        requiresPrescription: row.requiresPrescription,
        ratingAvg: 5.0,
        reviewCount: 0,
        imageUrl: fallbackImg,
        active: true,
        featured: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  }
}

export async function adjustProductStockInFirestore(
  productId: string,
  nextStock: number,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      stock: Math.max(0, nextStock),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function toggleProductVisibilityInFirestore(
  productId: string,
  active: boolean,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function submitPrescriptionToFirestore(
  userId: string,
  payload: {
    patientName: string;
    doctorName: string;
    clinicName: string;
    medicationName: string;
    dosage: string;
    productId: string;
    fileName: string;
    fileType: string;
    previewDataUrl?: string;
    notes: string;
  },
): Promise<Prescription> {
  const rxId = generateSafeId('rx');
  const docData: Record<string, unknown> = {
    id: rxId,
    userId,
    patientName: sanitizeText(payload.patientName, 120),
    doctorName: sanitizeText(payload.doctorName, 120),
    medicationName: sanitizeText(payload.medicationName, 160),
    dosage: sanitizeText(payload.dosage, 80),
    fileName: sanitizeText(payload.fileName, 180),
    fileType: sanitizeText(payload.fileType, 60),
    status: 'pending_review',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (payload.clinicName) {
    docData.clinicName = sanitizeText(payload.clinicName, 120);
  }
  if (payload.productId) {
    docData.productId = sanitizeText(payload.productId, 128);
  }
  if (payload.previewDataUrl) {
    docData.previewDataUrl = payload.previewDataUrl.slice(0, 198000);
  }
  if (payload.notes) {
    docData.notes = sanitizeText(payload.notes, 500);
  }

  try {
    await setDoc(doc(db, 'prescriptions', rxId), docData);
    return {
      ...(docData as unknown as Prescription),
      id: rxId,
      userId,
      status: 'pending_review',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `prescriptions/${rxId}`);
  }
}

export async function submitProductReviewToFirestore(params: {
  userId: string;
  authorName: string;
  product: Product;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  updateProductInFirestore: boolean;
}): Promise<void> {
  const revId = generateSafeId('rev');
  const batch = writeBatch(db);
  batch.set(doc(db, 'reviews', revId), {
    id: revId,
    productId: params.product.id,
    userId: params.userId,
    authorName: sanitizeText(params.authorName, 80),
    rating: Math.min(5, Math.max(1, Math.round(params.rating))),
    title: sanitizeText(params.title, 120),
    comment: sanitizeText(params.comment, 800),
    verifiedPurchase: params.verifiedPurchase,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (params.updateProductInFirestore) {
    const nextCount = params.product.reviewCount + 1;
    const nextAvg = Number(
      (
        (params.product.ratingAvg * params.product.reviewCount +
          params.rating) /
        nextCount
      ).toFixed(2),
    );
    batch.update(doc(db, 'products', params.product.id), {
      ratingAvg: nextAvg,
      reviewCount: nextCount,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${revId}`);
  }
}

export async function placeOrderInFirestore(params: {
  userId: string;
  userEmail: string;
  profile: UserProfile | null;
  cart: CartItem[];
  firestoreProductIds: Set<string>;
  customerName: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  paymentLast4: string;
  pointsRedeemed: number;
  prescriptionId?: string;
}): Promise<Order> {
  const orderId = generateSafeId('ord');
  const trackingNumber = `NBL-${Math.floor(100000 + Math.random() * 900000)}`;
  const subtotal = Math.round(
    params.cart.reduce((s, i) => s + i.product.price * i.quantity, 0),
  );
  const discountAmount = Math.min(
    Math.floor(subtotal * 0.5),
    params.pointsRedeemed,
  );
  const total = Math.max(0, subtotal - discountAmount);
  const pointsEarned = calculateOrderPointsEarned(
    total,
    params.profile?.loyaltyTier || 'Bronze',
  );

  const orderItems = params.cart.slice(0, 25).map((item) => ({
    productId: item.product.id,
    name: sanitizeText(item.product.name, 120),
    brand: sanitizeText(item.product.brand, 80),
    category: item.product.category,
    price: item.product.price,
    quantity: item.quantity,
    requiresPrescription: item.product.requiresPrescription,
  }));

  const orderDoc: Record<string, unknown> = {
    id: orderId,
    userId: params.userId,
    customerName: sanitizeText(params.customerName, 120),
    customerEmail: sanitizeText(
      params.userEmail || 'customer@nourishbloom.co.ke',
      160,
    ),
    shippingAddress: sanitizeText(params.shippingAddress, 300),
    paymentMethod: params.paymentMethod,
    paymentLast4: sanitizeText(params.paymentLast4, 32),
    items: orderItems,
    subtotal,
    discountAmount,
    pointsRedeemed: params.pointsRedeemed,
    pointsEarned,
    total,
    trackingNumber,
    status: 'placed',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.prescriptionId) {
    orderDoc.prescriptionId = sanitizeText(params.prescriptionId, 128);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'orders', orderId), orderDoc);

  const currentPoints = params.profile?.loyaltyPoints || 0;
  const nextPoints = Math.max(
    0,
    currentPoints - params.pointsRedeemed + pointsEarned,
  );
  const nextSpent = Math.round((params.profile?.totalSpent || 0) + total);

  batch.update(doc(db, 'users', params.userId), {
    loyaltyPoints: nextPoints,
    loyaltyTier: computeLoyaltyTier(nextPoints),
    totalSpent: nextSpent,
    lastOrderId: orderId,
    updatedAt: serverTimestamp(),
  });

  params.cart.forEach((item) => {
    if (params.firestoreProductIds.has(item.product.id)) {
      const nextStock = Math.max(0, item.product.stock - item.quantity);
      if (nextStock < item.product.stock) {
        batch.update(doc(db, 'products', item.product.id), {
          stock: nextStock,
          updatedAt: serverTimestamp(),
        });
      }
    }
  });

  const notifId = generateSafeId('notif');
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: params.userId,
    type: 'order_update',
    title: `Order ${orderId} Confirmed`,
    message: `Your Nourish & Bloom order (KES ${total.toLocaleString('en-KE')}) is confirmed. Tracking: ${trackingNumber}.`,
    read: false,
    relatedOrderId: orderId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      ...(orderDoc as unknown as Order),
      id: orderId,
      trackingNumber,
      status: 'placed',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function updateCustomerProfileInFirestore(
  uid: string,
  updates: {
    displayName: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
    allergies: string;
    emailNotifications: boolean;
  },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeText(updates.displayName, 100),
      phone: sanitizeText(updates.phone, 32),
      address: sanitizeText(updates.address, 240),
      city: sanitizeText(updates.city, 80),
      postalCode: sanitizeText(updates.postalCode, 24),
      allergies: sanitizeText(updates.allergies, 300),
      emailNotifications: updates.emailNotifications,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function cancelOrderInFirestore(orderId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function markNotificationReadInFirestore(
  id: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function markAllNotificationsReadInFirestore(
  ids: string[],
): Promise<void> {
  if (ids.length === 0) return;
  const batch = writeBatch(db);
  ids.forEach((id) => {
    batch.update(doc(db, 'notifications', id), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function updateOrderStatusAsAdmin(
  order: Order,
  status: OrderStatus,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', order.id), {
    status,
    updatedAt: serverTimestamp(),
  });
  const notifId = generateSafeId('notif');
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: order.userId,
    type: 'order_update',
    title: `Order ${order.id} is now ${status}`,
    message: `Status update: Your pharmacy order (${order.trackingNumber || order.id}) moved to ${status}.`,
    read: false,
    relatedOrderId: order.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function reviewPrescriptionAsAdmin(
  rx: Prescription,
  status: PrescriptionStatus,
  notes: string,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'prescriptions', rx.id), {
    status,
    pharmacistNotes: sanitizeText(notes, 500),
    updatedAt: serverTimestamp(),
  });
  const notifId = generateSafeId('notif');
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: rx.userId,
    type: 'prescription_update',
    title:
      status === 'approved'
        ? `Prescription Approved: ${rx.medicationName}`
        : `Prescription Action Required: ${rx.medicationName}`,
    message: sanitizeText(notes, 400),
    read: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `prescriptions/${rx.id}`,
    );
  }
}

export async function publishPromoNotification(
  title: string,
  message: string,
): Promise<void> {
  const notifId = generateSafeId('promo');
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: 'all',
      type: 'promo',
      title: sanitizeText(title, 120),
      message: sanitizeText(message, 400),
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `notifications/${notifId}`,
    );
  }
}
