/**
 * MVC Model Layer — Core Domain Types
 * Shared TypeScript contracts used across models, controllers, views, and the Express backend.
 */

export type ProductCategory =
  | 'beauty'
  | 'medication'
  | 'kids'
  | 'supplements'
  | 'prescription';

export type NavCategory = 'all' | ProductCategory;

export type LoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

export type OrderStatus =
  | 'placed'
  | 'verified'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'credit_card' | 'digital_wallet' | 'local_bank';

export type PrescriptionStatus = 'pending_review' | 'approved' | 'rejected';

export type AppView =
  | 'storefront'
  | 'prescriptions'
  | 'orders'
  | 'loyalty'
  | 'account'
  | 'admin';

export interface AuthUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

export interface CategoryTheme {
  id: NavCategory;
  label: string;
  shortLabel: string;
  description: string;
  navBg: string;
  navBorder: string;
  accentBg: string;
  accentHover: string;
  accentText: string;
  softSurface: string;
  ringColor: string;
}

/**
 * Public-safe catalog product (NEVER contains competitor names or internal register costs).
 */
export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  description: string;
  dosageOrSize: string;
  price: number; // System Price in KES (with 10% client discount applied vs in-store list)
  stock: number;
  requiresPrescription: boolean;
  ratingAvg: number;
  reviewCount: number;
  imageUrl?: string;
  active: boolean;
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PricingRuleSource =
  | 'both_checked'
  | 'goodlife_only'
  | 'pharmaplus_only'
  | 'estimated_band'
  | 'manual';

/**
 * Strictly internal admin-only pricing benchmark record. Never published to storefront views.
 */
export interface InternalPricingRecord {
  productId: string;
  registerPrice?: number;
  registerCost?: number;
  goodlifePrice?: number;
  pharmaplusPrice?: number;
  systemPrice: number;
  inStoreListPrice: number;
  bandUplift?: number;
  indicativeMarginPct?: number;
  marginRisk: boolean;
  source: PricingRuleSource;
  guidanceNote: string;
}

export interface ImportedProductInput {
  id?: string;
  name: string;
  brand: string;
  category: ProductCategory;
  dosageOrSize: string;
  price: number;
  stock: number;
  requiresPrescription: boolean;
  description: string;
  internalPricing?: Omit<InternalPricingRecord, 'productId'>;
}

export interface CartItem {
  product: Product;
  quantity: number;
  prescriptionId?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'customer' | 'admin';
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  allergies?: string;
  loyaltyPoints: number;
  loyaltyTier: LoyaltyTier;
  totalSpent: number;
  lastOrderId?: string;
  emailNotifications: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Prescription {
  id: string;
  userId: string;
  patientName: string;
  doctorName: string;
  clinicName?: string;
  medicationName: string;
  dosage: string;
  productId?: string;
  fileName: string;
  fileType: string;
  previewDataUrl?: string;
  notes?: string;
  pharmacistNotes?: string;
  status: PrescriptionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  quantity: number;
  requiresPrescription: boolean;
}

export interface Order {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  paymentLast4?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  pointsRedeemed: number;
  pointsEarned: number;
  total: number;
  prescriptionId?: string;
  trackingNumber?: string;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: 'order_update' | 'prescription_update' | 'promo';
  title: string;
  message: string;
  read: boolean;
  relatedOrderId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
