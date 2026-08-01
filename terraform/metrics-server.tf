# HPA (hpa.tf) needs a metrics source to compute CPU utilization %. kind
# nodes don't ship kubelet serving certs metrics-server trusts by default,
# so --kubelet-insecure-tls is required here — a standard, documented
# kind-only workaround, not something to carry into a real cluster.

resource "helm_release" "metrics_server" {
  name       = "metrics-server"
  repository = "https://kubernetes-sigs.github.io/metrics-server/"
  chart      = "metrics-server"
  version    = "3.12.2"
  namespace  = "kube-system"

  set {
    name  = "args[0]"
    value = "--kubelet-insecure-tls"
  }
  set {
    name  = "args[1]"
    value = "--kubelet-preferred-address-types=InternalIP"
  }

  depends_on = [kind_cluster.this]
}
