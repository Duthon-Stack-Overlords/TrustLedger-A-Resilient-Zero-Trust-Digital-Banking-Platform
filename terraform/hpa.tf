# Independent per-service scaling (NFR-014/017/018). Both app deployments
# already carry the resources{} requests HPA needs to compute utilization %
# (account-service.tf / notification-service.tf), and both ignore_changes on
# spec[0].replicas so Terraform stops fighting the HPA controller for
# control of replica count after the first apply.

resource "kubernetes_horizontal_pod_autoscaler_v2" "account_service" {
  metadata {
    name      = "account-service"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    min_replicas = 2
    max_replicas = 5
    scale_target_ref {
      api_version = "apps/v1"
      kind        = "Deployment"
      name        = kubernetes_deployment_v1.account_service.metadata[0].name
    }
    metric {
      type = "Resource"
      resource {
        name = "cpu"
        target {
          type                = "Utilization"
          average_utilization = 70
        }
      }
    }
  }

  depends_on = [helm_release.metrics_server]
}

resource "kubernetes_horizontal_pod_autoscaler_v2" "notification_service" {
  metadata {
    name      = "notification-service"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    min_replicas = 2
    max_replicas = 5
    scale_target_ref {
      api_version = "apps/v1"
      kind        = "Deployment"
      name        = kubernetes_deployment_v1.notification_service.metadata[0].name
    }
    metric {
      type = "Resource"
      resource {
        name = "cpu"
        target {
          type                = "Utilization"
          average_utilization = 70
        }
      }
    }
  }

  depends_on = [helm_release.metrics_server]
}
