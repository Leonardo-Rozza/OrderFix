import { btnGhost, btnPrimary, card } from '../../../components/ui';

export const PLANTILLA = '/plantilla-articulos.xlsx';

interface Props {
  leyendo: boolean;
  error: string | null;
  onArchivo: (archivo: File) => void;
}

/** Primer paso: el Excel que el taller ya tiene, como está, o la plantilla para empezar uno. */
export const ElegirArchivo = ({ leyendo, error, onArchivo }: Props) => (
  <section className={`${card} max-w-2xl space-y-4 p-5`} aria-labelledby="importar-archivo">
    <div className="space-y-2 text-[14px] leading-6 text-text-2">
      <h2 id="importar-archivo" className="text-[16px] font-bold text-text">Subí tu Excel como lo tenés</h2>
      <p>Nosotros buscamos el artículo, el costo, el precio de venta, el stock, el código y la categoría. Con el nombre del artículo alcanza, y las otras columnas no se usan.</p>
      <p>Antes de guardar vas a ver qué se carga y qué no.</p>
    </div>
    <div className="flex flex-wrap gap-3">
      <label className={`${btnPrimary} relative cursor-pointer focus-within:ring-[3px] focus-within:ring-[var(--ring)] ${leyendo ? 'pointer-events-none opacity-60' : ''}`}>
        {leyendo ? 'Leyendo el archivo…' : 'Elegir archivo'}
        <input
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={leyendo}
          aria-describedby="importar-limites"
          className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(event) => {
            const archivo = event.target.files?.[0];
            // Vacío para que elegir otra vez el mismo archivo, ya corregido, vuelva a leerlo.
            event.target.value = '';
            if (archivo) onArchivo(archivo);
          }}
        />
      </label>
      <a href={PLANTILLA} download className={btnGhost}>Descargar plantilla</a>
    </div>
    <p id="importar-limites" className="text-[12.5px] text-text-3">Excel .xlsx de hasta 1 MB y 2.000 filas. La plantilla es por si todavía no tenés una lista armada.</p>
    {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-[13px] text-danger-fg">{error}</p>}
  </section>
);
