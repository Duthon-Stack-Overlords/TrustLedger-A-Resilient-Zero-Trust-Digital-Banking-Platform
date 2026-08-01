#!/bin/sh
# Brings up the entire TrustLedger dev stack in dependency order — Keycloak,
# then shared infra (Kafka/Vault/Kong), then account-service, then
# notification-service (all docker), then the web app as a host process —
# waiting for each to actually be healthy before moving on, and finishes
# with a status table. Safe to re-run: every step is idempotent
# (docker compose up -d, prisma migrate deploy, upsert-based seed).
set -u
. "$(dirname "$0")/lib.sh"

log "==> 1/5 Keycloak"
(cd "$ROOT/infra/keycloak" && docker compose up -d) || exit 1
wait_for_container_health keycloak-postgres-1 60
wait_for_http "http://localhost:8080/realms/trustledger" "Keycloak" 90

log ""
log "==> 2/5 Shared infra (Kafka, Vault, Kong)"
(cd "$ROOT/infra" && docker compose up -d) || exit 1
wait_for_container_health infra-kafka-1 60
wait_for_container_health infra-vault-1 60
wait_for_container_health infra-kong-1 60
# vault-seed is a one-shot container — give it a moment to run and exit.
sleep 2
seed_exit=$(docker inspect -f '{{.State.ExitCode}}' infra-vault-seed-1 2>/dev/null || echo "?")
if [ "$seed_exit" = "0" ]; then
  log "  vault-seed ... ok (secrets written)"
else
  log "  vault-seed ... exit code $seed_exit (check: docker logs infra-vault-seed-1)"
fi

log ""
log "==> 3/5 Account Service"
(cd "$ROOT/services/account-service" && docker compose up -d --build) || exit 1
wait_for_container_health account-service-postgres-1 60
wait_for_http "http://localhost:3001/readyz" "Account Service" 90
log "  applying migrations / hardening / seed (idempotent) ..."
(cd "$ROOT/services/account-service" && docker compose exec -T account-service npm run prisma:deploy) || log "  (migrate deploy skipped/failed — check logs if this is unexpected)"
(cd "$ROOT/services/account-service" && docker compose exec -T account-service npm run prisma:harden) || log "  (harden skipped/failed — check logs if this is unexpected)"

log ""
log "==> 4/5 Notification Service"
(cd "$ROOT/services/notification-service" && docker compose up -d --build) || exit 1
wait_for_container_health notification-service-postgres-1 60
wait_for_http "http://localhost:3002/readyz" "Notification Service" 90
log "  applying migrations (idempotent) ..."
(cd "$ROOT/services/notification-service" && docker compose exec -T notification-service npm run prisma:deploy) || log "  (migrate deploy skipped/failed — check logs if this is unexpected)"

log ""
log "==> 5/5 Web app (host process)"
if web_running; then
  log "  already running"
else
  if [ ! -d "$ROOT/web/node_modules" ]; then
    log "  installing web dependencies (first run) ..."
    (cd "$ROOT/web" && npm install) || exit 1
  fi
  log "  starting npm run dev in background, logging to .trustledger-dev/web.log"
  pidfile="$RUNDIR/web.pid"
  (
    cd "$ROOT/web" || exit 1
    nohup npm run dev >"$RUNDIR/web.log" 2>&1 &
    echo $! >"$pidfile"
  )
  wait_for_http "http://localhost:3000" "Web app" 60
fi

log ""
"$ROOT/scripts/dev-status.sh"
log "Logs: docker compose logs -f (from each service dir), or .trustledger-dev/web.log for the web app."
log "Tear down everything: scripts/dev-down.sh"
