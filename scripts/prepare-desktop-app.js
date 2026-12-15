#!/usr/bin/env node
/**
 * Builds the OlaiBooks web app as a Next.js standalone server and copies it
 * into apps/desktop/pos-server for the Electron installer.
 *
 * Keeps the installer small:
 *  - removes build-only packages that Next's file tracing pulls in from the
 *    monorepo (webpack, terser, uglify-js… — Next ships its own compiled copies)
 *  - drops source maps and marketing-only images the desktop app never shows
 *
 * Set POS_API_URL to your live API (e.g. https://api.yourdomain.in/api/v1)
 * so the installed app can sign in online and sync.
 */

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const rootDir = path.resolve(__dirname, '..');
const webDir = path.join(rootDir, 'apps', 'web');
const desktopDir = path.join(rootDir, 'apps', 'desktop');
const standaloneDir = path.join(webDir, '.next', 'standalone');
const standaloneAppDir = path.join(standaloneDir, 'apps', 'web');
const packagedServerDir = path.join(desktopDir, 'pos-server');

const BUILD_ONLY_PACKAGES = new Set([
  'webpack', 'webpack-sources', 'terser', 'terser-webpack-plugin', 'uglify-js', 'minimizer-webpack-plugin',
  '@webassemblyjs', '@xtuc', 'enhanced-resolve', 'watchpack', 'typescript', 'eslint', '@types',
  'acorn', 'sass-loader', 'chrome-trace-event', 'jest-worker',
]);
const NEXT_BUILD_ONLY_SUBPATHS = [
  path.join('compiled', 'babel'),
  path.join('compiled', 'babel-packages'),
  path.join('compiled', '@next', 'font'),
  path.join('compiled', 'postcss-preset-env'),
  path.join('compiled', 'cssnano-simple'),
  path.join('compiled', 'amphtml-validator'),
  path.join('compiled', 'watchpack'),
  path.join('compiled', 'webpack-sources3'),
  path.join('compiled', 'sass-loader'),
  path.join('compiled', 'postcss-scss'),
  path.join('compiled', 'mini-css-extract-plugin'),
  path.join('compiled', 'loader-utils2'),
  path.join('compiled', 'loader-utils3'),
  path.join('compiled', 'webpack'),
  path.join('compiled', 'schema-utils3'),
  path.join('compiled', 'jest-worker'),
];
const DESKTOP_UNUSED_PUBLIC = ['illustrations', 'sample-pos-products.csv'];
const JUNK_DIRS = new Set(['test', 'tests', '__tests__', 'docs', 'example', 'examples']);
const JUNK_FILE_RE = /\.(?:map|d\.ts|d\.mts|md|markdown)$/i;
const JUNK_BASENAME_RE = /^(?:README|CHANGELOG|HISTORY|LICEN[CS]E)(?:\..+)?$/i;

function copyDirectory(source, destination) {
  if (!fs.existsSync(source)) throw new Error(`Required build output was not found: ${source}`);
  fs.cpSync(source, destination, { recursive: true, force: true });
}

function dirSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

function pruneJunkTree(dir, insideNodeModules = false) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nextInside = insideNodeModules || entry.name === 'node_modules';
      if (insideNodeModules && (BUILD_ONLY_PACKAGES.has(entry.name) || JUNK_DIRS.has(entry.name.toLowerCase()))) {
        fs.rmSync(p, { recursive: true, force: true });
        continue;
      }
      if (insideNodeModules && entry.name === 'next') {
        for (const sub of NEXT_BUILD_ONLY_SUBPATHS) {
          fs.rmSync(path.join(p, 'dist', sub), { recursive: true, force: true });
        }
      }
      pruneJunkTree(p, nextInside);
    } else if (
      JUNK_FILE_RE.test(entry.name)
      || (insideNodeModules && JUNK_BASENAME_RE.test(entry.name))
    ) {
      fs.rmSync(p, { force: true });
    }
  }
}

if (!process.env.POS_API_URL) {
  console.warn('\n⚠  POS_API_URL is not set. The desktop app will try http://localhost:4000/api/v1 for online sign-in and sync.');
  console.warn('   Example: set POS_API_URL=https://api.yourdomain.in/api/v1\n');
}

