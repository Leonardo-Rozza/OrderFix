interface WrenchMarkProps {
  /** Size in px (the mark is square). */
  size?: number;
  className?: string;
}

/**
 * Combination-wrench brand mark. The tile is always the brand orange with the
 * dark wrench, in both themes and on the always-dark auth screens, so its colors
 * are literal on purpose. Single source of the art (Logo, AuthMark).
 */
export const WrenchMark = ({ size = 34, className }: WrenchMarkProps) => (
  <svg
    data-brand-mark
    width={size}
    height={size}
    viewBox="0 0 34 34"
    aria-hidden="true"
    className={className}
  >
    <rect x="1" y="1" width="32" height="32" rx="10" fill="#FF6A1A" />
    <g transform="rotate(-45 17 17) translate(17 17) scale(0.86) translate(-17 -17)">
      <rect x="9" y="15.4" width="15" height="3.2" rx="1.6" fill="#111214" />
      <circle cx="7" cy="17" r="4" fill="none" stroke="#111214" strokeWidth="2.4" />
      <circle cx="27" cy="17" r="5" fill="#111214" />
      <rect x="27" y="15.2" width="6" height="3.6" fill="#FF6A1A" />
    </g>
  </svg>
);
