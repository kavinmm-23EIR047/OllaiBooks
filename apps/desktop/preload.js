const { contextBridge, ipcRenderer } = require('electron');

// Narrow, typed bridge — the web page can only ask for these file actions,
// and the main process decides the folder (Documents/OlaiBooks/<Business>).
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  isElectron: true,
  printReceipt: () => ipcRenderer.send('print-receipt'),
  getPaths: (business) => ipcRenderer.invoke('ob:get-paths', String(business || '')),
  saveInvoiceFile: (input) => ipcRenderer.invoke('ob:save-invoice', {
    html: String(input?.html || ''),
    fileName: String(input?.fileName || ''),
    business: String(input?.business || ''),
    date: input?.date ? String(input.date) : undefined,
  }),
  saveBackupFile: (input) => ipcRenderer.invoke('ob:save-backup', {
    archiveBase64: String(input?.archiveBase64 || ''),
    fileName: String(input?.fileName || ''),
    business: String(input?.business || ''),
  }),
  saveDataFiles: (input) => ipcRenderer.invoke('ob:save-data-files', {
    business: String(input?.business || ''),
    files: Object.fromEntries(Object.entries(input?.files || {}).filter(([, v]) => typeof v === 'string')),
  }),
  cloudDb: {
    status: () => ipcRenderer.invoke('ob:cloud-db-status'),
    connect: (connectionString) => ipcRenderer.invoke('ob:cloud-db-connect', String(connectionString || '')),
    disconnect: () => ipcRenderer.invoke('ob:cloud-db-disconnect'),
    push: (payload) => ipcRenderer.invoke('ob:cloud-db-push', payload),
    pull: (workspaceId, options) => ipcRenderer.invoke('ob:cloud-db-pull', String(workspaceId || ''), {
      salesSince: options && typeof options.salesSince === 'string' ? options.salesSince : undefined,
    }),
  },
  savedCredentials: {
    get: () => ipcRenderer.invoke('ob:saved-login-get'),
    save: (input) => ipcRenderer.invoke('ob:saved-login-save', {
      email: String(input?.email || ''),
      password: String(input?.password || ''),
    }),
    clear: (email) => ipcRenderer.invoke('ob:saved-login-clear', email ? String(email) : undefined),
  },
  listBackups: (business) => ipcRenderer.invoke('ob:list-backups', String(business || '')),
  openFolder: (target, business) => ipcRenderer.invoke('ob:open-folder', ['invoices', 'backups', 'data', 'root'].includes(target) ? target : 'root', String(business || '')),
  getUpdateStatus: () => ipcRenderer.invoke('ob:get-update-status'),
  checkForUpdates: () => ipcRenderer.invoke('ob:check-for-updates'),
  installUpdate: () => ipcRenderer.invoke('ob:install-update'),
  setUpdateRestartReady: (ready) => ipcRenderer.send('ob:update-restart-ready', ready === true),
  deferUpdateRestart: () => ipcRenderer.invoke('ob:defer-update-restart'),
  onUpdateStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('ob:update-status', handler);
    return () => ipcRenderer.removeListener('ob:update-status', handler);
  },
});
