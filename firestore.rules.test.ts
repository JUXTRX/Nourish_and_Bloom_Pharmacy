/**
 * Security Rule Verification Matrix (Phase 0 TDD Specification)
 * Verifies that every Dirty Dozen adversarial payload is blocked by firestore.rules.
 */

export interface AdversarialTestCase {
  id: string;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_TESTS: AdversarialTestCase[] = [
  {
    id: 'DD-01',
    name: 'Privilege Escalation on Signup',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidUserCreate enforces role == "customer", loyaltyPoints == 0, totalSpent == 0.',
  },
  {
    id: 'DD-02',
    name: 'Ghost Field Shadow Update',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'affectedKeys().hasOnly() + data.keys().hasOnly() blocks unknown fields like isAdmin.',
  },
  {
    id: 'DD-03',
    name: 'Cross-User PII Read & Unscoped List',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list requires resource.data.userId == request.auth.uid || isAdmin().',
  },
  {
    id: 'DD-04',
    name: 'Arbitrary Loyalty Points Injection',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Loyalty updates by owner require getAfter() validation on newly created order at request.time.',
  },
  {
    id: 'DD-05',
    name: 'Unverified Email Write',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isVerifiedUser() mandates request.auth.token.email_verified == true.',
  },
  {
    id: 'DD-06',
    name: 'Admin Email Spoof',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() checks email_verified == true alongside email match or /admins/{uid} existence.',
  },
  {
    id: 'DD-07',
    name: 'Pre-Approved Prescription Spoof',
    collection: 'prescriptions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Customer prescription creation enforces status == "pending_review".',
  },
  {
    id: 'DD-08',
    name: 'Order Status Shortcutting / Terminal State Mutation',
    collection: 'orders',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Non-admin update only permits transitioning status == "placed" -> "cancelled".',
  },
  {
    id: 'DD-09',
    name: 'ID Poisoning',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId() enforces <= 128 chars and ^[a-zA-Z0-9_\\-]+$ regex.',
  },
  {
    id: 'DD-10',
    name: 'Timestamp Forgery',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'incoming().createdAt == request.time && incoming().updatedAt == request.time.',
  },
  {
    id: 'DD-11',
    name: 'Unbounded Array / Payload Exhaustion',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'items.size() >= 1 && items.size() <= 25 and string .size() bounds enforced.',
  },
  {
    id: 'DD-12',
    name: 'Review Impersonation & Invalid Rating',
    collection: 'reviews',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'userId == request.auth.uid and rating >= 1 && rating <= 5.',
  },
];
