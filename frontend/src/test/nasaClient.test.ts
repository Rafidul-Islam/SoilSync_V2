/**
 * Tests for src/services/nasaClient.ts
 */

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { ADAPTER_STATUS, fetchNasaPowerClimatology, earthdataAppeearsPlaceholder } from '../services/nasaClient';

describe('ADAPTER_STATUS', () => {
  it('has 3 adapters', () => {
    expect(ADAPTER_STATUS).toHaveLength(3);
  });

  it('all adapters have live: false in demo mode', () => {
    ADAPTER_STATUS.forEach((a) => {
      expect(a.live).toBe(false);
    });
  });

  it('all adapters have an id, label and note', () => {
    ADAPTER_STATUS.forEach((a) => {
      expect(typeof a.id).toBe('string');
      expect(typeof a.label).toBe('string');
      expect(typeof a.note).toBe('string');
    });
  });
});

describe('fetchNasaPowerClimatology', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('returns null when VITE_NASA_POWER is not set', async () => {
    vi.stubEnv('VITE_NASA_POWER', '');
    const result = await fetchNasaPowerClimatology({ lat: 24.6, lng: 88.58, start: '2001', end: '2020' });
    expect(result).toBeNull();
  });

  it('returns null when VITE_NASA_POWER is not "1"', async () => {
    vi.stubEnv('VITE_NASA_POWER', '0');
    const result = await fetchNasaPowerClimatology({ lat: 24.6, lng: 88.58, start: '2001', end: '2020' });
    expect(result).toBeNull();
  });
});

describe('earthdataAppeearsPlaceholder', () => {
  it('always throws', () => {
    expect(() => earthdataAppeearsPlaceholder()).toThrow();
  });

  it('throws with a helpful message', () => {
    expect(() => earthdataAppeearsPlaceholder()).toThrowError(/Earthdata/i);
  });
});
