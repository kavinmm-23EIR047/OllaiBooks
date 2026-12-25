const { app, BrowserWindow, Menu, shell, utilityProcess, ipcMain, dialog, session, systemPreferences, safeStorage } = require('electron');
const { createCloudDb } = require('./cloud-db');
const path = require('path');
const fs = require('fs');
const net = require('net');
const http = require('http');
const https = require('https');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

const RELEASE_OWNER = 'kavinmm-23EIR047';
const RELEASE_REPO = 'OllaiBooks';
const RELEASE_API_URL = `https://api.github.com/repos/${RELEASE_OWNER}/${RELEASE_REPO}/releases/latest`;
const RELEASE_DOWNLOAD_PREFIX = `https://github.com/${RELEASE_OWNER}/${RELEASE_REPO}/`;
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;
const UPDATE_FOCUS_THROTTLE_MS = 15 * 60 * 1000;

/* ------------------------------------------------------------------ */
/* Local files: every invoice + backup is saved in a clear, visible     */
/* folder on the laptop:  Documents/OlaiBooks/<Business>/...          */
/* ------------------------------------------------------------------ */

// Keep reading older userData folders if present so saved bills are never lost.
// 'OolaiBooks' is the folder of installs made while the app briefly had that name.
{
  const legacyDataDir = ['ollaiBooks Universal POS', 'ollaibooks-desktop', 'OlaiBooks', 'OolaiBooks']
    .map((name) => path.join(app.getPath('appData'), name))
    .find((dir) => fs.existsSync(dir));
  if (legacyDataDir) app.setPath('userData', legacyDataDir);
}

const MONTHS = ['01-Jan', '02-Feb', '03-Mar', '04-Apr', '05-May', '06-Jun', '07-Jul', '08-Aug', '09-Sep', '10-Oct', '11-Nov', '12-Dec'];
const MAX_HTML_BYTES = 8 * 1024 * 1024;
const MAX_BACKUP_BYTES = 200 * 1024 * 1024;
const KEEP_BACKUPS = 30;
// The only files the page may write into Data/ (readable CSV copies for Excel).
const DATA_FILE_NAMES = new Set(['Sales Bills.csv', 'Sales Items.csv', 'Customers.csv', 'Products.csv', 'Purchases.csv', 'Purchase Items.csv', 'Stock.csv']);
const MAX_DATA_FILE_BYTES = 50 * 1024 * 1024;
const FOLDER_README = [
  'OlaiBooks - your shop data on this computer',
  '',
  'Data\\      Readable copies of your data. Open the .csv files in Excel.',
  '             Updated automatically a few seconds after every change.',
  '             Editing these files does NOT change the app.',
  'Invoices\\  Every bill as a PDF, by Year\\Month.',
  'Backups\\   Full restorable backups (.zip), newest 30 kept.',
  '             To restore: OlaiBooks > Settings > Backup > Restore.',
  '',
  'Copy this whole folder to a pen drive or Google Drive for an extra safe copy.',
  '',
].join('\r\n');

/** Writes atomically (temp file + rename) so a crash never leaves a half file. */
function writeFileAtomic(file, contents) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, contents);
  try {
    fs.renameSync(tmp, file);
  } catch (error) {
    // Excel locks a CSV that is open; keep the old copy and report it.
    fs.rmSync(tmp, { force: true });
    throw error;
  }
}

function safeSegment(value, fallback) {
  const cleaned = String(value || '').replace(/[^a-zA-Z0-9 _.()-]/g, '').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 60);
  return cleaned || fallback;
}

// The shop folder in Documents is "OlaiBooks". Older versions used "ollaiBooks"
// (and for a short time "OolaiBooks"); that folder is moved once (same disk, so
// instant). If Windows refuses because a file in it is open (e.g. a CSV in
// Excel), the old folder is used and the move is tried again next start.
let shopFolderRoot = null;
function documentsRoot() {
  if (shopFolderRoot) return shopFolderRoot;
  const documents = app.getPath('documents');
  const current = path.join(documents, 'OlaiBooks');
  shopFolderRoot = current;
  if (!fs.existsSync(current)) {
    const legacy = ['OolaiBooks', 'ollaiBooks'].map((name) => path.join(documents, name)).find((dir) => fs.existsSync(dir));
    if (legacy) {
      try { fs.renameSync(legacy, current); } catch { shopFolderRoot = legacy; }
    }
  }
  return shopFolderRoot;
}

