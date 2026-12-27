import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { FavoriteController } from './favorite.controller';

@Module({ imports: [AuthModule, DomainModule], controllers: [FavoriteController] })
export class FavoriteModule {}
