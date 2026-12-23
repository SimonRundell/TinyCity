/**
 * SettingsDialog.jsx — account status, graphics quality, volume sliders,
 * colour-blind overlays, reduced motion, events toggle, save now, and new
 * game. Fully online game: the cloud save is the only save there is.
 */

/**
 * @param {Object} props
 * @param {object} props.settings
 * @param {{id:string,name:string,file:string}[]} props.musicTracks every track a player can pick in the Music dropdown
 * @param {(patch:object)=>void} props.onChange
 * @param {()=>void} props.onClose
 * @param {()=>void} props.onSave
 * @param {()=>void} props.onNewGame
 * @param {{displayName:string}|null} props.account logged-in account, or null if something went wrong and the session needs re-authenticating
 * @param {()=>void} props.onOpenLogin
 * @param {()=>void} props.onLogout
 */
export default function SettingsDialog({ settings, musicTracks, onChange, onClose, onSave, onNewGame, account, onOpenLogin, onLogout }) {
  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="dialog">
        <h2 className="dialog__title">Settings</h2>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Account</h3>
          <div className="start-menu__account">
            {account ? (
              <>
                <span>
                  Logged in as <strong>{account.displayName}</strong> — autosaves sync to your account.
                </span>
                <button type="button" className="btn btn--outline" onClick={onLogout}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <span>Not signed in — your session may have expired.</span>
                <button type="button" className="btn btn--outline" onClick={onOpenLogin}>
                  Log in
                </button>
              </>
            )}
          </div>
        </section>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Graphics and sound</h3>
          <div className="settings-row">
            <label htmlFor="quality-select">Graphics quality</label>
            <select id="quality-select" value={settings.quality} onChange={(e) => onChange({ quality: e.target.value })}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div className="settings-row">
            <label htmlFor="master-vol">Master volume</label>
            <input
              id="master-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.masterVolume}
              onChange={(e) => onChange({ masterVolume: Number(e.target.value) })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="fx-vol">Effects volume</label>
            <input
              id="fx-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.effectsVolume}
              onChange={(e) => onChange({ effectsVolume: Number(e.target.value) })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="amb-vol">Ambience volume</label>
            <input
              id="amb-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.ambienceVolume}
              onChange={(e) => onChange({ ambienceVolume: Number(e.target.value) })}
            />
          </div>
          <div className="settings-row">
            <label htmlFor="music-track">Music</label>
            <select
              id="music-track"
              value={settings.musicTrack ?? 'none'}
              onChange={(e) => onChange({ musicTrack: e.target.value === 'none' ? null : e.target.value })}
            >
              <option value="none">None</option>
              {musicTracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="settings-row">
            <label htmlFor="music-vol">Music volume</label>
            <input
              id="music-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.musicVolume}
              onChange={(e) => onChange({ musicVolume: Number(e.target.value) })}
            />
          </div>

          <div className="settings-row settings-row--checkbox">
            <input
              id="reduced-motion"
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => onChange({ reducedMotion: e.target.checked })}
            />
            <label htmlFor="reduced-motion">Reduced motion</label>
          </div>
          <div className="settings-row settings-row--checkbox">
            <input
              id="colour-blind"
              type="checkbox"
              checked={settings.colourBlindOverlays}
              onChange={(e) => onChange({ colourBlindOverlays: e.target.checked })}
            />
            <label htmlFor="colour-blind">Colour-blind-friendly overlays</label>
          </div>
          <div className="settings-row settings-row--checkbox">
            <input
              id="events-enabled"
              type="checkbox"
              checked={settings.eventsEnabled}
              onChange={(e) => onChange({ eventsEnabled: e.target.checked })}
            />
            <label htmlFor="events-enabled">Random events</label>
          </div>
        </section>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Game Controls</h3>
          <div className="settings-actions">
            <button type="button" className="btn btn--outline" onClick={onSave} title="Push a save to your account right now">
              Save now
            </button>
            <button type="button" className="btn btn--danger" onClick={onNewGame}>
              New game
            </button>
          </div>
        </section>

        <button type="button" className="btn btn--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
