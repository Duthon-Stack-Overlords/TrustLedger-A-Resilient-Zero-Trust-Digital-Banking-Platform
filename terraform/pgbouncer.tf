# Connection pooling (NFR-022): one PgBouncer per Postgres instance, matching
# the existing database-per-service isolation (NFR-008/NFR-019) instead of a
# shared pooler across services. App runtime traffic goes through the
# bouncer; the one-shot prisma-migrate Jobs and the Citus cluster-setup Job
# still talk to Postgres directly (transaction-mode pooling breaks
# session-level DDL/migration tooling).

locals {
  pgbouncers = {
    accounts = {
      db_host = "accounts-postgres"
      db_name = "accounts_db"
      # accounts_app (the restricted runtime role), not accounts_migrator:
      # only account-service's runtime traffic (RUNTIME_DATABASE_URL) goes
      # through this pooler — the migrate Job connects to Postgres directly
      # as accounts_migrator, bypassing PgBouncer entirely (see file header).
      db_user     = "accounts_app"
      db_password = var.accounts_app_password
    }
    notifications = {
      db_host     = "notifications-postgres"
      db_name     = "notifications_db"
      db_user     = "notifications_app"
      db_password = var.notifications_app_password
    }
    keycloak = {
      db_host     = "keycloak-postgres"
      db_name     = "keycloak"
      db_user     = "keycloak"
      db_password = var.keycloak_db_password
    }
  }
}

resource "kubernetes_deployment_v1" "pgbouncer" {
  for_each = local.pgbouncers

  metadata {
    name      = "${each.key}-pgbouncer"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "${each.key}-pgbouncer" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "${each.key}-pgbouncer" }
    }
    template {
      metadata {
        labels = { app = "${each.key}-pgbouncer" }
      }
      spec {
        container {
          name  = "pgbouncer"
          image = "edoburu/pgbouncer:1.21.0-p2"
          port {
            container_port = 6432
          }
          env {
            name  = "LISTEN_PORT"
            value = "6432"
          }
          env {
            name  = "DB_HOST"
            value = each.value.db_host
          }
          env {
            name  = "DB_PORT"
            value = "5432"
          }
          env {
            name  = "DB_NAME"
            value = each.value.db_name
          }
          env {
            name  = "DB_USER"
            value = each.value.db_user
          }
          env {
            name  = "DB_PASSWORD"
            value = each.value.db_password
          }
          env {
            name  = "POOL_MODE"
            value = "transaction"
          }
          env {
            name  = "MAX_CLIENT_CONN"
            value = "200"
          }
          env {
            name  = "DEFAULT_POOL_SIZE"
            value = "20"
          }
          env {
            name  = "AUTH_TYPE"
            value = "scram-sha-256"
          }
          resources {
            requests = {
              cpu    = "50m"
              memory = "32Mi"
            }
            limits = {
              cpu    = "200m"
              memory = "64Mi"
            }
          }
          readiness_probe {
            tcp_socket {
              port = 6432
            }
            initial_delay_seconds = 5
            period_seconds        = 5
          }
        }
      }
    }
  }

  depends_on = [
    kubernetes_service_v1.accounts_postgres,
    kubernetes_service_v1.notifications_postgres,
    kubernetes_service_v1.keycloak_postgres,
  ]
}

resource "kubernetes_service_v1" "pgbouncer" {
  for_each = local.pgbouncers

  metadata {
    name      = "${each.key}-pgbouncer"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "${each.key}-pgbouncer" }
    port {
      port        = 6432
      target_port = 6432
    }
  }
}
