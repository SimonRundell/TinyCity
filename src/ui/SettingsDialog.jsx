/**
 * SettingsDialog.jsx — graphics quality, volume sliders, colour-blind
 * overlays, reduced motion, events toggle, save/load/export/import,
 * and new game.
 */

import { useRef } from 'react';

/**
 * @param {Object} props
 * @param {object} props.settings
 * @param {(patch:object)=>void} props.onChange
 * @param {()=>void} props.onClose
 * @param {()=>void} props.onSave
 * @param {()=>void} props.onExport
 * @param {(file:File)=>void} props.onImport
 * @param {()=>void} props.onNewGame
 */
export default function SettingsDialog({ settings, onChange, onClose, onSave, onExport, onImport, onNewGame }) {
  const fileRef = useRef(null);

  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="dialog">
        <h2 className="dialog__title">Settings</h2>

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

        <div className="settings-actions">
          <button type="button" className="btn btn--outline" onClick={onSave}>
            Save now
          </button>
          <button type="button" className="btn btn--outline" onClick={onExport}>
            Export save (.json)
          </button>
          <button type="button" className="btn btn--outline" onClick={() => fileRef.current?.click()}>
            Import save
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImport(file);
              e.target.value = '';
            }}
          />
          <button type="button" className="btn btn--danger" onClick={onNewGame}>
            New game
          </button>
        </div>

        <button type="button" className="btn btn--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
