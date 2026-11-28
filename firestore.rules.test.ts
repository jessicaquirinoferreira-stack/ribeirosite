/**
 * Firestore Security Rules Verification Suite (Dirty Dozen + Multi-Tenant Isolation)
 * Executed against Firestore Emulator using @firebase/rules-unit-testing when running emulator tests.
 */
export interface DirtyDozenCase {
  id: string;
  description: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Shadow field injection on property creation',
    collectionPath: 'tenants/celio-ribeiro/properties/prop_shadow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { title: 'Test', shadowFlag: true },
  },
  {
    id: 'DD-02',
    description: 'Cross-tenant property creation by another broker',
    collectionPath: 'tenants/celio-ribeiro/properties/prop_cross',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Email spoofing with email_verified=false',
    collectionPath: 'tenants/celio-ribeiro',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Unauthorized PII lead list scraping',
    collectionPath: 'tenants/celio-ribeiro/leads',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Lead creation without LGPD consent',
    collectionPath: 'tenants/celio-ribeiro/leads/lead_no_lgpd',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { lgpdConsent: false, status: 'novo' },
  },
  {
    id: 'DD-06',
    description: 'Lead creation bypassing initial novo status',
    collectionPath: 'tenants/celio-ribeiro/leads/lead_bad_status',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { lgpdConsent: true, status: 'concluido' },
  },
  {
    id: 'DD-07',
    description: 'Path variable ID poisoning',
    collectionPath: 'tenants/celio-ribeiro/properties/invalid$id..slash',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Oversized gallery array (>20 items)',
    collectionPath: 'tenants/celio-ribeiro/properties/prop_huge_array',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Forged createdAt timestamp',
    collectionPath: 'tenants/celio-ribeiro/properties/prop_bad_time',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Mutating immutable ownerUid on update',
    collectionPath: 'tenants/celio-ribeiro/properties/prop_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Self-privilege escalation into /admins',
    collectionPath: 'admins/attacker_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Public access to unpublished draft properties',
    collectionPath: 'tenants/celio-ribeiro/properties/prop_draft',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
];
