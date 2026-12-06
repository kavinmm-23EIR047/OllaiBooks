#!/usr/bin/env node
/**
 * Local Android APK builder inside apk/.
 * Prepares www/, syncs Capacitor Android, applies storage permissions & kotlin alignment,
 * generates branded app icons/splash, and outputs apk/OllaiBooks.apk.
 */

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const apkDir = __dirname;

function run(cmd, cwd = apkDir) {
  console.log(`> ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit' });
}

run('node prepare-apk.js');

if (!fs.existsSync(path.join(apkDir, 'node_modules', '@capacitor', 'android'))) {
  run('npm install --legacy-peer-deps');
}

const androidDir = path.join(apkDir, 'android');
if (!fs.existsSync(androidDir)) {
  run('npx cap add android');
}
run('npx cap sync android');

const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('WRITE_EXTERNAL_STORAGE')) {
    manifest = manifest.replace(
      '</manifest>',
      '    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />\n' +
        '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n</manifest>',
    );
  }
  if (!manifest.includes('requestLegacyExternalStorage')) {
    manifest = manifest.replace('<application', '<application android:requestLegacyExternalStorage="true"');
  }
  fs.writeFileSync(manifestPath, manifest, 'utf8');
}

run("npx --yes @capacitor/assets@3 generate --android --iconBackgroundColor '#0169fe' --splashBackgroundColor '#0169fe' --assetPath assets");

const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
if (process.platform !== 'win32') {
  fs.chmodSync(path.join(androidDir, 'gradlew'), 0o755);
}
run(`${gradlew} --init-script ../android-kotlin-dependencies.gradle assembleDebug`, androidDir);

const builtApk = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const outApk = path.join(apkDir, 'OllaiBooks.apk');
fs.copyFileSync(builtApk, outApk);
console.log(`Built Android APK at: ${outApk}`);
