# Provisions the whole TrustLedger platform as a local Kubernetes cluster
# (kind = "Kubernetes IN Docker") built entirely from this Terraform config.
# This is the concrete implementation of NFR-012 (infra as code, rebuildable
# from a known-clean state) and NFR-017 (containerized workloads on
# Kubernetes) without requiring a paid cloud account for local dev/demo use.
#
# `terraform destroy` followed by `terraform apply` fully recreates the
# platform from nothing but this directory + the existing service source.
resource "kind_cluster" "this" {
  name           = var.cluster_name
  wait_for_ready = true

  # Pinned, not left to the provider's default: an untested/too-new node
  # image (the default resolved to a v1.35 node against kind v0.24, which
  # only knows how to talk to node images up to ~v1.31) breaks `kind load
  # docker-image` with "failed to detect containerd snapshotter" — kind's
  # in-node snapshotter-detection command can't parse that node's output.
  # v1.31.4 is a version kind v0.24.x is actually built/tested against.
  node_image = "kindest/node:v1.31.4"

  kind_config {
    kind        = "Cluster"
    api_version = "kind.x-k8s.io/v1alpha4"

    # Redirects any pull addressed to "localhost:5001" (the tag every image
    # in this module is built/pushed under — see registry.tf/images.tf) to
    # the kind-registry container over the cluster's own docker network.
    # Lets kubelet pull images the normal way instead of the null_resource
    # "kind load docker-image" workaround this replaced.
    containerd_config_patches = [
      <<-TOML
      [plugins."io.containerd.grpc.v1.cri".registry.mirrors."localhost:5001"]
        endpoint = ["http://kind-registry:5000"]
      TOML
    ]

    node {
      role = "control-plane"

      # NodePort -> host port mappings so every entry point that's exposed
      # on localhost today via docker-compose (see infra/docker-compose.yml,
      # infra/keycloak/docker-compose.yml) stays reachable at the exact same
      # localhost ports once running on the cluster instead.
      extra_port_mappings {
        container_port = 30800
        host_port      = 8000 # Kong proxy — what web/mobile call
      }
      extra_port_mappings {
        container_port = 30801
        host_port      = 8001 # Kong admin API — local convenience only
      }
      extra_port_mappings {
        container_port = 30880
        host_port      = 8080 # Keycloak
      }
      extra_port_mappings {
        container_port = 30820
        host_port      = 8200 # Vault
      }
    }
  }
}

provider "kubernetes" {
  host                   = kind_cluster.this.endpoint
  client_certificate     = kind_cluster.this.client_certificate
  client_key             = kind_cluster.this.client_key
  cluster_ca_certificate = kind_cluster.this.cluster_ca_certificate
}

provider "docker" {
  # Pre-existing gap, not introduced by this change: docker_registry_image
  # (images.tf) errors with "no auth config found for registry" against the
  # unauthenticated local registry unless an auth entry exists for it (even
  # an empty one — the provider's authConfigs map is otherwise nil), and
  # separately defaults to HTTPS for its own digest-lookup requests unless
  # the registry's address explicitly carries the "http" scheme.
  # (kreuzwerker/docker provider docs: "If you want to use an insecure http
  # registry, please explicitly specify the address with the http protocol.")
  registry_auth {
    address       = "http://localhost:5001"
    auth_disabled = true
  }
}