function dataPaths(business) {
  const root = path.join(documentsRoot(), safeSegment(business, 'My Business'));
  return {
    root,
    invoices: path.join(root, 'Invoices'),
    backups: path.join(root, 'Backups'),
    data: path.join(root, 'Data'),
    appData: app.getPath('userData'),
    appVersion: app.getVersion(),
  };
}

function ensureInside(base, target) {
  const rel = path.relative(base, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('Refusing to write outside the OlaiBooks folder');
}

async function htmlToPdf(html, outFile) {
  const tmp = path.join(app.getPath('temp'), `olaibooks-${process.pid}-${Date.now()}.html`);
  fs.writeFileSync(tmp, html, 'utf8');
  const win = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true, contextIsolation: true } });
  try {
    await win.loadFile(tmp);
    const pdf = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4', margins: { marginType: 'default' } });
    fs.writeFileSync(outFile, pdf);
  } finally {
    win.destroy();
    fs.rm(tmp, { force: true }, () => {});
  }
}

/* Optional cloud copy in the shop's own Postgres (Neon / any Postgres). */
let cloudDb;
function getCloudDb() {
  if (!cloudDb) {
    cloudDb = createCloudDb({
      dir: app.getPath('userData'),
      encrypt: (text) => {
        if (!safeStorage.isEncryptionAvailable()) throw new Error('This computer cannot encrypt the database password, so it was not saved.');
        return safeStorage.encryptString(text).toString('base64');
      },
      decrypt: (b64) => safeStorage.decryptString(Buffer.from(b64, 'base64')),
    });
  }
  return cloudDb;
}

/* Saved desktop sign-in credentials (encrypted with Windows DPAPI / OS keychain via safeStorage). */
const MAX_SAVED_LOGINS = 5;
function savedLoginsFile() {
  return path.join(app.getPath('userData'), 'saved-logins.json');
}

function readSavedLoginStore() {
  const file = savedLoginsFile();
  if (!fs.existsSync(file)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(parsed?.accounts) ? parsed.accounts : [];
  } catch {
    return [];
  }
}

