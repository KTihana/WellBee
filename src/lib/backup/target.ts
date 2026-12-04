import { backupsToDelete, isBackupFileName } from './schedule.ts';
import { saveFile } from '../pdf/save.ts';

/**
 * Where backup files go. One interface, several implementations:
 *  - FsAccessTarget: desktop Chromium, silent writes into a folder picked once (File System Access API).
 *  - DownloadTarget: fallback (Safari, Firefox, Android Chrome web): triggers a download; cannot list or delete.
 *  - CapacitorTarget: stub for the APK phase (Filesystem / Storage Access Framework).
 */
export type TargetKind = 'fs-access' | 'download' | 'capacitor';
export type Permission = 'granted' | 'prompt' | 'denied' | 'unavailable';

export interface BackupFileInfo { name: string; size?: number; modified?: number; }
export interface WriteResult { savedTo: string; }

export interface BackupTarget {
  readonly kind: TargetKind;
  /** Human name of the destination (folder name, or "Downloads"). */
  readonly label: string;
  /** True when the app can write without the user doing anything (so a weekly run can be silent). */
  readonly silent: boolean;
  /** Check (and, with a user gesture, request) write permission. */
  permission(request: boolean): Promise<Permission>;
  write(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<WriteResult>;
  list(): Promise<BackupFileInfo[]>;
  remove(name: string): Promise<void>;
}

/* ---------- File System Access ---------- */
interface FsHandle {
  name: string;
  queryPermission?(d: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission?(d: { mode: 'readwrite' }): Promise<PermissionState>;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<{ createWritable(): Promise<{ write(b: BufferSource): Promise<void>; close(): Promise<void> }>; getFile(): Promise<File> }>;
  removeEntry(name: string): Promise<void>;
  entries(): AsyncIterable<[string, { kind: 'file' | 'directory'; getFile?(): Promise<File> }]>;
}

export const fsAccessSupported = () => {
  if (typeof window === 'undefined') return false;
  if ('Capacitor' in window && (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) return false;
  if (typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return false;
  return 'showDirectoryPicker' in window;
};

export async function pickDirectory(): Promise<FsHandle | null> {
  try {
    return await (window as unknown as { showDirectoryPicker(o: object): Promise<FsHandle> }).showDirectoryPicker({ id: 'wellbee-backup', mode: 'readwrite' });
  } catch { return null; } // cancelled
}

export class FsAccessTarget implements BackupTarget {
  readonly kind = 'fs-access' as const;
  readonly silent = true;
  constructor(readonly handle: FsHandle) {}
  get label() { return this.handle.name; }

  async permission(request: boolean): Promise<Permission> {
    const h = this.handle;
    if (!h.queryPermission) return 'unavailable';
    const cur = await h.queryPermission({ mode: 'readwrite' });
    if (cur === 'granted' || !request) return cur;
    return (await h.requestPermission?.({ mode: 'readwrite' })) ?? 'denied';
  }
  async write(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<WriteResult> {
    const fh = await this.handle.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(bytes);
    await w.close();
    return { savedTo: this.label };
  }
  async list(): Promise<BackupFileInfo[]> {
    const out: BackupFileInfo[] = [];
    for await (const [name, e] of this.handle.entries()) {
      if (e.kind !== 'file' || !isBackupFileName(name)) continue; // never look at anything else
      const f = await e.getFile?.();
      out.push({ name, size: f?.size, modified: f?.lastModified });
    }
    return out.sort((a, b) => b.name.localeCompare(a.name));
  }
  remove(name: string): Promise<void> {
    if (!isBackupFileName(name)) throw new Error('Refusing to delete a file that is not a WellBee backup');
    return this.handle.removeEntry(name);
  }
}

/* ---------- Download fallback ---------- */
export class DownloadTarget implements BackupTarget {
  readonly kind = 'download' as const;
  readonly silent = false;
  readonly label = 'Downloads';
  permission(): Promise<Permission> { return Promise.resolve('granted'); }
  async write(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<WriteResult> {
    await saveFile(bytes, name, 'application/octet-stream', 10_000); // APK: the share / save sheet
    return { savedTo: this.label };
  }
  list(): Promise<BackupFileInfo[]> { return Promise.resolve([]); }
  remove(): Promise<void> { return Promise.resolve(); }
}

/** APK phase: Filesystem plugin + Storage Access Framework folder picker. Not implemented yet. */
export class CapacitorTarget implements BackupTarget {
  readonly kind = 'capacitor' as const;
  readonly silent = true;
  readonly label = 'Phone folder';
  permission(): Promise<Permission> { return Promise.resolve('unavailable'); }
  write(): Promise<WriteResult> { return Promise.reject(new Error('CapacitorTarget is not implemented yet (APK phase)')); }
  list(): Promise<BackupFileInfo[]> { return Promise.reject(new Error('not implemented')); }
  remove(): Promise<void> { return Promise.reject(new Error('not implemented')); }
}

/** Keep only the newest `keep` WellBee backups; returns the deleted names. */
export async function applyRetention(target: BackupTarget, keep?: number): Promise<string[]> {
  const gone = backupsToDelete((await target.list()).map((f) => f.name), keep);
  for (const n of gone) await target.remove(n);
  return gone;
}
