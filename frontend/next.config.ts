import type { NextConfig } from 'next';
const config: NextConfig = {
  poweredByHeader: false,
  webpack(config) {
    config.resolve.fallback = { ...config.resolve.fallback, fs: false, net: false, tls: false };
    return config;
  },
};
export default config;
