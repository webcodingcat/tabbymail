import { correction, generate } from "lean-qr";
import { toSvgPath } from "lean-qr/extras/svg";
import { useMemo } from "react";

/** Quiet zone around the code, in modules. */
const QUIET = 4;

/** A QR code drawn as SVG; `label` names it for screen readers. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, path } = useMemo(() => {
    const code = generate(value, { minCorrectionLevel: correction.M });
    return { size: code.size, path: toSvgPath(code) };
  }, [value]);
  const box = size + 2 * QUIET;
  return (
    <svg
      className="qr-code"
      viewBox={`${-QUIET} ${-QUIET} ${box} ${box}`}
      role="img"
      aria-label={label}
    >
      <path d={path} />
    </svg>
  );
}
