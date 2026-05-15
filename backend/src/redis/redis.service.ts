import { Inject, Injectable, Logger } from "@nestjs/common";
import Redis from "ioredis";
import { REDIS_CLIENT } from "./redis.constants";

@Injectable()
export class RedisService {
  private readonly logger = new Logger(RedisService.name);

  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {}

  // ─── String operations ────────────────────────────────────────────────────

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch (err) {
      this.logger.error(`get(${key}) failed`, err);
      throw err;
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<"OK"> {
    try {
      return ttlSeconds
        ? await this.client.set(key, value, "EX", ttlSeconds)
        : await this.client.set(key, value);
    } catch (err) {
      this.logger.error(`set(${key}) failed`, err);
      throw err;
    }
  }

  async del(...keys: string[]): Promise<number> {
    try {
      return await this.client.del(...keys);
    } catch (err) {
      this.logger.error(`del(${keys.toString()}) failed`, err);
      throw err;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (err) {
      this.logger.error(`exists(${key}) failed`, err);
      throw err;
    }
  }

  async expire(key: string, ttlSeconds: number): Promise<number> {
    try {
      return await this.client.expire(key, ttlSeconds);
    } catch (err) {
      this.logger.error(`expire(${key}) failed`, err);
      throw err;
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      return await this.client.ttl(key);
    } catch (err) {
      this.logger.error(`ttl(${key}) failed`, err);
      throw err;
    }
  }

  // ─── JSON helpers ─────────────────────────────────────────────────────────

  async setJson<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    await this.set(key, JSON.stringify(value), ttlSeconds);
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      this.logger.warn(`getJson(${key}) — invalid JSON, returning null`);
      return null;
    }
  }

  // ─── Hash operations ──────────────────────────────────────────────────────

  async hset(key: string, field: string, value: string): Promise<number> {
    try {
      return await this.client.hset(key, field, value);
    } catch (err) {
      this.logger.error(`hset(${key}, ${field}) failed`, err);
      throw err;
    }
  }

  async hget(key: string, field: string): Promise<string | null> {
    try {
      return await this.client.hget(key, field);
    } catch (err) {
      this.logger.error(`hget(${key}, ${field}) failed`, err);
      throw err;
    }
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    try {
      return await this.client.hgetall(key);
    } catch (err) {
      this.logger.error(`hgetall(${key}) failed`, err);
      throw err;
    }
  }

  // ─── Pub / Sub ────────────────────────────────────────────────────────────

  async publish(channel: string, message: string): Promise<number> {
    try {
      return await this.client.publish(channel, message);
    } catch (err) {
      this.logger.error(`publish(${channel}) failed`, err);
      throw err;
    }
  }

  // ─── Scan keys by pattern ─────────────────────────────────────────────────

  async scanKeys(pattern: string): Promise<string[]> {
    try {
      const results: string[] = [];
      let cursor = "0";
      do {
        const [nextCursor, keys] = await this.client.scan(
          cursor,
          "MATCH",
          pattern,
          "COUNT",
          "100",
        );
        cursor = nextCursor;
        results.push(...keys);
      } while (cursor !== "0");
      return results;
    } catch (err) {
      this.logger.error(`scanKeys(${pattern}) failed`, err);
      throw err;
    }
  }
}
