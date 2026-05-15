import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ConfigService } from "@nestjs/config";

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: (cfg: ConfigService) => ({
        type: "postgres",
        host: cfg.get<string>("postgres.host"),
        port: cfg.get<number>("postgres.port"),
        username: cfg.get<string>("postgres.username"),
        password: cfg.get<string>("postgres.password"),
        database: cfg.get<string>("postgres.database"),
        autoLoadEntities: true, // Entities from forFeature() are auto-discovered
        synchronize: cfg.get<boolean>("postgres.synchronize"), // Never true in production
        logging: cfg.get<string>("app.env") === "development",
      }),
      inject: [ConfigService],
    }),
  ],
})
export class PostgresModule {}
