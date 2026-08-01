#!/bin/sh
# Seeds TrustLedger's dev secrets into Vault's KV v2 store (enabled by
# default at secret/ in dev mode — no `vault secrets enable` needed).
#
# Run after `docker compose up -d vault` from infra/, e.g.:
#   docker compose exec vault sh /vault/seed.sh
# (the infra compose file should bind-mount this script into the vault
# container, or copy it in manually / run via `docker cp` for one-off use).
#
# Dev-mode only: root token is fixed and committed here on purpose — this is
# a local/demo convenience, never a pattern for a real Vault deployment.

set -e

export VAULT_ADDR="${VAULT_ADDR:-http://127.0.0.1:8200}"
export VAULT_TOKEN="${VAULT_TOKEN:-trustledger-dev-root-token}"

vault kv put secret/trustledger/account-service \
  database_url="postgresql://accounts_migrator:accounts_migrator@postgres:5432/accounts_db" \
  runtime_database_url="postgresql://accounts_app:accounts_app@postgres:5432/accounts_db" \
  keycloak_issuer="http://localhost:8080/realms/trustledger" \
  keycloak_jwks_uri="http://keycloak:8080/realms/trustledger/protocol/openid-connect/certs"

vault kv put secret/trustledger/notification-service \
  database_url="postgresql://notifications_app:notifications_app@postgres:5432/notifications_db" \
  keycloak_issuer="http://localhost:8080/realms/trustledger" \
  keycloak_jwks_uri="http://keycloak:8080/realms/trustledger/protocol/openid-connect/certs"

vault kv put secret/trustledger/web \
  nextauth_secret="clMxhDpW1wF6Tm/nK5weW3yCFoCezN8ykDjuMs2rxrU=" \
  keycloak_client_secret=""

echo "Seeded secret/trustledger/{account-service,notification-service,web}"
