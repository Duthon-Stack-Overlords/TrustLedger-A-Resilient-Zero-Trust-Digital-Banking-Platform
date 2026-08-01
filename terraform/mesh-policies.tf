# Istio traffic policy for the two app services. This is also where the
# circuit breaker (Section 2.2 / FR-020) lives: outlierDetection below ejects
# a pod from the load-balancing pool after repeated 5xxs, which is exactly
# what "a breaker that opens on a failing service" means at the mesh layer.
# There's no in-repo design doc for FR-020 (nothing under that name exists
# anywhere in this codebase), so these thresholds are a reasonable
# local-dev default, not numbers derived from a spec.

locals {
  mesh_services = {
    account-service = {
      port = 3001
    }
    notification-service = {
      port = 3002
    }
  }
}

resource "kubectl_manifest" "destination_rule" {
  for_each = local.mesh_services

  yaml_body = <<-YAML
    apiVersion: networking.istio.io/v1
    kind: DestinationRule
    metadata:
      name: ${each.key}
      namespace: ${var.namespace}
    spec:
      host: ${each.key}
      subsets:
        - name: v1
          labels:
            version: v1
      trafficPolicy:
        connectionPool:
          tcp:
            maxConnections: 100
          http:
            http1MaxPendingRequests: 50
            maxRequestsPerConnection: 10
        outlierDetection:
          consecutive5xxErrors: 5
          interval: 10s
          baseEjectionTime: 30s
          maxEjectionPercent: 50
  YAML

  depends_on = [kubectl_manifest.peer_authentication_strict]
}

# Single v1 subset at 100% weight today — this is the traffic-shifting hook
# NFR-030 asks for (weighted routing across subsets), not an active canary.
# A future second version just needs a new subset here plus a weight split.
resource "kubectl_manifest" "virtual_service" {
  for_each = local.mesh_services

  yaml_body = <<-YAML
    apiVersion: networking.istio.io/v1
    kind: VirtualService
    metadata:
      name: ${each.key}
      namespace: ${var.namespace}
    spec:
      hosts:
        - ${each.key}
      http:
        - route:
            - destination:
                host: ${each.key}
                subset: v1
                port:
                  number: ${each.value.port}
              weight: 100
          retries:
            attempts: 3
            perTryTimeout: 2s
            retryOn: 5xx,reset,connect-failure,refused-stream
  YAML

  depends_on = [kubectl_manifest.destination_rule]
}
