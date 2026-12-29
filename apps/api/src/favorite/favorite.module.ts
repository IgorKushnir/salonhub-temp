import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { FavoriteController } from './favorite.controller';
import { MyFavoriteController } from './my-favorite.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [FavoriteController, MyFavoriteController],
})
export class FavoriteModule {}
