# Account Service

Implements FR-005 (balances + transaction history), FR-006 (statements), and
FR-007 (linked accounts, card metadata/block-unblock) from the TrustLedger
blueprint. Owns its own Postgres database (`accounts_db`) exclusively — no
other TrustLedger service reads or writes it directly.

See `../../infra` for Keycloak and (later) k3d/Kong/Istio/Kafka. This is
**Stage 0** of the plan in `docs`/the approved plan file: a fast dev loop
(NestJS + Postgres only) that validates against the *existing* Keycloak
realm before paying for the full k3d/Kong/Istio/Kafka topology.

## Prerequisites

Keycloak must already be running (see repo root `README.md`):

```sh
cd ../../infra/keycloak
docker compose up -d
```

## Run it — option A: host process + dockerized Postgres (fastest loop)

```sh
cd services/account-service
docker compose up -d postgres     # Postgres only, exposed on localhost:5433
cp .env.example .env               # defaults already point at localhost:5433/localhost:8080
npm install
npm run prisma:migrate             # creates tables as accounts_migrator
npm run prisma:harden              # locks down audit_log UPDATE/DELETE for accounts_app
npm run prisma:seed                # seeds amara's demo account
npm run start:dev
```

Service listens on `http://localhost:3001`.

## Run it — option B: fully containerized

```sh
cd services/account-service
docker compose up -d --build
docker compose exec account-service npm run prisma:migrate
docker compose exec account-service npm run prisma:harden
docker compose exec account-service npm run prisma:seed
```

## Get a token to call it

The seeded Keycloak user `amara` (see `infra/keycloak/realm-export.json`)
has the `customer` role. Get a token via the web app's sign-in flow and
copy `session.accessToken`, or use Keycloak's direct grant only if you've
enabled it for testing (the shipped clients have `directAccessGrantsEnabled: false`
by design — MFA-only login).

```sh
curl http://localhost:3001/accounts \
  -H "Authorization: Bearer <accessToken>"
```

## Endpoints

| Method | Path | FR |
|---|---|---|
| GET | `/accounts` | FR-005 |
| GET | `/accounts/:id/balance` | FR-005 (Redis cache-aside if `REDIS_URL` set) |
| GET | `/accounts/:id/transactions?page&limit&from&to` | FR-005 |
| GET | `/accounts/:id/statements?from&to&format=pdf\|csv` | FR-006 |
| GET/POST/DELETE | `/linked-accounts` | FR-007 |
| GET | `/cards`, POST `/cards/:id/block`, `/cards/:id/unblock` | FR-007 |
| GET | `/audit-log/me` | own audit trail |
| GET | `/audit-log` (requires `operator` role) | FR-019 seed |
| GET | `/healthz`, `/readyz` | k8s probes |

## What's simplified in this slice

- Single-node Postgres (Citus image, unclustered) — not a real sharded
  cluster. Schema uses `owner_sub` as the Citus distribution key so it's
  ready to be distributed later.
- No Kong/Istio/k3d yet — the JWT guard here does the same validation Kong
  would do at the edge, so the service is already safe to call directly.
- Redis and Kafka are optional; both degrade to no-ops if their env vars
  are unset (see `src/common/cache/cache.service.ts` and
  `src/events/kafka-producer.service.ts`).

## Audit log immutability

`accounts_app` (the role the running app connects as) has `INSERT`/`SELECT`
only on `audit_log` — `UPDATE`/`DELETE` are revoked at the database level by
`prisma/sql/harden-audit-log.sql`, not just blocked in application code.
Verify it:

```sql
-- as accounts_app, this must fail with a permission-denied error
DELETE FROM audit_log WHERE id = '...';
```
