import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { ConfigService } from "@nestjs/config";
import { Connection } from "mongoose";

@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: (cfg: ConfigService) => ({
        uri: cfg.get<string>("mongo.uri"),
        connectionFactory: (connection: Connection) => {
          connection.on("connected", () =>
            console.log("[MongoDB] Connected successfully"),
          );
          connection.on("error", (err: Error) =>
            console.error("[MongoDB] Connection error:", err.message),
          );
          return connection;
        },
      }),
      inject: [ConfigService],
    }),
  ],
})
export class MongoModule {}
