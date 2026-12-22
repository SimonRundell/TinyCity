/**
 * useGameSnapshot.js — bridges the engine's plain-object game state into
 * React via useSyncExternalStore. Per-frame data never lives in React
 * state; this only reads a throttled snapshot the engine builds on demand.
 */

import { useSyncExternalStore, useCallback } from 'react';

/** @param {import('../engine/Game.js').Game} game */
export function useGameSnapshot(game) {
  const subscribe = useCallback((cb) => game.subscribe(cb), [game]);
  const getSnapshot = useCallback(() => game.getSnapshot(), [game]);
  return useSyncExternalStore(subscribe, getSnapshot);
}
