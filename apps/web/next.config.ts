import type { NextConfig } from 'next';

const config: NextConfig = {
  // They ship TypeScript source.
  transpilePackages: ['@oevpets/core', '@oevpets/data', 'oev-design-system'],
  // AGENTS.md at the root is ours.
  agentRules: false,
};

export default config;
