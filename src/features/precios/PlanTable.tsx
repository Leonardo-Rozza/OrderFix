import { COMPARISON } from './pricingContent';

const cell = 'border-t border-border-strong py-3 pr-3 align-top';

export const PlanTable = () => (
  <table className="mt-8 w-full border-collapse border-b border-border-strong text-left text-[14px] sm:text-[16px]">
    <thead>
      <tr>
        <th scope="col" className="w-[46%] pb-3 pr-3 font-semibold text-text-2">Función</th>
        <th scope="col" className="pb-3 pr-3 font-bold">Plan gratis</th>
        <th scope="col" className="pb-3 font-bold text-primary">PRO</th>
      </tr>
    </thead>
    <tbody>
      {COMPARISON.map(([feature, free, pro]) => (
        <tr key={feature}>
          <th scope="row" className={`${cell} font-semibold`}>{feature}</th>
          <td className={`${cell} text-text-2`}>{free}</td>
          <td className={cell}>{pro}</td>
        </tr>
      ))}
    </tbody>
  </table>
);
