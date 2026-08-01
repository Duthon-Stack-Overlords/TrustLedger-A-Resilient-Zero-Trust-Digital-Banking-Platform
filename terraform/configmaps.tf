# Every ConfigMap here loads its content straight from the existing
# infra/*/*.yml and service source files instead of duplicating them in
# Terraform — the docker-compose stack and this cluster stay driven by the
# same single source of truth for routing/realm/init config.

resource "kubernetes_config_map_v1" "kong_config" {
  metadata {
    name      = "kong-config"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }

  data = {
    "kong.yml" = file("${path.module}/../infra/kong/kong.yml")
  }
}

resource "kubernetes_config_map_v1" "keycloak_realm" {
  metadata {
    name      = "keycloak-realm"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }

  data = {
    "realm-export.json" = file("${path.module}/../infra/keycloak/realm-export.json")
  }
}

resource "kubernetes_config_map_v1" "accounts_postgres_init" {
  metadata {
    name      = "accounts-postgres-init"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }

  data = {
    "01-app-role.sql" = file("${path.module}/../services/account-service/docker/postgres-init/01-app-role.sql")
  }
}

# Same secrets seed.sh writes in the docker-compose stack (infra/vault/seed.sh),
# adapted only for this cluster's Service DNS names (each Postgres/Keycloak
# runs behind its own Service here instead of sharing one "postgres" host).
resource "kubernetes_config_map_v1" "vault_seed" {
  metadata {
    name      = "vault-seed"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }

  data = {
    "seed.sh" = <<-EOT
      #!/bin/sh
      set -e
      export VAULT_ADDR="http://vault:8200"
      export VAULT_TOKEN="${var.vault_root_token}"

      echo "waiting for vault to be ready..."
      i=0
      until vault status >/dev/null 2>&1; do
        i=$((i + 1))
        if [ "$i" -gt 30 ]; then
          echo "vault never became ready" >&2
          exit 1
        fi
        sleep 2
      done

      vault kv put secret/trustledger/account-service \
        database_url="postgresql://accounts_migrator:${var.accounts_migrator_password}@accounts-pgbouncer:6432/accounts_db" \
        runtime_database_url="postgresql://accounts_app:${var.accounts_app_password}@accounts-pgbouncer:6432/accounts_db" \
        redis_url="redis://redis:6379" \
        keycloak_issuer="http://localhost:8080/realms/trustledger" \
        keycloak_jwks_uri="http://keycloak:8080/realms/trustledger/protocol/openid-connect/certs"

      vault kv put secret/trustledger/notification-service \
        database_url="postgresql://notifications_app:${var.notifications_app_password}@notifications-pgbouncer:6432/notifications_db" \
        keycloak_issuer="http://localhost:8080/realms/trustledger" \
        keycloak_jwks_uri="http://keycloak:8080/realms/trustledger/protocol/openid-connect/certs"

      vault kv put secret/trustledger/web \
        nextauth_secret="${var.web_nextauth_secret}" \
        keycloak_client_secret=""

      echo "Seeded secret/trustledger/{account-service,notification-service,web}"
    EOT
  }
}
