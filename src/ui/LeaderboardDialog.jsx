/**
 * LeaderboardDialog.jsx — top cloud-saved cities by composite score
 * (population, cash, tier and average happiness blended server-side — see
 * api/lib/Score.php). Updates automatically whenever a logged-in player's
 * city autosaves to the cloud.
 */

import { useEffect, useState } from 'react';

/**
 * @param {Object} props
 * @param {()=>Promise<{entries:object[]}>} props.onLoad
 * @param {()=>void} props.onClose
 */
export default function LeaderboardDialog({ onLoad, onClose }) {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    onLoad()
      .then((result) => {
        if (!cancelled) setEntries(result.entries);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [onLoad]);

  return (
    <div
      className="dialog-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Leaderboard"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog dialog--wide">
        <h2 className="dialog__title">Leaderboard</h2>
        <p className="leaderboard__hint">
          Ranked by a blended score of population, cash, tier reached and average happiness — logging in and
          autosaving to the cloud keeps your entry current.
        </p>

        {error && <p className="auth-form__message auth-form__message--error">{error}</p>}
        {!error && entries === null && <p>Loading…</p>}
        {!error && entries?.length === 0 && <p>No cloud saves yet — log in and save to be the first.</p>}
        {!error && entries && entries.length > 0 && (
          <table className="accounts-trade">
            <thead>
              <tr>
                <th>#</th>
                <th>City</th>
                <th>Mayor</th>
                <th>Score</th>
                <th>Pop</th>
                <th>Cash</th>
                <th>Tier</th>
                <th>Happy</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => (
                <tr key={`${e.cityName}-${e.displayName}-${i}`}>
                  <td>{i + 1}</td>
                  <td>{e.cityName}</td>
                  <td>{e.displayName}</td>
                  <td>{e.score.toLocaleString()}</td>
                  <td>{e.population}</td>
                  <td>£{e.cash.toLocaleString()}</td>
                  <td>{e.tier}</td>
                  <td>{e.avgHappiness}%</td>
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
