/**
 * Save a PDF file. Browser (Safari included): a blob link with a `download` name, which iOS 13+ and macOS Safari honour; a browser that ignores it
 * opens the blob in a new tab instead. APK (Capacitor, later): `@capacitor/filesystem` writeFile to Documents then `@capacitor/share`; `nativeSave`
 * is the hook for that and is used when it is set. Nothing is uploaded anywhere.
 */
export interface NativeSave { (bytes: Uint8Array, name: string, mime: string): Promise<void> }
let nativeSave: NativeSave | null = null;
export const setNativeSave = (fn: NativeSave | null): void => { nativeSave = fn; };

/** Save any file the user asked for (PDF, backup, calendar): the native share/save sheet in the APK, a download in the browser. */
export async function saveFile(bytes: Uint8Array, name: string, mime: string, revokeAfterMs = 60_000): Promise<void> {
  if (nativeSave) return nativeSave(bytes, name, mime);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), revokeAfterMs);
}

export const savePdf = (bytes: Uint8Array, name: string): Promise<void> => saveFile(bytes, name, 'application/pdf');
