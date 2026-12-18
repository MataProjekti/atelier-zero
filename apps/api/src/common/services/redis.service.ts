import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

type CacheEntry = { value: string; expiresAt: number };

/**
 * Cache + lightweight job queue backed by Redis.
 * In local development Redis is optional: the service transparently falls
 * back to an in-process TTL map and an in-process job loop.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('RedisService');
  private client: Redis | null = null;
  private available = false;
  private closing = false;
  private readonly memory = new Map<string, CacheEntry>();
  private readonly localQueue: string[] = [];
  private localTimer: NodeJS.Timeout | null = null;
  private draining = false;
  private processor?: (job: Record<string, unknown>) => Promise<void>;
  private readonly queueKey = 'az:jobs:email';

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const url = this.config.get<string>('REDIS_URL');
    if (url) {
      try {
        const client = new Redis(url, {
          lazyConnect: true,
          connectTimeout: 1500,
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
          retryStrategy: () => null,
        });
        client.on('error', () => {
          this.available = false;
        });
        await client.connect();
        await client.ping();
        this.client = client;
        this.available = true;
        this.logger.log('Connected to Redis — cache and email queue enabled.');
        setTimeout(() => void this.startRedisWorker(), 200);
        return;
      } catch {
        this.client?.disconnect();
        this.client = null;
        this.available = false;
      }
    }
    this.logger.warn('Redis is not available — using the in-process cache and email queue.');
    this.localTimer = setInterval(() => void this.drainLocalQueue(), 250);
    this.localTimer.unref?.();
  }

  async onModuleDestroy(): Promise<void> {
    this.closing = true;
    if (this.localTimer) clearInterval(this.localTimer);
    if (this.client) {
      try {
        await this.client.quit();
      } catch {
        this.client.disconnect();
      }
    }
  }

  registerProcessor(processor: (job: Record<string, unknown>) => Promise<void>): void {
    this.processor = processor;
  }

  // ── Cache ──────────────────────────────────────────────────────────────────

  async get(key: string): Promise<string | null> {
    if (this.available && this.client) {
      try {
        return await this.client.get(key);
      } catch {
        this.available = false;
      }
    }
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.memory.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds = 60): Promise<void> {
    if (this.available && this.client) {
      try {
        await this.client.set(key, value, 'EX', Math.max(1, Math.floor(ttlSeconds)));
        return;
      } catch {
        this.available = false;
      }
    }
    this.memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async del(key: string): Promise<void> {
    if (this.available && this.client) {
      try {
        await this.client.del(key);
      } catch {
        this.available = false;
      }
    }
    this.memory.delete(key);
  }

  /** Delete every key that matches a glob pattern (e.g. "catalog:*"). */
  async delPattern(pattern: string): Promise<void> {
    if (this.available && this.client) {
      try {
        const keys = await this.client.keys(pattern);
        if (keys.length) await this.client.del(...keys);
      } catch {
        this.available = false;
      }
    }
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    const regex = new RegExp(`^${escaped}$`);
    for (const key of Array.from(this.memory.keys())) {
      if (regex.test(key)) this.memory.delete(key);
    }
  }

  // ── Queue ──────────────────────────────────────────────────────────────────

  async enqueueEmail(job: Record<string, unknown>): Promise<void> {
    const raw = JSON.stringify(job);
    if (this.available && this.client) {
      try {
        await this.client.lpush(this.queueKey, raw);
        return;
      } catch {
        this.available = false;
      }
    }
    this.localQueue.push(raw);
  }

  private async startRedisWorker(): Promise<void> {
    while (!this.closing && this.available && this.client) {
      try {
        const result = await this.client.brpop(this.queueKey, 5);
        if (result?.[1]) await this.processRaw(result[1]);
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }

  private async drainLocalQueue(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      while (this.localQueue.length > 0 && !this.closing) {
        const raw = this.localQueue.shift();
        if (raw) await this.processRaw(raw);
      }
    } finally {
      this.draining = false;
    }
  }

  private async processRaw(raw: string): Promise<void> {
    if (!this.processor) return;
    try {
      const job = JSON.parse(raw) as Record<string, unknown>;
      await this.processor(job);
    } catch (error) {
      this.logger.error(`Email job failed: ${(error as Error).message}`);
    }
  }
}
