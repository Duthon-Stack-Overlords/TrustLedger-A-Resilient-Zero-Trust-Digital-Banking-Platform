import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import Redis from "ioredis";

// Cache-aside for balance reads (NFR-021). If REDIS_URL isn't set, or Redis
// is unreachable, every method degrades to a no-op cache miss instead of
// throwing — balance reads must keep working even with the cache layer
// gone (NFR-009 graceful degradation), just without the latency win.
@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private readonly client: Redis | null;

  constructor() {
    const url = process.env.REDIS_URL;
    if (!url) {
      this.logger.warn("REDIS_URL not set — balance caching disabled, reads go straight to Postgres");
      this.client = null;
      return;
    }
    this.client = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1 });
    this.client.on("error", (err) => this.logger.warn(`Redis error (degrading to cache-miss): ${err.message}`));
    this.client.connect().catch((err) => this.logger.warn(`Redis connect failed: ${err.message}`));
  }

  async get(key: string): Promise<string | null> {
    if (!this.client) return null;
    try {
      return await this.client.get(key);
    } catch {
      return null;
    }
  }

  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.set(key, value, "EX", ttlSeconds);
    } catch {
      // best-effort cache write; ignore failures
    }
  }

  async del(key: string): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.del(key);
    } catch {
      // best-effort
    }
  }

  onModuleDestroy() {
    this.client?.disconnect();
  }
}
