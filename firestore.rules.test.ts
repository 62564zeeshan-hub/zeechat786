/**
 * Security Rule Verification Checklist & Emulator Test Spec for MyChat.
 * Documents all 12 Dirty Dozen adversarial payloads from security_spec.md.
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when installed locally.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Third-party chat read',
    actor: 'charlie',
    operation: 'list',
    path: '/chats/alice_bob/messages',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isChatMember(chatId) checks request.auth.uid against parent chat memberA/memberB',
  },
  {
    id: 2,
    name: 'Spoofed sender ID',
    actor: 'alice',
    operation: 'create',
    path: '/chats/alice_bob/messages/m1',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().senderId == request.auth.uid',
  },
  {
    id: 3,
    name: 'Phone directory scrape',
    actor: 'alice',
    operation: 'list',
    path: '/phoneDirectory',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if false',
  },
  {
    id: 4,
    name: 'Phone hijack claim',
    actor: 'alice (+14155550101)',
    operation: 'create',
    path: '/phoneDirectory/14155550199',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().phoneNumber == request.auth.token.phone_number && data.phoneNumber == "+" + phoneKey',
  },
  {
    id: 5,
    name: 'Cross-user private PII read',
    actor: 'bob',
    operation: 'get',
    path: '/users/alice/private/account',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId) on /users/{userId}/private/account',
  },
  {
    id: 6,
    name: 'Blocked user send',
    actor: 'bob (blocked by alice)',
    operation: 'create',
    path: '/chats/alice_bob/messages/m2',
    expected: 'PERMISSION_DENIED',
    enforcedBy: '!exists(/users/{other}/blocked/{sender}) && !exists(/users/{sender}/blocked/{other})',
  },
  {
    id: 7,
    name: 'Shadow field injection',
    actor: 'alice',
    operation: 'update',
    path: '/users/alice',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidUserProfile() hasOnly([...]) and affectedKeys().hasOnly([...])',
  },
  {
    id: 8,
    name: 'Recipient text tampering',
    actor: 'bob',
    operation: 'update',
    path: '/chats/alice_bob/messages/m1',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Recipient branch affectedKeys().hasOnly(["status", "deliveredAt", "readAt", "updatedAt"])',
  },
  {
    id: 9,
    name: 'Delete another user message',
    actor: 'bob',
    operation: 'delete',
    path: '/chats/alice_bob/messages/m1',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'existing().senderId == request.auth.uid',
  },
  {
    id: 10,
    name: 'Forged client timestamp',
    actor: 'alice',
    operation: 'create',
    path: '/chats/alice_bob/messages/m1',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 11,
    name: 'Oversized message or ID poisoning',
    actor: 'alice',
    operation: 'create',
    path: '/chats/alice_bob/messages/' + 'a'.repeat(200),
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(messageId) <= 128 and data.text.size() <= 4000',
  },
  {
    id: 12,
    name: 'Orphan message without atomic chat summary update',
    actor: 'alice',
    operation: 'create',
    path: '/chats/alice_bob/messages/m3',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'getAfter(/chats/{chatId}).data.lastMessageId == messageId',
  },
];
