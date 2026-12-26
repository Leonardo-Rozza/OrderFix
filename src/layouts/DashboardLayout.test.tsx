import { render as renderPlain, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pageFrame } from '../components/ui';
import { DashboardLayout } from './DashboardLayout';

vi.mock('../components/TopBar', () => ({ TopBar: () => <header>top</header> }));
vi.mock('../components/Navbar', () => ({ Navbar: () => <nav>nav</nav> }));
vi.mock('../components/BottomNav', () => ({ BottomNav: () => <nav>bottom</nav> }));
vi.mock('../components/LimitePlanModal', () => ({ LimitePlanModal: () => null }));
vi.mock('../components/EmailVerificacionBanner', () => ({ EmailVerificacionBanner: () => null }));

const render = (ui: ReactElement) => renderPlain(ui, { wrapper: MemoryRouter });

beforeEach(() => {
  document.title = 'OrdenFix';
});

describe('DashboardLayout', () => {
  it('renders the page title as one visually hidden h1 at every breakpoint', () => {
    render(<DashboardLayout title="Clientes"><p>contenido</p></DashboardLayout>);
    const h1 = screen.getByRole('heading', { level: 1, name: 'Clientes' });
    expect(h1).toHaveClass('sr-only');
    expect(screen.getByRole('main')).toContainElement(h1);
  });

  it('adds no second h1 when the page draws its own visible one', () => {
    render(
      <DashboardLayout title="Inicio" ownHeading>
        <h1>Buen día, Juan.</h1>
      </DashboardLayout>,
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Buen día, Juan.');
  });

  it('puts the content in the shared page frame and leaves main with the vertical space only', () => {
    render(<DashboardLayout title="Clientes"><p>contenido</p></DashboardLayout>);
    expect(screen.getByText('contenido').parentElement).toHaveClass(...pageFrame.split(' '));
    expect(screen.getByRole('main').className).not.toMatch(/(^|[\s:])(px|pl|pr)-|max-w-/);
  });

  it('reserves the scrollbar space only while the app shell is mounted', () => {
    const { container } = render(<DashboardLayout><p>x</p></DashboardLayout>);
    expect(container.querySelector('[data-app-shell]')).toBe(container.firstElementChild);
    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(css.match(/[^\n]*scrollbar-gutter[^\n]*/g)).toEqual(['html:has([data-app-shell]) { scrollbar-gutter: stable; }']);
  });

  it('sets the document title from the page title', () => {
    render(<DashboardLayout title="Equipos"><p>x</p></DashboardLayout>);
    expect(document.title).toBe('Equipos · OrdenFix');
  });

  it('keeps the document title and renders no h1 when there is no title', () => {
    render(<DashboardLayout><p>x</p></DashboardLayout>);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(document.title).toBe('OrdenFix');
  });
});
