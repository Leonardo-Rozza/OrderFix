const ACCENT = '#FF6A1A';
const plane = 'matrix(0.866 0.5 -0.866 0.5 0 0)';
const labels = [
  ['01', 'PANTALLA', 169],
  ['02', 'PLACA', 249],
  ['03', 'BATERÍA', 329],
  ['04', 'TAPA', 409],
] as const;

/**
 * Exploded view of a phone (screen, board, battery, back cover). Purely decorative.
 * The data-* hooks are the targets of the entrance animation.
 */
export const AuthIllustration = () => (
  <svg data-auth-illustration viewBox="0 0 680 600" className="h-auto max-h-[42dvh] short:max-h-[24dvh] w-full max-w-[560px] self-center" aria-hidden="true">
    <path data-auth-trace d="M60 226 V556 M52 226 H68 M52 556 H68" fill="none" stroke={ACCENT} strokeWidth="1.5" />
    <text x="44" y="400" transform="rotate(-90 44 400)" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="12" fill="#A3A29C" letterSpacing="2">ORD-0142 · REV 03</text>
    <g data-auth-layer="4"><g transform={`translate(330 330) ${plane}`}>
      <rect x="0" y="0" width="150" height="300" rx="22" fill="#1B1C20" stroke="#5A5E66" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <circle cx="30" cy="30" r="12" fill="none" stroke="#5A5E66" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <circle cx="30" cy="62" r="12" fill="none" stroke="#5A5E66" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </g></g>
    <g data-auth-layer="3"><g transform={`translate(330 250) ${plane}`}>
      <rect x="0" y="0" width="150" height="300" rx="22" fill="none" stroke="#3A3E45" strokeWidth="1.5" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
      <rect x="25" y="70" width="100" height="170" rx="10" fill="rgba(255,106,26,0.12)" stroke={ACCENT} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <path d="M68 155 H82 M75 148 V162" stroke={ACCENT} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </g></g>
    <g data-auth-layer="2"><g transform={`translate(330 170) ${plane}`}>
      <rect x="0" y="0" width="150" height="300" rx="22" fill="none" stroke="#3A3E45" strokeWidth="1.5" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
      <rect x="18" y="18" width="114" height="62" rx="6" fill="#1E2024" stroke="#8C8F96" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <rect x="26" y="100" width="40" height="40" rx="4" fill="none" stroke="#8C8F96" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <rect x="82" y="100" width="40" height="40" rx="4" fill="none" stroke="#8C8F96" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <path d="M30 170 H120 M30 186 H100 M30 202 H112" stroke="#5A5E66" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </g></g>
    <g data-auth-layer="1"><g transform={`translate(330 90) ${plane}`}>
      <rect x="0" y="0" width="150" height="300" rx="22" fill="#1E2024" stroke="#ECEAE4" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <rect x="8" y="8" width="134" height="284" rx="16" fill="#0F1012" />
      <rect x="55" y="16" width="40" height="8" rx="4" fill="#2C2F35" />
    </g></g>
    <g fontFamily="IBM Plex Mono" fontSize="13" letterSpacing="1.5" fill="#ECEAE4">
      <path data-auth-leader d="M462 165 H540 M462 245 H540 M462 325 H540 M462 405 H540" stroke="#5A5E66" strokeWidth="1" />
      {labels.map(([n, name, y]) => (
        <text key={n} data-auth-label x="548" y={y}><tspan fill={ACCENT}>{n}</tspan> {name}</text>
      ))}
    </g>
  </svg>
);
