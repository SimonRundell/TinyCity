/**
 * HUD.jsx — the top status bar: cash, population, jobs, happiness, date
 * and time, speed controls, pause and settings. No emoji icons: labels
 * are short text so the bar stays legible at any zoom level.
 */

/**
 * @param {Object} props
 * @param {object} props.snap game snapshot
 * @param {(speed:number)=>void} props.onSpeed
 * @param {()=>void} props.onOpenSettings
 * @param {()=>void} props.onOpenHelp
 */
export default function HUD({ snap, onSpeed, onOpenSettings, onOpenHelp }) {
  return (
    <div className="hud-top">
      <div className="hud-top__group">
        <span><img src="/favicon.png" className="HUD-icon" alt="Game Icon" /></span>
        <span className="hud-stat hud-stat--cash" title="Cash on hand">
          <span className="hud-stat__label">Cash</span>£{snap.cash.toLocaleString()}
        </span>
        <span className="hud-stat" title="Population">
          <span className="hud-stat__label">Pop</span>{snap.population}
        </span>
        <span className="hud-stat" title="Tenants with a job">
          <span className="hud-stat__label">Jobs</span>{snap.jobs}
        </span>
        <span className="hud-stat" title="Average happiness">
          <span className="hud-stat__label">Happy</span>{snap.avgHappiness}%
        </span>
      </div>
      <div className="hud-top__group">
        <span className="hud-stat" title="Week number matches the Accounts screen's weekly history">
          {snap.playerName ? `${snap.playerName} · ` : ''}
          {snap.tierName} · Week {snap.weekNumber} · Day {snap.day} · {snap.weekDayName}
        </span>
      </div>
      <div className="hud-top__group">
        <div className="speed-controls" role="group" aria-label="Simulation speed">
          <button type="button" className="btn btn--icon" aria-pressed={snap.paused} onClick={() => onSpeed(0)} title="Pause (Space)">
            Pause
          </button>
          {[1, 2, 4].map((s) => (
            <button
              key={s}
              type="button"
              className="btn btn--icon"
              aria-pressed={!snap.paused && snap.speed === s}
              onClick={() => onSpeed(s)}
              title={`${s}x speed`}
            >
              {s}x
            </button>
          ))}
        </div>
        <button type="button" className="btn btn--icon" onClick={onOpenHelp} title="Help (?)">
          Help
        </button>
        <button type="button" className="btn btn--icon" onClick={onOpenSettings} title="Settings">
          Settings
        </button>
      </div>
    </div>
  );
}
