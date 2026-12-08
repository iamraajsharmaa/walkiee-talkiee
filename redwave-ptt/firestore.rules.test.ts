/**
 * Security Rules Verification Suite — RedWave PTT
 * Validates the Dirty Dozen adversarial payloads against firestore.rules invariants.
 */

export const dirtyDozenPayloads = [
  {
    name: '01. Unauthenticated Room Create',
    path: '/rooms/TEST01',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02. Unverified Email Admin Spoof',
    path: '/analytics/global',
    auth: { uid: 'spoof-uid', email: 'rajsharma76116@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03. Shadow Field Injection on Profile',
    path: '/users/u1',
    payload: { uid: 'u1', callsign: 'Ghost', displayName: 'Ghost', preferredChannel: 'general', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04. UID Spoofing on Room Create',
    path: '/rooms/ROOM99',
    auth: { uid: 'attacker-uid', email_verified: true },
    payload: { createdBy: 'victim-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05. Oversized ID Poisoning',
    path: `/rooms/${'A'.repeat(200)}`,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06. Private Room Enumeration via List',
    path: '/rooms',
    query: 'list all private rooms as non-owner',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07. Cross-User PII Leak Attempt',
    path: '/users/victim-uid/private/info',
    auth: { uid: 'attacker-uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08. Client Timestamp Forgery',
    path: '/rooms/ROOM01',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09. Immutable Owner Tampering',
    path: '/rooms/ROOM01',
    operation: 'update',
    payload: { createdBy: 'new-owner' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Non-Admin Public Room Hijack',
    path: '/rooms/general',
    operation: 'update',
    auth: { uid: 'regular-user', email_verified: true },
    payload: { name: 'Hijacked' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Voice Audio Payload Injection in Analytics',
    path: '/analytics/global',
    payload: { totalInstalls: 1, totalVoiceClipsSent: 1, audioBase64: 'AAAA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Self-Promotion to Admin',
    path: '/admins/attacker-uid',
    auth: { uid: 'attacker-uid', email_verified: true },
    payload: { uid: 'attacker-uid' },
    expected: 'PERMISSION_DENIED',
  },
];
