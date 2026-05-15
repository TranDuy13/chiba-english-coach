import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";

import { ArenaService } from "./arena.service";
import { ArenaGateway } from "./arena.gateway";
import { VocabularyModule } from "../vocabulary/vocabulary.module";
import { UserModule } from "../user/user.module";

@Module({
  imports: [
    VocabularyModule,
    UserModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>("jwt.secret"),
      }),
    }),
  ],
  providers: [ArenaService, ArenaGateway],
})
export class ArenaModule {}
