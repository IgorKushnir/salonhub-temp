import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { DatabaseModule } from '../database/database.module';
import { SessionService } from '../session/session.service';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import {
  PROVIDER_KEYS,
  ProviderTokenVerifier,
  remoteProviderKeys,
} from './provider-token.verifier';
import { RATE_LIMIT } from './rate-limit.guard';
import { TokenService } from './token.service';

@Module({
  imports: [DatabaseModule, ThrottlerModule.forRoot(RATE_LIMIT)],
  controllers: [AuthController],
  providers: [
    AuthGuard,
    AuthService,
    ProviderTokenVerifier,
    SessionService,
    TokenService,
    { provide: PROVIDER_KEYS, useFactory: remoteProviderKeys },
  ],
  exports: [AuthGuard, SessionService, TokenService],
})
export class AuthModule {}
