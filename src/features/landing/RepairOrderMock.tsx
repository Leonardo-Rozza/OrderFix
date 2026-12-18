const STEPS = ['Ingresado', 'En revisión', 'En reparación', 'Listo', 'Entregado'];
const CURRENT = 2;

/** Decorative sample of a repair order (no real data), drawn in CSS only. */
export const RepairOrderMock = () => (
  <figure aria-hidden="true" className="m-0 w-full max-w-[420px] rounded-2xl border border-border-strong bg-surface p-5 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
    <div className="flex items-center justify-between gap-3">
      <span className="auth-mono text-xs uppercase tracking-[0.12em] text-text-2">ORD-2026-0142</span>
      <span className="auth-mono rounded-lg bg-[rgba(255,106,26,0.14)] px-2.5 py-1 text-xs uppercase tracking-[0.08em] text-primary">En reparación</span>
    </div>
    <p className="auth-display mb-0 mt-4 text-[28px] uppercase leading-none tracking-[0.02em]">Celular · pantalla rota</p>
    <p className="mb-0 mt-2 text-sm text-text-2">Cliente de ejemplo · ingresó hace 2 días</p>
    <ol className="m-0 mt-6 flex list-none items-center gap-1.5 p-0">
      {STEPS.map((step, index) => (
        <li key={step} className="flex-1">
          <span className={`block h-1.5 rounded-full ${index <= CURRENT ? 'bg-primary' : 'bg-border-strong'}`} />
          <span className={`auth-mono mt-2 hidden text-[10px] uppercase tracking-[0.06em] sm:block ${index === CURRENT ? 'text-text' : 'text-text-3'}`}>{step}</span>
        </li>
      ))}
    </ol>
    <figcaption className="auth-mono mt-5 text-[11px] uppercase tracking-[0.1em] text-text-3">Ejemplo ilustrativo</figcaption>
  </figure>
);
