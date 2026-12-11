import { NextRequest, NextResponse } from 'next/server';

export const revalidate = 60;

const repository = process.env.GITHUB_REPOSITORY ?? 'kavinmm-23EIR047/OllaiBooks';

type ReleaseAsset = { name: string; browser_download_url: string; updated_at?: string };

async function resolveReleaseVersion(
  assets: ReleaseAsset[],
  tagOrName: string | undefined,
  noStore: boolean,
): Promise<{ version: string | null; androidVersionCode: number | null }> {
  const manifest = assets.find(asset => asset.name === 'release-version.json');
  if (manifest?.browser_download_url) {
    try {
      const res = await fetch(
        manifest.browser_download_url,
        noStore ? { cache: 'no-store' } : { next: { revalidate: 60 } },
      );
      if (res.ok) {
        const data = await res.json();
        return {
          version: typeof data?.version === 'string' ? data.version : null,
          androidVersionCode: typeof data?.androidVersionCode === 'number' ? data.androidVersionCode : null,
        };
      }
    } catch {
      /* fall back to filename / tag parsing */
    }
  }

  for (const candidate of [assets.find(a => /\.exe$/i.test(a.name))?.name, tagOrName]) {
    const match = String(candidate || '').match(/(\d+\.\d+\.\d+)/);
    if (match?.[1]) return { version: match[1], androidVersionCode: null };
  }
  return { version: null, androidVersionCode: null };
}

export async function GET(request: NextRequest) {
  const fresh = request.nextUrl.searchParams.get('fresh') === '1';
  const cacheHeader = fresh ? 'no-store' : 'public, s-maxage=60, stale-while-revalidate=60';

  try {
    const response = await fetch(`https://api.github.com/repos/${repository}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      ...(fresh ? { cache: 'no-store' as const } : { next: { revalidate: 60 } }),
    });

    if (response.status === 404) {
      return NextResponse.json({ release: null, downloads: {} }, { headers: { 'Cache-Control': cacheHeader } });
    }
    if (!response.ok) throw new Error(`GitHub Releases returned ${response.status}`);

    const release = await response.json();
    const assets: ReleaseAsset[] = [...(release.assets ?? [])].sort(
      (a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime(),
    );
    const pick = (matches: (name: string) => boolean) => assets.find(asset => matches(asset.name));
    const windows = pick(name => /\.exe$/i.test(name) && /setup|installer/i.test(name))
      ?? pick(name => /\.exe$/i.test(name));
    const mac = pick(name => /\.dmg$/i.test(name));
    const android = pick(name => /\.apk$/i.test(name));
    const ios = pick(name => /\.ipa$/i.test(name));
    const versionInfo = await resolveReleaseVersion(assets, release.tag_name || release.name, fresh);

    return NextResponse.json({
      release: {
        name: release.name || release.tag_name,
        version: versionInfo.version,
        androidVersionCode: versionInfo.androidVersionCode,
        url: release.html_url,
      },
      downloads: {
        windows: windows && { name: windows.name, url: windows.browser_download_url },
        mac: mac && { name: mac.name, url: mac.browser_download_url },
        android: android && { name: android.name, url: android.browser_download_url },
        ios: ios && { name: ios.name, url: ios.browser_download_url },
      },
    }, { headers: { 'Cache-Control': cacheHeader } });
  } catch {
    return NextResponse.json({ release: null, downloads: {}, unavailable: true }, { status: 503 });
  }
}
