#!/bin/sh
# Prints a one-shot status table for every TrustLedger dev component —
# docker containers plus the host-process web dev server. Safe to run any
# time; doesn't start or stop anything.
set -u
. "$(dirname "$0")/lib.sh"

print_row() {
  name="$1"
  kind="$2"
  addr="$3"
  state="$4"
  printf '%-24s %-10s %-32s ' "$name" "$kind" "$addr"
  status_badge "$state"
  printf '\n'
}

log ""
log "TrustLedger dev stack status"
log "============================="
printf '%-24s %-10s %-32s %s\n' "COMPONENT" "TYPE" "ADDRESS" "STATUS"
printf '%-24s %-10s %-32s %s\n' "---------" "----" "-------" "------"

print_row "Keycloak"                  docker "http://localhost:8080" "$(container_state keycloak-keycloak-1)"
print_row "  Keycloak Postgres"       docker "(internal)"            "$(container_state keycloak-postgres-1)"
print_row "Kafka"                     docker "localhost:9092"        "$(container_state infra-kafka-1)"
print_row "Vault"                     docker "http://localhost:8200" "$(container_state infra-vault-1)"
print_row "  Vault seed (one-shot)"   docker "-"                     "$(container_state infra-vault-seed-1)"
print_row "Kong (proxy)"              docker "http://localhost:8000" "$(container_state infra-kong-1)"
print_row "Account Service"           docker "http://localhost:3001" "$(container_state account-service-account-service-1)"
print_row "  Account Service Postgres" docker "(internal :5433)"     "$(container_state account-service-postgres-1)"
print_row "Notification Service"      docker "http://localhost:3002" "$(container_state notification-service-notification-service-1)"
print_row "  Notification Postgres"   docker "(internal :5434)"      "$(container_state notification-service-postgres-1)"
if web_running; then web_state="running"; else web_state="not started"; fi
print_row "Web (Next.js)"             host   "http://localhost:3000" "$web_state"

log ""
log "HTTP reachability:"
printf '  %-30s %s\n' "Keycloak realm"        "$(http_state http://localhost:8080/realms/trustledger)"
printf '  %-30s %s\n' "Kong proxy -> /accounts" "$(http_state http://localhost:8000/accounts)"
printf '  %-30s %s\n' "Account Service /readyz" "$(http_state http://localhost:3001/readyz)"
printf '  %-30s %s\n' "Notification Service /readyz" "$(http_state http://localhost:3002/readyz)"
printf '  %-30s %s\n' "Web app"               "$(http_state http://localhost:3000)"
log ""
