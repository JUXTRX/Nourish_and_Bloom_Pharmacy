/**
 * MVC Controller — Shopping Bag & Checkout Flow
 * Manages cart quantities, prescription linking, Firestore order creation, and backend stock decrement.
 */
import { useMemo, useState } from 'react';
import {
  CartItem,
  Order,
  PaymentMethod,
  Product,
  UserProfile,
} from '../models/types';
import { decrementBackendStock } from '../services/inventoryApiService';
import { placeOrderInFirestore } from '../services/pharmacyService';

export function useCartController(params: {
  userId?: string;
  userEmail?: string | null;
  profile: UserProfile | null;
  firestoreProductIds: Set<string>;
  onStockUpdated: () => void;
  onNotify: (msg: string) => void;
}) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const cartCount = useMemo(
    () => cart.reduce((s, item) => s + item.quantity, 0),
    [cart],
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((s, item) => s + item.product.price * item.quantity, 0),
    [cart],
  );

  const addToCart = (
    product: Product,
    quantity = 1,
    prescriptionId?: string,
  ) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? {
                ...i,
                quantity: Math.min(product.stock, i.quantity + quantity),
                prescriptionId: prescriptionId || i.prescriptionId,
              }
            : i,
        );
      }
      return [...prev, { product, quantity, prescriptionId }];
    });
    params.onNotify(`Added ${product.name} to your bag.`);
  };

  const updateCartQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.product.id === productId ? { ...i, quantity: qty } : i,
      ),
    );
  };

  const removeCartItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const placeOrder = async (payload: {
    customerName: string;
    shippingAddress: string;
    paymentMethod: PaymentMethod;
    paymentLast4: string;
    pointsRedeemed: number;
    prescriptionId?: string;
  }): Promise<Order> => {
    if (!params.userId) {
      throw new Error('Sign in required.');
    }
    const itemsToDecrement = cart.map((i) => ({
      productId: i.product.id,
      quantity: i.quantity,
    }));

    const order = await placeOrderInFirestore({
      userId: params.userId,
      userEmail: params.userEmail || 'customer@nourishbloom.co.ke',
      profile: params.profile,
      cart,
      firestoreProductIds: params.firestoreProductIds,
      customerName: payload.customerName,
      shippingAddress: payload.shippingAddress,
      paymentMethod: payload.paymentMethod,
      paymentLast4: payload.paymentLast4,
      pointsRedeemed: payload.pointsRedeemed,
      prescriptionId: payload.prescriptionId,
    });

    await decrementBackendStock(itemsToDecrement).catch(() => {
      // Non-fatal if static-only mode
    });
    params.onStockUpdated();
    setCart([]);
    return order;
  };

  return {
    cart,
    cartCount,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    checkoutOpen,
    setCheckoutOpen,
    addToCart,
    updateCartQty,
    removeCartItem,
    placeOrder,
  };
}
