import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Markdown } from './markdown';

const html = (source: string) => render(<Markdown source={source} />).container;

describe('Markdown', () => {
  it('renders headings, paragraphs, lists and bold', () => {
    const c = html('# Título\n\n## Sección\n\nPrimera línea\nsegunda línea **importante**.\n\n- uno\n- **dos**\n\nFin');
    expect(screen.getByRole('heading', { level: 1, name: 'Título' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Sección' })).toBeInTheDocument();
    expect(c.querySelectorAll('li')).toHaveLength(2);
    expect(c.querySelector('li strong')?.textContent).toBe('dos');
    expect(c.querySelector('p strong')?.textContent).toBe('importante');
    expect(c.querySelectorAll('p')[0].textContent).toBe('Primera línea segunda línea importante.');
  });

  it('links only to relative single-slash paths and https URLs', () => {
    html('[a](/privacidad) [b](https://example.com/x) [c](http://example.com) [d](mailto:a@b.c)');
    expect(screen.getByRole('link', { name: 'a' })).toHaveAttribute('href', '/privacidad');
    const external = screen.getByRole('link', { name: 'b' });
    expect(external).toHaveAttribute('href', 'https://example.com/x');
    expect(external).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(screen.queryByRole('link', { name: 'c' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'd' })).not.toBeInTheDocument();
    expect(screen.getByText(/c/, { selector: 'p' }).textContent).toContain('c');
  });

  it.each([
    '[x](javascript:alert(1))', '[x](JaVaScRiPt:alert(1))', '[x](//evil.example/path)', '[x](/\\evil.example)',
    '[x](data:text/html,hi)', '[x](vbscript:x)', '[x]( javascript:alert(1))',
    '[x](/\t/evil.example)', '[x](/\u0000/evil.example)',
  ])('drops the unsafe link %s but keeps its text', (source) => {
    const c = html(source);
    expect(c.querySelector('a')).toBeNull();
    expect(c.textContent).toContain('x');
    expect(c.innerHTML).not.toMatch(/href/i);
  });

  it('never creates elements from raw HTML', () => {
    const c = html('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n- <b>bold</b>');
    expect(c.querySelector('script, img, b')).toBeNull();
    expect(c.textContent).toContain('<script>alert(1)</script>');
  });
});
