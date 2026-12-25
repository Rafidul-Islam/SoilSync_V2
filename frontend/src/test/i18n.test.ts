/**
 * Tests for src/i18n.ts — language persistence helpers.
 * localStorage is cleared between tests by setup.ts.
 */

import { describe, expect, it } from 'vitest';
import { LANG_KEY, loadLang, saveLang } from '../i18n';

describe('saveLang / loadLang', () => {
  it('saves and loads "bn"', () => {
    saveLang('bn');
    expect(loadLang()).toBe('bn');
  });

  it('saves and loads "en"', () => {
    saveLang('en');
    expect(loadLang()).toBe('en');
  });

  it('returns null when nothing is stored', () => {
    expect(loadLang()).toBeNull();
  });

  it('overwrites previous value', () => {
    saveLang('bn');
    saveLang('en');
    expect(loadLang()).toBe('en');
  });

  it('uses the correct localStorage key', () => {
    saveLang('bn');
    expect(localStorage.getItem(LANG_KEY)).toBe('bn');
  });
});
