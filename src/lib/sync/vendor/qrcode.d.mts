// Types for the vendored qrcode.mjs (qrcode-generator 2.0.4, MIT, (c) 2009 Kazuhiko Arase). Only the parts WellBee uses.
export interface QRCode { addData(data: string, mode?: 'Numeric' | 'Alphanumeric' | 'Byte'): void; make(): void; getModuleCount(): number; isDark(row: number, col: number): boolean; }
declare const qrcode: (typeNumber: number, errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H') => QRCode;
export default qrcode;
