import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { MediaController } from './media.controller';
import { UserMediaController } from './user-media.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [MediaController, UserMediaController],
})
export class MediaModule {}
