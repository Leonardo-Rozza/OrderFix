import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageToolbar } from './PageToolbar';

const FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING;

describe('PageToolbar', () => {
  it('draws the page h1, then the tools, then the main action', () => {
    render(
      <PageToolbar title="Clientes" action={<button type="button">Nuevo cliente</button>}>
        <input aria-label="Buscar" />
      </PageToolbar>,
    );
    const title = screen.getByRole('heading', { level: 1, name: 'Clientes' });
    const tool = screen.getByLabelText('Buscar');
    const action = screen.getByRole('button', { name: 'Nuevo cliente' });
    expect(title.compareDocumentPosition(tool) & FOLLOWING).toBeTruthy();
    expect(tool.compareDocumentPosition(action) & FOLLOWING).toBeTruthy();
  });

  it('shows the title in the display face from lg and keeps it for screen readers below', () => {
    render(<PageToolbar title="Clientes" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('font-display', 'uppercase', 'text-[30px]', 'sr-only', 'lg:not-sr-only');
  });

  it('leaves no empty row behind when the page has no tools', () => {
    const { container } = render(<PageToolbar title="Cobros" />);
    expect(container.firstElementChild).toBe(screen.getByRole('heading', { level: 1 }));
  });
});
