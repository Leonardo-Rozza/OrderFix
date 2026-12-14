import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WrenchMark } from './WrenchMark';

describe('WrenchMark', () => {
  it('is decorative and sized by prop', () => {
    const { container } = render(<WrenchMark size={40} />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('width', '40');
    expect(svg).toHaveAttribute('height', '40');
  });
});
