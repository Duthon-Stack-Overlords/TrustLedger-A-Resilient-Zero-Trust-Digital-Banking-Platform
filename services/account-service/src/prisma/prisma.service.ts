import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

// Connects with RUNTIME_DATABASE_URL (the restricted `accounts_app` role)
// when set, falling back to DATABASE_URL for simple local dev without the
// two-role split. Production/docker-compose always sets RUNTIME_DATABASE_URL
// so the audit_log immutability grant (see prisma/sql/harden-audit-log.sql)
// actually applies to the connection the app uses.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const url = process.env.RUNTIME_DATABASE_URL ?? process.env.DATABASE_URL;
    super({ datasources: { db: { url } } });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
