import type { Capture } from './captures';

const SIZE = { desktop: { width: 1600, height: 941 }, mobile: { width: 780, height: 1600 } };

interface Props {
  capture: Capture;
  /** Rendered width, for the desktop captures' srcSet. */
  sizes?: string;
  className?: string;
  /** Only for the capture above the fold. */
  eager?: boolean;
}

/** A screenshot in a plain frame, with its size reserved. Lazy unless `eager`. */
export const Shot = ({ capture, sizes = '(min-width: 1120px) 1056px, 100vw', className = '', eager = false }: Props) => {
  const base = `/landing/${capture.name}`;
  const loading = eager ? ({ fetchPriority: 'high' } as const) : ({ loading: 'lazy', decoding: 'async' } as const);
  const frame = `shot shot-${capture.kind}${capture.phone ? ' shot-responsive' : ''}${className ? ` ${className}` : ''}`;
  const desktop = { srcSet: `${base}-960.webp 960w, ${base}-1600.webp 1600w`, sizes };

  if (capture.kind === 'desktop' && capture.phone) {
    return (
      <div className={frame}>
        <picture>
          <source media="(min-width: 640px)" {...desktop} {...SIZE.desktop} />
          <img src={`/landing/${capture.phone}.webp`} {...SIZE.mobile} alt={capture.alt} {...loading} />
        </picture>
      </div>
    );
  }

  const source = capture.kind === 'desktop' ? { src: `${base}-960.webp`, ...desktop } : { src: `${base}.webp` };
  return (
    <div className={frame}>
      <img {...source} {...SIZE[capture.kind]} alt={capture.alt} {...loading} />
    </div>
  );
};
