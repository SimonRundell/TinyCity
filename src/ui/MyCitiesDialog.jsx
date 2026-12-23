/**
 * MyCitiesDialog.jsx — every save slot ("city") on this account: pick one
 * to play, or delete it. Each account can have any number of cities, and
 * every one of them has its own independent leaderboard entry.
 */

import { useEffect, useState } from 'react';

/**
 * @param {Object} props
 * @param {()=>Promise<{saves:object[]}>} props.onList
 * @param {(id:number)=>void} props.onLoad
 * @param {(id:number)=>Promise<void>} props.onDelete
 * @param {()=>void} props.onClose
 */
export default function MyCitiesDialog({ onList, onLoad, onDelete, onClose }) {
  const [cities, setCities] = useState(null);
  const [error, setError] = useState('');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState(null);

  const refresh = () => {
    onList()
      .then((result) => setCities(result.saves))
      .catch((err) => setError(err.message));
  };

  useEffect(refresh, [onList]);

  return (
    <div
      className="dialog-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="My Cities"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog dialog--wide">
        <h2 className="dialog__title">My Cities</h2>

        {error && <p className="auth-form__message auth-form__message--error">{error}</p>}
        {!error && cities === null && <p>Loading…</p>}
        {!error && cities?.length === 0 && <p>No saved cities yet — start a New Game from the menu.</p>}
        {!error && cities && cities.length > 0 && (
          <table className="accounts-trade">
            <thead>
              <tr>
                <th>City</th>
                <th>Score</th>
                <th>Pop</th>
                <th>Tier</th>
                <th>Last played</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cities.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>{c.score != null ? c.score.toLocaleString() : '—'}</td>
                  <td>{c.population ?? '—'}</td>
                  <td>{c.tier ?? '—'}</td>
                  <td>{new Date(c.updatedAt).toLocaleString()}</td>
                  <td>
                    {confirmingDeleteId === c.id ? (
                      <span className="my-cities__confirm">
                        <button type="button" className="btn btn--outline" onClick={() => setConfirmingDeleteId(null)}>
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn--danger"
                          onClick={() => {
                            setConfirmingDeleteId(null);
                            onDelete(c.id).then(refresh);
                          }}
                        >
                          Yes, delete it
                        </button>
                      </span>
                    ) : (
                      <span className="my-cities__actions">
                        <button type="button" className="btn btn--primary" onClick={() => onLoad(c.id)}>
                          Play
                        </button>
                        <button type="button" className="btn btn--outline" onClick={() => setConfirmingDeleteId(c.id)}>
                          Delete
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <button type="button" className="btn btn--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
