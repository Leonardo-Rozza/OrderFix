/** Wrench mark + ORDENFIX wordmark for the auth screens (decorative icon). */
export const AuthMark = ({ className = '' }: { className?: string }) => (
  <div className={`flex items-center gap-3 ${className}`}>
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <rect x="1" y="1" width="32" height="32" rx="10" fill="#FF6A1A" />
      <g transform="rotate(-45 17 17) translate(17 17) scale(0.86) translate(-17 -17)">
        <rect x="9" y="15.4" width="15" height="3.2" rx="1.6" fill="#111214" />
        <circle cx="7" cy="17" r="4" fill="none" stroke="#111214" strokeWidth="2.4" />
        <circle cx="27" cy="17" r="5" fill="#111214" />
        <rect x="27" y="15.2" width="6" height="3.6" fill="#FF6A1A" />
      </g>
    </svg>
    <span className="auth-display text-[22px] tracking-[0.08em]">ORDENFIX</span>
  </div>
);
