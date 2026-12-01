/**
 * MVC Model Layer — Storefront Catalog Constants & Seed Data
 * Defines category themes, department hero imagery, and starter KES dispensary SKUs.
 */
import type {
  CategoryTheme,
  InternalPricingRecord,
  NavCategory,
  Product,
  Review,
} from './types.ts';
import { computeNourishPricePositioning } from './pricingModel.ts';

export const HERO_IMAGE_URL =
  '/src/assets/images/hero_pharmacy_counter_1796024927859.jpg';
export const BRAND_LOGO_URL = '/assets/aistudio/image_d1ec1e31.png';

// Dedicated photography shown in the storefront hero when filtering by category
export const CATEGORY_HERO_IMAGES: Record<NavCategory, string> = {
  all: HERO_IMAGE_URL,
  beauty: '/src/assets/images/cat_beauty_serum_1796024928820.jpg',
  medication: '/src/assets/images/cat_medication_relief_1796024928991.jpg',
  kids: '/src/assets/images/cat_kids_vitamins_1796024928733.jpg',
  supplements: '/src/assets/images/cat_supplements_botanical_1796024929336.jpg',
  prescription: '/src/assets/images/cat_prescription_care_1796024930517.jpg',
};

export const CATEGORY_THEMES: Record<NavCategory, CategoryTheme> = {
  all: {
    id: 'all',
    label: 'Nourish & Bloom Dispensary',
    shortLabel: 'All',
    description:
      'Complete clinical dispensary, skincare, pediatric essentials, and botanical nutrition.',
    navBg: 'bg-[#0369A1]',
    navBorder: 'border-[#075985]',
    accentBg: 'bg-[#DB2777]',
    accentHover: 'hover:bg-[#BE185D]',
    accentText: 'text-[#0369A1]',
    softSurface: 'bg-sky-50/70',
    ringColor: 'focus:ring-[#0369A1]',
  },
  beauty: {
    id: 'beauty',
    label: 'Beauty Products',
    shortLabel: 'Beauty',
    description:
      'Dermatologist-tested serums, barrier creams, and daily mineral photoprotection.',
    navBg: 'bg-[#BE185D]',
    navBorder: 'border-[#9D174D]',
    accentBg: 'bg-[#DB2777]',
    accentHover: 'hover:bg-[#BE185D]',
    accentText: 'text-[#BE185D]',
    softSurface: 'bg-pink-50',
    ringColor: 'focus:ring-[#BE185D]',
  },
  medication: {
    id: 'medication',
    label: 'Medication',
    shortLabel: 'Medication',
    description:
      'Fast-acting over-the-counter relief for pain, allergies, fever, and hydration.',
    navBg: 'bg-[#0369A1]',
    navBorder: 'border-[#075985]',
    accentBg: 'bg-[#0284C7]',
    accentHover: 'hover:bg-[#0369A1]',
    accentText: 'text-[#0369A1]',
    softSurface: 'bg-sky-50',
    ringColor: 'focus:ring-[#0369A1]',
  },
  kids: {
    id: 'kids',
    label: 'Little Bloomers · Kids Care',
    shortLabel: 'Kids',
    description:
      'Cheerful, dye-free pediatric vitamins, elderberry immune gummies, and gentle infant care trusted by parents.',
    navBg: 'bg-[#0891B2]',
    navBorder: 'border-[#0E7490]',
    accentBg: 'bg-[#F97316]',
    accentHover: 'hover:bg-[#EA580C]',
    accentText: 'text-[#0E7490]',
    softSurface: 'bg-sky-50',
    ringColor: 'focus:ring-[#0891B2]',
  },
  supplements: {
    id: 'supplements',
    label: 'Health & Nutrition',
    shortLabel: 'Supplements',
    description:
      'Bioavailable omega-3 softgels, chelated magnesium, and multi-strain probiotics.',
    navBg: 'bg-[#047857]',
    navBorder: 'border-[#065F46]',
    accentBg: 'bg-[#059669]',
    accentHover: 'hover:bg-[#047857]',
    accentText: 'text-[#047857]',
    softSurface: 'bg-emerald-50',
    ringColor: 'focus:ring-[#047857]',
  },
  prescription: {
    id: 'prescription',
    label: 'Prescription Rx',
    shortLabel: 'Prescriptions',
    description:
      'Licensed pharmacist fulfillment requiring a verified digital prescription upload.',
    navBg: 'bg-[#4338CA]',
    navBorder: 'border-[#3730A3]',
    accentBg: 'bg-[#4338CA]',
    accentHover: 'hover:bg-[#3730A3]',
    accentText: 'text-[#4338CA]',
    softSurface: 'bg-indigo-50',
    ringColor: 'focus:ring-[#4338CA]',
  },
};

