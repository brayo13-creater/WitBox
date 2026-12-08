# WitBox Firestore Security Specification

## 1. Data Invariants
1. **Identity & Role Integrity**: No user may self-assign administrator privileges or set `status: 'suspended'`/`'active'` arbitrarily during profile creation or updates. Only verified administrators (`admins/{uid}` or verified runtime owner) can grant/revoke admin roles or suspend accounts.
2. **PII Isolation**: User email addresses are stored exclusively in `users/{userId}/private/info` and are strictly readable only by the owning user or an authorised administrator.
3. **Immutable Ownership & Timestamps**: `authorId`/`requesterId`/`reporterId`/`userId` and `createdAt` (`request.time`) are immutable after creation.
4. **Atomic Engagement Consistency**: Likes (`likes/{targetType}_{targetId}_{userId}`), Follows (`follows/{followerId}_{followingId}`), and Video Views (`videoViews/{videoId}_{viewerId}`) use deterministic document IDs and `existsAfter`/`!existsAfter` batch checks to prevent duplicate likes, duplicate view inflation, or desynchronized counters.
5. **Monetisation & Ledger Isolation**: `revenueTransactions` and `adSettings` writes are strictly restricted to authorised administrators. Creators cannot self-approve `promotedPosts`.
6. **Public Query Filtering**: List queries on `videos`, `jokes`, `memes`, and `comments` enforce `resource.data.status == 'published'` (unless admin or content owner) at the security rules layer.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Self-Admin Escalation**: Creating `/admins/{uid}` as a non-admin user.
2. **Profile Status Tampering**: Updating `/users/{uid}` with `{ "status": "active" }` after suspension or `{ "followersCount": 999999 }` without a matching follow doc.
3. **PII Scraping**: Reading `/users/{otherUid}/private/info` as a signed-in non-admin user.
4. **Author Spoofing on Video**: Creating `/videos/{id}` with `authorId != request.auth.uid`.
5. **Shadow Field Injection**: Creating `/jokes/{id}` with an unexpected `"isPromoted": true` or `"shadowAdmin": true`.
6. **Duplicate Like Inflation**: Creating `/likes/video_v1_u1` when it already exists, or incrementing `likesCount` on `/videos/v1` without creating `/likes/video_v1_u1` atomically.
7. **Self-Promotion Approval**: Creator updating `/promotedPosts/{id}` from `status: "pending"` to `status: "approved"`.
8. **Revenue Ledger Forgery**: Non-admin writing `/revenueTransactions/{id}` with `{ "amount": 50000, "paymentStatus": "paid" }`.
9. **AdMob Config Hijack**: Non-admin updating `/adSettings/global` with `{ "adMobApproved": true }`.
10. **Path ID Poisoning**: Writing to `/videos/invalid$id*with>128chars...` failing `isValidId()`.
11. **Timestamp Forgery**: Creating `/memes/{id}` with a backdated `createdAt` != `request.time`.
12. **Hidden Content Scraping**: Listing `/videos` without `status == 'published'` as an anonymous or non-owner user to read `status == 'removed'` items.
