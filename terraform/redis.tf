# Cache-aside layer for balance reads (NFR-021). account-service's
# CacheService (services/account-service/src/common/cache/cache.service.ts)
# already degrades to a no-op cache-miss if REDIS_URL is unset or Redis is
# unreachable (NFR-009), so this is purely "stand it up and point the URL at
# it" — no application code changes needed.
#
# No auth/persistence: this is a cache, not a source of truth, and losing it
# just means slower reads until it's warm again.

resource "kubernetes_deployment_v1" "redis" {
  metadata {
    name      = "redis"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "redis" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "redis" }
    }
    template {
      metadata {
        labels = { app = "redis" }
      }
      spec {
        container {
          name  = "redis"
          image = "redis:7-alpine"
          port {
            container_port = 6379
          }
          resources {
            requests = {
              cpu    = "50m"
              memory = "64Mi"
            }
            limits = {
              cpu    = "200m"
              memory = "128Mi"
            }
          }
          readiness_probe {
            exec {
              command = ["redis-cli", "ping"]
            }
            initial_delay_seconds = 5
            period_seconds        = 5
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "redis" {
  metadata {
    name      = "redis"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "redis" }
    port {
      port        = 6379
      target_port = 6379
    }
  }
}
