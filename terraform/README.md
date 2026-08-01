# TrustLedger — Terraform (local Kubernetes)

Provisions the whole TrustLedger dev stack as a local Kubernetes cluster
(`kind`) instead of the plain `docker compose` stack under `infra/` /
`scripts/dev-up.sh`. This is the concrete implementation of **NFR-012**
(infra as code, rebuildable from a known-clean state) and **NFR-017**
(containerized workloads on Kubernetes) for local dev/demo use.

Everything here reads its config from the *same* source files the
docker-compose stack uses (`infra/kong/kong.yml`, `infra/keycloak/realm-export.json`,
`services/account-service/docker/postgres-init/01-app-role.sql`) — there is
one source of truth for routing/realm/init config, not two copies drifting
apart.

## What it creates

- A `kind` cluster (`trustledger`) — one control-plane node running the
  whole stack.
- `accounts-postgres`, `notifications-postgres`, `keycloak-postgres` — one
  Postgres per service, no shared database (NFR-008/NFR-019).
- `kafka` — single-node KRaft broker (the event bus).
- `vault` (dev-mode) + a one-shot seed Job that writes the same secrets
  `infra/vault/seed.sh` does.
- `keycloak` — realm auto-imported from `infra/keycloak/realm-export.json`.
- `kong` — declarative/DB-less, config from `infra/kong/kong.yml`.
- `account-service` / `notification-service` — images built from the
  existing Dockerfiles and loaded straight into the cluster (no registry
  needed for local dev), plus a migrate Job for each (`prisma migrate deploy`
  [+ `prisma:harden` for account-service]).

## Prerequisites

- Docker Desktop (or another local Docker engine) running.
- [Terraform](https://developer.hashicorp.com/terraform/downloads) >= 1.6.
- [kind](https://kind.sigs.k8s.io/) — used both by the `kind` Terraform
  provider and directly (`kind load docker-image`) by this module's
  `null_resource` image-loading step. Make sure `kind` is on `PATH`, or set
  `-var="kind_tool_path=/full/path/to/kind"`.

## Usage

```sh
cd terraform
terraform init
terraform apply
```

First apply takes a few minutes (cluster bootstrap + two `docker build`s).
Once it finishes, the same localhost ports the docker-compose stack uses are
live:

| Service        | URL                       |
|----------------|---------------------------|
| Kong proxy     | http://localhost:8000     |
| Kong admin API | http://localhost:8001     |
| Keycloak       | http://localhost:8080     |
| Vault          | http://localhost:8200     |

`account-service`/`notification-service` are intentionally **not** exposed
on host ports directly — every client enters through Kong (`/accounts`,
`/notifications`, ...), matching the "single gateway" zero-trust story in
Section 3 of the blueprint.

Point the web app at the cluster the same way it points at the
docker-compose stack today (`ACCOUNT_SERVICE_URL` etc. via Kong on :8000).

### Re-applying after a code change

`terraform apply` only rebuilds an image (and reloads it into the cluster)
when that service's own `src/`/`prisma/` files actually changed — see the
hash-based `triggers` in `images.tf`. Everything else is a no-op plan.

### Inspecting the cluster

```sh
export KUBECONFIG=$(terraform output -raw kubeconfig_path)
kubectl get pods -n trustledger
kubectl logs -n trustledger deploy/account-service
```

### Tearing down

```sh
terraform destroy
```

Removes the entire `kind` cluster. Re-running `terraform apply` afterwards
rebuilds the whole platform from nothing but this directory + the existing
service source — that's the NFR-012 guarantee this module exists to
demonstrate.

## Service mesh, breaker, cache, sharding, pooling, HPA

- **Istio** is installed (Helm charts `istio-base` + `istiod`), with the
  `trustledger` namespace labeled for sidecar injection and a namespace-wide
  `PeerAuthentication` set to `STRICT` — all pod-to-pod traffic in the
  namespace is mTLS (NFR-030).
- **Circuit breaker** (Section 2.2 / FR-020): implemented as
  `outlierDetection` in each app service's `DestinationRule`
  (`mesh-policies.tf`), not app code — a pod gets ejected from the
  load-balancing pool after 5 consecutive 5xxs.
- **Retries + traffic shifting** (also NFR-030): each service's
  `VirtualService` retries `5xx`/`reset`/`connect-failure` up to 3 times, and
  routes 100% of traffic to a `v1` subset — the hook a future canary rollout
  would extend with a second subset/weight split.
- **Redis** (`redis.tf`) backs the cache-aside balance reads
  `CacheService` already implemented (NFR-021).
- **PgBouncer** (`pgbouncer.tf`), one per Postgres instance, sits between
  each app service and its database (NFR-022). The one-shot migrate Jobs
  still talk to Postgres directly — transaction-mode pooling breaks
  session-level migration DDL.
- **Citus** (`citus-workers.tf`) now runs as a real 2-worker distributed
  cluster, with `accounts`/`transactions`/`linked_accounts`/`cards`/`audit_log`
  distributed and co-located on `owner_sub`/`actor_sub` (NFR-019).
- **HPA** (`hpa.tf` + `metrics-server.tf`): account-service and
  notification-service scale 2-5 replicas on CPU utilization; Kong runs a
  static 2 replicas (NFR-014/017/018).

### One-time operational note

Istio only injects a sidecar when a pod is *created*, not when a namespace
label changes underneath an already-running pod. On the very first apply
after adding the mesh, any pod whose spec Terraform didn't otherwise touch
(e.g. `kafka`, `vault`) may come up without a sidecar and won't be able to
reach STRICT-mTLS peers until it's recreated:

```sh
kubectl rollout restart deployment -n trustledger
```

Safe to run any time — every workload here is stateless-restart-safe or has
a readiness probe gating traffic until it's back up.

## Known limitations (local dev/demo scope, not production)

- Postgres data lives in `emptyDir` volumes — cluster lifetime only, not
  durable across `terraform destroy`.
- Vault runs in dev-mode (in-memory, fixed root token) — never do this
  outside local/demo use.
- Everything above is real but small (2 Citus workers, 2-5 HPA replicas) —
  it exercises the target architecture, it isn't sized like production.
- Adding Istio + metrics-server + Redis + 3 PgBouncers + 2 Citus workers to
  a single-node kind cluster is noticeably heavier than the stack was
  before. Give Docker Desktop generous resources (8 CPU / 12GB+ RAM) or some
  pods will sit `Pending`.
