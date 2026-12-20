import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModuleInfo } from './ModuleInfo';
import { MODULE_INFO, type ModuleKey } from '../config/moduleInfo';

describe('ModuleInfo', () => {
  it.each(Object.keys(MODULE_INFO) as ModuleKey[])('%s: opens a note with its text', async (module) => {
    const user = userEvent.setup();
    render(<ModuleInfo module={module} />);
    await user.click(screen.getByRole('button', { name: '¿Qué incluye?' }));
    expect(screen.getByRole('note', { name: MODULE_INFO[module].title })).toHaveTextContent(MODULE_INFO[module].text);
  });

  it('never says "plata"', () => {
    for (const { text } of Object.values(MODULE_INFO)) expect(text).not.toMatch(/plata/i);
  });
});
