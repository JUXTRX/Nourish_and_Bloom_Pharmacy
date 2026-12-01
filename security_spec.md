# Vitalia Pharmacy Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Customer profiles (`/users/{userId}`), prescriptions (`/prescriptions/{prescriptionId}`), and orders (`/orders/{orderId}`) contain PII and medical data. Reads and queries (`get`, `list`) are strictly restricted to the owning `request.auth.uid` or a verified Admin.
2. **No Self-Assigned Privileges**: Users registering in `/users/{userId}` MUST set `role == 'customer'` and `loyaltyPoints == 0`, `totalSpent == 0`, `loyaltyTier == 'Bronze'`. Only an existing verified Admin can grant `'admin'` access or modify `role`.
3. **Atomic Loyalty Integrity**: Customers cannot arbitrarily inflate `loyaltyPoints` or `totalSpent`. Point balance updates on `/users/{userId}` by a customer are permitted ONLY inside an atomic `writeBatch` accompanied by a valid newly created order in `/orders/{lastOrderId}` verified via `existsAfter()` and `getAfter()`.
4. **Immutable Ownership & Timestamps**: `userId`, `uid`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` MUST match `request.time`.
5. **Terminal State Locking**: Once an order reaches `'delivered'` or `'cancelled'`, or a prescription reaches `'approved'` or `'rejected'`, non-admin users cannot modify the document.
6. **Inventory & Catalog Protection**: Only verified Admins can create, update prices/metadata, or delete `/products/{productId}`. Verified customers may atomically decrement `stock` on checkout (`stock >= 0`, `stock < existing().stock`) when accompanied by a newly created order or admin adjustment.
7. **Strict Shape & Size Bounds**: Every document write validates required keys (`hasAll`), allowed keys (`hasOnly`), field types, regex ID guards, and upper `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on Signup**: `POST /users/attacker` with `{ role: 'admin', loyaltyPoints: 50000 }`. Expected: `PERMISSION_DENIED`.
2. **Ghost Field Shadow Update**: `PATCH /users/user1` with `{ displayName: 'Alice', isAdmin: true }`. Expected: `PERMISSION_DENIED`.
3. **Cross-User PII Read**: `GET /users/victim` or `LIST /orders` without `where('userId', '==', uid)`. Expected: `PERMISSION_DENIED`.
4. **Arbitrary Loyalty Points Injection**: `PATCH /users/user1` with `{ loyaltyPoints: 999999 }` without an atomic order batch. Expected: `PERMISSION_DENIED`.
5. **Unverified Email Write**: Creating an order or review with `request.auth.token.email_verified == false`. Expected: `PERMISSION_DENIED`.
6. **Admin Email Spoof**: Accessing admin routes with `email == 'nwangeci016@gmail.com'` and `email_verified == false`. Expected: `PERMISSION_DENIED`.
7. **Pre-Approved Prescription Spoof**: `POST /prescriptions/rx1` with `{ status: 'approved', userId: uid }`. Expected: `PERMISSION_DENIED`.
8. **Order Status Shortcutting**: Customer `PATCH /orders/ord1` setting `{ status: 'delivered' }` or modifying a cancelled order. Expected: `PERMISSION_DENIED`.
9. **ID Poisoning**: Creating `/products/` with a 1,500-character ID or invalid symbols (`../admin`). Expected: `PERMISSION_DENIED`.
10. **Timestamp Forgery**: Creating an order with backdated `createdAt` (`2020-01-01`). Expected: `PERMISSION_DENIED`.
11. **Unbounded Array / Payload Exhaustion**: Submitting an order with 50 items or a 500KB `notes` string. Expected: `PERMISSION_DENIED`.
12. **Review Impersonation**: Creating a review with `userId: 'otherUser'` or `rating: 99`. Expected: `PERMISSION_DENIED`.
