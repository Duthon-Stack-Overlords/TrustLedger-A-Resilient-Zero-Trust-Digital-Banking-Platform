# Three independent Postgres instances — one per service — mirroring
# NFR-008/NFR-019: no shared database/connection that could cascade a
# failure between services. Data lives on a PersistentVolumeClaim backed by
# kind's default "standard" (rancher.io/local-path) StorageClass, so it
# survives pod restarts/rescheduling — unlike emptyDir, which is wiped the
# moment the pod is gone. It's still node-local disk on the kind container,
# not a durability guarantee that survives `terraform destroy`.

resource "kubernetes_persistent_volume_claim_v1" "accounts_postgres" {
  metadata {
    name      = "accounts-postgres-data"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    access_modes       = ["ReadWriteOnce"]
    storage_class_name = "standard"
    resources {
      requests = { storage = "1Gi" }
    }
  }

  wait_until_bound = false # "standard" is WaitForFirstConsumer — won't bind until the pod is scheduled
}

resource "kubernetes_deployment_v1" "accounts_postgres" {
  metadata {
    name      = "accounts-postgres"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "accounts-postgres" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "accounts-postgres" }
    }
    template {
      metadata {
        labels = { app = "accounts-postgres" }
      }
      spec {
        container {
          name  = "postgres"
          image = "citusdata/citus:12.1"
          port {
            container_port = 5432
          }
          env {
            name  = "POSTGRES_DB"
            value = "accounts_db"
          }
          env {
            name  = "POSTGRES_USER"
            value = "accounts_migrator"
          }
          env {
            name  = "POSTGRES_PASSWORD"
            value = var.accounts_migrator_password
          }
          # Citus propagates DDL from the coordinator to worker shards over
          # its own libpq connections (not the client's), and doesn't have a
          # password for those out of the box. Trust auth for intra-cluster
          # coordinator<->worker traffic is what Citus's own reference
          # docker-compose setup does — reasonable here since that traffic
          # never leaves the private namespace network; clients still
          # authenticate with a password at the PgBouncer/Postgres edge.
          env {
            name  = "POSTGRES_HOST_AUTH_METHOD"
            value = "trust"
          }
          volume_mount {
            name       = "data"
            mount_path = "/var/lib/postgresql/data"
          }
          volume_mount {
            name       = "init"
            mount_path = "/docker-entrypoint-initdb.d"
          }
          readiness_probe {
            exec {
              command = ["pg_isready", "-U", "accounts_migrator"]
            }
            initial_delay_seconds = 5
            period_seconds        = 5
          }
        }
        volume {
          name = "data"
          persistent_volume_claim {
            claim_name = kubernetes_persistent_volume_claim_v1.accounts_postgres.metadata[0].name
          }
        }
        volume {
          name = "init"
          config_map {
            name = kubernetes_config_map_v1.accounts_postgres_init.metadata[0].name
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "accounts_postgres" {
  metadata {
    name      = "accounts-postgres"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "accounts-postgres" }
    port {
      port        = 5432
      target_port = 5432
    }
  }
}

resource "kubernetes_persistent_volume_claim_v1" "notifications_postgres" {
  metadata {
    name      = "notifications-postgres-data"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    access_modes       = ["ReadWriteOnce"]
    storage_class_name = "standard"
    resources {
      requests = { storage = "1Gi" }
    }
  }

  wait_until_bound = false
}

resource "kubernetes_deployment_v1" "notifications_postgres" {
  metadata {
    name      = "notifications-postgres"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "notifications-postgres" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "notifications-postgres" }
    }
    template {
      metadata {
        labels = { app = "notifications-postgres" }
      }
      spec {
        container {
          name  = "postgres"
          image = "postgres:16-alpine"
          port {
            container_port = 5432
          }
          env {
            name  = "POSTGRES_DB"
            value = "notifications_db"
          }
          env {
            name  = "POSTGRES_USER"
            value = "notifications_app"
          }
          env {
            name  = "POSTGRES_PASSWORD"
            value = var.notifications_app_password
          }
          volume_mount {
            name       = "data"
            mount_path = "/var/lib/postgresql/data"
          }
          readiness_probe {
            exec {
              command = ["pg_isready", "-U", "notifications_app"]
            }
            initial_delay_seconds = 5
            period_seconds        = 5
          }
        }
        volume {
          name = "data"
          persistent_volume_claim {
            claim_name = kubernetes_persistent_volume_claim_v1.notifications_postgres.metadata[0].name
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "notifications_postgres" {
  metadata {
    name      = "notifications-postgres"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "notifications-postgres" }
    port {
      port        = 5432
      target_port = 5432
    }
  }
}

resource "kubernetes_persistent_volume_claim_v1" "keycloak_postgres" {
  metadata {
    name      = "keycloak-postgres-data"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    access_modes       = ["ReadWriteOnce"]
    storage_class_name = "standard"
    resources {
      requests = { storage = "1Gi" }
    }
  }

  wait_until_bound = false
}

resource "kubernetes_deployment_v1" "keycloak_postgres" {
  metadata {
    name      = "keycloak-postgres"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "keycloak-postgres" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "keycloak-postgres" }
    }
    template {
      metadata {
        labels = { app = "keycloak-postgres" }
      }
      spec {
        container {
          name  = "postgres"
          image = "postgres:16-alpine"
          port {
            container_port = 5432
          }
          env {
            name  = "POSTGRES_DB"
            value = "keycloak"
          }
          env {
            name  = "POSTGRES_USER"
            value = "keycloak"
          }
          env {
            name  = "POSTGRES_PASSWORD"
            value = var.keycloak_db_password
          }
          volume_mount {
            name       = "data"
            mount_path = "/var/lib/postgresql/data"
          }
          readiness_probe {
            exec {
              command = ["pg_isready", "-U", "keycloak"]
            }
            initial_delay_seconds = 5
            period_seconds        = 5
          }
        }
        volume {
          name = "data"
          persistent_volume_claim {
            claim_name = kubernetes_persistent_volume_claim_v1.keycloak_postgres.metadata[0].name
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "keycloak_postgres" {
  metadata {
    name      = "keycloak-postgres"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "keycloak-postgres" }
    port {
      port        = 5432
      target_port = 5432
    }
  }
}
