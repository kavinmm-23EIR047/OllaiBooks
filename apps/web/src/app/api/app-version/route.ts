import { NextResponse } from 'next/server';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const dynamic = 'force-dynamic';

function readNextBuildId(): string {
  try {
    const file = join(process.cwd(), '.next', 'BUILD_ID');
    if (existsSync(file)) {
      const text = readFileSync(file, 'utf8').trim();
      if (text) return text;
    }
  } catch {
    /* ignore missing BUILD_ID in dev */
  }
  return '';
}

export async function GET() {
  const buildId =
    process.env.NEXT_PUBLIC_APP_BUILD_ID
    || (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || '').slice(0, 12)
    || readNextBuildId()
    || 'dev';

  const version = process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0';
  return NextResponse.json(
    { version, buildId },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      },
    },
  );
}