function writeSavedLoginStore(accounts) {
  const file = savedLoginsFile();
  if (!accounts.length) {
    try { fs.rmSync(file, { force: true }); } catch {}
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeFileAtomic(file, JSON.stringify({ version: 1, accounts }, null, 2));
}

function registerSavedLoginHandlers() {
  ipcMain.handle('ob:saved-login-get', () => {
    try {
      if (!safeStorage.isEncryptionAvailable()) return { ok: true, accounts: [] };
      const accounts = [];
      for (const item of readSavedLoginStore()) {
        if (typeof item?.email !== 'string' || typeof item?.encryptedPassword !== 'string') continue;
        try {
          const password = safeStorage.decryptString(Buffer.from(item.encryptedPassword, 'base64'));
          accounts.push({ email: item.email, password, updatedAt: Number(item.updatedAt) || 0 });
        } catch {
          // Skip entries encrypted by another OS user/profile
        }
      }
      return { ok: true, accounts };
    } catch (error) {
      return { ok: false, accounts: [], error: error.message };
    }
  });

  ipcMain.handle('ob:saved-login-save', (_e, input) => {
    try {
      const email = String(input?.email || '').trim().toLowerCase();
      const password = String(input?.password || '');
      if (!email || !password) throw new Error('Email and password are required');
      if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Secure OS password encryption is unavailable on this computer.');
      }
      const encryptedPassword = safeStorage.encryptString(password).toString('base64');
      const next = [
        { email, encryptedPassword, updatedAt: Date.now() },
        ...readSavedLoginStore().filter((item) => String(item?.email || '').trim().toLowerCase() !== email),
      ].slice(0, MAX_SAVED_LOGINS);
      writeSavedLoginStore(next);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('ob:saved-login-clear', (_e, emailInput) => {
    try {
      const email = String(emailInput || '').trim().toLowerCase();
      if (!email) {
        writeSavedLoginStore([]);
        return { ok: true };
      }
      const remaining = readSavedLoginStore().filter((item) => String(item?.email || '').trim().toLowerCase() !== email);
      writeSavedLoginStore(remaining);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });
}

function registerCloudDbHandlers() {
  const wrap = (fn) => async (...args) => {
    try { return { ok: true, ...(await fn(...args)) }; } catch (error) { return { ok: false, error: error.message }; }
  };
  ipcMain.handle('ob:cloud-db-status', wrap(() => getCloudDb().status()));
  ipcMain.handle('ob:cloud-db-connect', wrap((_e, connectionString) => {
    if (typeof connectionString !== 'string' || connectionString.length > 2000) throw new Error('Invalid connection string');
    return getCloudDb().connect(connectionString);
  }));
  ipcMain.handle('ob:cloud-db-disconnect', wrap(() => getCloudDb().disconnect()));
  ipcMain.handle('ob:cloud-db-push', wrap((_e, payload) => {
    if (!payload || typeof payload !== 'object') throw new Error('Invalid sync data');
    return getCloudDb().push(payload);
  }));
  ipcMain.handle('ob:cloud-db-pull', wrap(async (_e, workspaceId, options) => ({
    data: await getCloudDb().pull(String(workspaceId || ''), {
      salesSince: options && typeof options.salesSince === 'string' ? options.salesSince : undefined,
    }),
  })));
}

function registerFileHandlers() {
  registerCloudDbHandlers();
  registerSavedLoginHandlers();
  ipcMain.handle('ob:get-paths', (_e, business) => dataPaths(business));

  ipcMain.handle('ob:save-invoice', async (_e, input) => {
    try {
      if (!input || typeof input.html !== 'string' || Buffer.byteLength(input.html) > MAX_HTML_BYTES) throw new Error('Invalid invoice');
      const paths = dataPaths(input.business);
      const when = input.date ? new Date(input.date) : new Date();
      const dir = path.join(paths.invoices, String(when.getFullYear()), MONTHS[when.getMonth()]);
      const file = path.join(dir, `${safeSegment(String(input.fileName || 'invoice').replace(/\.pdf$/i, ''), 'invoice')}.pdf`);
      ensureInside(paths.root, file);
      fs.mkdirSync(dir, { recursive: true });
      await htmlToPdf(input.html, file);
      return { ok: true, path: file };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('ob:save-backup', async (_e, input) => {
    try {
      if (!input || typeof input.archiveBase64 !== 'string' || !input.archiveBase64) throw new Error('Invalid backup archive');
      const archive = Buffer.from(input.archiveBase64, 'base64');
      if (!archive.length || archive.length > MAX_BACKUP_BYTES) throw new Error('Backup archive is empty or exceeds the 200 MB limit');
      const paths = dataPaths(input.business);
      fs.mkdirSync(paths.backups, { recursive: true });
      const file = path.join(paths.backups, `${safeSegment(String(input.fileName || 'backup').replace(/\.(json|zip)$/i, ''), 'backup')}.zip`);
      ensureInside(paths.root, file);
      fs.writeFileSync(file, archive);
      // Keep the newest backups only, so the laptop never fills up
      const old = fs.readdirSync(paths.backups)
        .filter((n) => n.endsWith('.zip'))
        .map((n) => ({ n, t: fs.statSync(path.join(paths.backups, n)).mtimeMs }))
        .sort((a, b) => b.t - a.t)
        .slice(KEEP_BACKUPS);
      old.forEach(({ n }) => fs.rmSync(path.join(paths.backups, n), { force: true }));
      return { ok: true, path: file };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('ob:save-data-files', (_e, input) => {
    const paths = dataPaths(input && input.business);
    const files = input && typeof input.files === 'object' && input.files ? input.files : {};
    const written = [];
    const locked = [];
    fs.mkdirSync(paths.data, { recursive: true });
    const readme = path.join(paths.root, 'READ ME.txt');
    if (!fs.existsSync(readme)) fs.writeFileSync(readme, FOLDER_README, 'utf8');
    for (const [name, contents] of Object.entries(files)) {
      if (!DATA_FILE_NAMES.has(name) || typeof contents !== 'string' || Buffer.byteLength(contents) > MAX_DATA_FILE_BYTES) continue;
      const file = path.join(paths.data, name);
      ensureInside(paths.data, file);
      try {
        writeFileAtomic(file, contents);
        written.push(name);
      } catch (error) {
        if (error && (error.code === 'EBUSY' || error.code === 'EPERM')) locked.push(name);
        else return { ok: false, error: error.message, written, locked };
      }
    }
    return { ok: true, path: paths.data, written, locked };
  });

  ipcMain.handle('ob:list-backups', (_e, business) => {
    const { backups } = dataPaths(business);
    if (!fs.existsSync(backups)) return [];
    return fs.readdirSync(backups)
      .filter((n) => n.endsWith('.zip') || n.endsWith('.json'))
      .map((n) => { const s = fs.statSync(path.join(backups, n)); return { name: n, size: s.size, modifiedAt: s.mtime.toISOString() }; })
      .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  });

  ipcMain.handle('ob:open-folder', async (_e, target, business) => {
    const paths = dataPaths(business);
    const dir = target === 'invoices' ? paths.invoices : target === 'backups' ? paths.backups : target === 'data' ? paths.data : paths.root;
    fs.mkdirSync(dir, { recursive: true });
    const err = await shell.openPath(dir);
    return { ok: !err };
  });
}

let mainWindow;
let posServer;
let posUrlPromise;
const DEFAULT_POS_PORT = 32147;
let posPort = DEFAULT_POS_PORT;
let updateState = { status: 'idle', currentVersion: app.getVersion() };
let manualUpdateCheckPending = false;
let autoUpdaterConfigured = false;
let updateCheckTimer = null;
let lastUpdateCheckAt = 0;

function setUpdateState(next) {
  updateState = { currentVersion: app.getVersion(), ...next };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('ob:update-status', updateState);
  }
  return updateState;
}

function compareSemver(left, right) {
  const toParts = (v) => String(v || '').replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const a = toParts(left);
  const b = toParts(right);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function fetchHttpsText(url, redirectsLeft = 3) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': `OlaiBooks-Desktop/${app.getVersion()}`,
        Accept: 'application/vnd.github+json, text/plain, */*',
      },
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
        res.resume();
        const nextUrl = res.headers.location;
        if (!nextUrl.startsWith('https://')) return reject(new Error('Unsafe redirect URL'));
        return fetchHttpsText(nextUrl, redirectsLeft - 1).then(resolve, reject);
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.setTimeout(10000, () => req.destroy(new Error('Update check timed out')));
    req.on('error', reject);
  });
}

async function checkGithubReleaseFallback() {
  const raw = await fetchHttpsText(RELEASE_API_URL);
  const release = JSON.parse(raw);
  const assets = Array.isArray(release?.assets) ? release.assets : [];

  let remoteVersion = '';
  const versionJsonAsset = assets.find((a) => a.name === 'release-version.json');
  if (versionJsonAsset?.browser_download_url) {
    try {
      const parsed = JSON.parse(await fetchHttpsText(versionJsonAsset.browser_download_url));
      if (parsed?.version) remoteVersion = String(parsed.version);
    } catch {
      /* fall back to yml/tag parsing below */
    }
  }
  if (!remoteVersion) {
    const ymlName = process.platform === 'darwin' ? 'latest-mac.yml' : 'latest.yml';
    const ymlAsset = assets.find((a) => a.name === ymlName) || assets.find((a) => a.name === 'latest.yml');
    if (ymlAsset?.browser_download_url) {
      try {
        const ymlText = await fetchHttpsText(ymlAsset.browser_download_url);
        const match = ymlText.match(/^version:\s*["']?([^\s"']+)["']?/m);
        if (match?.[1]) remoteVersion = match[1];
      } catch {
        /* fall back to release metadata */
      }
    }
  }
  if (!remoteVersion) {
    const fallbackMatch = String(release?.tag_name || release?.name || '').match(/(\d+\.\d+\.\d+)/);
    if (fallbackMatch?.[1]) remoteVersion = fallbackMatch[1];
  }

  if (remoteVersion && compareSemver(remoteVersion, app.getVersion()) > 0) {
    const ext = process.platform === 'darwin' ? /\.dmg$/i : /\.exe$/i;
    const asset = assets.find((a) => ext.test(String(a.name || '')));
    const downloadUrl = asset?.browser_download_url || release?.html_url || `${RELEASE_DOWNLOAD_PREFIX}releases/latest`;
    return { status: 'manual-download', nextVersion: remoteVersion, downloadUrl };
  }
  return { status: 'up-to-date' };
}

function showUpdateReadyDialog(nextVersion, manualDownloadUrl) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const isManual = Boolean(manualDownloadUrl);
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'OlaiBooks Update Available',
    message: isManual
      ? `OlaiBooks Desktop v${nextVersion} is ready to download.`
      : `OlaiBooks Desktop v${nextVersion} has been downloaded.`,
    detail: isManual
      ? 'Click Download Update to get the latest installer. Your bills and backups remain untouched.'
      : 'Restart OlaiBooks now to apply the update. Your bills and backups remain untouched.',
    buttons: [isManual ? 'Download Update' : 'Restart Now', 'Later'],
    defaultId: 0,
    cancelId: 1,
  }).then(({ response }) => {
    if (response !== 0) return;
    if (isManual && manualDownloadUrl.startsWith(RELEASE_DOWNLOAD_PREFIX)) {
      void shell.openExternal(manualDownloadUrl);
    } else {
      void requestUpdateRestart();
    }
  }).catch(() => {});
}

/** Stops the bundled POS server (it runs from the install folder) and waits for it to exit. */
function stopPosServer(timeoutMs = 3000) {
  const child = posServer;
  if (!child || child.pid === undefined) {
    posServer = null;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onExit = () => {
      clearTimeout(timer);
      if (posServer === child) posServer = null;
      resolve();
    };
    const timer = setTimeout(() => {
      child.removeListener('exit', onExit);
      reject(new Error('The POS server did not stop in time.'));
    }, timeoutMs);
    child.once('exit', onExit);
    try {
      if (!child.kill()) {
        if (child.pid === undefined) {
          child.removeListener('exit', onExit);
          onExit();
        } else {
          clearTimeout(timer);
          child.removeListener('exit', onExit);
          reject(new Error('The POS server could not be stopped.'));
        }
      }
    } catch (error) {
      clearTimeout(timer);
      child.removeListener('exit', onExit);
      reject(error);
    }
  });
}

let installingUpdate = false;
/** The installer removes the old version before it unpacks the new one, so a full drive would leave no app. Same number as in installer.nsh. */
const UPDATE_FREE_MB = 1500;

/** The drive that has no room for the update, or '' when there is enough (or it cannot be read). */
async function driveTooFullToUpdate() {
  if (process.platform !== 'win32') return '';
  for (const folder of [path.dirname(process.execPath), app.getPath('temp')]) {
    try {
      const { bavail, bsize } = await fs.promises.statfs(folder);
      if ((bavail * bsize) / 1048576 < UPDATE_FREE_MB) return path.parse(folder).root.replace(/\\$/, '');
    } catch { /* the installer checks again */ }
  }
  return '';
}
let updateRestartReady = false;
/**
 * Closes every part of the app before the installer replaces its files, then
 * installs silently and reopens the new version. A file still in use made the
 * installer stop halfway and leave the app removed.
 */
async function installDownloadedUpdate() {
  if (installingUpdate || !autoUpdater) return;
  installingUpdate = true;
  const fullDrive = await driveTooFullToUpdate();
  if (fullDrive) {
    installingUpdate = false;
    if (mainWindow && !mainWindow.isDestroyed()) {
      void dialog.showMessageBox(mainWindow, {
        type: 'warning', title: 'Not enough space to update',
        message: `Free some space on drive ${fullDrive} first.`,
        detail: `The update needs about ${UPDATE_FREE_MB / 1000} GB free. Nothing was changed: your app and bills are safe, and you can keep billing.`,
      }).catch(() => {});
    }
    return;
  }
  if (updateCheckTimer) clearInterval(updateCheckTimer);
  updateCheckTimer = null;
  try {
    await stopPosServer();
    autoUpdater.quitAndInstall(true, true);
  } catch (error) {
    await recoverUpdateInstall(error);
  }
}

async function recoverUpdateInstall(error) {
  if (!installingUpdate) return;
  installingUpdate = false;
  if (!updateCheckTimer) {
    updateCheckTimer = setInterval(() => { void checkForDesktopUpdates({ manual: false }); }, UPDATE_CHECK_INTERVAL_MS);
  }
  const message = error instanceof Error ? error.message : 'The update could not be installed.';
  setUpdateState({ status: 'error', message });
  if (app.isPackaged && !posServer) {
    posUrlPromise = undefined;
    try { await getPosUrl(); } catch (startError) { console.error('Could not restart POS server:', startError); }
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    void dialog.showMessageBox(mainWindow, {
      type: 'warning', title: 'Update could not start',
      message: 'OlaiBooks could not restart for the update. Please try again.', detail: message,
    }).catch(() => {});
  }
}

function configureAutoUpdater() {
  if (autoUpdaterConfigured || !autoUpdater) return;
  autoUpdaterConfigured = true;
  autoUpdater.autoDownload = true;
  // Not on closing the app: people then switch the computer off, and an installer cut off halfway leaves no app.
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on('checking-for-update', () => {
    setUpdateState({ status: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    setUpdateState({
      status: 'downloading',
      nextVersion: String(info?.version || ''),
      percent: 0,
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    setUpdateState({
      status: 'downloading',
      nextVersion: updateState.nextVersion,
      percent: Math.min(100, Math.max(0, Math.round(progress?.percent || 0))),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    const nextVersion = String(info?.version || updateState.nextVersion || '');
    setUpdateState({ status: 'downloaded', nextVersion, percent: 100 });
    manualUpdateCheckPending = false;
    // Never restart here: the update installs only when the person presses "Restart now".
  });

  autoUpdater.on('update-not-available', () => {
    const wasManual = manualUpdateCheckPending;
    manualUpdateCheckPending = false;
    setUpdateState({ status: 'up-to-date' });
    if (wasManual && mainWindow && !mainWindow.isDestroyed()) {
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Up to Date',
        message: `You are running the latest OlaiBooks Desktop (v${app.getVersion()}).`,
      }).catch(() => {});
    }
  });

  autoUpdater.on('error', async (err) => {
    if (installingUpdate) {
      await recoverUpdateInstall(err);
      return;
    }
    const wasManual = manualUpdateCheckPending;
    manualUpdateCheckPending = false;
    try {
      const fallback = await checkGithubReleaseFallback();
      const next = setUpdateState(fallback);
      if (wasManual && next.status === 'manual-download') {
        showUpdateReadyDialog(next.nextVersion, next.downloadUrl);
        return;
      }
      if (next.status !== 'error') return;
    } catch {
      /* report updater error below */
    }
    const message = err instanceof Error ? err.message : 'Could not check for updates.';
    setUpdateState({ status: 'error', message });
    if (wasManual && mainWindow && !mainWindow.isDestroyed()) {
      dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'Update Check Failed',
        message: 'Could not check for updates right now. Please ensure you have internet access.',
        detail: message,
      }).catch(() => {});
    }
  });
}

async function checkForDesktopUpdates({ manual = false } = {}) {
  if (!app.isPackaged) {
    const devState = setUpdateState({ status: 'up-to-date', message: 'Auto-update runs only in packaged builds.' });
    if (manual && mainWindow && !mainWindow.isDestroyed()) {
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Development Build',
        message: `OlaiBooks Desktop v${app.getVersion()} is running in development mode.`,
      }).catch(() => {});
    }
    return devState;
  }

  if (updateState.status === 'checking' || updateState.status === 'downloading' || updateState.status === 'downloaded') {
    return updateState;
  }

  lastUpdateCheckAt = Date.now();
  manualUpdateCheckPending = manual;
  // Unsigned macOS builds cannot apply Squirrel.Mac updates automatically, so check GitHub Releases directly.
  if (process.platform === 'darwin' || !autoUpdater) {
    setUpdateState({ status: 'checking' });
    try {
      const fallback = await checkGithubReleaseFallback();
      const next = setUpdateState(fallback);
      if (manual) {
        if (next.status === 'manual-download') showUpdateReadyDialog(next.nextVersion, next.downloadUrl);
        else if (mainWindow && !mainWindow.isDestroyed()) {
          dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: 'Up to Date',
            message: `You are running the latest OlaiBooks Desktop (v${app.getVersion()}).`,
          }).catch(() => {});
        }
      }
      return next;
    } catch (err) {
      manualUpdateCheckPending = false;
      return setUpdateState({ status: 'error', message: err instanceof Error ? err.message : 'Update check failed.' });
    }
  }

  configureAutoUpdater();
  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    manualUpdateCheckPending = false;
    setUpdateState({ status: 'error', message: err instanceof Error ? err.message : 'Update check failed.' });
  }
  return updateState;
}

