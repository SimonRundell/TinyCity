/**
 * Save.js — localStorage persistence plus JSON file export/import. All
 * storage access is wrapped in try/catch so a blocked or full storage
 * never crashes the game.
 */

const PREFIX = 'tinycity:save:';
const SAVE_VERSION = 1;

export function saveGame(slot, data) {
  try {
    localStorage.setItem(PREFIX + slot, JSON.stringify(data));
    return true;
  } catch (err) {
    console.warn('Tiny City: could not save to localStorage', err);
    return false;
  }
}

export function loadGame(slot) {
  try {
    const raw = localStorage.getItem(PREFIX + slot);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data.version !== SAVE_VERSION) {
      console.warn('Tiny City: save version mismatch, ignoring save');
      return null;
    }
    return data;
  } catch (err) {
    console.warn('Tiny City: could not read save from localStorage', err);
    return null;
  }
}

export function hasSave(slot) {
  try {
    return !!localStorage.getItem(PREFIX + slot);
  } catch {
    return false;
  }
}

/** Triggers a browser download of the save as a .json file. */
export function exportSaveToFile(data, filename = 'tiny-city-save.json') {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** @returns {Promise<object|null>} parsed save data from a user-picked file, or null on failure. */
export function importSaveFromFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (data.version !== SAVE_VERSION) {
          resolve(null);
          return;
        }
        resolve(data);
      } catch {
        resolve(null);
      }
    };
    reader.onerror = () => resolve(null);
    reader.readAsText(file);
  });
}
