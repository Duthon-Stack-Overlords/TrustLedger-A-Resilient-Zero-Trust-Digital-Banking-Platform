# Service mesh (NFR-030): mTLS between services, automatic retries, traffic
# shifting. Installed via the official Helm charts rather than requiring
# istioctl on PATH, keeping the whole stack buildable from this directory
# alone (NFR-012) the same way everything else here is.
#
# Kong stays the single ingress/entry point (NFR-002/003) — no Istio ingress
# gateway is installed. Mesh scope is east-west (pod-to-pod) only.

provider "helm" {
  kubernetes {
    host                   = kind_cluster.this.endpoint
    client_certificate     = kind_cluster.this.client_certificate
    client_key             = kind_cluster.this.client_key
    cluster_ca_certificate = kind_cluster.this.cluster_ca_certificate
  }
}

# kubectl_manifest (not the kubernetes provider's kubernetes_manifest) for
# Istio custom resources: kubernetes_manifest validates against the CRD's
# OpenAPI schema at plan time, which is a chicken/egg problem when the CRD
# (installed by istio-base below) doesn't exist yet on a first apply.
# kubectl_manifest skips that validation and applies server-side instead.
provider "kubectl" {
  host                   = kind_cluster.this.endpoint
  client_certificate     = kind_cluster.this.client_certificate
  client_key             = kind_cluster.this.client_key
  cluster_ca_certificate = kind_cluster.this.cluster_ca_certificate
  load_config_file       = false
}

resource "kubernetes_namespace_v1" "istio_system" {
  metadata {
    name = "istio-system"
  }

  depends_on = [kind_cluster.this]
}

resource "helm_release" "istio_base" {
  name       = "istio-base"
  repository = "https://istio-release.storage.googleapis.com/charts"
  chart      = "base"
  version    = "1.23.2"
  namespace  = kubernetes_namespace_v1.istio_system.metadata[0].name

  set {
    name  = "defaultRevision"
    value = "default"
  }
}

resource "helm_release" "istiod" {
  name       = "istiod"
  repository = "https://istio-release.storage.googleapis.com/charts"
  chart      = "istiod"
  version    = "1.23.2"
  namespace  = kubernetes_namespace_v1.istio_system.metadata[0].name

  # Trim resource requests for a single-node kind cluster that's already
  # running the rest of the stack — the chart's production defaults are
  # oversized for local dev/demo use.
  set {
    name  = "pilot.resources.requests.cpu"
    value = "100m"
  }
  set {
    name  = "pilot.resources.requests.memory"
    value = "128Mi"
  }

  # Kubernetes-native sidecars (real sidecar containers, not just a second
  # regular container): without this, the injected istio-proxy never exits
  # when a one-shot Job's main container finishes, so the Job's Pod never
  # reaches Succeeded and Terraform's wait_for_completion times out forever
  # — hits every Job here (vault-seed, account/notification-service migrate,
  # citus-cluster-setup) once namespace-wide injection is on.
  set {
    name  = "pilot.env.ENABLE_NATIVE_SIDECARS"
    value = "true"
  }

  depends_on = [helm_release.istio_base]
}

# Sidecar injection for the trustledger namespace is set directly on
# kubernetes_namespace_v1.trustledger's own metadata (namespace.tf) — see the
# comment there for why a separate kubernetes_labels resource doesn't hold.

resource "kubectl_manifest" "peer_authentication_strict" {
  yaml_body = <<-YAML
    apiVersion: security.istio.io/v1
    kind: PeerAuthentication
    metadata:
      name: default
      namespace: ${var.namespace}
    spec:
      mtls:
        mode: STRICT
  YAML

  depends_on = [helm_release.istiod]
}