function registerUpdateHandlers() {
  ipcMain.on('ob:update-restart-ready', (_event, ready) => {
    updateRestartReady = ready === true;
  });
  ipcMain.handle('ob:defer-update-restart', () => ({ ok: true }));
  ipcMain.handle('ob:get-update-status', () => updateState);
  ipcMain.handle('ob:check-for-updates', () => checkForDesktopUpdates({ manual: false }));
  ipcMain.handle('ob:install-update', () => {
    if (updateState.status === 'downloaded' && autoUpdater) {
      setImmediate(() => { void requestUpdateRestart(); });
      return { ok: true };
    }
    if (updateState.status === 'manual-download' && updateState.downloadUrl && updateState.downloadUrl.startsWith(RELEASE_DOWNLOAD_PREFIX)) {
      void shell.openExternal(updateState.downloadUrl);
      return { ok: true };
    }
    return { ok: false };
  });
}

async function requestUpdateRestart() {
  if (!updateRestartReady && mainWindow && !mainWindow.isDestroyed()) {
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: 'Restart OlaiBooks',
      message: 'Restart before the POS is idle?',
      detail: 'Any unsaved bill or form changes may be lost.',
      buttons: ['Restart anyway', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
    });
    if (response !== 0) return;
  }
  await installDownloadedUpdate();
}

