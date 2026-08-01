# Turns accounts-postgres from an unclustered single Citus node into a real
# distributed cluster (NFR-019): 2 worker nodes registered with the
# coordinator, with accounts/transactions/linked_accounts/cards distributed
# by owner_sub — the key the Prisma schema already calls out as chosen for
# exactly this (services/account-service/prisma/schema.prisma).
#
# audit_log has no owner_sub column (it has actor_sub, same Keycloak `sub`
# identity space) — distributed by actor_sub, co-located with the rest.
#
# Citus requires PRIMARY KEY/UNIQUE/FK constraints on a distributed table to
# include its distribution column, which Prisma's plain `id` PK and the
# account_id-only FKs don't. This job drops those constraints, distributes
# the tables, then re-adds them as composite (id, owner_sub)/(id, actor_sub)
# — still effectively unique in practice since id is an app-generated UUID,
# and still enforces referential integrity, just scoped per-tenant instead
# of globally. accounts_account_number_key becomes UNIQUE(account_number,
# owner_sub) for the same reason — a real, documented local-dev-scope
# trade-off of sharding a schema that wasn't designed multi-tenant-first,
# not something to carry into a real production migration without review.
# FKs also drop ON UPDATE CASCADE: Citus doesn't support it once the
# distribution column is part of the FK.

locals {
  citus_workers = ["citus-worker-0", "citus-worker-1"]
}

resource "kubernetes_persistent_volume_claim_v1" "citus_worker" {
  for_each = toset(local.citus_workers)

  metadata {
    name      = "${each.key}-data"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    access_modes       = ["ReadWriteOnce"]
    storage_class_name = "standard"
    resources {
      requests = { storage = "1Gi" }
    }
  }

  wait_until_bound = false
}

