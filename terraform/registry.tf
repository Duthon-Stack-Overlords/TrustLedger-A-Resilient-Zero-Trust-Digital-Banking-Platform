# Local image registry for kind — replaces the earlier null_resource/local-exec
# "docker build && kind load docker-image" hack with proper, declarative
# Terraform resources (docker_registry_image, further down in images.tf).
# Follows kind's own documented local-registry pattern:
# https://kind.sigs.k8s.io/docs/user/local-registry/
#
# Images are pushed to this registry as "localhost:5001/..." from the host
# (Docker's default insecure-registries list already includes 127.0.0.0/8,
# which "localhost" resolves to — no daemon.json change needed). Inside the
# cluster, the containerd_config_patches mirror in cluster.tf redirects that
# same "localhost:5001" hostname to this container's address on the "kind"
# docker network, so kubelet can pull it without ever leaving the cluster's
# own network.

resource "docker_image" "registry" {
  name = "registry:2"
}

data "docker_network" "kind" {
  name = "kind"

  depends_on = [kind_cluster.this]
}

resource "docker_container" "registry" {
  name    = "kind-registry"
  image   = docker_image.registry.image_id
  restart = "always"

  ports {
    internal = 5000
    external = 5001
  }

  networks_advanced {
    name = data.docker_network.kind.name
  }
}

# Purely informational — documents the registry per the convention kind's
# own docs use (KEP-1755), so any tooling that looks for it finds it.
resource "kubernetes_config_map_v1" "local_registry_hosting" {
  metadata {
    name      = "local-registry-hosting"
    namespace = "kube-public"
  }

  data = {
    "localRegistryHosting.v1" = yamlencode({
      host                   = "localhost:5001"
      hostFromClusterNetwork = "kind-registry:5000"
      help                   = "https://kind.sigs.k8s.io/docs/user/local-registry/"
    })
  }

  depends_on = [docker_container.registry]
}