function verifyPortAvailable(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      const actualPort = address && typeof address === 'object' ? address.port : port;
      server.close((error) => error ? reject(error) : resolve(actualPort));
    });
  });
}

async function findPosPort() {
  try {
    return await verifyPortAvailable(DEFAULT_POS_PORT);
  } catch (error) {
    if (error?.code !== 'EADDRINUSE') throw error;
    console.warn(`POS port ${DEFAULT_POS_PORT} is busy; selecting a free local port.`);
    return verifyPortAvailable(0);
  }
}

function waitForServer(url, childProcess, getStderr, timeoutMs = 30000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    let settled = false;
    let timer = null;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (childProcess) childProcess.removeListener('exit', onEarlyExit);
      if (err) reject(err);
      else resolve();
    };
    const onEarlyExit = (code) => {
      const detail = (getStderr?.() || '').trim().split(/\r?\n/).slice(-6).join(' | ');
      finish(new Error(`Offline POS server exited early (code ${code})${detail ? `: ${detail}` : ''}`));
    };
    if (childProcess) childProcess.once('exit', onEarlyExit);

    const check = () => {
      if (settled) return;
      const request = http.get(url, (response) => {
        response.resume();
        finish();
      });
      request.setTimeout(1500, () => request.destroy());
      request.on('error', () => {
        if (settled) return;
        if (Date.now() - startedAt >= timeoutMs) finish(new Error('The bundled offline POS server did not start.'));
        else timer = setTimeout(check, 80);
      });
    };
    check();
  });
}

