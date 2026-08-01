output "kubeconfig_path" {
  description = "kubeconfig for the cluster this stack created — use with kubectl for ad-hoc debugging (kubectl --kubeconfig <this> get pods -n trustledger)."
  value       = kind_cluster.this.kubeconfig_path
}

output "endpoints" {
  description = "Localhost URLs for every entry point this stack exposes, matching the ports used by infra/docker-compose.yml."
  value = {
    kong_proxy = "http://localhost:8000"
    kong_admin = "http://localhost:8001"
    keycloak   = "http://localhost:8080"
    vault      = "http://localhost:8200"
  }
}