export const CATEGORY_NAV_ITEMS: NavCategory[] = [
  'beauty',
  'medication',
  'kids',
  'supplements',
  'prescription',
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-beauty-serum',
    name: 'Aurora Hyaluronic Dew Serum',
    brand: 'Aurora Derm',
    category: 'beauty',
    description:
      'Multi-molecular hyaluronic acid serum paired with panthenol B5 to deeply hydrate compromised skin barriers without fragrance or silicones.',
    dosageOrSize: '30 ml Dropper',
    price: 2650,
    stock: 46,
    requiresPrescription: false,
    ratingAvg: 4.9,
    reviewCount: 2,
    imageUrl: '/src/assets/images/cat_beauty_serum_1796024928820.jpg',
    active: true,
    featured: true,
  },
  {
    id: 'prod-beauty-cream',
    name: 'Ceramide Barrier Restorative Cream',
    brand: 'Aurora Derm',
    category: 'beauty',
    description:
      'Triple-ceramide clinical moisturizer formulated for dry, reactive, and post-treatment skin.',
    dosageOrSize: '50 ml Jar',
    price: 2290,
    stock: 34,
    requiresPrescription: false,
    ratingAvg: 4.8,
    reviewCount: 1,
    imageUrl: '/src/assets/images/cat_beauty_serum_1796024928820.jpg',
    active: true,
    featured: false,
  },
  {
    id: 'prod-beauty-spf',
    name: 'Mineral Broad-Spectrum SPF 50 Fluid',
    brand: 'Solis Clinical',
    category: 'beauty',
    description:
      'Sheer non-nano zinc oxide daily sunscreen with niacinamide to calm redness and leave zero white cast.',
    dosageOrSize: '50 ml Fluid',
    price: 1890,
    stock: 58,
    requiresPrescription: false,
    ratingAvg: 4.7,
    reviewCount: 1,
    imageUrl: '/src/assets/images/cat_beauty_serum_1796024928820.jpg',
    active: true,
    featured: false,
  },
  {
    id: 'prod-med-ibuprofen',
    name: 'Rapid Relief Ibuprofen 200mg',
    brand: 'Remedy+',
    category: 'medication',
    description:
      'Coated fast-dissolving ibuprofen tablets for tension headaches, joint soreness, and fever reduction.',
    dosageOrSize: '100 Coated Tablets',
    price: 680,
    stock: 112,
    requiresPrescription: false,
    ratingAvg: 4.8,
    reviewCount: 1,
    imageUrl: '/src/assets/images/cat_medication_relief_1796024928991.jpg',
    active: true,
    featured: true,
  },
  {
    id: 'prod-med-allergy',
    name: 'ClearBreath 24-Hr Non-Drowsy Allergy',
    brand: 'Remedy+',
    category: 'medication',
    description:
      'Second-generation antihistamine (Cetirizine HCl 10mg) providing full-day seasonal allergy and sinus relief.',
    dosageOrSize: '60 Tablets',
    price: 920,
    stock: 65,
    requiresPrescription: false,
    ratingAvg: 4.6,
    reviewCount: 1,
    imageUrl: '/src/assets/images/cat_medication_relief_1796024928991.jpg',
    active: true,
    featured: false,
  },
  {
    id: 'prod-med-electrolytes',
    name: 'Clinical Oral Rehydration Salts',
    brand: 'HydraCare',
    category: 'medication',
    description:
      'WHO-ratio sodium, potassium, and glucose hydration sachets for rapid recovery from dehydration.',
    dosageOrSize: '20 Citrus Sachets',
    price: 540,
    stock: 80,
    requiresPrescription: false,
    ratingAvg: 4.9,
    reviewCount: 0,
    imageUrl: '/src/assets/images/cat_medication_relief_1796024928991.jpg',
    active: true,
    featured: false,
  },
  {
    id: 'prod-kids-vitd',
    name: 'Little Sunshine Pediatric Vitamin D3 Drops',
    brand: 'Little Sunshine',
    category: 'kids',
    description:
      'Organic MCT-oil suspended Vitamin D3 drops delivering 400 IU per drop for infant bone and immune development.',
    dosageOrSize: '60 ml Amber Dropper',
    price: 1250,
    stock: 42,
    requiresPrescription: false,
    ratingAvg: 5.0,
    reviewCount: 1,
    imageUrl: '/src/assets/images/cat_kids_vitamins_1796024928733.jpg',
    active: true,
    featured: true,
  },
  {
    id: 'prod-kids-gummies',
    name: 'Happy Shields Kids Elderberry Gummies',
    brand: 'Happy Shields',
    category: 'kids',
    description:
      'Pectin-based elderberry, vitamin C, and chelated zinc gummies crafted without artificial dyes or corn syrup.',
    dosageOrSize: '60 Gummies · Age 2+',
    price: 1480,
    stock: 54,
    requiresPrescription: false,
    ratingAvg: 4.8,
    reviewCount: 1,
    imageUrl: '/src/assets/images/cat_kids_vitamins_1796024928733.jpg',
    active: true,
    featured: false,
  },
  {
    id: 'prod-kids-fever',
    name: 'GentleCare Infant Acetaminophen Suspension',
    brand: 'GentleCare',
    category: 'kids',
    description:
      'Dye-free pediatric oral suspension with precision dosing syringe for gentle infant fever and teething comfort.',
    dosageOrSize: '120 ml Bottle',
    price: 495,
    stock: 38,
    requiresPrescription: false,
    ratingAvg: 4.7,
    reviewCount: 0,
    imageUrl: '/src/assets/images/cat_kids_vitamins_1796024928733.jpg',
    active: true,
    featured: false,
  },
  {
    id: 'prod-supp-omega',
    name: 'Natura Wild-Caught Omega-3 Softgels',
    brand: 'Natura',
    category: 'supplements',
    description:
      'Molecularly distilled Alaskan fish oil delivering 1200mg EPA & DHA per serving for cardiovascular and cognitive health.',
    dosageOrSize: '60 Softgels',
    price: 2350,
    stock: 72,
    requiresPrescription: false,
    ratingAvg: 4.9,
    reviewCount: 1,
    imageUrl: '/src/assets/images/cat_supplements_botanical_1796024929336.jpg',
    active: true,
    featured: true,
  },
  {
    id: 'prod-supp-magnesium',
    name: 'Daily Magnesium Glycinate + Citrate',
    brand: 'Natura',
    category: 'supplements',
    description:
      'High-absorption chelated magnesium complex supporting restorative sleep, muscle recovery, and calm nervous system function.',
    dosageOrSize: '120 Capsules · 250mg',
    price: 1980,
    stock: 61,
    requiresPrescription: false,
    ratingAvg: 4.8,
    reviewCount: 1,
    imageUrl: '/src/assets/images/cat_supplements_botanical_1796024929336.jpg',
    active: true,
    featured: false,
  },
  {
    id: 'prod-supp-probiotic',
    name: 'Tri-Strain Clinical Probiotic 30B CFU',
    brand: 'BiomeLab',
    category: 'supplements',
    description:
      'Delayed-release acid-resistant capsules formulated with Lactobacillus and Bifidobacterium strains for digestive balance.',
    dosageOrSize: '30 Delayed Capsules',
    price: 2790,
    stock: 29,
    requiresPrescription: false,
    ratingAvg: 4.7,
    reviewCount: 0,
    imageUrl: '/src/assets/images/cat_supplements_botanical_1796024929336.jpg',
    active: true,
    featured: false,
  },
  {
    id: 'prod-rx-amoxicillin',
    name: 'Amoxicillin 500mg Capsules',
    brand: 'PharmaCare Rx',
    category: 'prescription',
    description:
      'Broad-spectrum penicillin-class antibiotic dispensed strictly upon pharmacist verification of a valid physician prescription.',
    dosageOrSize: '30 Capsules · Rx Only',
    price: 890,
    stock: 40,
    requiresPrescription: true,
    ratingAvg: 4.9,
    reviewCount: 1,
    imageUrl: '/src/assets/images/cat_prescription_care_1796024930517.jpg',
    active: true,
    featured: true,
  },
  {
    id: 'prod-rx-atorvastatin',
    name: 'Atorvastatin 40mg Film-Coated Tablets',
    brand: 'PharmaCare Rx',
    category: 'prescription',
    description:
      'Cardiovascular lipid-lowering statin therapy supplied in a tamper-evident 90-day clinical dispensary bottle.',
    dosageOrSize: '90 Tablets · Rx Only',
    price: 1650,
    stock: 35,
    requiresPrescription: true,
    ratingAvg: 4.8,
    reviewCount: 0,
    imageUrl: '/src/assets/images/cat_prescription_care_1796024930517.jpg',
    active: true,
    featured: false,
  },
  {
    id: 'prod-rx-lisinopril',
    name: 'Lisinopril 10mg Daily Tablets',
    brand: 'PharmaCare Rx',
    category: 'prescription',
    description:
      'ACE inhibitor hypertension therapy verified by our clinical pharmacy team before sealed courier dispatch.',
    dosageOrSize: '30 Tablets · Rx Only',
    price: 760,
    stock: 52,
    requiresPrescription: true,
    ratingAvg: 4.9,
    reviewCount: 0,
    imageUrl: '/src/assets/images/cat_prescription_care_1796024930517.jpg',
    active: true,
    featured: false,
  },
];

