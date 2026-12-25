import type { NextConfig } from 'next';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import createNextIntlPlugin from 'next-intl/plugin';

// Next.js reads `.env` only from this folder; the shared one is in the repository root. Only the
// public variables are taken, so the API's secrets never get into the web process.
const rootEnv = new URL('../../.env', import.meta.url);
if (existsSync(rootEnv)) {
  for (const [name, value] of Object.entries(parseEnv(readFileSync(rootEnv, 'utf8')))) {
    if (name.startsWith('NEXT_PUBLIC_') && value) process.env[name] ??= value;
  }
}

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@salonhub/shared',
    '@salonhub/tokens',
    '@salonhub/internationalization',
  ],
};

export default withNextIntl(nextConfig);
