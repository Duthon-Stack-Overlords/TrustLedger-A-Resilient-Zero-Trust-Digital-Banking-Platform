// Fetches a KV v2 secret from Vault's HTTP API before Nest bootstraps.
// Falls back to whatever's already in process.env (plain .env values) if
// VAULT_ADDR/VAULT_TOKEN aren't set — local dev without Vault running must
// keep working, same graceful-degradation contract as the Kafka/Redis
// clients elsewhere in these services.
//
// Duplicated verbatim in account-service — this repo has no shared-package
// tooling (each service is independently deployable with its own
// package.json/node_modules), so a small util like this is copied rather
// than factored into a workspace package.

export interface VaultSecrets {
  [key: string]: string;
}

export async function loadVaultSecrets(mountPath: string): Promise<VaultSecrets> {
  const addr = process.env.VAULT_ADDR;
  const token = process.env.VAULT_TOKEN;
  if (!addr || !token) {
    // eslint-disable-next-line no-console
    console.warn("VAULT_ADDR/VAULT_TOKEN not set — falling back to plain env vars (dev-only path)");
    return {};
  }

  const res = await fetch(`${addr}/v1/secret/data/${mountPath}`, {
    headers: { "X-Vault-Token": token },
  });
  if (!res.ok) {
    throw new Error(`Vault secret fetch failed for ${mountPath}: ${res.status}`);
  }
  const body = (await res.json()) as { data: { data: VaultSecrets } };
  return body.data.data;
}

// Applies fetched secrets into process.env, but only for keys not already
// explicitly set — lets docker-compose/.env overrides win for local
// tweaking without editing Vault.
export function applyToProcessEnv(secrets: VaultSecrets, keyMap: Record<string, string>): void {
  for (const [vaultKey, envVar] of Object.entries(keyMap)) {
    if (secrets[vaultKey] && !process.env[envVar]) {
      process.env[envVar] = secrets[vaultKey];
    }
  }
}
