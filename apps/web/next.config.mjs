import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Monorepo root (two levels up from apps/web). Set explicitly so the
// standalone server is always at .next/standalone/apps/web/server.js on every
// OS; left to auto-detection, CI runners (macOS) can lay it out differently.
const monorepoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** @type {import('next').NextConfig} */
const apiProxyBase = (process.env.POS_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(/\/+$/, '');
const resolvedBuildId =
  (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || '').slice(0, 12)
  || (process.env.NODE_ENV === 'production' ? `build-${Date.now().toString(36)}` : 'dev');

let pkgVersion = '1.3.0';
try {
  const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
  if (typeof pkg?.version === 'string' && pkg.version.trim()) pkgVersion = pkg.version.trim();
} catch {
  /* use fallback version */
}

const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  experimental: {
    outputFileTracingRoot: monorepoRoot,
  },
  env: {
    NEXT_PUBLIC_APP_BUILD_ID: resolvedBuildId,
    NEXT_PUBLIC_APP_VERSION: pkgVersion,
  },
  generateBuildId: async () => resolvedBuildId,
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiProxyBase}/:path*`,
      },
    ];
  },
};

export default nextConfig;
