import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PagoChip } from './PagoChip';

describe('PagoChip', () => {
  it('prioriza el excedente a revisar por encima de PAGADO', () => {
    render(
      <PagoChip
        estadoPago="PAGADO"
        saldo={0}
        excedente={88323}
        requiereRevision
      />,
    );

    expect(screen.getByText(/Excedente a revisar.*88\.323/)).toBeVisible();
    expect(screen.queryByText('Cobro completo registrado')).not.toBeInTheDocument();
  });

  it('deriva la revisión de un excedente positivo aunque falte el booleano', () => {
    render(<PagoChip estadoPago="PAGADO" saldo={0} excedente={500} />);

    expect(screen.getByText(/Excedente a revisar.*500/)).toBeVisible();
  });

  it('mantiene el pendiente de cobro en una sola línea', () => {
    render(<PagoChip estadoPago="PARCIAL" saldo={45000} excedente={0} />);

    expect(screen.getByText(/Pendiente de cobro.*45\.000/)).toHaveClass('whitespace-nowrap');
  });

  it('nombra explícitamente el pendiente de cobro', () => {
    render(<PagoChip estadoPago="PARCIAL" saldo={12345} excedente={0} />);

    expect(screen.getByText(/Pendiente de cobro.*12\.345/)).toBeVisible();
  });

  it('muestra Cobro completo registrado sólo cuando no existe revisión', () => {
    render(<PagoChip estadoPago="PAGADO" saldo={0} excedente={0} requiereRevision={false} />);

    expect(screen.getByText('Cobro completo registrado')).toBeVisible();
  });

  it.each(['INGRESADO', 'EN_DIAGNOSTICO', 'PRESUPUESTADO', 'EN_PROCESO', 'ESPERANDO_REPUESTO'] as const)(
    'no muestra el pendiente de cobro mientras la reparación está %s',
    (estado) => {
      const { container } = render(<PagoChip estado={estado} estadoPago="SIN_COBRAR" saldo={45000} excedente={0} />);

      expect(container).toBeEmptyDOMElement();
    },
  );

  it.each(['COMPLETADO', 'LISTO_SIN_REPARAR', 'ENTREGADO'] as const)(
    'muestra el pendiente de cobro cuando la reparación está %s',
    (estado) => {
      render(<PagoChip estado={estado} estadoPago="SIN_COBRAR" saldo={45000} excedente={0} />);

      expect(screen.getByText(/Pendiente de cobro.*45\.000/)).toBeVisible();
    },
  );

  it('sigue avisando un excedente o un cobro completo aunque la orden no esté terminada', () => {
    render(<PagoChip estado="EN_PROCESO" estadoPago="PAGADO" saldo={0} excedente={0} requiereRevision={false} />);
    expect(screen.getByText('Cobro completo registrado')).toBeVisible();
  });

  it('no inventa un estado sin datos de pago visibles', () => {
    const { container } = render(<PagoChip estadoPago="SIN_COBRAR" saldo={0} />);

    expect(container).toBeEmptyDOMElement();
  });
});
