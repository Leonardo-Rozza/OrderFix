import { afterEach, describe, expect, it, vi } from 'vitest';
import { noteTokenReceipt, resetServerClock, serverNow } from './serverClock';

const tokenIssuedAt = (iatSeconds: number | undefined) =>
  `h.${btoa(JSON.stringify({ iat: iatSeconds }))}.s`;

afterEach(() => { resetServerClock(); vi.useRealTimers(); });

describe('serverClock', () => {
  it('follows the device clock until a token is received', () => {
    vi.useFakeTimers(); vi.setSystemTime(1_000_000);
    expect(serverNow()).toBe(1_000_000);
  });

  it('estimates the offset from the iat of a freshly received token', () => {
    vi.useFakeTimers(); vi.setSystemTime(10_000_000 + 600_000); // device 10 min ahead
    noteTokenReceipt(tokenIssuedAt(10_000));
    expect(serverNow()).toBe(10_000_000);
    vi.advanceTimersByTime(5_000);
    expect(serverNow()).toBe(10_005_000);
  });

  it('is recomputed on each new token and ignores tokens without iat', () => {
    vi.useFakeTimers(); vi.setSystemTime(5_000_000);
    noteTokenReceipt(tokenIssuedAt(4_000));
    expect(serverNow()).toBe(4_000_000);
    noteTokenReceipt(tokenIssuedAt(undefined));
    noteTokenReceipt('opaco');
    expect(serverNow()).toBe(4_000_000);
    noteTokenReceipt(tokenIssuedAt(5_000));
    expect(serverNow()).toBe(5_000_000);
  });
});
