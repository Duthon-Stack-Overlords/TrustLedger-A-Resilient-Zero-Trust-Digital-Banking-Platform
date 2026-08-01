resource "kubernetes_deployment_v1" "account_service" {
  metadata {
    name      = "account-service"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "account-service" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "account-service" }
    }
    template {
      metadata {
        labels = { app = "account-service", version = "v1" }
      }
      spec {
        container {
          name  = "account-service"
          image = docker_registry_image.account_service.name
          # Always, not IfNotPresent: the tag is stable ("local") across
          # rebuilds, so the node must re-pull whenever this changes rather
          # than assume a cached image with the same tag is still current.
          image_pull_policy = "Always"
          port {
            container_port = 3001
          }
          env {
            name  = "PORT"
            value = "3001"
          }
          env {
            name  = "DATABASE_URL"
            value = "postgresql://accounts_migrator:${var.accounts_migrator_password}@accounts-pgbouncer:6432/accounts_db"
          }
          env {
            name  = "RUNTIME_DATABASE_URL"
            value = "postgresql://accounts_app:${var.accounts_app_password}@accounts-pgbouncer:6432/accounts_db"
          }
          env {
            name  = "VAULT_ADDR"
            value = "http://vault:8200"
          }
          env {
            name  = "VAULT_TOKEN"
            value = var.vault_root_token
          }
          env {
            name  = "REDIS_URL"
            value = "redis://redis:6379"
          }
          env {
            name  = "KAFKA_BROKERS"
            value = "kafka:9092"
          }
          resources {
            requests = {
              cpu    = "100m"
              memory = "128Mi"
            }
            limits = {
              cpu    = "500m"
              memory = "256Mi"
            }
          }
          readiness_probe {
            http_get {
              path = "/readyz"
              port = 3001
            }
            initial_delay_seconds = 10
            period_seconds        = 5
          }
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [spec[0].replicas]
  }

  depends_on = [
    kubernetes_service_v1.accounts_postgres,
    kubernetes_service_v1.pgbouncer["accounts"],
    kubernetes_service_v1.redis,
    kubernetes_job_v1.vault_seed,
    docker_registry_image.account_service,
  ]
}

resource "kubernetes_service_v1" "account_service" {
  metadata {
    name      = "account-service"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "account-service" }
    port {
      port        = 3001
      target_port = 3001
    }
  }
}

# Equivalent of dev-up.sh's `docker compose exec account-service npm run
# prisma:deploy` / `prisma:harden` — applies migrations then locks down
# audit_log's UPDATE/DELETE grant, both idempotent.
resource "kubernetes_job_v1" "account_service_migrate" {
  metadata {
    name      = "account-service-migrate"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }

  spec {
    backoff_limit = 3
    template {
      metadata {
        labels = { app = "account-service-migrate" }
      }
      spec {
        restart_policy = "OnFailure"
        container {
          name    = "migrate"
          image   = docker_registry_image.account_service.name
          command = ["sh", "-c", "npm run prisma:deploy && npm run prisma:harden"]
          env {
            name  = "DATABASE_URL"
            value = "postgresql://accounts_migrator:${var.accounts_migrator_password}@accounts-postgres:5432/accounts_db"
          }
        }
      }
    }
  }

  wait_for_completion = true
  timeouts {
    create = "3m"
  }

  depends_on = [
    kubernetes_service_v1.accounts_postgres,
    docker_registry_image.account_service,
  ]
}
