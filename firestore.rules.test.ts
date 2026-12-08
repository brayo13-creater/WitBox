// Structural security invariant checks aligned with security_spec.md and firestore.rules
export const DIRTY_DOZEN_CASES = [
  { name: 'Self-Admin Escalation', collection: 'admins', expected: 'PERMISSION_DENIED' },
  { name: 'Profile Status Tampering', collection: 'users', expected: 'PERMISSION_DENIED' },
  { name: 'PII Scraping', collection: 'users/other/private', expected: 'PERMISSION_DENIED' },
  { name: 'Author Spoofing on Video', collection: 'videos', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow Field Injection', collection: 'jokes', expected: 'PERMISSION_DENIED' },
  { name: 'Duplicate Like Inflation', collection: 'likes', expected: 'PERMISSION_DENIED' },
  { name: 'Self-Promotion Approval', collection: 'promotedPosts', expected: 'PERMISSION_DENIED' },
  { name: 'Revenue Ledger Forgery', collection: 'revenueTransactions', expected: 'PERMISSION_DENIED' },
  { name: 'AdMob Config Hijack', collection: 'adSettings', expected: 'PERMISSION_DENIED' },
  { name: 'Path ID Poisoning', collection: 'videos', expected: 'PERMISSION_DENIED' },
  { name: 'Timestamp Forgery', collection: 'memes', expected: 'PERMISSION_DENIED' },
  { name: 'Hidden Content Scraping', collection: 'videos', expected: 'PERMISSION_DENIED' },
] as const;

export function isValidDocumentId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}
