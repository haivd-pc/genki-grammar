# Firestore Security Specification — Genki Grammar Map

## 1. Data Invariants
1. **Default Deny**: All unmapped paths and collection `list` queries are strictly denied (`allow read, write: if false`).
2. **Verified Google Identity**: Every read/write requires `request.auth != null`, `request.auth.token.email_verified == true`, and `userId == request.auth.uid`.
3. **PII Isolation**: `/users/{userId}` contains `email` and is readable/writable ONLY by its owner (`isOwner(userId)`). No other authenticated user can `get` or `list` `/users`.
4. **Master Gate & Singleton Progress Document**: `/users/{userId}/progress/{progressId}` requires `progressId == 'study'`, valid ID format, and parent existence (`exists(/databases/$(database)/documents/users/$(userId))`).
5. **Immutable Ownership & Temporal Integrity**: `uid`, `ownerId`, and `createdAt` cannot change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
6. **Strict Schema & Volumetric Bounds**: All strings enforce `.size()` bounds, `fontScale` is restricted to `['sm', 'md', 'lg']`, `dailyGoal` is an integer `1..30`, `recentIds` is bounded to `<= 15` items with element-shape validation, and all maps enforce explicit `.size()` caps (`records <= 250`, `dailyActivity <= 35`, `dailyCompletions <= 370`, `focusHistory <= 370`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Reading `/users/alice/progress/study` with `request.auth == null`.
2. **Cross-User PII Theft**: Authenticated `bob` calling `get` on `/users/alice`.
3. **Collection Scraping (`list`)**: Authenticated `bob` calling `list` on `/users` or `/users/alice/progress`.
4. **Unverified Email Spoof**: Authenticated user with `email_verified: false` attempting to create `/users/alice`.
5. **Identity Spoofing on Create**: `alice` creating `/users/alice/progress/study` with `ownerId: "bob"`.
6. **Shadow Field Injection**: `alice` creating `/users/alice` with extra ghost field `isAdmin: true` or `role: "admin"`.
7. **Immutable Field Tampering**: `alice` updating `/users/alice/progress/study` while altering `createdAt` or `ownerId`.
8. **Client Timestamp Forgery**: `alice` writing `updatedAt: Timestamp(2020-01-01)` instead of `request.time`.
9. **Path ID Poisoning**: `alice` writing `/users/alice/progress/../../../evil` or a 200-char `progressId` instead of `'study'`.
10. **Orphaned Subcollection Write**: `alice` creating `/users/alice/progress/study` when parent `/users/alice` does not exist.
11. **Value Poisoning (Type & Bounds)**: `alice` updating `dailyGoal: 9999` or `fontScale: "huge"` or `displayName` > 120 chars.
12. **Array / Map Resource Exhaustion**: `alice` writing `recentIds` with 50 elements or non-map element `[123]`, or `records` map > 250 keys.
