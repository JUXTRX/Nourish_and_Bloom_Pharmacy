/**
 * MVC Controller — Customer Profile, Prescriptions, Orders & Alerts
 * Subscribes to authenticated Firestore user-scoped collections and handles Rx/profile updates.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  NotificationItem,
  Order,
  Prescription,
  UserProfile,
} from '../models/types';
import {
  cancelOrderInFirestore,
  markAllNotificationsReadInFirestore,
  markNotificationReadInFirestore,
  submitPrescriptionToFirestore,
  subscribeUserScopedData,
  updateCustomerProfileInFirestore,
} from '../services/pharmacyService';

export function useCustomerController(params: {
  userId?: string;
  authReady: boolean;
  isAdmin: boolean;
  onNotify: (msg: string) => void;
}) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [allCustomers, setAllCustomers] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (!params.authReady || !params.userId) {
      setProfile(null);
      setPrescriptions([]);
      setOrders([]);
      setNotifications([]);
      setAllCustomers([]);
      return;
    }

    return subscribeUserScopedData(params.userId, params.isAdmin, {
      onProfile: setProfile,
      onPrescriptions: setPrescriptions,
      onOrders: setOrders,
      onNotifications: setNotifications,
      onCustomers: params.isAdmin ? setAllCustomers : undefined,
    });
  }, [params.authReady, params.userId, params.isAdmin]);

  const hasPurchasedProduct = useCallback(
    (productId: string) =>
      orders.some((o) => o.items.some((i) => i.productId === productId)),
    [orders],
  );

  const submitPrescription = async (payload: {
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
  }): Promise<Prescription> => {
    if (!params.userId) throw new Error('Sign in required.');
    const rx = await submitPrescriptionToFirestore(params.userId, payload);
    params.onNotify('Prescription uploaded for pharmacist verification.');
    return rx;
  };

  const updateProfile = async (updates: {
    displayName: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
    allergies: string;
    emailNotifications: boolean;
  }) => {
    if (!params.userId) return;
    await updateCustomerProfileInFirestore(params.userId, updates);
    params.onNotify('Profile preferences updated.');
  };

  const cancelOrder = async (orderId: string) => {
    await cancelOrderInFirestore(orderId);
    params.onNotify(`Order ${orderId} cancelled.`);
  };

  const markNotificationRead = async (id: string) => {
    if (!params.userId) return;
    const target = notifications.find((n) => n.id === id);
    if (!target || target.userId === 'all') return;
    await markNotificationReadInFirestore(id);
  };

  const markAllNotificationsRead = async () => {
    if (!params.userId) return;
    const personalUnreadIds = notifications
      .filter((n) => !n.read && n.userId === params.userId)
      .map((n) => n.id);
    await markAllNotificationsReadInFirestore(personalUnreadIds);
  };

  return {
    profile,
    prescriptions,
    orders,
    notifications,
    allCustomers,
    hasPurchasedProduct,
    submitPrescription,
    updateProfile,
    cancelOrder,
    markNotificationRead,
    markAllNotificationsRead,
  };
}
