import type { DashboardTecnico } from '../../../types';

export const TecnicosPanel = ({ tecnicos }: { tecnicos: DashboardTecnico[] }) => (
  <section
    aria-labelledby="inicio-tecnicos"
    className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
  >
    <h2 id="inicio-tecnicos" className="m-0 px-[18px] pt-4 text-[18px] font-bold">Técnicos</h2>
    <table className="mt-2 w-full border-collapse text-left text-[14px]">
      <thead>
        <tr className="border-b border-border font-mono text-[11px] uppercase tracking-[0.1em] text-text-2">
          <th scope="col" className="px-[18px] py-2.5 font-medium">Técnico</th>
          <th scope="col" className="px-3 py-2.5 text-right font-medium">Activas</th>
          <th scope="col" className="px-[18px] py-2.5 text-right font-medium">Terminadas este mes</th>
        </tr>
      </thead>
      <tbody>
        {tecnicos.map((t) => (
          <tr key={t.tecnicoId ?? 'sin-asignar'} className="border-b border-border last:border-0">
            <td className={`px-[18px] py-2.5 font-semibold [overflow-wrap:anywhere] ${t.tecnicoId === null ? 'text-text-2' : ''}`}>{t.nombre}</td>
            <td className="px-3 py-2.5 text-right font-mono font-semibold">{t.activas}</td>
            <td className="px-[18px] py-2.5 text-right font-mono font-semibold">{t.terminadasMes}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </section>
);
