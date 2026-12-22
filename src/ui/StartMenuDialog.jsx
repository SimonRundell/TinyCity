/**
 * StartMenuDialog.jsx — the title/start screen, shown after the splash and
 * again any time the player escapes out of gameplay. Asks for a name and
 * offers to start fresh or load the autosave.
 */

import { useState } from 'react';

/**
 * @param {Object} props
 * @param {string} props.initialName
 * @param {boolean} props.hasSave
 * @param {boolean} props.resuming true if there's an in-progress session to return to (reached via Escape, not first launch)
 * @param {(name:string)=>void} props.onNewGame
 * @param {()=>void} props.onLoadGame
 */
export default function StartMenuDialog({ initialName, hasSave, resuming, onNewGame, onLoadGame }) {
  const [name, setName] = useState(initialName);

  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Tiny City start menu">
      <div className="dialog start-menu__panel">
        <img src="/favicon.png" alt="" className="start-menu__icon" />
        <h2 className="dialog__title start-menu__title">Tiny City</h2>
        {resuming && <p className="start-menu__hint">Your city is paused. Carry on, or start something new.</p>}

        <div className="settings-row">
          <label htmlFor="player-name">Your name</label>
          <input
            id="player-name"
            type="text"
            value={name}
            maxLength={24}
            placeholder="Mayor"
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="start-menu__actions">
          <button type="button" className="btn btn--primary" onClick={() => onNewGame(name.trim() || 'Mayor')}>
            New Game
          </button>
          <button
            type="button"
            className="btn btn--outline"
            disabled={!hasSave}
            onClick={onLoadGame}
            title={hasSave ? 'Load your saved city' : 'No save found yet'}
          >
            Load Game
          </button>
        </div>
      </div>
    </div>
  );
}
