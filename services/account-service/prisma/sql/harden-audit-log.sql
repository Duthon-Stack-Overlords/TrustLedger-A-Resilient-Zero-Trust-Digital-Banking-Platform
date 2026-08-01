-- Run once after the first `prisma migrate deploy` (audit_log must already
-- exist). Locks the runtime app role down to append-only access on the
-- audit trail, enforced by Postgres itself rather than application code —
-- so even a compromised or buggy account-service instance cannot rewrite
-- or erase audit history (NFR-004).
--
-- Run: npm run prisma:harden (see package.json)

REVOKE UPDATE, DELETE ON audit_log FROM accounts_app;
