import type { CSSProperties } from 'react';

/** How many tags hang from each stage, in the colours of the app's rail. */
const GROUPS = [
  { color: 'var(--st-ingresado)', count: 3 },
  { color: 'var(--st-diagnostico)', count: 2 },
  { color: 'var(--st-presupuestado)', count: 2 },
  { color: 'var(--st-proceso)', count: 4 },
  { color: 'var(--st-completado)', count: 3 },
];
const TILT = [-2.5, 1.5, -1, 2.5, 0.5, -2, 2, -0.5];
const TAGS = GROUPS.flatMap((group, stage) => Array.from({ length: group.count }, (_, i) => ({ color: group.color, stage, first: i === 0 })));

/** Decorative rail with repair tags, as on the app's home screen. */
export const TagRail = () => (
  <div aria-hidden="true" className="rail">
    {TAGS.map(({ color, stage, first }, i) => (
      <span
        key={i}
        data-drop-tag=""
        className={`rail-tag${first && stage > 0 ? ' rail-tag-gap' : ''}`}
        style={{ '--color': color, '--tilt': `${TILT[i % TILT.length]}deg` } as CSSProperties}
      />
    ))}
  </div>
);
