import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";

import { ArenaService } from "./arena.service";
import { ArenaGateway } from "./arena.gateway";
import { ArenaController } from "./arena.controller";
import { ArenaMatchEntity } from "./entities/arena-match.entity";
import { VocabularyModule } from "../vocabulary/vocabulary.module";
import { UserModule } from "../user/user.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([ArenaMatchEntity]),
    VocabularyModule,
    UserModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>("jwt.secret"),
      }),
    }),
  ],
  controllers: [ArenaController],
  providers: [ArenaService, ArenaGateway],
})
export class ArenaModule {}
