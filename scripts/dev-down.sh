#!/bin/sh
# Tears down everything scripts/dev-up.sh started: the web dev server, then
# all four docker-compose stacks. Pass --volumes to also wipe Postgres/Kafka
# data (fresh-start mode) — otherwise data persists across restarts (except
# Vault, which is always in-memory dev-mode and never persists).
set -u
. "$(dirname "$0")/lib.sh"

VOL_FLAG=""
if [ "${1:-}" = "--volumes" ]; then
  VOL_FLAG="--volumes"
  log "(--volumes passed: Postgres/Kafka data will be wiped)"
fi

log "==> Stopping web app"
log "  $(stop_web)"

log "==> Stopping Notification Service"
(cd "$ROOT/services/notification-service" && docker compose down $VOL_FLAG)

log "==> Stopping Account Service"
(cd "$ROOT/services/account-service" && docker compose down $VOL_FLAG)

log "==> Stopping shared infra (Kafka, Vault, Kong)"
(cd "$ROOT/infra" && docker compose down $VOL_FLAG)

log "==> Stopping Keycloak"
(cd "$ROOT/infra/keycloak" && docker compose down $VOL_FLAG)

log ""
log "All stopped."
