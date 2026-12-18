import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useNoIndex } from './useNoIndex';

describe('useNoIndex', () => {
  it('asks crawlers to skip the page and browsers not to leak the URL, only while mounted', () => {
    const { unmount } = renderHook(() => useNoIndex());
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    expect(document.querySelector('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
    unmount();
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
    expect(document.querySelector('meta[name="referrer"]')).toBeNull();
  });
});
