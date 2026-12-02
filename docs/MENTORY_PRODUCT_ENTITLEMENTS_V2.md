# Product and service entitlement architecture

Decision recorded 2026-12-02: current commercial products are Mentory, Folha PCR and closed WhatsApp group. Mentory includes all three services. PCR and closed WhatsApp may also be purchased independently.

## Required model
- Commercial product and versioned composition map to one or more service codes: MENTORY, PCR, WHATSAPP_CLOSED.
- One purchase/contract may grant multiple service entitlements without duplicating revenue. Snapshot composition and terms at contracting time.
- Each entitlement records beneficiary, source subscription/contract, service, start, end and revocation state. Effective access is the union of valid grants; revoking one source must not revoke another valid source.
- Preserve existing Mentory enrollment and PCR license access during migration; do not infer payment from access. WhatsApp membership remains manually administered until a supported integration exists.
- No automatic checkout, charge, or access activation from a proposal alone. Admin-authorized activation and audit required.
- Mentory regular BRL 6000, launch BRL 3600, six months. Existing independent PCR term previously specified as 12 months; confirm commercial terms before publishing. Independent WhatsApp price and term, PCR price, renewal and upgrade/overlap policies remain unconfirmed. Included service term requires explicit confirmation.
- Product composition edits affect future contracts only; no silent retroactive changes.

## Acceptance
Mentory grants all three services; standalone PCR grants only PCR; standalone WhatsApp grants only closed group; overlapping grants preserve access after one expires; no duplicate revenue; historical contracts preserve composition; admin-only audited changes; existing access remains intact; manual WhatsApp membership queue reflects effective eligibility.

Implementation pending schema/access audit, tests and protected migration. No financial records or entitlements created by this document.
