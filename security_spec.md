# Security Specification — Plataforma Imobiliária Multi-Tenant

## 1. Data Invariants
1. **Isolamento Multi-Tenant**: Todo documento de imóvel (`properties`), empreendimento (`developments`), landing page (`landingPages`), depoimento (`testimonials`), lead (`leads`) e membro (`members`) pertence estritamente a um `tenantId` válido e a um `ownerUid`.
2. **Integridade de Identidade**: Nenhum usuário pode criar documento atribuindo `ownerUid` diferente de `request.auth.uid`, nem alterar `ownerUid` ou `tenantId` após a criação.
3. **Proteção de PII (Leads)**: Nenhum visitante anônimo ou usuário de outro tenant pode ler (`get` ou `list`) documentos da subcoleção `leads`. Visitantes podem apenas criar leads válidos com `lgpdConsent == true` e `status == 'novo'`.
4. **Integridade Temporal**: Campos `createdAt` e `updatedAt` devem ser validados contra `request.time`, sendo `createdAt` imutável após criação.
5. **Prevenção de Auto-Elevação de Privilégio**: Usuários não podem criar registros em `/admins/{uid}` nem em `/tenants/{tenantId}/members/{uid}` para elevar suas próprias permissões sem serem administradores verificados (`email_verified == true`).
6. **Limites Volumétricos**: Todos os campos string e arrays possuem limites máximos explícitos (`size()`) e IDs respeitam `^[a-zA-Z0-9_\-]+$`.

## 2. The "Dirty Dozen" Payloads (Adversarial Tests)
1. **Shadow Field Injection on Property Create**: `{ ..., isAdmin: true, hackedField: "x" }` -> `PERMISSION_DENIED` (blocked by `hasOnly`).
2. **Cross-Tenant Property Hijack**: User B trying to create or update property inside `/tenants/celio-ribeiro/properties/...` -> `PERMISSION_DENIED`.
3. **Spoofed Unverified Admin Email**: Auth token `{ email: "jonasweb2rj@gmail.com", email_verified: false }` -> `PERMISSION_DENIED`.
4. **PII Lead Scraping (`list`)**: Unauthenticated or cross-tenant user querying `/tenants/celio-ribeiro/leads` -> `PERMISSION_DENIED`.
5. **Lead Without LGPD Consent**: Creating a lead with `lgpdConsent: false` -> `PERMISSION_DENIED`.
6. **Lead Status Bypass on Create**: Creating a lead directly with `status: "concluido"` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating property with 1500-char ID or special characters `../admin` -> `PERMISSION_DENIED` (`isValidId`).
8. **Denial-of-Wallet Oversized Description**: Property description > 6000 chars or gallery > 20 items -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating property with arbitrary past `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Updating `ownerUid` or `tenantId` or `createdAt` on an existing property -> `PERMISSION_DENIED`.
11. **Self-Admin Escalation**: Non-admin authenticated user writing to `/admins/{theirUid}` -> `PERMISSION_DENIED`.
12. **Draft Property Exposure**: Public visitor requesting `get` or `list` without `status == 'publicado'` filter -> `PERMISSION_DENIED`.
