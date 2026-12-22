import { describe, it, expect, beforeEach, vi } from 'vitest';
import { saveGame, loadGame, hasSave, importSaveFromFile } from '../src/engine/save/Save.js';

describe('saveGame / loadGame / hasSave', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('round-trips data through localStorage', () => {
    const data = { version: 1, cash: 1234, day: 7 };
    expect(saveGame('slot1', data)).toBe(true);
    expect(hasSave('slot1')).toBe(true);
    expect(loadGame('slot1')).toEqual(data);
  });

  it('returns null for a slot that was never saved', () => {
    expect(loadGame('missing')).toBeNull();
    expect(hasSave('missing')).toBe(false);
  });

  it('rejects a save whose version does not match the current one', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem('tinycity:save:slot1', JSON.stringify({ version: 999, cash: 1 }));
    expect(loadGame('slot1')).toBeNull();
    warn.mockRestore();
  });

  it('returns null instead of throwing on corrupt JSON', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem('tinycity:save:slot1', '{not valid json');
    expect(loadGame('slot1')).toBeNull();
    warn.mockRestore();
  });

  it('keeps slots independent', () => {
    saveGame('a', { version: 1, cash: 1 });
    saveGame('b', { version: 1, cash: 2 });
    expect(loadGame('a').cash).toBe(1);
    expect(loadGame('b').cash).toBe(2);
  });
});

describe('importSaveFromFile', () => {
  it('resolves parsed data for a valid save file', async () => {
    const data = { version: 1, cash: 500 };
    const file = new File([JSON.stringify(data)], 'save.json', { type: 'application/json' });
    await expect(importSaveFromFile(file)).resolves.toEqual(data);
  });

  it('resolves null for a version mismatch', async () => {
    const file = new File([JSON.stringify({ version: 2, cash: 500 })], 'save.json');
    await expect(importSaveFromFile(file)).resolves.toBeNull();
  });

  it('resolves null for a file that is not valid JSON', async () => {
    const file = new File(['not json at all'], 'save.json');
    await expect(importSaveFromFile(file)).resolves.toBeNull();
  });
});
