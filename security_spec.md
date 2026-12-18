# Security Specification – What's on Calendar (Gelephu Mindfulness City)

## 1. Data Invariants
1. **Public Visibility Invariant**: Only events with `status == 'Approved'` may be read or listed by unauthenticated users or non-admin users. `Pending` and `Rejected` records are strictly isolated to verified admins.
2. **Pending-Only Submission Invariant**: Every public submission created in `/events/{eventId}` must begin with `status == 'Pending'`, `reviewNote == ''`, `reviewedAt == null`, and `createdAt == request.time`.
3. **Immutable Provenance Invariant**: `createdAt` and `submittedBy` cannot be altered after creation.
4. **Role & Email Verification Invariant**: Admin access requires a verified Firebase Google Auth token (`request.auth.token.email_verified == true`) matching the bootstrapped owner email OR membership in `/admins/{uid}`.
5. **Counter Isolation & Atomicity Invariant**: Public users may read only `/meta/stats` (integer counts only) to populate the Vetting badge. Non-admin increments to `/meta/stats` must be paired atomically with creating a brand-new `Pending` event document referenced by `lastEventId`.
6. **Strict Schema & Bounds Invariant**: All strings enforce exact `maxLength` bounds from `firebase-blueprint.json`, enums restrict `type` and `status`, regex guards enforce dates/times/URLs/IDs, and `hasOnly` rejects any shadow fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Approval on Create**: Public user writes `/events/e1` with `status: 'Approved'` -> MUST DENY.
2. **Pending Event Listing**: Public user executes `getDocs(collection(db, 'events'))` without `where('status', '==', 'Approved')` -> MUST DENY.
3. **Shadow Field Injection**: Public user adds `isFeatured: true` or `role: 'admin'` to `/events/e2` -> MUST DENY.
4. **Oversized Title / Description Poisoning**: Public user submits `title` with 500 chars or `description` with 50,000 chars -> MUST DENY.
5. **Invalid Document ID Poisoning**: Attacker creates `/events/bad$id with spaces` -> MUST DENY.
6. **Forged Timestamp**: Public user sends `createdAt: '2020-01-01T00:00:00Z'` instead of `serverTimestamp()` -> MUST DENY.
7. **Unverified Email Admin Spoof**: Attacker signs in with matching email string but `email_verified: false` -> MUST DENY.
8. **Non-Admin Approval Update**: Public or non-admin signed-in user updates `/events/e1` to `status: 'Approved'` -> MUST DENY.
9. **Non-Admin Event Delete**: Non-admin attempts `deleteDoc(doc(db, 'events', 'e1'))` -> MUST DENY.
10. **Inverted Date Range**: Submitter sends `startDate: '2027-02-10'`, `endDate: '2027-02-01'` -> MUST DENY.
11. **Fake Counter Inflation**: Attacker writes `/meta/stats` with `pendingCount: 99999` without creating a corresponding new `Pending` event -> MUST DENY.
12. **Self-Promotion to Admin**: Non-admin creates `/admins/{theirUid}` -> MUST DENY.
