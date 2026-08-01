// Reads secrets from Vault (dev mode, see infra/docker-compose.yml +
// infra/vault/seed.sh) and writes them into .env.local before Next.js
// boots. Next only reads env vars at process start, not per-request, so
// this has to run as a pre* lifecycle script (predev/prebuild/prestart),
// not inside the app itself.
//
// Falls back to whatever's already in .env.local, with a warning, if
// VAULT_TOKEN isn't set — local dev without Vault running must keep working.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const VAULT_ADDR = process.env.VAULT_ADDR ?? "http://localhost:8200";
const VAULT_TOKEN = process.env.VAULT_TOKEN;
const ENV_PATH = ".env.local";

async function main() {
  if (!VAULT_TOKEN) {
    console.warn("VAULT_TOKEN not set — skipping Vault fetch, using existing .env.local as-is");
    return;
  }

  let res;
  try {
    res = await fetch(`${VAULT_ADDR}/v1/secret/data/trustledger/web`, {
      headers: { "X-Vault-Token": VAULT_TOKEN },
    });
  } catch (err) {
    console.warn(`Vault unreachable (${err.message}) — falling back to existing .env.local`);
    return;
  }
  if (!res.ok) {
    console.warn(`Vault fetch failed (${res.status}) — falling back to existing .env.local`);
    return;
  }

  const { data } = await res.json();
  const secrets = data.data;

  const lines = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, "utf-8").split("\n") : [];
  const setOrReplace = (key, value) => {
    const idx = lines.findIndex((l) => l.startsWith(`${key}=`));
    const line = `${key}=${value}`;
    if (idx >= 0) lines[idx] = line;
    else lines.push(line);
  };

  if (secrets.nextauth_secret) setOrReplace("NEXTAUTH_SECRET", secrets.nextauth_secret);
  if (secrets.keycloak_client_secret !== undefined) {
    setOrReplace("KEYCLOAK_CLIENT_SECRET", secrets.keycloak_client_secret);
  }

  writeFileSync(ENV_PATH, lines.join("\n"));
  console.log("Vault secrets written to .env.local");
}

main();
