/**
 * Builds the local backup ZIP and the Excel "Data" copies. Pure data work, no
 * DOM, so it runs inside the backup Web Worker (see backup-builder.ts) or, as
 * a fallback, on the main thread.
 */
import { createLocalBackupArchive } from './local-backup';
import { withIncludedGst } from './gst-utils';
import { buildLocalDataFiles } from './local-data-files';

export interface BackupBuildRequest {
  /** The full workspace, as the app's backupData() returns it. */
  data: Record<string, any>;
  /** Desktop: the bridge takes the ZIP as base64. Browser: raw bytes for a download. */
  asBase64: boolean;
  /** Desktop: also rebuild the readable Excel copies in Documents/OlaiBooks/<Business>/Data. */
  withDataFiles: boolean;
}

export interface BuiltBackup {
  archive?: Uint8Array;
  archiveBase64?: string;
  dataFiles?: ReturnType<typeof buildLocalDataFiles>;
}

/** Base64 in 32 KB chunks (a byte-by-byte loop is very slow on multi-MB archives). */
export function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 0x8000) {
    parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000) as unknown as number[]));
  }
  return btoa(parts.join(''));
}

export function buildBackupNow(request: BackupBuildRequest): BuiltBackup {
  const archive = createLocalBackupArchive(request.data);
  const built: BuiltBackup = request.asBase64 ? { archiveBase64: bytesToBase64(archive) } : { archive };
  if (request.withDataFiles) {
    const d = request.data;
    built.dataFiles = buildLocalDataFiles({
      sales: Array.isArray(d.sales) ? d.sales.map((sale) => withIncludedGst(sale, (d.shop as { gstRegistration?: string } | undefined)?.gstRegistration)) : [],
      products: Array.isArray(d.products) ? d.products : [],
      purchases: Array.isArray(d.purchases) ? d.purchases : [],
      inventory: Array.isArray(d.inventory) ? d.inventory : [],
    });
  }
  return built;
}
