import type { CSSProperties } from 'react';

/** How many tags hang from each stage, in the colours of the app's rail; `phone` is how many stay on narrow screens. */
const GROUPS = [
  { color: 'var(--st-ingresado)', count: 3, phone: 2 },
  { color: 'var(--st-diagnostico)', count: 2, phone: 1 },
  { color: 'var(--st-presupuestado)', count: 2, phone: 1 },
  { color: 'var(--st-proceso)', count: 4, phone: 2 },
  { color: 'var(--st-completado)', count: 3, phone: 2 },
];
const TILT = [-2.5, 1.5, -1, 2.5, 0.5, -2, 2, -0.5];

/** Decorative rail with repair tags, as on the app's home screen. */
export const TagRail = () => (
  <div aria-hidden="true" className="rail">
    {GROUPS.map((group, stage) => (
      <span key={group.color} className="rail-group">
        {Array.from({ length: group.count }, (_, i) => (
          <span
            key={i}
            data-drop-tag=""
            data-wide={i >= group.phone ? '' : undefined}
            className="rail-tag"
            style={{ '--color': group.color, '--tilt': `${TILT[(stage * 3 + i) % TILT.length]}deg` } as CSSProperties}
          />
        ))}
      </span>
    ))}
  </div>
);
