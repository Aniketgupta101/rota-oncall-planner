import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  // The engine and API types come from workspace packages that ship TypeScript
  // source rather than build output.
  transpilePackages: ['@rota/engine', '@rota/api'],
  // typedRoutes is off: the month picker builds its target from the current
  // path and a query string at runtime, which typed routes cannot express.
};

export default config;
