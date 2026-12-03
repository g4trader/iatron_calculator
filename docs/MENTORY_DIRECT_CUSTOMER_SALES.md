# Direct customer sales

A proposal must have exactly one origin: an existing application or a registered customer. Existing application-based proposals remain unchanged. Direct proposals bind to the immutable User.id, not an email supplied by an administrator. Activation requires verified email and the same customer ID; application-origin contracts retain their existing identity checks.

Implementation must update every proposal reader, status transition, contract formalization and activation before making applicationId nullable. Database constraint enforces exclusive origin; customer foreign key restricts deletion. Customer selection must support registered non-students. No automatic enrollment, payment confirmation or access activation. Historical financial records are preserved. Direct sales and application-origin sales share the same financial ledger.

Acceptance: direct PCR and WhatsApp proposals without application; application-origin regression; wrong customer activation denied; no duplicate contract or revenue; admin-only access; verified email required at activation; mobile customer selection.