console.log('Building the POS web app for the desktop installer...');
execSync('npm run build', {
  cwd: webDir,
  stdio: 'inherit',
  env: { ...process.env, NEXT_PUBLIC_API_URL: '/api/v1' },
});

if (!fs.existsSync(path.join(standaloneAppDir, 'server.js'))) {
  // Show what Next actually produced so a CI failure is easy to diagnose.
  const list = (dir, depth = 0) => {
    if (!fs.existsSync(dir) || depth > 3) return [];
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.name !== 'node_modules')
      .flatMap((e) => [`${'  '.repeat(depth)}${e.name}${e.isDirectory() ? '/' : ''}`, ...(e.isDirectory() ? list(path.join(dir, e.name), depth + 1) : [])]);
  };
  console.error(`.next/standalone contents:\n${list(standaloneDir).join('\n') || '(missing)'}`);
  throw new Error(`Next.js standalone server was not generated at ${path.join(standaloneAppDir, 'server.js')}`);
}

fs.rmSync(packagedServerDir, { recursive: true, force: true });
copyDirectory(standaloneDir, packagedServerDir);
copyDirectory(path.join(webDir, '.next', 'static'), path.join(packagedServerDir, 'apps', 'web', '.next', 'static'));
copyDirectory(path.join(webDir, 'public'), path.join(packagedServerDir, 'apps', 'web', 'public'));

const before = dirSize(packagedServerDir);
for (const pkg of BUILD_ONLY_PACKAGES) {
  fs.rmSync(path.join(packagedServerDir, 'node_modules', pkg), { recursive: true, force: true });
}
for (const item of DESKTOP_UNUSED_PUBLIC) {
  fs.rmSync(path.join(packagedServerDir, 'apps', 'web', 'public', item), { recursive: true, force: true });
}
pruneJunkTree(packagedServerDir);
const after = dirSize(packagedServerDir);

fs.mkdirSync(path.join(desktopDir, 'node_modules'), { recursive: true });

// In an npm workspace monorepo, runtime dependencies of apps/desktop (such as
// `pg` and `electron-updater`) are hoisted to the root node_modules. Ensure
// they are also present in apps/desktop/node_modules so electron-builder
// always packs them into app.asar on Windows, macOS, and Linux.
function ensureDesktopRuntimeDeps() {
  const desktopPkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8'));
  const rootModules = path.join(rootDir, 'node_modules');
  const desktopModules = path.join(desktopDir, 'node_modules');
  const visited = new Set();

  const resolvePkgDir = (pkgName, fromDir) => {
    const localCandidate = path.join(fromDir, 'node_modules', ...pkgName.split('/'));
    if (fs.existsSync(path.join(localCandidate, 'package.json'))) return localCandidate;
    const desktopCandidate = path.join(desktopModules, ...pkgName.split('/'));
    if (fs.existsSync(path.join(desktopCandidate, 'package.json'))) return desktopCandidate;
    const rootCandidate = path.join(rootModules, ...pkgName.split('/'));
    if (fs.existsSync(path.join(rootCandidate, 'package.json'))) return rootCandidate;
    return null;
  };

  const copyDepTree = (pkgName, fromDir = desktopDir) => {
    const srcDir = resolvePkgDir(pkgName, fromDir);
    if (!srcDir) return;
    const destDir = path.join(desktopModules, ...pkgName.split('/'));
    const visitKey = `${pkgName}:${destDir}`;
    if (visited.has(visitKey)) return;
    visited.add(visitKey);
    if (!fs.existsSync(destDir) && srcDir !== destDir) {
      fs.mkdirSync(path.dirname(destDir), { recursive: true });
      fs.cpSync(srcDir, destDir, { recursive: true, force: true });
    }
    try {
      const meta = JSON.parse(fs.readFileSync(path.join(srcDir, 'package.json'), 'utf8'));
      for (const dep of Object.keys(meta.dependencies || {})) {
        copyDepTree(dep, srcDir);
      }
    } catch {
      /* ignore malformed package.json */
    }
  };

  for (const dep of Object.keys(desktopPkg.dependencies || {})) {
    copyDepTree(dep, desktopDir);
  }
}

ensureDesktopRuntimeDeps();
pruneJunkTree(path.join(desktopDir, 'node_modules'), true);
console.log(`Bundled offline POS server at ${packagedServerDir}`);
console.log(`Trimmed ${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB`);
