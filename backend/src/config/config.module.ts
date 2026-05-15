import { Module } from "@nestjs/common";
import { ConfigModule as NestConfigModule } from "@nestjs/config";
import appEnv from "./envs/app.env";
import postgresEnv from "./envs/postgres.env";
import mongoEnv from "./envs/mongo.env";
import redisEnv from "./envs/redis.env";
import jwtEnv from "./envs/jwt.env";

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [appEnv, postgresEnv, mongoEnv, redisEnv, jwtEnv],
    }),
  ],
})
export class ConfigModule {}
