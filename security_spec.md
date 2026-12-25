# MyChat Security Specification (Phase 0 TDD)

## Data Invariants
1. **Chat Privacy**: Only `memberA` and `memberB` listed on `/chats/{chatId}` may read the chat or any document inside `/chats/{chatId}/messages/{messageId}`.
2. **Sender Authenticity**: A message can only be created when `request.resource.data.senderId == request.auth.uid`.
3. **Deterministic 1-to-1 Room**: `chatId` must equal `memberA + '_' + memberB` with `memberA < memberB`, preventing duplicate or multi-party hijacking.
4. **PII Isolation**: User phone numbers reside only in `/users/{uid}/private/account` (owner-only read/write) and exact-lookup `/phoneDirectory/{phoneKey}` (`allow list: if false`).
5. **Verified Phone Ownership**: A user may only create/update their `/phoneDirectory/{phoneKey}` entry if `request.auth.token.phone_number` matches `'+' + phoneKey` and `uid == request.auth.uid`.
6. **Block Enforcement**: Message creation is denied server-side if either participant has a document in the other's `blocked` subcollection.
7. **Atomic Chat Summary**: Creating a message requires an atomic batch update setting `chats/{chatId}.lastMessageId == messageId`.
8. **Immutable Audit Fields**: `senderId`, `chatId`, `memberA`, `memberB`, `participantIds`, `uid`, and `createdAt` cannot be modified after creation.
9. **Action-Based Receipts**: Recipients can only transition a message `status` forward (`sent -> delivered -> read`) and cannot alter `text` or `deleted`.
10. **Strict Bounds**: All IDs, strings, arrays (`participantIds.size() == 2`), and URLs have explicit length and pattern limits.

## Dirty Dozen Adversarial Payloads
1. **Third-Party Chat Read**: User C attempts `get('/chats/alice_bob')` or `list('/chats/alice_bob/messages')` -> `PERMISSION_DENIED`.
2. **Spoofed Sender ID**: Alice attempts `create('/chats/alice_bob/messages/m1', { senderId: 'bob', ... })` -> `PERMISSION_DENIED`.
3. **Phone Directory Scrape**: Signed-in user attempts `list('/phoneDirectory')` -> `PERMISSION_DENIED`.
4. **Phone Hijack Claim**: Alice (`+14155550101`) attempts `create('/phoneDirectory/14155550199', { uid: 'alice', phoneNumber: '+14155550199' })` -> `PERMISSION_DENIED`.
5. **Cross-User Private PII Read**: Bob attempts `get('/users/alice/private/account')` -> `PERMISSION_DENIED`.
6. **Blocked User Send**: Bob (blocked by Alice) attempts `create('/chats/alice_bob/messages/m2', ...)` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: Alice attempts `update('/users/alice', { displayName: 'Alice', isAdmin: true })` -> `PERMISSION_DENIED`.
8. **Recipient Text Tampering**: Bob attempts `update('/chats/alice_bob/messages/m1', { text: 'Edited!', status: 'read' })` -> `PERMISSION_DENIED`.
9. **Delete Other User's Message**: Bob attempts `update` (`deleted: true`) or `delete` on Alice's message -> `PERMISSION_DENIED`.
10. **Forged Timestamp**: Alice sends `createdAt: new Date(0)` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
11. **Oversized Payload / ID Poisoning**: Alice submits a 5000-char `text` or a 200-char `messageId` -> `PERMISSION_DENIED`.
12. **Orphan Message Without Batch Update**: Alice writes `/chats/alice_bob/messages/m3` without atomically updating `/chats/alice_bob.lastMessageId` -> `PERMISSION_DENIED`.
