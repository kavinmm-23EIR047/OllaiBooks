#!/usr/bin/env node
/**
 * Populates apk/www with the lightweight POS shell assets needed by Capacitor
 * (offline fallback page, manifest, icons, and splash sprites) without bundling
 * website marketing illustrations.
 */

const fs = require('node:fs');
const path = require('node:path');

const apkDir = __dirname;
const webPublicDir = path.resolve(apkDir, '..', 'apps', 'web', 'public');
const wwwDir = path.join(apkDir, 'www');

const POS_PUBLIC_FILES = [
  'offline.html',
  'manifest.webmanifest',
  'ollaibooks-logo.png',
  'ollaibooks-icon-192.png',
  'ollaibooks-icon-512.png',
  'ollaibooks-maskable-512.png',
  'apple-touch-icon.png',
  'sw.js',
];

fs.mkdirSync(wwwDir, { recursive: true });

if (fs.existsSync(webPublicDir)) {
  for (const file of POS_PUBLIC_FILES) {
    const src = path.join(webPublicDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(wwwDir, file));
    }
  }

  const splashSrc = path.join(webPublicDir, 'splash');
  if (fs.existsSync(splashSrc)) {
    fs.cpSync(splashSrc, path.join(wwwDir, 'splash'), { recursive: true, force: true });
  }
}

const capConfigPath = path.join(apkDir, 'capacitor.config.json');
let serverUrl = 'https://ollai-books.vercel.app/offline-pos';
if (fs.existsSync(capConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(capConfigPath, 'utf8'));
    if (parsed?.server?.url) serverUrl = String(parsed.server.url);
  } catch {
    // Keep default URL
  }
}

const indexHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#0169fe" />
    <title>OllaiBooks POS</title>
    <style>
      body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0169fe;color:#ffffff;font:16px system-ui,sans-serif}
      main{max-width:360px;padding:28px;text-align:center}
      img{width:76px;height:76px;border-radius:18px;margin-bottom:14px;background:#ffffff;padding:6px}
      h1{font-size:20px;margin:0 0 8px}
      p{font-size:14px;opacity:0.9;line-height:1.5;margin:0 0 18px}
      a{display:inline-block;padding:11px 18px;border-radius:10px;background:#ffffff;color:#0169fe;text-decoration:none;font-weight:700}
    </style>
  </head>
  <body>
    <main>
      <img src="./ollaibooks-logo.png" alt="OllaiBooks" />
      <h1>OllaiBooks Offline POS</h1>
      <p>Connecting to your billing counter workspace...</p>
      <a href="${serverUrl}">Open POS Counter</a>
    </main>
    <script>
      if (navigator.onLine) {
        window.location.replace(${JSON.stringify(serverUrl)});
      }
    </script>
  </body>
</html>
`;

fs.writeFileSync(path.join(wwwDir, 'index.html'), indexHtml, 'utf8');
console.log(`Prepared APK web shell in ${wwwDir}`);
