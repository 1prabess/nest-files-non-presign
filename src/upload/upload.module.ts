import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { MinioModule } from 'src/minio/minio.module';

@Module({
  controllers: [UploadController],
  imports: [MinioModule],
})
export class UploadModule {}
