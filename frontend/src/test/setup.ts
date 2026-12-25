/**
 * Global test setup — imported by Vitest before every test file.
 * Extends expect with @testing-library/jest-dom matchers so we can write
 *   expect(element).toBeInTheDocument()
 *   expect(button).toBeDisabled()
 * etc.
 */
import '@testing-library/jest-dom';
import { afterAll, beforeAll, beforeEach } from 'vitest';

// Silence React act() warnings in tests that use async state updates
// (they're harmless in this testing context but noisy).
const originalError = console.error.bind(console.error);
beforeAll(() => {
  console.error = (msg: string, ...args: unknown[]) => {
    if (
      typeof msg === 'string' &&
      (msg.includes('act(') || msg.includes('Warning:'))
    ) return;
    originalError(msg, ...args);
  };
});
afterAll(() => {
  console.error = originalError;
});

// Stub window.matchMedia (not implemented in jsdom)
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

// Stub window.print (called by BriefScreen)
Object.defineProperty(window, 'print', { writable: true, value: () => {} });

// Stub navigator.clipboard
Object.defineProperty(navigator, 'clipboard', {
  writable: true,
  value: { writeText: () => Promise.resolve() },
});

// localStorage is available in jsdom by default — but clear it between tests
beforeEach(() => localStorage.clear());
