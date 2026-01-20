import {
  Controller,
  Post,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
  BadRequestException,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { MinioService } from 'src/minio/providers/minio.service';

@Controller('upload')
export class UploadController {
  constructor(private readonly minioService: MinioService) {}

  @Post('single')
  @UseInterceptors(FileInterceptor('file'))
  async uploadSingleFile(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }), // 10 MB
          new FileTypeValidator({ fileType: /(jpeg|jpg|png|gif|pdf)$/ }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Invalid file type or no file provided');
    }

    const client = this.minioService.getClient();
    const bucket = this.minioService.getBucketName();

    try {
      await client.putObject(bucket, file.originalname, file.buffer);
    } catch (err) {
      throw new BadRequestException(
        `Failed to upload to MinIO: ${err.message}`,
      );
    }

    return {
      message: 'File uploaded successfully',
      filename: file.originalname,
      size: file.size,
      bucket,
    };
  }

  @Post('multiple')
  @UseInterceptors(FilesInterceptor('files', 10))
  async uploadMultipleFiles(
    @UploadedFiles(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }),
          new FileTypeValidator({ fileType: /(jpeg|jpg|png|gif|pdf)$/ }),
        ],
      }),
    )
    files: Express.Multer.File[],
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('Invalid file type or no files uploaded');
    }

    const client = this.minioService.getClient();
    const bucket = this.minioService.getBucketName();

    try {
      // Upload all files in parallel
      await Promise.all(
        files.map((file) =>
          client.putObject(bucket, file.originalname, file.buffer),
        ),
      );
    } catch (err) {
      throw new BadRequestException(
        `Failed to upload to MinIO: ${err.message}`,
      );
    }

    return {
      message: `Successfully uploaded ${files.length} file(s)`,
      files: files.map((file) => ({
        filename: file.originalname,
        size: file.size,
        bucket,
      })),
    };
  }
}
