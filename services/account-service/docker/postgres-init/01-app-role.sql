-- Runs once, automatically, on first container start
-- (docker-entrypoint-initdb.d). Creates the restricted runtime role the
-- NestJS app connects as. The migrator role (POSTGRES_USER) owns the schema
-- and runs `prisma migrate`; accounts_app only gets grants on tables that
-- already exist or will be created by the migrator, via default privileges.

CREATE ROLE accounts_app LOGIN PASSWORD 'accounts_app';

GRANT USAGE ON SCHEMA public TO accounts_app;

-- Applies to tables the migrator creates AFTER this script runs (migrations
-- run post-init, once the container is up).
ALTER DEFAULT PRIVILEGES FOR ROLE accounts_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO accounts_app;

ALTER DEFAULT PRIVILEGES FOR ROLE accounts_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO accounts_app;

-- audit_log's UPDATE/DELETE grant is revoked separately once the table
-- exists — see prisma/sql/harden-audit-log.sql, run via `npm run prisma:harden`
-- after the first `prisma migrate deploy`.
