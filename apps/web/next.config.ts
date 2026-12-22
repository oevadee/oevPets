import type { NextConfig } from 'next';

const config: NextConfig = {
  // Both ship TypeScript source.
  transpilePackages: ['@oevpets/core', 'oev-design-system'],
  // AGENTS.md at the root is ours.
  agentRules: false,
};

export default config;
