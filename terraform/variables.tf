variable "cluster_name" {
  description = "Name of the local kind cluster this stack runs on."
  type        = string
  default     = "trustledger"
}

variable "namespace" {
  description = "Kubernetes namespace all TrustLedger workloads are deployed into."
  type        = string
  default     = "trustledger"
}

variable "kind_tool_path" {
  description = "Path to the kind CLI binary, used to load locally-built images into the cluster (kind isn't on PATH in every shell that runs terraform apply on this machine)."
  type        = string
  default     = "kind"
}

variable "repo_root" {
  description = "Absolute path to the repository root, so this module can reference service source/Dockerfiles and existing infra/ config files instead of duplicating them."
  type        = string
  default     = ".."
}

# --- Secrets -----------------------------------------------------------
# No defaults on purpose: these must come from a terraform.tfvars (gitignored,
# see .gitignore) copied from terraform.tfvars.example, not from literals
# committed to source. `sensitive = true` keeps them out of plan/apply
# console output; they're still stored in plaintext in the local state file,
# same as any local-backend Terraform setup — see terraform/README.md's
# "Known limitations" for what that does and doesn't cover.

variable "vault_root_token" {
  description = "Dev-mode Vault root token. Fixed/shared across a local cluster's lifetime on purpose (dev-mode Vault has no persistence anyway) — never reuse this pattern for a real Vault deployment."
  type        = string
  sensitive   = true
}

variable "accounts_migrator_password" {
  description = "Password for the accounts_migrator Postgres role (schema owner / prisma migrate user)."
  type        = string
  sensitive   = true
}

variable "accounts_app_password" {
  description = "Password for the accounts_app Postgres role (restricted runtime role). Must match the password baked into services/account-service/docker/postgres-init/01-app-role.sql — that file is shared with the docker-compose stack and isn't parameterized, so this value can't move independently of it."
  type        = string
  sensitive   = true
}

variable "notifications_app_password" {
  description = "Password for the notifications_app Postgres role."
  type        = string
  sensitive   = true
}

variable "keycloak_db_password" {
  description = "Password for the keycloak Postgres role backing Keycloak's own database."
  type        = string
  sensitive   = true
}

variable "keycloak_admin_password" {
  description = "Keycloak bootstrap admin console password (dev-mode start-dev admin)."
  type        = string
  sensitive   = true
}

variable "web_nextauth_secret" {
  description = "NEXTAUTH_SECRET seeded into Vault for the web app (secret/trustledger/web)."
  type        = string
  sensitive   = true
}
