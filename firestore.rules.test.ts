/**
 * Security Rules Specification & Dirty Dozen Verification Suite
 * Covers the 12 adversarial payloads defined in security_spec.md against
 * /timeRecords/{recordId} and /admins/{adminId}.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  docId: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  mitigationRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Create',
    collection: 'timeRecords',
    docId: 'owner1_2026-12-07_jhay',
    operation: 'create',
    auth: null,
    payload: { employee: 'Jhay', status: 'working' },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'isVerifiedUser() requires request.auth != null',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    collection: 'timeRecords',
    docId: 'owner1_2026-12-07_jhay',
    operation: 'create',
    auth: { uid: 'owner1', email: 'almanzormai@gmail.com', email_verified: false },
    payload: { ownerId: 'owner1', employee: 'Jhay', status: 'working' },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'isVerifiedUser() requires request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Create',
    collection: 'timeRecords',
    docId: 'victim_2026-12-07_jhay',
    operation: 'create',
    auth: { uid: 'attacker', email: 'attacker@example.com', email_verified: true },
    payload: { ownerId: 'victim', employee: 'Jhay', status: 'working' },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'incoming().ownerId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Shadow / Ghost Field Injection',
    collection: 'timeRecords',
    docId: 'owner1_2026-12-07_jhay',
    operation: 'create',
    auth: { uid: 'owner1', email: 'owner1@example.com', email_verified: true },
    payload: { ownerId: 'owner1', employee: 'Jhay', status: 'working', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'data.keys().hasOnly([...]) rejects undeclared ghost keys',
  },
  {
    id: 5,
    name: 'Invalid Employee Name Injection',
    collection: 'timeRecords',
    docId: 'owner1_2026-12-07_hacker',
    operation: 'create',
    auth: { uid: 'owner1', email: 'owner1@example.com', email_verified: true },
    payload: { ownerId: 'owner1', employee: 'Hacker', status: 'working' },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: "data.employee in ['Jhay', 'Bong']",
  },
  {
    id: 6,
    name: 'Document ID Poisoning',
    collection: 'timeRecords',
    docId: 'x'.repeat(200),
    operation: 'create',
    auth: { uid: 'owner1', email: 'owner1@example.com', email_verified: true },
    payload: { ownerId: 'owner1', employee: 'Jhay', status: 'working' },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'isValidId(recordId) enforces size <= 128 and regex ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 7,
    name: 'Client Timestamp Forgery',
    collection: 'timeRecords',
    docId: 'owner1_2026-12-07_jhay',
    operation: 'create',
    auth: { uid: 'owner1', email: 'owner1@example.com', email_verified: true },
    payload: { ownerId: 'owner1', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 8,
    name: 'Immutable Owner Reassignment on Update',
    collection: 'timeRecords',
    docId: 'owner1_2026-12-07_jhay',
    operation: 'update',
    auth: { uid: 'owner1', email: 'owner1@example.com', email_verified: true },
    payload: { ownerId: 'otherUser' },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'hasImmutableTimeRecordCore() enforces incoming().ownerId == existing().ownerId',
  },
  {
    id: 9,
    name: 'Value Poisoning on Whitelisted Key',
    collection: 'timeRecords',
    docId: 'owner1_2026-12-07_jhay',
    operation: 'update',
    auth: { uid: 'owner1', email: 'owner1@example.com', email_verified: true },
    payload: { status: 'on_break_1', break1In: 'malicious_string' },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'isValidTimeRecord(incoming()) enforces isValidOptionalEpochMs(data.break1In)',
  },
  {
    id: 10,
    name: 'Terminal State Tampering After Log Out',
    collection: 'timeRecords',
    docId: 'owner1_2026-12-07_jhay',
    operation: 'update',
    auth: { uid: 'owner1', email: 'owner1@example.com', email_verified: true },
    payload: { status: 'working', logoutAt: null },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'Terminal state logged_out blocks non-admin updates',
  },
  {
    id: 11,
    name: 'Cross-Tenant List Query Scraping',
    collection: 'timeRecords',
    docId: '*',
    operation: 'list',
    auth: { uid: 'attacker', email: 'attacker@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'allow list requires existing().ownerId == request.auth.uid || isAdmin()',
  },
  {
    id: 12,
    name: 'Self-Assigned Admin Role Escalation',
    collection: 'admins',
    docId: 'attacker',
    operation: 'create',
    auth: { uid: 'attacker', email: 'attacker@example.com', email_verified: true },
    payload: { email: 'attacker@example.com' },
    expectedResult: 'PERMISSION_DENIED',
    mitigationRule: 'admins/{adminId} denies all client create/update/delete',
  },
];
