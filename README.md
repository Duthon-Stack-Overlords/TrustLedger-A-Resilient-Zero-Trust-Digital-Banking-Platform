# TrustLedger — A Resilient, Zero-Trust Digital Banking Platform

## Running on Kubernetes instead of docker-compose

`terraform/` provisions the same stack described below as a local Kubernetes
cluster (`kind`) via Terraform — the concrete implementation of NFR-012
(infra as code) and NFR-017 (containerized workloads on Kubernetes). See
[`terraform/README.md`](terraform/README.md) for setup and usage; the two
options are equivalent for local dev, just pick one (both bind the same
localhost ports, so don't run them at the same time).

## Login with MFA (current slice)

This slice implements FR-001 (MFA sign-in), FR-003 (short-lived, auto-refreshing sessions),
and a seeded MFA-enrollment journey, using Keycloak as the identity provider and Next.js
as the client.

### Run it

1. Start shared infra — Keycloak (identity provider), Kong (API gateway), Kafka (event bus),
   and Vault (dev-mode secrets):

   ```sh
   cd infra
   docker compose up -d
   ```

   Wait for Keycloak to be healthy at http://localhost:8080 (admin console login: `admin` / `admin`).
   The `trustledger` realm, `trustledger-web` client, and a demo user are auto-imported. Kong's
   proxy listens on :8000, Kafka on :9092, Vault (dev root token `trustledger-dev-root-token`)
   on :8200 — see `services/account-service/README.md` for how those get used.

2. Start the web app:

   ```sh
   cd web
   npm install
   npm run dev
   ```

3. Visit http://localhost:3000, click **Verify & Sign In**.

4. Log in with the seeded demo user:
   - Username: `amara`
   - Password: `Passw0rd!`

   Keycloak will force TOTP (authenticator app) enrollment on this first login — scan the QR
   code with any authenticator app (Google Authenticator, Authy, etc.) and enter the generated
   code to complete sign-in. You'll land on `/dashboard`.

### What's implemented

- Password + TOTP MFA sign-in via Keycloak's browser login flow (FR-001).
- Short-lived access tokens (5 min) with silent refresh via a `refresh_token` grant, handled
  in `web/lib/auth.ts` (FR-003).
- `/dashboard` is protected by `web/middleware.ts` — unauthenticated visitors are redirected
  to sign-in.
- Dashboard is a stub: it shows the signed-in user's name and a static balance placeholder.
  Real account data will come from the Accounts service in a later slice.

### Not yet implemented

- Assisted account-recovery flow (FR-002).
- Custom Keycloak login theme matching the wireframes pixel-for-pixel.
- Any backend service (Accounts, Payments, etc.) — this slice is identity/session only.

### Config

Environment variables for the web app live in `web/.env.local` (see `.env.local.example`).
Dev-only Keycloak realm secrets/credentials in `infra/keycloak/realm-export.json` are
placeholders for local development and must not be reused in any deployed environment.
