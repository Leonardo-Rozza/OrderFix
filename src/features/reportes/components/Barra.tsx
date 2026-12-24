/** Barra horizontal: nace en la izquierda y termina redondeada. El valor va siempre escrito al lado. */
export const Barra = ({ valor, maximo }: { valor: number; maximo: number }) => (
  <span aria-hidden="true" className="block h-2.5 w-full">
    {valor > 0 && <span className="block h-full min-w-[3px] rounded-r-[4px] bg-chart" style={{ width: `${(valor / maximo) * 100}%` }} />}
  </span>
);
