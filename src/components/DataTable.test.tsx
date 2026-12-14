import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DataTable } from './DataTable';

type Row = { id: number; name: string };
const columns = [{ header: 'Nombre', accessor: 'name' as const }];

const allClasses = (el: Element) =>
  [el, ...Array.from(el.querySelectorAll('*'))].map((n) => n.getAttribute('class') ?? '').join(' ');

describe('DataTable', () => {
  it('uses theme tokens, not gray/indigo/red palette classes or dark: variants', () => {
    const { container } = render(
      <DataTable<Row> data={[{ id: 1, name: 'A' }]} columns={columns} onEdit={() => {}} onDelete={() => {}} />,
    );
    expect(allClasses(container)).not.toMatch(/\b(?:dark:\S+|\S*-(?:gray|indigo|red)-\d+\S*|bg-white)\b/);
  });

  it('uses tokens in loading and empty states too', () => {
    const loading = render(<DataTable<Row> data={[]} columns={columns} isLoading />);
    expect(allClasses(loading.container)).not.toMatch(/gray-|indigo-|dark:/);
    const empty = render(<DataTable<Row> data={[]} columns={columns} />);
    expect(allClasses(empty.container)).not.toMatch(/gray-|indigo-|dark:/);
  });
});
