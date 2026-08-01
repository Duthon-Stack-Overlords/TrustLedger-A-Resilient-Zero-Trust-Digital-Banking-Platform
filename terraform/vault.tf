# Dev-mode Vault (same as infra/docker-compose.yml — in-memory, auto-unsealed,
# fixed root token). This is what NFR-002/NFR-005 point at: no static secrets
# in source/config, no single master key. NEVER run Vault this way outside
# local/demo use.

resource "kubernetes_deployment_v1" "vault" {
  metadata {
    name      = "vault"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "vault" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "vault" }
    }
    template {
      metadata {
        labels = { app = "vault" }
      }
      spec {
        container {
          name  = "vault"
          image = "hashicorp/vault:1.17"
          port {
            container_port = 8200
          }
          env {
            name  = "VAULT_DEV_ROOT_TOKEN_ID"
            value = var.vault_root_token
          }
          env {
            name  = "VAULT_DEV_LISTEN_ADDRESS"
            value = "0.0.0.0:8200"
          }
          security_context {
            capabilities {
              add = ["IPC_LOCK"]
            }
          }
          readiness_probe {
            http_get {
              path = "/v1/sys/health?standbyok=true"
              port = 8200
            }
            initial_delay_seconds = 5
            period_seconds        = 5
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "vault" {
  metadata {
    name      = "vault"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "vault" }
    type     = "NodePort"
    port {
      port        = 8200
      target_port = 8200
      node_port   = 30820
    }
  }
}

# One-shot equivalent of infra/vault/seed.sh + infra-vault-seed-1: writes the
# KV v2 secrets every service fetches at boot, then exits. Re-running
# `terraform apply` re-triggers it (see triggers below) which is harmless —
# `vault kv put` overwrites.
resource "kubernetes_job_v1" "vault_seed" {
  metadata {
    name      = "vault-seed"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }

  spec {
    backoff_limit = 4
    template {
      metadata {
        labels = { app = "vault-seed" }
      }
      spec {
        restart_policy = "OnFailure"
        container {
          name    = "vault-seed"
          image   = "hashicorp/vault:1.17"
          command = ["sh", "/vault/seed.sh"]
          volume_mount {
            name       = "seed-script"
            mount_path = "/vault/seed.sh"
            sub_path   = "seed.sh"
            read_only  = true
          }
        }
        volume {
          name = "seed-script"
          config_map {
            name         = kubernetes_config_map_v1.vault_seed.metadata[0].name
            default_mode = "0755"
          }
        }
      }
    }
  }

  wait_for_completion = true
  timeouts {
    create = "3m"
    update = "3m"
  }

  depends_on = [kubernetes_service_v1.vault, kubernetes_deployment_v1.vault]
}
