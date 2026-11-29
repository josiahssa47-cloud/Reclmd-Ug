# RECLMD UG® Security Specification (Phase 0)

## 1. Data Invariants
1. **Catalog Integrity (`/products/{productId}`)**:
   - Anyone (including unauthenticated visitors) may read (`get`, `list`) products so the storefront renders without forcing login.
   - Only verified store admins (`isAdmin()`) may create, update, or delete products.
   - `ownerId` must match `request.auth.uid` on create and remain immutable on update.
   - `price` must be a non-negative number (`>= 0 && <= 100000000`).
   - `createdAt` is immutable and must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
2. **Order & PII Isolation (`/orders/{orderId}`)**:
   - Customers (including guests) may create an order only with `status == 'pending'`, valid bounded line items (`1 <= items.size() <= 20`), valid customer contact strings, and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
   - If signed in, `customerUid` must equal `request.auth.uid`; if unauthenticated, `customerUid` must equal `'guest'`.
   - Blanket order reads (`list` or `get`) by non-admins are strictly forbidden to prevent PII leaks (`customerName`, `customerPhone`, `deliveryAddress`).
   - Only verified admins (`isAdmin()`) or the authenticated owner of that order (`isSignedIn() && resource.data.customerUid == request.auth.uid`) may read an order.
   - Only verified admins (`isAdmin()`) may update or delete orders. Terminal statuses (`delivered`, `cancelled`) require explicit admin override.
3. **Admin Roles (`/admins/{uid}`)**:
   - Users cannot self-assign admin privileges.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Product Create**: Anonymous user attempts `setDoc(/products/p1, {...})`.
2. **Non-Admin Verified User Product Delete**: Signed-in shopper (`bob@example.com`) attempts `deleteDoc(/products/p1)`.
3. **Shadow Field Injection on Product**: Admin attempts to add `{ ..., featuredRank: 999 }` (`hasOnly` rejects).
4. **Unverified Admin Email Spoof**: User with matching admin email string but `email_verified: false` attempts product write.
5. **Resource Poisoning / Oversized Document ID**: Path `/products/<150-char-id>` or invalid characters (`$bad!`).
6. **Client Timestamp Tampering**: Client sends `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`.
7. **Immutable Field Mutation**: Update attempts to change `ownerId` or `createdAt` on an existing product.
8. **Guest Order Status Escalation**: Guest creates order with `status: 'confirmed'` or `'delivered'` instead of `'pending'`.
9. **Customer UID Spoofing on Order**: Unauthenticated guest sets `customerUid: 'victim_uid'` instead of `'guest'`.
10. **PII Order List Scraping**: Signed-in non-admin user queries `collection(db, 'orders')` without `where('customerUid', '==', uid)`.
11. **PII Single Order Read**: Non-admin user attempts `getDoc(/orders/other_users_order)`.
12. **Unbounded Order Array Poisoning**: Client submits order with `items: []` or `items.length > 20` or non-map first element.
