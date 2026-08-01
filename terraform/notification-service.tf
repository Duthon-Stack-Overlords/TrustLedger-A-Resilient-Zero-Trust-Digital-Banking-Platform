resource "kubernetes_deployment_v1" "notification_service" {
  metadata {
    name      = "notification-service"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "notification-service" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "notification-service" }
    }
    template {
      metadata {
        labels = { app = "notification-service", version = "v1" }
      }
      spec {
        container {
          name              = "notification-service"
          image             = docker_registry_image.notification_service.name
          image_pull_policy = "Always"
          port {
            container_port = 3002
          }
          env {
            name  = "PORT"
            value = "3002"
          }
          env {
            name  = "DATABASE_URL"
            value = "postgresql://notifications_app:${var.notifications_app_password}@notifications-pgbouncer:6432/notifications_db"
          }
          env {
            name  = "KAFKA_BROKERS"
            value = "kafka:9092"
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
            name  = "KEYCLOAK_ISSUER"
            value = "http://localhost:8080/realms/trustledger"
          }
          env {
            name  = "KEYCLOAK_JWKS_URI"
            value = "http://keycloak:8080/realms/trustledger/protocol/openid-connect/certs"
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
              port = 3002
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
    kubernetes_service_v1.notifications_postgres,
    kubernetes_service_v1.pgbouncer["notifications"],
    kubernetes_job_v1.vault_seed,
    docker_registry_image.notification_service,
  ]
}

resource "kubernetes_service_v1" "notification_service" {
  metadata {
    name      = "notification-service"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "notification-service" }
    port {
      port        = 3002
      target_port = 3002
    }
  }
}

resource "kubernetes_job_v1" "notification_service_migrate" {
  metadata {
    name      = "notification-service-migrate"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }

  spec {
    backoff_limit = 3
    template {
      metadata {
        labels = { app = "notification-service-migrate" }
      }
      spec {
        restart_policy = "OnFailure"
        container {
          name    = "migrate"
          image   = docker_registry_image.notification_service.name
          command = ["sh", "-c", "npm run prisma:deploy"]
          env {
            name  = "DATABASE_URL"
            value = "postgresql://notifications_app:${var.notifications_app_password}@notifications-postgres:5432/notifications_db"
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
    kubernetes_service_v1.notifications_postgres,
    docker_registry_image.notification_service,
  ]
}
