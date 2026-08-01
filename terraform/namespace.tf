resource "kubernetes_namespace_v1" "trustledger" {
  metadata {
    name = var.namespace
    # Sidecar-inject every pod in the namespace for the Istio mesh (istio.tf)
    # — set directly here, not via a separate kubernetes_labels resource:
    # this resource's own metadata is authoritative for its labels, so a
    # later apply that only manages labels through a second resource loses
    # the fight and gets the label reset back off on the next refresh.
    labels = {
      "istio-injection" = "enabled"
    }
  }

  depends_on = [kind_cluster.this]
}
