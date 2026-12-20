import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SearchField } from './SearchField';

const Harness = () => {
  const [value, setValue] = useState('');
  return <SearchField label="Buscar clientes" placeholder="Buscar por nombre…" value={value} onChange={setValue} className="extra" />;
};

describe('SearchField', () => {
  it('is a named search box that reports the text as the user writes', async () => {
    render(<Harness />);
    const search = screen.getByRole('searchbox', { name: 'Buscar clientes' });
    expect(search).toHaveAttribute('placeholder', 'Buscar por nombre…');
    await userEvent.type(search, 'Ana');
    expect(search).toHaveValue('Ana');
  });

  it('keeps the 44px height at every width and takes the caller classes on the outside', () => {
    render(<Harness />);
    const search = screen.getByRole('searchbox');
    expect(search).toHaveClass('min-h-11', 'rounded-md', 'text-base');
    expect(search.className).not.toMatch(/:min-h-0/);
    expect(search.parentElement).toHaveClass('extra');
  });
});
