import type { Capture } from './captures';

const SIZE = { desktop: { width: 1600, height: 941 }, mobile: { width: 780, height: 1600 } };

interface Props {
  capture: Capture;
  /** Rendered width, for the desktop captures' srcSet. */
  sizes?: string;
  className?: string;
}

/** A lazy screenshot in a plain frame, with its size reserved. */
export const Shot = ({ capture, sizes = '(min-width: 1120px) 1056px, 100vw', className = '' }: Props) => {
  const base = `/landing/${capture.name}`;
  const source = capture.kind === 'desktop'
    ? { src: `${base}-960.webp`, srcSet: `${base}-960.webp 960w, ${base}-1600.webp 1600w`, sizes }
    : { src: `${base}.webp` };
  return (
    <div className={`shot shot-${capture.kind} ${className}`}>
      <img {...source} {...SIZE[capture.kind]} alt={capture.alt} loading="lazy" decoding="async" />
    </div>
  );
};
