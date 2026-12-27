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
  // The HTML of a static page is the same for all parameters, so only a header can say that a
  // search or another order of a list must not be indexed.
  headers: async () =>
    ['q', 'sort'].map((key) => ({
      source: '/:path*',
      has: [{ type: 'query', key }],
      headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
    })),
  transpilePackages: [
    '@salonhub/shared',
    '@salonhub/tokens',
    '@salonhub/internationalization',
  ],
};

export default withNextIntl(nextConfig);
