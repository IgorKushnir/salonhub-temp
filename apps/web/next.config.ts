import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@salonhub/shared', '@salonhub/tokens', '@salonhub/api-client'],
};

export default nextConfig;
