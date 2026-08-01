# DB-less Kong, declarative config from the same infra/kong/kong.yml the
# docker-compose stack uses (loaded via kubernetes_config_map_v1.kong_config).
# Deliberately no jwt/key-auth/oauth2 plugin here — Kong forwards Authorization
# untouched, account-service remains the sole JWT verifier (NFR-002/003).

resource "kubernetes_deployment_v1" "kong" {
  metadata {
    name      = "kong"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "kong" }
  }

  spec {
    replicas = 2
    selector {
      match_labels = { app = "kong" }
    }
    template {
      metadata {
        labels = { app = "kong" }
      }
      spec {
        container {
          name  = "kong"
          image = "kong:3.7"
          port {
            container_port = 8000
          }
          port {
            container_port = 8001
          }
          env {
            name  = "KONG_DATABASE"
            value = "off"
          }
          env {
            name  = "KONG_DECLARATIVE_CONFIG"
            value = "/etc/kong/kong.yml"
          }
          env {
            name  = "KONG_PROXY_ACCESS_LOG"
            value = "/dev/stdout"
          }
          env {
            name  = "KONG_ADMIN_ACCESS_LOG"
            value = "/dev/stdout"
          }
          env {
            name  = "KONG_PROXY_ERROR_LOG"
            value = "/dev/stderr"
          }
          env {
            name  = "KONG_ADMIN_ERROR_LOG"
            value = "/dev/stderr"
          }
          env {
            name  = "KONG_ADMIN_LISTEN"
            value = "0.0.0.0:8001"
          }
          # "auto" (the default) spawns one nginx worker per host CPU, which
          # on a many-core dev box blows straight through any reasonable
          # memory limit. Pin it so requests/limits below are meaningful.
          env {
            name  = "KONG_NGINX_WORKER_PROCESSES"
            value = "2"
          }
          volume_mount {
            name       = "kong-config"
            mount_path = "/etc/kong/kong.yml"
            sub_path   = "kong.yml"
            read_only  = true
          }
          resources {
            requests = {
              cpu    = "100m"
              memory = "256Mi"
            }
            limits = {
              cpu    = "500m"
              memory = "512Mi"
            }
          }
        }
        volume {
          name = "kong-config"
          config_map {
            name = kubernetes_config_map_v1.kong_config.metadata[0].name
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "kong" {
  metadata {
    name      = "kong"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "kong" }
    type     = "NodePort"
    port {
      name        = "proxy"
      port        = 8000
      target_port = 8000
      node_port   = 30800
    }
    port {
      name        = "admin"
      port        = 8001
      target_port = 8001
      node_port   = 30801
    }
  }
}
