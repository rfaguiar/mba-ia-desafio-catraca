import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  agentRules: false,
  output: 'standalone',
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
