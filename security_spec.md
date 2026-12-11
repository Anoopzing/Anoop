# Security Specification & Payload-First TDD (`websms`)

## 1. Data Invariants
1. A `PublicProfile` document ID `{userId}` must strictly match `uid` and `request.auth.uid`, and never store PII (`email`, `phone`).
2. `PrivateUserInfo` at `/usersPrivate/{userId}` can only be read or written by the authenticated verified owner `request.auth.uid == userId`.
3. A `Conversation` document ID `{conversationId}` must contain exactly two distinct participant UIDs (`participantA != participantB`) in `participants`, and only those two participants may read, list, create, or update the conversation.
4. A `SmsMessage` at `/conversations/{conversationId}/messages/{messageId}` can only be read or created if the caller is one of the two participants of the parent `Conversation` (verified via `get` / `getAfter` Master Gate), and `senderId == request.auth.uid`. Messages are immutable once created.
5. A `CallInvite` at `/callInvites/{inviteId}` can only be created by `callerId == request.auth.uid` with `status == 'ringing'` and `calleeId != callerId`, and once `status` transitions out of `'ringing'` (`accepted`, `declined`, `ended`), no further updates are permitted (terminal state lock).
6. All `createdAt` and `updatedAt` timestamps must equal `request.time`, and `createdAt` is immutable on update.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read/list of `/publicProfiles`.
2. Creating `/publicProfiles/otherUid` with `uid: "otherUid"` while authenticated as `attackerUid`.
3. Injecting a ghost field `isVerified: true` into `/publicProfiles/{uid}`.
4. Storing `email` inside `/publicProfiles/{uid}` (PII leak & shadow field).
5. Client-forged `createdAt` timestamp not equal to `request.time` on `/publicProfiles/{uid}`.
6. Reading `/usersPrivate/{victimUid}` as `attackerUid`.
7. Listing `/conversations` with an unconstrained query not scoped to `request.auth.uid`.
8. Creating `/conversations/{convId}` where `participants` contains 3 UIDs or lacks `request.auth.uid`.
9. Reading `/conversations/{convId}/messages/{msgId}` as a non-participant user.
10. Creating a `SmsMessage` with `senderId` spoofed as the other participant's UID.
11. Updating an existing `CallInvite` whose `status` is already `'accepted'` or `'declined'` (terminal state bypass).
12. Creating a `CallInvite` with a 200KB junk string in `inviteId` or `roomId` (ID poisoning / Denial of Wallet).
