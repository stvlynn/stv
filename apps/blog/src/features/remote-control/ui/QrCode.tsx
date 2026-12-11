import { useMemo } from 'react';
import { encode } from 'uqr';

interface Props {
  value: string;
  /** Names the code for assistive technology. */
  label: string;
  className?: string;
}

/**
 * A QR code as SVG, ink modules on the light card face. It needs a light
 * layer behind it (a light `Panel`): readers expect dark on light.
 */
export function QrCode({ value, label, className }: Props) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(value, { ecc: 'M', border: 2 });
    let d = '';
    data.forEach((row, y) => row.forEach((on, x) => (d += on ? `M${x} ${y}h1v1h-1z` : '')));
    return { size, path: d };
  }, [value]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className={className} shapeRendering="crispEdges">
      <rect width={size} height={size} className="fill-card" />
      <path d={path} className="fill-card-foreground" />
    </svg>
  );
}
