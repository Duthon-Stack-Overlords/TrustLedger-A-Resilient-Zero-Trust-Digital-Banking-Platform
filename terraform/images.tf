# Builds each service's image from its existing Dockerfile and pushes it to
# the local registry from registry.tf, entirely through the docker provider
# (docker_registry_image's own `build` block does both in one step) — no
# local-exec/null_resource shelling out to the docker CLI.
#
# Rebuilds are keyed off a hash of each service's own source tree so
# `terraform apply` only rebuilds/pushes an image when that service's code
# actually changed.

locals {
  account_service_dir      = "${path.module}/../services/account-service"
  notification_service_dir = "${path.module}/../services/notification-service"

  account_service_src_hash = md5(join("", [
    for f in sort(fileset(local.account_service_dir, "{src,prisma}/**")) :
    filemd5("${local.account_service_dir}/${f}")
  ]))

  notification_service_src_hash = md5(join("", [
    for f in sort(fileset(local.notification_service_dir, "{src,prisma}/**")) :
    filemd5("${local.notification_service_dir}/${f}")
  ]))
}

resource "docker_registry_image" "account_service" {
  name = "localhost:5001/trustledger/account-service:local"

  insecure_skip_verify = true

  build {
    context    = local.account_service_dir
    dockerfile = "Dockerfile"
    # Buildx attaches provenance/SBOM attestation manifests by default,
    # turning a single-platform image into a multi-manifest index — plain
    # unnecessary complexity for a local dev-only image.
    provenance = false
    sbom       = false
  }

  triggers = {
    src_hash = local.account_service_src_hash
  }

  depends_on = [docker_container.registry]
}

resource "docker_registry_image" "notification_service" {
  name = "localhost:5001/trustledger/notification-service:local"

  insecure_skip_verify = true

  build {
    context    = local.notification_service_dir
    dockerfile = "Dockerfile"
    provenance = false
    sbom       = false
  }

  triggers = {
    src_hash = local.notification_service_src_hash
  }

  depends_on = [docker_container.registry]
}
