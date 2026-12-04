import { useMemo } from 'react';
import qrcode from '../../lib/sync/vendor/qrcode.mjs';

/** Inline SVG QR code (error correction M). Dark modules use the ink colour on a white quiet zone, so any phone camera reads it. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { n, d } = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(value); q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    return { n, d };
  }, [value]);
  const size = n + 8; // 4-module quiet zone
  return (
    <svg className="sync-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
