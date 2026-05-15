import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectConnection, InjectModel } from "@nestjs/mongoose";
import { Response } from "express";
import mongoose, { Connection, Model, Types } from "mongoose";
import { Readable } from "stream";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const contentDisposition = require("content-disposition") as (
  filename: string,
  options?: { type?: string },
) => string;

import { BASEBUCKET } from "src/common/base/constant";
import { VersionFile, VersionFileDocument } from "./file-version.schema";

interface IBodyUploadFile {
  owner?: string;
  owner_id?: string;
  document_id?: string;
  document_type?: string;
  co_author?: string[];
  extension?: string;
  filetype?: string;
  metadata?: Record<string, any>;
}

@Injectable()
export class GridFSService {
  constructor(
    @InjectConnection() private readonly mongoConnection: Connection,

    @InjectModel(VersionFile.name)
    private readonly versionFileModel: Model<VersionFileDocument>,
  ) {}

  private get bucket(): mongoose.mongo.GridFSBucket {
    return new mongoose.mongo.GridFSBucket(this.mongoConnection.db as never, {
      bucketName: BASEBUCKET,
    });
  }

  // ─── Upload ───────────────────────────────────────────────────────────────

  async uploadMultipleFiles(
    files: Express.Multer.File[],
    body: IBodyUploadFile,
  ): Promise<VersionFileDocument[]> {
    return Promise.all(
      files.map(async (file) => {
        const record = await this.versionFileModel.create({
          document_id: body.document_id,
          owner: body.owner,
          owner_id: body.owner_id,
          document_type: body.document_type,
          co_author: body.co_author,
          extension: body.extension,
          filetype: body.filetype,
          filename: file.originalname ?? file.filename,
          metadata: body.metadata,
        });

        await this.writeFileToGridFS(file, record._id.toString());
        return record;
      }),
    );
  }

  async uploadFileVersion(
    file: Express.Multer.File,
    body: IBodyUploadFile,
  ): Promise<VersionFileDocument> {
    const record = new this.versionFileModel({
      document_id: body.document_id,
      owner: body.owner,
      owner_id: body.owner_id,
      document_type: body.document_type,
      co_author: body.co_author,
      extension: body.extension,
      filetype: body.filetype,
      filename: file.originalname ?? file.filename,
      metadata: body.metadata,
    });

    await this.writeFileToGridFS(file, record._id.toString());
    return record.save();
  }

  async uploadSingleFile(file: Express.Multer.File): Promise<Types.ObjectId> {
    return new Promise((resolve, reject) => {
      const uploadStream = this.bucket.openUploadStream(file.originalname, {
        metadata: { contentType: file.mimetype },
      });
      Readable.from(file.buffer)
        .pipe(uploadStream)
        .on("error", reject)
        .on("finish", () => resolve(uploadStream.id as Types.ObjectId));
    });
  }

  // ─── Download / Stream ────────────────────────────────────────────────────

  async streamFileById(gridFSId: string, res: Response): Promise<void> {
    const files = await this.bucket
      .find({ _id: new Types.ObjectId(gridFSId) })
      .sort({ uploadDate: -1 })
      .toArray();

    const file = files[0];
    if (!file) throw new BadRequestException("File not found");

    this.setDownloadHeaders(res, file.filename);
    this.bucket.openDownloadStream(file._id).pipe(res);
  }

  async streamVersionedFileById(
    versionId: string,
    res: Response,
  ): Promise<void> {
    const version = await this.versionFileModel.findById(versionId);
    if (!version) {
      res.status(400).json({ message: "File not found!" });
      return;
    }

    const files = await this.bucket
      .find({ "metadata.key": versionId })
      .sort({ uploadDate: -1 })
      .toArray();

    if (!files.length) {
      res.status(400).json({ message: "File not found!" });
      return;
    }

    this.setDownloadHeaders(res, files[0].filename);
    this.bucket.openDownloadStream(files[0]._id).pipe(res);
  }

  // ─── Query ────────────────────────────────────────────────────────────────

  async getFileReadStreamByVersionId(
    versionId: string,
  ): Promise<NodeJS.ReadableStream> {
    const version = await this.versionFileModel.findById(versionId);
    if (!version) throw new BadRequestException("File not found");

    const files = await this.bucket
      .find({ "metadata.key": version._id.toString() })
      .sort({ uploadDate: -1 })
      .toArray();

    if (!files.length) throw new BadRequestException("File not found");

    return this.bucket.openDownloadStream(files[0]._id);
  }

  async getFilesByDocumentId(
    documentId: string,
  ): Promise<VersionFileDocument[]> {
    return this.versionFileModel
      .find({ document_id: documentId, isDeleted: { $ne: true } })
      .sort({ created: -1 })
      .exec();
  }

  async softDeleteVersionFiles(ids: string[]): Promise<void> {
    if (!ids.length) return;
    const now = new Date();
    await this.versionFileModel.updateMany(
      { _id: { $in: ids } },
      { $set: { isDeleted: true, deleted: now } },
    );
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private writeFileToGridFS(
    file: Express.Multer.File,
    metadataKey: string,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const uploadStream = this.bucket.openUploadStream(file.originalname, {
        metadata: {
          contentType: file.mimetype,
          key: metadataKey,
          session: new Date(),
        },
      });

      Readable.from(file.buffer)
        .pipe(uploadStream)
        .on("error", reject)
        .on("finish", resolve);
    });
  }

  private setDownloadHeaders(res: Response, filename: string): void {
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
      "Access-Control-Expose-Headers",
      "Content-Disposition, Content-Type",
    );
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader(
      "Content-Disposition",
      contentDisposition(filename, { type: "attachment" }),
    );
  }
}
