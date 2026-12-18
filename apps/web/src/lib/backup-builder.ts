/**
 * Builds backups in a Web Worker. With 16k bills the ZIP + Excel copies took
 * ~6 s on the main thread and froze the counter screen while it ran. If a
 * worker cannot start (old browser, blocked script), the backup is built on
 * the main thread as before, so a backup is never skipped.
 */
import { buildBackupNow, type BackupBuildRequest, type BuiltBackup } from './backup-build-core';

export type { BackupBuildRequest, BuiltBackup } from './backup-build-core';

class WorkerUnavailableError extends Error {}

type Pending = { resolve: (value: BuiltBackup) => void; reject: (reason: unknown) => void };

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 1;
const pending = new Map<number, Pending>();

function failAllPending() {
  const entries: Pending[] = [];
  pending.forEach((entry) => entries.push(entry));
  pending.clear();
  entries.forEach((entry) => entry.reject(new WorkerUnavailableError('Backup worker stopped')));
}

function getWorker(): Worker | null {
  if (workerBroken || typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./backup.worker.ts', import.meta.url));
  } catch {
    workerBroken = true;
    return null;
  }
  worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; result?: BuiltBackup; error?: string }>) => {
    const { id, ok, result, error } = event.data || ({} as { id: number; ok: boolean });
    const entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    if (ok && result) entry.resolve(result);
    else entry.reject(new Error(error || 'The backup could not be built.'));
  };
  // The script failed to load or the worker crashed: use the main thread from now on.
  worker.onerror = () => {
    workerBroken = true;
    worker?.terminate();
    worker = null;
    failAllPending();
  };
  return worker;
}

/** Builds the backup off the main thread; falls back to the main thread if needed. */
export async function buildBackupOffThread(request: BackupBuildRequest): Promise<BuiltBackup> {
  const activeWorker = getWorker();
  if (!activeWorker) return buildBackupNow(request);
  const id = nextId++;
  const result = new Promise<BuiltBackup>((resolve, reject) => pending.set(id, { resolve, reject }));
  try {
    activeWorker.postMessage({ id, request });
  } catch {
    // Data the worker cannot receive: build here instead.
    pending.delete(id);
    return buildBackupNow(request);
  }
  try {
    return await result;
  } catch (error) {
    if (error instanceof WorkerUnavailableError) return buildBackupNow(request);
    throw error;
  }
}
