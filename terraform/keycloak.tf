# Identity & Access layer (Section 2.1 / Section 7) — same image and realm
# import as infra/keycloak/docker-compose.yml. KC_HOSTNAME_STRICT stays
# "false" for the same reason as the compose file: the web app hits Keycloak
# at localhost:8080 while other clients may hit it by a different origin.

resource "kubernetes_deployment_v1" "keycloak" {
  metadata {
    name      = "keycloak"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "keycloak" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "keycloak" }
    }
    template {
      metadata {
        labels = { app = "keycloak" }
      }
      spec {
        container {
          name  = "keycloak"
          image = "quay.io/keycloak/keycloak:25.0"
          args  = ["start-dev", "--import-realm"]
          port {
            container_port = 8080
          }
          env {
            name  = "KC_DB"
            value = "postgres"
          }
          env {
            name  = "KC_DB_URL"
            value = "jdbc:postgresql://keycloak-pgbouncer:6432/keycloak"
          }
          env {
            name  = "KC_DB_USERNAME"
            value = "keycloak"
          }
          env {
            name  = "KC_DB_PASSWORD"
            value = var.keycloak_db_password
          }
          env {
            name  = "KEYCLOAK_ADMIN"
            value = "admin"
          }
          env {
            name  = "KEYCLOAK_ADMIN_PASSWORD"
            value = var.keycloak_admin_password
          }
          env {
            name  = "KC_HOSTNAME_STRICT"
            value = "false"
          }
          env {
            name  = "KC_HEALTH_ENABLED"
            value = "true"
          }
          volume_mount {
            name       = "realm"
            mount_path = "/opt/keycloak/data/import/realm-export.json"
            sub_path   = "realm-export.json"
            read_only  = true
          }
          readiness_probe {
            http_get {
              path = "/realms/trustledger"
              port = 8080
            }
            initial_delay_seconds = 30
            period_seconds        = 10
            failure_threshold     = 20
          }
        }
        volume {
          name = "realm"
          config_map {
            name = kubernetes_config_map_v1.keycloak_realm.metadata[0].name
          }
        }
      }
    }
  }

  depends_on = [
    kubernetes_service_v1.keycloak_postgres,
    kubernetes_service_v1.pgbouncer["keycloak"],
  ]
}

resource "kubernetes_service_v1" "keycloak" {
  metadata {
    name      = "keycloak"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "keycloak" }
    type     = "NodePort"
    port {
      port        = 8080
      target_port = 8080
      node_port   = 30880
    }
  }
}
