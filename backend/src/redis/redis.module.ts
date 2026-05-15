import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";
import { REDIS_CLIENT } from "./redis.constants";
import { RedisService } from "./redis.service";

@Global() // Makes RedisService injectable everywhere without re-importing
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: (cfg: ConfigService): Redis => {
        const client = new Redis({
          host: cfg.get<string>("redis.host"),
          port: cfg.get<number>("redis.port"),
          password: cfg.get<string>("redis.password"),
          db: cfg.get<number>("redis.db"),
          lazyConnect: false,
          retryStrategy: (times) => Math.min(times * 100, 3000),
          maxRetriesPerRequest: 3,
        });

        client.on("connect", () => console.log("[Redis] Connected"));
        client.on("error", (err) =>
          console.error("[Redis] Error:", err.message),
        );

        return client;
      },
      inject: [ConfigService],
    },
    RedisService,
  ],
  exports: [RedisService],
})
export class RedisModule {}
