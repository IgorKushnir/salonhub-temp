import { Module } from '@nestjs/common';
import { ConfigsModule } from '../../configs/configs.module';
import { ImageStorage } from './image-storage';
import { S3ImageStorage } from './s3.provider';

@Module({
  imports: [ConfigsModule],
  providers: [{ provide: ImageStorage, useClass: S3ImageStorage }],
  exports: [ImageStorage],
})
export class S3Module {}
