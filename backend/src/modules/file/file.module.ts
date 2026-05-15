import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";

import { VersionFile, VersionFileSchema } from "./file-version.schema";
import { GridFSService } from "./gridfs.service";

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: VersionFile.name, schema: VersionFileSchema },
    ]),
  ],
  providers: [GridFSService],
  exports: [GridFSService],
})
export class FileModule {}