async function getPosUrl() {
  if (!app.isPackaged) return process.env.POS_URL || 'http://localhost:3000/login?next=%2Foffline-pos';
  if (posUrlPromise) return posUrlPromise;

  posUrlPromise = (async () => {
    posPort = await findPosPort();
    const resourceServerPath = path.join(process.resourcesPath, 'pos-server', 'apps', 'web', 'server.js');
    const localServerPath = path.join(__dirname, 'pos-server', 'apps', 'web', 'server.js');
    const serverPath = fs.existsSync(resourceServerPath) ? resourceServerPath : localServerPath;
    if (!fs.existsSync(serverPath)) {
      throw new Error(`Bundled offline POS server not found at ${serverPath}`);
    }
    let serverStderr = '';
    posServer = utilityProcess.fork(serverPath, [], {
      cwd: path.dirname(serverPath),
      env: { ...process.env, NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(posPort) },
      stdio: 'pipe',
    });
    posServer.stdout?.on('data', (chunk) => console.log(`[pos-server] ${chunk.toString().trimEnd()}`));
    posServer.stderr?.on('data', (chunk) => {
      const text = chunk.toString();
      serverStderr = (serverStderr + text).slice(-2000);
      console.error(`[pos-server] ${text.trimEnd()}`);
    });
    const server = posServer;
    server.on('exit', (code) => {
      if (posServer === server) posServer = null;
      if (code && app.isReady()) console.error(`Offline POS server exited with code ${code}.`);
    });

    const loginUrl = `http://127.0.0.1:${posPort}/login?next=%2Foffline-pos`;
    await waitForServer(loginUrl, posServer, () => serverStderr);
    return loginUrl;
  })();
  return posUrlPromise;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'OlaiBooks',
    backgroundColor: '#f8fafc',
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://127.0.0.1:') || url.startsWith('http://localhost:') || url === 'about:blank') {
      return { action: 'allow' };
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowedPrefix = app.isPackaged ? `http://127.0.0.1:${posPort}` : (process.env.POS_URL || 'http://localhost:3000');
    if (!url.startsWith(allowedPrefix) && !url.startsWith('data:text/html')) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.on('did-finish-load', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.setZoomFactor(1);
    void mainWindow.webContents.setVisualZoomLevelLimits(1, 1);
  });

  void mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
      <!DOCTYPE html>
      <html>
      <head><title>OlaiBooks</title>
      <style>body{background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}div{text-align:center}.spin{width:28px;height:28px;border:3px solid #cbd5e1;border-top-color:#0066ff;border-radius:50%;animation:r .7s linear infinite;margin:0 auto 12px}@keyframes r{to{transform:rotate(360deg)}}p{margin:6px 0 0;color:#64748b;font-size:13px}</style>
      </head>
      <body><div><div class="spin"></div><b>OlaiBooks</b><p>Starting billing workspace…</p></div></body>
      </html>
    `)}`);

  getPosUrl().then((targetUrl) => mainWindow && !mainWindow.isDestroyed() && mainWindow.loadURL(targetUrl)).catch((err) => {
    console.error('Could not start the offline POS.', err.message);
    if (!mainWindow) return;
    const detail = String(err?.message || 'Unknown startup error')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
        <!DOCTYPE html>
        <html>
        <head><title>OlaiBooks</title>
        <style>body{background:#0f172a;color:#f8fafc;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center}a{color:#38bdf8;text-decoration:none}</style>
        </head>
        <body>
          <div>
            <h1>OlaiBooks</h1>
            <p>The app could not start.</p>
            <p style="color:#cbd5e1;font-size:13px;max-width:720px;line-height:1.5">${detail}</p>
            <p style="color:#94a3b8;font-size:12px">Close OlaiBooks and try again. Your saved bills are not deleted.</p>
          </div>
        </body>
        </html>
      `)}`);
  });

  // Native window menu
  const menuTemplate = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Bill (Ctrl+N)',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow.webContents.executeJavaScript('window.location.hash = "#new-bill"'),
        },
        {
          label: 'Print Receipt (Ctrl+P)',
          accelerator: 'CmdOrCtrl+P',
          click: () => mainWindow.webContents.print({ silent: false, printBackground: true }),
        },
        { type: 'separator' },
        { label: 'Quit', accelerator: 'CmdOrCtrl+Q', click: () => app.quit() },
      ],
    },
      {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        {
          label: 'Kiosk Mode (Billing Counter)',
          accelerator: 'F11',
          click: () => mainWindow.setKiosk(!mainWindow.isKiosk()),
        },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: `Check for Updates (v${app.getVersion()})...`,
          click: () => { void checkForDesktopUpdates({ manual: true }); },
        },
        { type: 'separator' },
        {
          label: 'OlaiBooks Support (WhatsApp)',
          click: async () => shell.openExternal('https://wa.me/919600732162'),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);

  mainWindow.on('focus', () => {
    if (Date.now() - lastUpdateCheckAt >= UPDATE_FOCUS_THROTTLE_MS) {
      void checkForDesktopUpdates({ manual: false });
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    updateRestartReady = false;
  });
}

