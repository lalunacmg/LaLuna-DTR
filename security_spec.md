# Security Specification — LaLuna Grill & Cafe DTR

## 1. Data Invariants

1. **Tenant / Shop Isolation**: Every `timeRecords/{recordId}` document MUST carry an immutable `ownerId` matching `request.auth.uid` (and verified email). No signed-in user may read, list, update, or delete another shop owner's time records unless they are a verified system admin.
2. **Valid Staff & Schedule Domain**: `employee` MUST be strictly `"Jhay"` or `"Bong"`, `date` MUST match `YYYY-MM-DD`, `day` MUST be a valid weekday name, and `status` MUST be one of `working`, `on_break_1`, `on_break_2`, `on_break_3`, `logged_out`.
3. **Strict Schema Enforcement**: Documents MUST contain exact required keys and zero ghost/shadow fields (`hasAll` + `hasOnly`).
4. **Immutable Core Metadata**: Once created, `ownerId`, `date`, `day`, `employee`, and `createdAt` cannot be altered on standard updates.
5. **Server Timestamp Integrity**: `createdAt` MUST equal `request.time` on create; `updatedAt` MUST equal `request.time` on create and update.
6. **Terminal State Locking**: Once `status == "logged_out"`, standard terminal transitions are locked and cannot be mutated unless overridden by `isAdmin()`.
7. **Admin Registry Protection**: `/admins/{adminId}` is strictly read-only to self or existing admins; client-side writes are denied to prevent self-assigned role escalation.
8. **Document ID Hardening**: All single-document operations validate `recordId` and `adminId` via `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated Create**: Create `/timeRecords/uid_2026-12-07_jhay` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create `/timeRecords/uid_2026-12-07_jhay` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: Create `/timeRecords/other_2026-12-07_jhay` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Create or update a `TimeRecord` adding an undeclared field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Invalid Employee Injection**: Create a `TimeRecord` with `employee: "Hacker"` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Create a document with a 200-character or special-character document ID -> `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: Create a `TimeRecord` with a client-forged `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
8. **Owner Reassignment Update**: Update an existing `TimeRecord` attempting to mutate `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
9. **Value Poisoning**: Update `break1In` with a string `"malicious"` instead of a valid epoch number or null -> `PERMISSION_DENIED`.
10. **Terminal State Tampering**: Standard user attempts to update a record where `existing().status == "logged_out"` -> `PERMISSION_DENIED`.
11. **Cross-Tenant List / Scraping**: Authenticated user queries `timeRecords` belonging to another `ownerId` -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Authenticated user attempts to write `/admins/{ownUid}` -> `PERMISSION_DENIED`.
