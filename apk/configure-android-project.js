#!/usr/bin/env node
/**
 * Configures the generated Capacitor Android project cleanly in both CI and local builds:
 * - Stamps build.gradle versionCode & versionName when provided
 * - Adds storage + camera permissions to AndroidManifest.xml
 * - Ensures FileProvider res/xml/file_paths.xml exists
 *
 * The app deliberately does NOT ask for REQUEST_INSTALL_PACKAGES or ship an in-app
 * APK installer: Google Play Protect flags sideloaded apps that can install other
 * APKs as harmful. Updates open the download link in the browser instead.
 */

const fs = require('node:fs');
const path = require('node:path');

const apkDir = __dirname;
const androidDir = path.join(apkDir, 'android');

if (!fs.existsSync(androidDir)) {
  console.error('Android project folder missing; run npx cap add android first.');
  process.exit(1);
}

// 1. Update build.gradle versionCode & versionName if supplied via env/CLI
const appGradlePath = path.join(androidDir, 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  const versionCode = parseInt(process.env.APK_VERSION_CODE || process.argv[2] || '', 10);
  const versionName = String(process.env.APK_VERSION_NAME || process.argv[3] || '').trim();
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  if (Number.isFinite(versionCode) && versionCode > 0) {
    gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  }
  if (versionName) {
    gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);
  }
  fs.writeFileSync(appGradlePath, gradle, 'utf8');
}

// 2. Patch AndroidManifest.xml with storage + camera permissions
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const neededPermissions = [
    '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />',
    '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    // Purchases → "Take Photo" uses the camera to capture supplier bills.
    '<uses-permission android:name="android.permission.CAMERA" />',
    '<uses-feature android:name="android.hardware.camera" android:required="false" />',
  ];
  for (const tag of neededPermissions) {
    const nameMatch = tag.match(/android:name="([^"]+)"/);
    if (nameMatch && !manifest.includes(nameMatch[1])) {
      manifest = manifest.replace('</manifest>', `    ${tag}\n</manifest>`);
    }
  }
  // Never allow installing other APKs (Play Protect treats that as harmful).
  manifest = manifest.replace(/^\s*<uses-permission[^>]*REQUEST_INSTALL_PACKAGES[^>]*\/>[ \t]*\r?\n?/gm, '');
  if (!manifest.includes('requestLegacyExternalStorage')) {
    manifest = manifest.replace('<application', '<application android:requestLegacyExternalStorage="true"');
  }
  fs.writeFileSync(manifestPath, manifest, 'utf8');
}

// 3. Ensure FileProvider exposes cache/updates directory for APK install Intent
const xmlDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'xml');
const filePathsXml = path.join(xmlDir, 'file_paths.xml');
fs.mkdirSync(xmlDir, { recursive: true });
if (!fs.existsSync(filePathsXml)) {
  fs.writeFileSync(
    filePathsXml,
    '<?xml version="1.0" encoding="utf-8"?>\n'
      + '<paths xmlns:android="http://schemas.android.com/apk/res/android">\n'
      + '    <external-path name="my_images" path="images" />\n'
      + '    <cache-path name="apk_updates_cache" path="updates/" />\n'
      + '</paths>\n',
    'utf8',
  );
} else {
  let xmlText = fs.readFileSync(filePathsXml, 'utf8');
  if (!xmlText.includes('apk_updates_cache')) {
    xmlText = xmlText.replace('</paths>', '    <cache-path name="apk_updates_cache" path="updates/" />\n</paths>');
    fs.writeFileSync(filePathsXml, xmlText, 'utf8');
  }
}

// 4. The in-app APK installer (native-plugins/ApkUpdaterPlugin.java) is no longer
//    registered: see the note at the top of this file.
