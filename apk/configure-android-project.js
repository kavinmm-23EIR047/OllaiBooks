#!/usr/bin/env node
/**
 * Configures the generated Capacitor Android project cleanly in both CI and local builds:
 * - Stamps build.gradle versionCode & versionName when provided
 * - Adds storage + REQUEST_INSTALL_PACKAGES permissions to AndroidManifest.xml
 * - Ensures FileProvider res/xml/file_paths.xml exposes the updates cache folder
 * - Installs & registers ApkUpdaterPlugin.java in MainActivity.java for in-app APK self-updates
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

// 2. Patch AndroidManifest.xml with storage + REQUEST_INSTALL_PACKAGES permissions
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const neededPermissions = [
    '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />',
    '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />',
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

// 4. Copy ApkUpdaterPlugin.java alongside MainActivity and register it
function findMainActivity(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

const javaRoot = path.join(androidDir, 'app', 'src', 'main', 'java');
const mainActivityPath = fs.existsSync(javaRoot) ? findMainActivity(javaRoot) : null;
const pluginTemplatePath = path.join(apkDir, 'native-plugins', 'ApkUpdaterPlugin.java');

if (mainActivityPath && fs.existsSync(pluginTemplatePath)) {
  let activitySrc = fs.readFileSync(mainActivityPath, 'utf8');
  const pkgMatch = activitySrc.match(/^\s*package\s+([a-zA-Z0-9_.]+)\s*;/m);
  const pkgName = pkgMatch?.[1] || 'com.ollaibooks.pos';
  const pluginOutPath = path.join(path.dirname(mainActivityPath), 'ApkUpdaterPlugin.java');
  const pluginSrc = fs.readFileSync(pluginTemplatePath, 'utf8').replace(/__APP_PACKAGE__/g, pkgName);
  fs.writeFileSync(pluginOutPath, pluginSrc, 'utf8');

  if (!activitySrc.includes('ApkUpdaterPlugin.class')) {
    if (activitySrc.includes('super.onCreate')) {
      activitySrc = activitySrc.replace(
        /super\.onCreate\s*\(/,
        'registerPlugin(ApkUpdaterPlugin.class);\n        super.onCreate(',
      );
    } else {
      activitySrc = activitySrc.replace(
        /import com\.getcapacitor\.BridgeActivity;/,
        'import android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;',
      );
      activitySrc = activitySrc.replace(
        /public class MainActivity extends BridgeActivity\s*\{\s*\}/,
        'public class MainActivity extends BridgeActivity {\n'
          + '    @Override\n'
          + '    public void onCreate(Bundle savedInstanceState) {\n'
          + '        registerPlugin(ApkUpdaterPlugin.class);\n'
          + '        super.onCreate(savedInstanceState);\n'
          + '    }\n'
          + '}',
      );
    }
    fs.writeFileSync(mainActivityPath, activitySrc, 'utf8');
  }
  console.log(`Configured Android ApkUpdaterPlugin in ${pkgName}`);
} else {
  console.warn('Could not locate MainActivity.java to register ApkUpdaterPlugin.');
}
