import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TagRail } from './TagRail';

describe('TagRail', () => {
  it('hangs the tags in one group per stage, spread along the rail', () => {
    const { container } = render(<TagRail />);
    const groups = container.querySelectorAll('.rail > .rail-group');
    expect(groups).toHaveLength(5);
    expect(container.querySelectorAll('[data-drop-tag]')).toHaveLength(14);
  });

  it('drops some tags on phones but keeps every stage colour', () => {
    const { container } = render(<TagRail />);
    for (const group of container.querySelectorAll('.rail-group')) {
      expect(group.querySelectorAll('.rail-tag:not([data-wide])').length).toBeGreaterThanOrEqual(1);
    }
    expect(container.querySelectorAll('.rail-tag:not([data-wide])')).toHaveLength(8);
  });
});
