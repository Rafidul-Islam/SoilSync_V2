/**
 * Tests for src/navigation.ts
 */

import { describe, expect, it } from 'vitest';
import { NAV_TABS, EXPERT_TABS, navOwner } from '../navigation';

describe('NAV_TABS', () => {
  it('has four farmer tabs plus the expert hub, in order', () => {
    expect(NAV_TABS.map((t) => t.id)).toEqual(['today', 'advisor', 'plan', 'farm', 'expert']);
  });

  it('keeps every NASA-era screen reachable from the expert hub', () => {
    const ids = EXPERT_TABS.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(['field', 'explore', 'rotations', 'brief', 'guide']));
    EXPERT_TABS.forEach((t) => expect(t.description?.bn.length).toBeGreaterThan(0));
  });

  it('highlights the expert hub for every expert screen', () => {
    expect(navOwner('rotations')).toBe('expert');
    expect(navOwner('field')).toBe('expert');
    expect(navOwner('today')).toBe('today');
    expect(navOwner('plan')).toBe('plan');
  });

  it('every tab has a bilingual label and short label', () => {
    NAV_TABS.forEach((tab) => {
      expect(typeof tab.label.en).toBe('string');
      expect(typeof tab.label.bn).toBe('string');
      expect(typeof tab.short.en).toBe('string');
      expect(typeof tab.short.bn).toBe('string');
      expect(tab.label.en.length).toBeGreaterThan(0);
      expect(tab.label.bn.length).toBeGreaterThan(0);
    });
  });

  it('every tab has a non-empty icon string', () => {
    NAV_TABS.forEach((tab) => {
      expect(typeof tab.icon).toBe('string');
      expect(tab.icon.length).toBeGreaterThan(0);
    });
  });

  it('tab ids are unique', () => {
    const ids = NAV_TABS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