const hasAppLock = app.requestSingleInstanceLock();
if (!hasAppLock) app.quit();

app.on('second-instance', () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

/**
 * Device permissions for the POS page: only the camera (purchase-bill photos),
 * clipboard and persistent storage are allowed. Everything else
 * (microphone, location, notifications, MIDI, …) is refused.
 */
function registerPermissionHandlers() {
  const ses = session.defaultSession;
  const allowed = new Set(['media', 'clipboard-sanitized-write', 'clipboard-read', 'persistent-storage', 'fullscreen']);
  ses.setPermissionRequestHandler((_wc, permission, callback, details) => {
    if (permission === 'media') {
      const types = (details && details.mediaTypes) || [];
      if (types.includes('audio')) return callback(false);
      if (process.platform === 'darwin' && systemPreferences.askForMediaAccess) {
        systemPreferences.askForMediaAccess('camera').then((ok) => callback(Boolean(ok))).catch(() => callback(false));
        return;
      }
      return callback(true);
    }
    callback(allowed.has(permission));
  });
  ses.setPermissionCheckHandler((_wc, permission, _origin, details) => {
    if (permission === 'media') return !(details && details.mediaType === 'audio');
    return allowed.has(permission);
  });
}

app.whenReady().then(() => {
  if (!hasAppLock) return;
  if (app.isPackaged) void getPosUrl().catch(() => undefined);
  registerPermissionHandlers();
  registerFileHandlers();
  registerUpdateHandlers();
  createWindow();

  setTimeout(() => { void checkForDesktopUpdates({ manual: false }); }, 4000);
  updateCheckTimer = setInterval(() => { void checkForDesktopUpdates({ manual: false }); }, UPDATE_CHECK_INTERVAL_MS);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (updateCheckTimer) clearInterval(updateCheckTimer);
  if (posServer) {
    try { posServer.kill(); } catch { /* already stopped */ }
  }
});
