/**
 * Web Worker: builds the backup ZIP + Excel copies away from the counter
 * screen, so a backup of 16k+ bills never freezes billing.
 */
import { buildBackupNow, type BackupBuildRequest } from './backup-build-core';

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ id: number; request: BackupBuildRequest }>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

scope.onmessage = (event) => {
  const { id, request } = event.data;
  try {
    const result = buildBackupNow(request);
    // Hand the ZIP bytes over without copying them.
    scope.postMessage({ id, ok: true, result }, result.archive ? [result.archive.buffer as ArrayBuffer] : []);
  } catch (error) {
    scope.postMessage({ id, ok: false, error: error instanceof Error ? error.message : 'The backup could not be built.' });
  }
};

export {};
