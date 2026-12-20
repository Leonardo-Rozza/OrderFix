import { describe, expect, it } from 'vitest';
import { authButton, authField, authGoogleButton, authHeading, authTitle } from './authClasses';

describe('auth class contract', () => {
  it('compacts fields, buttons and titles through the short-viewport variant only', () => {
    for (const classes of [authField, authButton, authGoogleButton, authTitle, authHeading]) {
      expect(classes).toMatch(/\bshort:/);
    }
    expect(authField).toContain('h-[50px]');
    expect(authField).toContain('short:h-10');
    expect(authButton).toContain('short:h-11');
    expect(authGoogleButton).toContain('short:h-11');
  });
});
