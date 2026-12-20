import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DateRangePicker } from './DateRangePicker';

const VACIO = { desde: '', hasta: '' };

const renderPicker = (props: Partial<React.ComponentProps<typeof DateRangePicker>> = {}) => {
  const onApply = vi.fn();
  const onClear = vi.fn();
  render(<DateRangePicker label="Período" value={VACIO} max="2026-04-30" onApply={onApply} onClear={onClear} {...props} />);
  return { onApply, onClear };
};

const dia = (nombre: RegExp) => screen.getByRole('button', { name: nombre });

afterEach(() => vi.unstubAllGlobals());

describe('DateRangePicker', () => {
  it('shows an invitation when nothing is chosen and the range when it is', () => {
    const { unmount } = render(<DateRangePicker label="Período" value={VACIO} max="2026-04-30" onApply={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Período: Elegí las fechas' })).toHaveTextContent('Elegí las fechas');
    unmount();
    render(<DateRangePicker label="Período" value={{ desde: '2026-03-01', hasta: '2026-04-04' }} max="2026-04-30" onApply={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Período: 1 mar – 4 abr 2026' })).toHaveTextContent('1 mar – 4 abr 2026');
  });

  it.each([
    [{ desde: '2026-04-04', hasta: '2026-04-04' }, '4 abr 2026'],
    [{ desde: '2025-12-28', hasta: '2026-01-03' }, '28 dic 2025 – 3 ene 2026'],
  ])('writes %j as %s', (value, texto) => {
    render(<DateRangePicker label="Período" value={value} max="2026-04-30" onApply={vi.fn()} />);
    expect(screen.getByRole('button', { name: `Período: ${texto}` })).toBeVisible();
  });

  it('opens a dialog with two months side by side, Monday first, and tells how it works', async () => {
    const user = userEvent.setup();
    renderPicker();
    const trigger = screen.getByRole('button', { name: /Elegí las fechas/ });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Período' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', dialog.id);
    expect(within(dialog).getAllByRole('grid')).toHaveLength(2);
    expect(within(dialog).getByRole('grid', { name: 'marzo 2026' })).toBeVisible();
    expect(within(dialog).getByRole('grid', { name: 'abril 2026' })).toBeVisible();
    const semana = within(dialog).getAllByText(/^(lu|ma|mi|ju|vi|sá|do)$/).slice(0, 7).map((th) => th.textContent);
    expect(semana).toEqual(['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do']);
    expect(within(dialog).getByText('Elegí el día inicial y el final.')).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Aplicar' })).toBeDisabled();
  });

  it('asks for the last day after the first click and applies once both are chosen', async () => {
    const user = userEvent.setup();
    const { onApply } = renderPicker();
    const trigger = screen.getByRole('button', { name: /Elegí las fechas/ });
    await user.click(trigger);

    await user.click(dia(/domingo, 1 de marzo de 2026/));
    expect(screen.getByText('Elegí el día final')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Aplicar' })).toBeDisabled();
    expect(onApply).not.toHaveBeenCalled();

    await user.click(dia(/sábado, 4 de abril de 2026/));
    expect(screen.getByText('35 días: 1 mar – 4 abr 2026')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(onApply).toHaveBeenCalledWith({ desde: '2026-03-01', hasta: '2026-04-04' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('a second click before the first day starts the range over from there', async () => {
    const user = userEvent.setup();
    const { onApply } = renderPicker();
    await user.click(screen.getByRole('button', { name: /Elegí las fechas/ }));
    await user.click(dia(/miércoles, 15 de abril de 2026/));
    await user.click(dia(/domingo, 1 de marzo de 2026/));
    expect(screen.getByText('Elegí el día final')).toBeVisible();
    await user.click(dia(/lunes, 2 de marzo de 2026/));
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(onApply).toHaveBeenCalledWith({ desde: '2026-03-01', hasta: '2026-03-02' });
  });

  it('a third click begins a new range instead of stretching the old one', async () => {
    const user = userEvent.setup();
    renderPicker();
    await user.click(screen.getByRole('button', { name: /Elegí las fechas/ }));
    await user.click(dia(/domingo, 1 de marzo de 2026/));
    await user.click(dia(/miércoles, 11 de marzo de 2026/));
    await user.click(dia(/viernes, 20 de marzo de 2026/));
    expect(screen.getByText('Elegí el día final')).toBeVisible();
  });

  it('one day is a valid range', async () => {
    const user = userEvent.setup();
    const { onApply } = renderPicker();
    await user.click(screen.getByRole('button', { name: /Elegí las fechas/ }));
    await user.click(dia(/miércoles, 11 de marzo de 2026/));
    await user.click(dia(/miércoles, 11 de marzo de 2026/));
    expect(screen.getByText('1 día: 11 mar 2026')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(onApply).toHaveBeenCalledWith({ desde: '2026-03-11', hasta: '2026-03-11' });
  });

  it('cannot pick days after the maximum date', async () => {
    const user = userEvent.setup();
    renderPicker();
    await user.click(screen.getByRole('button', { name: /Elegí las fechas/ }));
    expect(dia(/jueves, 30 de abril de 2026/)).toBeEnabled();
    expect(screen.queryByRole('button', { name: /viernes, 1 de mayo de 2026/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('refuses a range longer than 366 days and says why', async () => {
    const user = userEvent.setup();
    const { onApply } = renderPicker({ value: { desde: '2025-01-01', hasta: '2025-01-10' } });
    await user.click(screen.getByRole('button', { name: /Período: 1 ene – 10 ene 2025/ }));
    await user.click(dia(/miércoles, 1 de enero de 2025/));
    // The calendar shows January and February 2025: go forward to April 2026.
    for (let i = 0; i < 14; i += 1) await user.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    await user.click(dia(/jueves, 30 de abril de 2026/));
    expect(screen.getByRole('alert')).toHaveTextContent('Elegiste 485 días. El máximo es 366 (un año): acortá el período.');
    expect(screen.getByRole('button', { name: 'Aplicar' })).toBeDisabled();
    expect(onApply).not.toHaveBeenCalled();
  });

  it('accepts exactly 366 days', async () => {
    const user = userEvent.setup();
    const { onApply } = renderPicker({ value: { desde: '2025-04-30', hasta: '2025-05-02' }, max: '2026-04-30' });
    await user.click(screen.getByRole('button', { name: /Período:/ }));
    await user.click(dia(/miércoles, 30 de abril de 2025/));
    for (let i = 0; i < 12; i += 1) await user.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    await user.click(dia(/jueves, 30 de abril de 2026/));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(onApply).toHaveBeenCalledWith({ desde: '2025-04-30', hasta: '2026-04-30' });
  });

  it('Escape closes without applying and gives the focus back', async () => {
    const user = userEvent.setup();
    const { onApply } = renderPicker();
    const trigger = screen.getByRole('button', { name: /Elegí las fechas/ });
    await user.click(trigger);
    await user.click(dia(/domingo, 1 de marzo de 2026/));
    await user.click(dia(/sábado, 4 de abril de 2026/));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();
    expect(trigger).toHaveFocus();
  });

  it('reopening starts again from the applied range, not from the abandoned draft', async () => {
    const user = userEvent.setup();
    renderPicker({ value: { desde: '2026-03-01', hasta: '2026-03-10' } });
    const trigger = screen.getByRole('button', { name: /Período:/ });
    await user.click(trigger);
    await user.click(dia(/martes, 14 de abril de 2026/));
    await user.keyboard('{Escape}');
    await user.click(trigger);
    expect(screen.getByText('10 días: 1 mar – 10 mar 2026')).toBeVisible();
  });

  it('Limpiar clears the applied range and closes', async () => {
    const user = userEvent.setup();
    const { onClear, onApply } = renderPicker({ value: { desde: '2026-03-01', hasta: '2026-03-10' } });
    await user.click(screen.getByRole('button', { name: /Período:/ }));
    await user.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says so when only one end is known and Limpiar still clears it', async () => {
    const user = userEvent.setup();
    const { onClear } = renderPicker({ value: { desde: '2026-03-01', hasta: '' } });
    await user.click(screen.getByRole('button', { name: 'Período: Desde el 1 mar 2026' }));
    await user.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('does not start from a reversed range', async () => {
    const user = userEvent.setup();
    renderPicker({ value: { desde: '2026-04-10', hasta: '2026-03-01' } });
    await user.click(screen.getByRole('button', { name: /Período:/ }));
    expect(screen.getByText('Elegí el día inicial y el final.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Aplicar' })).toBeDisabled();
  });

  it('Limpiar with nothing applied only clears the draft', async () => {
    const user = userEvent.setup();
    const { onClear } = renderPicker();
    await user.click(screen.getByRole('button', { name: /Elegí las fechas/ }));
    await user.click(dia(/domingo, 1 de marzo de 2026/));
    await user.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(onClear).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(screen.getByText('Elegí el día inicial y el final.')).toBeVisible();
  });

  it('on a phone it opens as a modal with a single month', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined,
    }));
    const user = userEvent.setup();
    renderPicker();
    await user.click(screen.getByRole('button', { name: /Elegí las fechas/ }));
    const dialog = screen.getByRole('dialog', { name: 'Período' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getAllByRole('grid')).toHaveLength(1);
    expect(within(dialog).getByRole('button', { name: 'Aplicar' })).toBeVisible();
  });

  it('on a wide but short screen (landscape phone) it keeps the single-month modal', async () => {
    // Width alone is not enough room: only a query that also asks for height may match.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: /min-width: 768px/.test(query) && !/min-height/.test(query),
      media: query, addEventListener: () => undefined, removeEventListener: () => undefined,
    }));
    const user = userEvent.setup();
    renderPicker();
    await user.click(screen.getByRole('button', { name: /Elegí las fechas/ }));
    const dialog = screen.getByRole('dialog', { name: 'Período' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getAllByRole('grid')).toHaveLength(1);
  });
});
