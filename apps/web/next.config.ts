import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@smartlead/shared-constants', '@smartlead/shared-types'],
};

export default nextConfig;
