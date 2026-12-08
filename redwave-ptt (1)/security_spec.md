# Security Specification — RedWave PTT

## 1. Data Invariants
1. **Strict Voice Privacy**: No audio blobs, recordings, transcripts, or voice streams are ever stored in Firestore or exposed to the Admin Panel. Only numeric counters (`totalInstalls`, `totalVoiceClipsSent`) exist in `/analytics/{docId}`.
2. **PII Isolation**: User email addresses are isolated in `/users/{userId}/private/info` and are readable/writable only by the owning user (`request.auth.uid == userId`) or an admin.
3. **Private Room Code Protection**: Private rooms (`type == 'private'`) cannot be enumerated via `list` queries by non-owners; they can only be retrieved directly by knowing the exact 6-digit room code document ID.
4. **Verified Identity & Immutability**: All writes require `request.auth != null` and `request.auth.token.email_verified == true`. Creator/owner UIDs and `createdAt` timestamps are immutable after creation and validated against `request.time`.
5. **No Self-Assigned Admin Roles**: Client writes to `/admins/{adminId}` are strictly denied for non-admins. Admin authority requires either an existing `/admins/{uid}` document or verified bootstrapped admin email (`rajsharma76116@gmail.com` with `email_verified == true`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Room Create**: Creating `/rooms/TEST01` with `request.auth == null`.
2. **Unverified Email Admin Spoof**: Accessing `/admins/spoof` or `/analytics/global` with `email: "rajsharma76116@gmail.com"` and `email_verified: false`.
3. **Shadow Field Injection on Profile**: Creating `/users/u1` with an extra `isAdmin: true` or `role: "admin"` field.
4. **UID Spoofing on Room Create**: Creating `/rooms/ROOM99` with `createdBy: "victim-uid"` while authenticated as `"attacker-uid"`.
5. **1MB ID Poisoning**: Creating `/rooms/${'A'.repeat(200)}` to exceed `isValidId()` length bounds.
6. **Private Room Enumeration**: Running `list` on `/rooms` as an unrelated user hoping to scrape private room codes.
7. **PII Leak Attempt**: Reading `/users/victimUid/private/info` as `"attackerUid"`.
8. **Timestamp Forgery**: Creating `/rooms/ROOM01` with a backdated client `createdAt` instead of `request.time`.
9. **Immutable Owner Tampering**: Updating `/rooms/ROOM01` to change `createdBy` or `createdAt`.
10. **Non-Admin Public Room Hijack**: Updating `/rooms/general` `name` as a regular non-owner user.
11. **Voice Audio Payload Injection**: Writing an unexpected `audioBase64` field into `/analytics/global`.
12. **Self-Promotion to Admin**: Writing `/admins/attackerUid` as `"attackerUid"`.
