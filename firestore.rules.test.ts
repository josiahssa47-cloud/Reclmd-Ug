/**
 * Security Rules Specification Verification Suite for RECLMD UG®
 * Validates the Dirty Dozen adversarial payloads defined in security_spec.md
 * against the Firestore Rules contract.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: 'products' | 'orders' | 'admins';
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Product Create',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isAdmin() requires verified Firebase Auth session.'
  },
  {
    id: 2,
    name: 'Non-Admin Verified User Product Delete',
    collection: 'products',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    reason: 'Only verified store admins may delete catalog items.'
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Product',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidProduct() enforces strict keys().hasOnly() blueprint.'
  },
  {
    id: 4,
    name: 'Unverified Admin Email Spoof',
    collection: 'products',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'isVerifiedUser() requires request.auth.token.email_verified == true.'
  },
  {
    id: 5,
    name: 'Oversized or Malformed Document ID',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId() rejects IDs > 128 chars or outside ^[a-zA-Z0-9_\\-]+$.'
  },
  {
    id: 6,
    name: 'Client Timestamp Tampering',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'createdAt and updatedAt must strictly equal request.time.'
  },
  {
    id: 7,
    name: 'Immutable ownerId / createdAt Mutation',
    collection: 'products',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'affectedKeys().hasOnly() excludes ownerId and createdAt.'
  },
  {
    id: 8,
    name: 'Guest Order Status Escalation',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Customer order creation requires status == "pending".'
  },
  {
    id: 9,
    name: 'Customer UID Spoofing on Order',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Unauthenticated orders must set customerUid == "guest".'
  },
  {
    id: 10,
    name: 'PII Order List Scraping',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list requires isBootstrappedAdmin() or existing().customerUid == request.auth.uid.'
  },
  {
    id: 11,
    name: 'PII Single Order Read by Non-Owner',
    collection: 'orders',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'allow get restricts PII documents to owner or admin.'
  },
  {
    id: 12,
    name: 'Unbounded or Empty Order Items Array',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidOrder() bounds items between 1 and 20 map entries.'
  }
];
