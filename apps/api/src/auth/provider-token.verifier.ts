import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type AuthProvider, EmailSchema } from '@salonhub/shared';
import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import { unauthorized, unavailable } from '../common/errors';
import type { ProviderIdentity, ProviderKeys } from './types/auth.types';

const PROVIDERS: Record<AuthProvider, { issuer: string[]; client_id: string }> = {
  GOOGLE: {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    client_id: 'GOOGLE_CLIENT_ID',
  },
  APPLE: { issuer: ['https://appleid.apple.com'], client_id: 'APPLE_CLIENT_ID' },
};

/** The public keys that sign each provider's tokens; tests replace them with local ones. */
export const PROVIDER_KEYS = Symbol('PROVIDER_KEYS');
export const remoteProviderKeys = (): ProviderKeys => ({
  GOOGLE: createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs')),
  APPLE: createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys')),
});

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

@Injectable()
export class ProviderTokenVerifier {
  constructor(
    private readonly config: ConfigService,
    @Inject(PROVIDER_KEYS) private readonly keys: ProviderKeys,
  ) {}

  public async verify(provider: AuthProvider, id_token: string): Promise<ProviderIdentity> {
    const { issuer, client_id } = PROVIDERS[provider];
    const audience = this.config.get<string>(client_id);
    if (!audience) {
      throw unavailable('PROVIDER_NOT_CONFIGURED', `Sign-in with ${provider} is not set up`);
    }
    try {
      const { payload } = await jwtVerify(id_token, this.keys[provider], {
        issuer,
        audience,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'exp'],
      });
      // Apple may send the flag as text.
      const verified = payload.email_verified === true || payload.email_verified === 'true';
      const email = EmailSchema.safeParse(payload.email);
      return {
        subject: payload.sub!,
        email: verified && email.success ? email.data : null,
        first_name: text(payload.given_name),
        last_name: text(payload.family_name),
      };
    } catch (error) {
      if (isUnreachable(error)) {
        throw unavailable('PROVIDER_UNAVAILABLE', `${provider} keys cannot be loaded`);
      }
      throw unauthorized('INVALID_PROVIDER_TOKEN', 'The provider token is not valid');
    }
  }
}

/** Failing to load the keys says nothing about the token. */
const isUnreachable = (error: unknown) =>
  !(error instanceof errors.JOSEError) ||
  error instanceof errors.JWKSTimeout ||
  error.code === errors.JOSEError.code;
