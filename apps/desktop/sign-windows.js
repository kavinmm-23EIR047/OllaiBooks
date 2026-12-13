/**
 * Windows code signing for the OolaiBooks installer.
 *
 * Why: an UNSIGNED .exe is what makes Edge/Chrome say "not commonly
 * downloaded" and Windows SmartScreen say "Windows protected your PC", and
 * some office laptops block it outright. A signed installer shows the
 * publisher name instead and builds SmartScreen reputation.
 *
 * electron-builder calls this hook for every .exe it builds when no PFX
 * certificate (CSC_LINK) is configured. Two ways to sign:
 *
 *  1. PFX / OV certificate file  -> set CSC_LINK + CSC_KEY_PASSWORD.
 *     electron-builder signs by itself; this hook is not called.
 *
 *  2. Azure Trusted Signing (recommended: no USB token, works in CI) ->
 *     AZURE_TRUSTED_SIGNING_ENDPOINT  e.g. https://cin.codesigning.azure.net
 *     AZURE_TRUSTED_SIGNING_ACCOUNT   code signing account name
 *     AZURE_TRUSTED_SIGNING_PROFILE   certificate profile name
 *     AZURE_TENANT_ID / AZURE_CLIENT_ID / AZURE_CLIENT_SECRET  (app registration
 *       with the "Trusted Signing Certificate Profile Signer" role)
 *     TRUSTED_SIGNING_DLIB  path to Azure.CodeSigning.Dlib.dll
 *       (NuGet package Microsoft.Trusted.Signing.Client, bin/x64)
 *     SIGNTOOL_PATH (optional) path to signtool.exe from the Windows SDK
 *
 * With neither configured the build still succeeds, unsigned, with a warning.
 * Set REQUIRE_WINDOWS_SIGNING=1 (as the release workflow does once secrets
 * exist) to fail instead of shipping an unsigned installer.
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function findSigntool() {
  if (process.env.SIGNTOOL_PATH && fs.existsSync(process.env.SIGNTOOL_PATH)) return process.env.SIGNTOOL_PATH;
  const kits = path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Windows Kits', '10', 'bin');
  if (!fs.existsSync(kits)) return null;
  const versions = fs.readdirSync(kits).filter((d) => /^10\./.test(d)).sort().reverse();
  for (const v of versions) {
    const candidate = path.join(kits, v, 'x64', 'signtool.exe');
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

exports.default = async function signWindows(configuration) {
  const file = configuration.path;
  const env = process.env;
  const azureReady = env.AZURE_TRUSTED_SIGNING_ENDPOINT && env.AZURE_TRUSTED_SIGNING_ACCOUNT
    && env.AZURE_TRUSTED_SIGNING_PROFILE && env.TRUSTED_SIGNING_DLIB;

  if (!azureReady) {
    const message = `[sign-windows] NOT SIGNED: ${path.basename(file)} - Windows will warn users that this download is unsafe. See apps/desktop/sign-windows.js.`;
    if (env.REQUIRE_WINDOWS_SIGNING === '1') throw new Error(message);
    console.warn(message);
    return;
  }

  const signtool = findSigntool();
  if (!signtool) throw new Error('[sign-windows] signtool.exe not found. Install the Windows SDK or set SIGNTOOL_PATH.');
  if (!fs.existsSync(env.TRUSTED_SIGNING_DLIB)) throw new Error(`[sign-windows] TRUSTED_SIGNING_DLIB not found: ${env.TRUSTED_SIGNING_DLIB}`);

  const metadata = path.join(os.tmpdir(), `oolaibooks-signing-${process.pid}.json`);
  fs.writeFileSync(metadata, JSON.stringify({
    Endpoint: env.AZURE_TRUSTED_SIGNING_ENDPOINT,
    CodeSigningAccountName: env.AZURE_TRUSTED_SIGNING_ACCOUNT,
    CertificateProfileName: env.AZURE_TRUSTED_SIGNING_PROFILE,
  }));
  try {
    execFileSync(signtool, [
      'sign', '/v', '/fd', 'SHA256',
      '/tr', 'http://timestamp.acs.microsoft.com', '/td', 'SHA256',
      '/dlib', env.TRUSTED_SIGNING_DLIB, '/dmdf', metadata,
      file,
    ], { stdio: 'inherit' });
    console.log(`[sign-windows] signed ${path.basename(file)}`);
  } finally {
    fs.rmSync(metadata, { force: true });
  }
};