resource "kubernetes_deployment_v1" "citus_worker" {
  for_each = toset(local.citus_workers)

  metadata {
    name      = each.key
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = each.key }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = each.key }
    }
    template {
      metadata {
        labels = { app = each.key }
      }
      spec {
        container {
          name  = "postgres"
          image = "citusdata/citus:12.1"
          port {
            container_port = 5432
          }
          env {
            name  = "POSTGRES_DB"
            value = "accounts_db"
          }
          env {
            name  = "POSTGRES_USER"
            value = "accounts_migrator"
          }
          env {
            name  = "POSTGRES_PASSWORD"
            value = var.accounts_migrator_password
          }
          # See the matching comment on accounts-postgres (postgres.tf) —
          # trust auth for coordinator<->worker DDL propagation traffic.
          env {
            name  = "POSTGRES_HOST_AUTH_METHOD"
            value = "trust"
          }
          volume_mount {
            name       = "data"
            mount_path = "/var/lib/postgresql/data"
          }
          resources {
            requests = {
              cpu    = "100m"
              memory = "256Mi"
            }
            limits = {
              cpu    = "500m"
              memory = "512Mi"
            }
          }
          readiness_probe {
            exec {
              command = ["pg_isready", "-U", "accounts_migrator"]
            }
            initial_delay_seconds = 5
            period_seconds        = 5
          }
        }
        volume {
          name = "data"
          persistent_volume_claim {
            claim_name = kubernetes_persistent_volume_claim_v1.citus_worker[each.key].metadata[0].name
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "citus_worker" {
  for_each = toset(local.citus_workers)

  metadata {
    name      = each.key
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = each.key }
    port {
      port        = 5432
      target_port = 5432
    }
  }
}

resource "kubernetes_job_v1" "citus_cluster_setup" {
  metadata {
    name      = "citus-cluster-setup"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }

  spec {
    backoff_limit = 3
    template {
      metadata {
        labels = { app = "citus-cluster-setup" }
      }
      spec {
        restart_policy = "OnFailure"
        container {
          name  = "citus-setup"
          image = "citusdata/citus:12.1"
          command = ["sh", "-c", <<-EOT
            set -e
            # The citus image ships the extension binaries but doesn't
            # CREATE EXTENSION for you — required on the coordinator and on
            # every worker before citus_add_node/create_distributed_table
            # will work.
            psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS citus;"
            psql "$WORKER0_DATABASE_URL" -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS citus;"
            psql "$WORKER1_DATABASE_URL" -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS citus;"

            psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
              ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_account_id_fkey;
              ALTER TABLE cards DROP CONSTRAINT IF EXISTS cards_account_id_fkey;
              ALTER TABLE linked_accounts DROP CONSTRAINT IF EXISTS linked_accounts_account_id_fkey;
              ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_pkey;
              ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_account_number_key;
              ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_pkey;
              ALTER TABLE cards DROP CONSTRAINT IF EXISTS cards_pkey;
              ALTER TABLE linked_accounts DROP CONSTRAINT IF EXISTS linked_accounts_pkey;
              ALTER TABLE audit_log DROP CONSTRAINT IF EXISTS audit_log_pkey;
          SQL

            # Guarded, not a bare SELECT call: backoff_limit retries (or a
            # future terraform apply re-running this Job) would otherwise
            # error on "node already exists" / "table already distributed"
            # the second time through. Plain WHERE-guarded SELECTs instead of
            # a DO $$ ... $$ block — Postgres only evaluates a FROM-less
            # SELECT's target list for rows that pass WHERE, so the guard
            # short-circuits the call exactly like the PL/pgSQL IF did, no
            # anonymous code block (and its dollar-quoting) required.
            psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
              SELECT citus_add_node('citus-worker-0', 5432)
                WHERE NOT EXISTS (SELECT 1 FROM pg_dist_node WHERE nodename = 'citus-worker-0');
              SELECT citus_add_node('citus-worker-1', 5432)
                WHERE NOT EXISTS (SELECT 1 FROM pg_dist_node WHERE nodename = 'citus-worker-1');
              SELECT create_distributed_table('accounts', 'owner_sub')
                WHERE NOT EXISTS (SELECT 1 FROM pg_dist_partition WHERE logicalrelid = 'accounts'::regclass);
              SELECT create_distributed_table('transactions', 'owner_sub', colocate_with => 'accounts')
                WHERE NOT EXISTS (SELECT 1 FROM pg_dist_partition WHERE logicalrelid = 'transactions'::regclass);
              SELECT create_distributed_table('linked_accounts', 'owner_sub', colocate_with => 'accounts')
                WHERE NOT EXISTS (SELECT 1 FROM pg_dist_partition WHERE logicalrelid = 'linked_accounts'::regclass);
              SELECT create_distributed_table('cards', 'owner_sub', colocate_with => 'accounts')
                WHERE NOT EXISTS (SELECT 1 FROM pg_dist_partition WHERE logicalrelid = 'cards'::regclass);
              SELECT create_distributed_table('audit_log', 'actor_sub', colocate_with => 'accounts')
                WHERE NOT EXISTS (SELECT 1 FROM pg_dist_partition WHERE logicalrelid = 'audit_log'::regclass);
          SQL

            psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
              ALTER TABLE accounts ADD CONSTRAINT accounts_pkey PRIMARY KEY (id, owner_sub);
              ALTER TABLE accounts ADD CONSTRAINT accounts_account_number_key UNIQUE (account_number, owner_sub);
              ALTER TABLE transactions ADD CONSTRAINT transactions_pkey PRIMARY KEY (id, owner_sub);
              ALTER TABLE cards ADD CONSTRAINT cards_pkey PRIMARY KEY (id, owner_sub);
              ALTER TABLE linked_accounts ADD CONSTRAINT linked_accounts_pkey PRIMARY KEY (id, owner_sub);
              ALTER TABLE audit_log ADD CONSTRAINT audit_log_pkey PRIMARY KEY (id, actor_sub);
              ALTER TABLE transactions ADD CONSTRAINT transactions_account_id_fkey FOREIGN KEY (account_id, owner_sub) REFERENCES accounts(id, owner_sub) ON DELETE RESTRICT;
              ALTER TABLE cards ADD CONSTRAINT cards_account_id_fkey FOREIGN KEY (account_id, owner_sub) REFERENCES accounts(id, owner_sub) ON DELETE RESTRICT;
              ALTER TABLE linked_accounts ADD CONSTRAINT linked_accounts_account_id_fkey FOREIGN KEY (account_id, owner_sub) REFERENCES accounts(id, owner_sub) ON DELETE RESTRICT;
          SQL
          EOT
          ]
          env {
            name  = "DATABASE_URL"
            value = "postgresql://accounts_migrator:${var.accounts_migrator_password}@accounts-postgres:5432/accounts_db"
          }
          env {
            name  = "WORKER0_DATABASE_URL"
            value = "postgresql://accounts_migrator:${var.accounts_migrator_password}@citus-worker-0:5432/accounts_db"
          }
          env {
            name  = "WORKER1_DATABASE_URL"
            value = "postgresql://accounts_migrator:${var.accounts_migrator_password}@citus-worker-1:5432/accounts_db"
          }
        }
      }
    }
  }

  wait_for_completion = true
  timeouts {
    create = "3m"
  }

  depends_on = [
    kubernetes_job_v1.account_service_migrate,
    kubernetes_service_v1.citus_worker,
  ]
}
