import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { HangmanService } from "./hangman.service";
import { HangmanController } from "./hangman.controller";
import { HangmanScoreEntity } from "./entities/hangman-score.entity";
import { UserModule } from "../user/user.module";

@Module({
  imports: [TypeOrmModule.forFeature([HangmanScoreEntity]), UserModule],
  controllers: [HangmanController],
  providers: [HangmanService],
})
export class HangmanModule {}
