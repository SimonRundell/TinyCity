/**
 * StartMenuDialog.jsx — the title/start screen, shown after the splash and
 * again any time the player escapes out of gameplay. This is a fully
 * online game: an account is required to play at all, since the cloud save
 * is the only save there is. An account can have any number of cities (see
 * MyCitiesDialog), so New Game asks for a city name too, not just a mayor.
 */

import { useState } from 'react';

/**
 * @param {Object} props
 * @param {string} props.initialName
 * @param {boolean} props.resuming true if there's an in-progress in-memory session to return to (reached via Escape, not first launch)
 * @param {()=>void} props.onContinue resumes the current in-memory session as-is — no network call
 * @param {(mayorName:string, cityName:string)=>void} props.onNewGame
 * @param {()=>void} props.onLoadGame opens the My Cities list to pick a saved city to play
 * @param {{displayName:string}|null} props.account logged-in account, or null if not signed in yet
 * @param {()=>void} props.onOpenLogin
 * @param {()=>void} props.onLogout
 * @param {()=>void} props.onOpenLeaderboard
 */
export default function StartMenuDialog({
  initialName,
  resuming,
  onContinue,
  onNewGame,
  onLoadGame,
  account,
  onOpenLogin,
  onLogout,
  onOpenLeaderboard,
}) {
  const [name, setName] = useState(initialName);
  const [cityName, setCityName] = useState('');

  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Tiny City start menu">
      <div className="dialog start-menu__panel">
        <img src="/favicon.png" alt="" className="start-menu__icon" />

        {account ? (
          <>
            {resuming && <p className="start-menu__hint">Your city is paused. Continue, or start something new.</p>}

            <div className="start-menu__account">
              <span>
                Logged in as <strong>{account.displayName}</strong> — your autosaves sync to your account.
              </span>
              <button type="button" className="btn btn--outline" onClick={onLogout}>
                Log out
              </button>
            </div>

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
            <div className="settings-row">
              <label htmlFor="city-name">New city's name</label>
              <input
                id="city-name"
                type="text"
                value={cityName}
                maxLength={60}
                placeholder="My City"
                onChange={(e) => setCityName(e.target.value)}
              />
            </div>

            <div className="start-menu__actions">
              {resuming && (
                <button type="button" className="btn btn--primary" onClick={onContinue} title="Resume where you left off">
                  Continue
                </button>
              )}
              <button
                type="button"
                className={resuming ? 'btn btn--outline' : 'btn btn--primary'}
                onClick={() => onNewGame(name.trim() || 'Mayor', cityName.trim() || 'My City')}
              >
                New Game
              </button>
              <button type="button" className="btn btn--outline" onClick={onLoadGame} title="Pick one of your saved cities to play">
                Load Game
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="start-menu__hint">Log in or create an account to build your city — it's how your city is saved.</p>
            <button type="button" className="btn btn--primary" onClick={onOpenLogin}>
              Log in / Sign up
            </button>
          </>
        )}

        <button type="button" className="btn btn--outline" onClick={onOpenLeaderboard}>
          Leaderboard
        </button>
      </div>
    </div>
  );
}