// Strictly internal admin-only pricing baseline (competitor figures never exposed in customer views)
export function buildDefaultInternalPricingMap(): Record<
  string,
  InternalPricingRecord
> {
  const map: Record<string, InternalPricingRecord> = {};
  INITIAL_PRODUCTS.forEach((p, idx) => {
    const regCost = Math.round(p.price * (idx % 5 === 0 ? 0.82 : 0.68));
    const regPrice = Math.round(p.price * 0.78);
    const computed = computeNourishPricePositioning({
      registerPrice: regPrice,
      registerCost: regCost,
      fallbackPrice: p.price,
    });
    map[p.id] = {
      productId: p.id,
      ...computed,
      systemPrice: p.price,
    };
  });
  return map;
}

export const INITIAL_REVIEWS: Review[] = [
  {
    id: 'rev-seed-1',
    productId: 'prod-beauty-serum',
    userId: 'seed-customer-1',
    authorName: 'Claire Wanjiku',
    rating: 5,
    title: 'Zero irritation on sensitive skin',
    comment:
      'Absorbs within seconds and noticeably calmed dry patches around my cheeks within four days of morning use.',
    verifiedPurchase: true,
  },
  {
    id: 'rev-seed-2',
    productId: 'prod-beauty-serum',
    userId: 'seed-customer-2',
    authorName: 'Daniel Ochieng',
    rating: 5,
    title: 'Clean clinical texture',
    comment:
      'No heavy fragrance and pairs smoothly under mineral SPF without pilling.',
    verifiedPurchase: true,
  },
  {
    id: 'rev-seed-3',
    productId: 'prod-med-ibuprofen',
    userId: 'seed-customer-3',
    authorName: 'Priya Shah',
    rating: 5,
    title: 'Fast relief, easy to swallow',
    comment:
      'Coated tablets work quickly for migraines and travel aches. Arrived sealed with crisp batch expiration dates.',
    verifiedPurchase: true,
  },
  {
    id: 'rev-seed-4',
    productId: 'prod-kids-vitd',
    userId: 'seed-customer-4',
    authorName: 'Hannah Kamau',
    rating: 5,
    title: 'Pediatrician recommended dropper',
    comment:
      'Easy single-drop dosing without mess. Great peace of mind for our toddler.',
    verifiedPurchase: true,
  },
  {
    id: 'rev-seed-5',
    productId: 'prod-supp-omega',
    userId: 'seed-customer-5',
    authorName: 'Marcus Mutua',
    rating: 5,
    title: 'Fresh softgels with no aftertaste',
    comment:
      'High EPA/DHA concentration in amber glass packaging. Best omega supplement I have ordered online.',
    verifiedPurchase: true,
  },
  {
    id: 'rev-seed-6',
    productId: 'prod-rx-amoxicillin',
    userId: 'seed-customer-6',
    authorName: 'Elena Mwangi',
    rating: 5,
    title: 'Smooth prescription verification',
    comment:
      'Uploaded my clinic script at 9 AM, pharmacist verified it in under 25 minutes, and rider delivered same afternoon.',
    verifiedPurchase: true,
  },
];
