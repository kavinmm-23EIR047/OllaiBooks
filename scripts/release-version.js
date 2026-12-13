#!/usr/bin/env node
/**
 * Computes a consistent monotonic SemVer and Android versionCode across
 * Desktop (Windows/macOS) and Android builds in CI, and optionally stamps
 * apps/desktop/package.json + release-version.json before packaging.
 */

const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const desktopPkgPath = path.join(rootDir, 'apps', 'desktop', 'package.json');
const desktopPkg = JSON.parse(fs.readFileSync(desktopPkgPath, 'utf8'));

function parseBaseVersion(raw) {
  const match = String(raw || '1.3.0').match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) return { major: 1, minor: 3, patch: 0 };
  return {
    major: parseInt(match[1], 10) || 0,
    minor: parseInt(match[2], 10) || 0,
    patch: parseInt(match[3], 10) || 0,
  };
}

function resolveReleaseVersion() {
  const refType = process.env.GITHUB_REF_TYPE || '';
  const refName = process.env.GITHUB_REF_NAME || '';
  const runNumber = Math.max(0, parseInt(process.env.GITHUB_RUN_NUMBER || '0', 10) || 0);
  const tagMatch = refType === 'tag' ? refName.match(/^v?(\d+)\.(\d+)\.(\d+)$/i) : null;

  let major;
  let minor;
  let patch;

  if (tagMatch) {
    major = parseInt(tagMatch[1], 10) || 0;
    minor = parseInt(tagMatch[2], 10) || 0;
    patch = parseInt(tagMatch[3], 10) || 0;
  } else {
    // Base comes from the root package.json, which CI never stamps. Reading the
    // desktop package.json here counted the build number twice once
    // --apply-desktop had stamped it (installer 1.3.11 but manifest 1.3.22).
    const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    const base = parseBaseVersion(rootPkg.version);
    major = base.major;
    minor = base.minor;
    // The first run of the release workflow builds exactly the base version (1.0.0),
    // then 1.0.1, 1.0.2, … for every later run.
    patch = base.patch + Math.max(0, runNumber - 1);
  }

  const version = `${major}.${minor}.${patch}`;
  // Android only installs over an older build when versionCode is higher. Versions
  // were reset to 1.0.0 in Dec 2026 after 1.3.x builds (codes ~1,03x,xxx), so new
  // codes start at 10,000,000 to stay above every earlier APK.
  const ANDROID_CODE_EPOCH = 10000000;
  const androidVersionCode = ANDROID_CODE_EPOCH + major * 1000000 + minor * 10000 + patch;
  return { version, androidVersionCode, refName: refName || 'local', runNumber };
}

const info = resolveReleaseVersion();
const args = process.argv.slice(2);

if (args.includes('--apply-desktop')) {
  if (desktopPkg.version !== info.version) {
    desktopPkg.version = info.version;
    fs.writeFileSync(desktopPkgPath, `${JSON.stringify(desktopPkg, null, 2)}\n`, 'utf8');
  }
  console.log(`Stamped apps/desktop/package.json version: ${info.version}`);
}

const manifestArg = args.find((a) => a.startsWith('--write-manifest='));
if (manifestArg) {
  const outPath = path.resolve(rootDir, manifestArg.slice('--write-manifest='.length));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    `${JSON.stringify({
      version: info.version,
      androidVersionCode: info.androidVersionCode,
      builtAt: new Date().toISOString(),
    }, null, 2)}\n`,
    'utf8',
  );
  console.log(`Wrote release manifest: ${outPath}`);
}

if (process.env.GITHUB_OUTPUT && args.includes('--github-output')) {
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    `version=${info.version}\nandroid_version_code=${info.androidVersionCode}\n`,
    'utf8',
  );
}

if (!args.includes('--apply-desktop') && !manifestArg && !args.includes('--github-output')) {
  console.log(JSON.stringify(info, null, 2));
}
