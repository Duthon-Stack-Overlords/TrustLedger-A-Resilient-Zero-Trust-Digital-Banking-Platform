import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { loadVaultSecrets, applyToProcessEnv } from "./config/vault-client";
import { AppModule } from "./app.module";

async function bootstrap() {
  const secrets = await loadVaultSecrets("trustledger/notification-service");
  applyToProcessEnv(secrets, {
    database_url: "DATABASE_URL",
    keycloak_issuer: "KEYCLOAK_ISSUER",
    keycloak_jwks_uri: "KEYCLOAK_JWKS_URI",
  });

  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  const port = process.env.PORT ?? 3002;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`notification-service listening on :${port}`);
}

bootstrap();
