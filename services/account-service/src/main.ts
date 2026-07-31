import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { loadVaultSecrets, applyToProcessEnv } from "./config/vault-client";
import { AppModule } from "./app.module";

// Prisma returns money columns as BigInt (no float rounding on cents), but
// JSON.stringify can't serialize BigInt natively — every controller in this
// service can return raw Prisma entities without hand-converting each
// *Cents field.
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function () {
  return this.toString();
};

async function bootstrap() {
  // Must run before NestFactory.create: PrismaService and JwtStrategy both
  // read process.env in their constructors, which run during app creation.
  const secrets = await loadVaultSecrets("trustledger/account-service");
  applyToProcessEnv(secrets, {
    database_url: "DATABASE_URL",
    runtime_database_url: "RUNTIME_DATABASE_URL",
    keycloak_issuer: "KEYCLOAK_ISSUER",
    keycloak_jwks_uri: "KEYCLOAK_JWKS_URI",
  });

  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );
  app.enableShutdownHooks();
  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`account-service listening on :${port}`);
}

bootstrap();
