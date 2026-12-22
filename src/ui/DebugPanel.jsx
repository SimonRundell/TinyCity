/**
 * DebugPanel.jsx — hidden behind `.config.json`'s `debug: true`. Shows
 * basic perf numbers and quick balance-testing buttons.
 */

/**
 * @param {Object} props
 * @param {{fps:number, vehicleCount:number}} props.stats
 * @param {()=>void} props.onAddCash
 * @param {()=>void} props.onSkipDay
 * @param {()=>void} props.onSpawnTenants
 */
export default function DebugPanel({ stats, onAddCash, onSkipDay, onSpawnTenants }) {
  return (
    <div className="debug-panel">
      <div>FPS: {stats.fps}</div>
      <div>Vehicles: {stats.vehicleCount}</div>
      <div className="debug-panel__actions">
        <button type="button" className="btn btn--chip" onClick={onAddCash}>
          +10000 cash
        </button>
        <button type="button" className="btn btn--chip" onClick={onSkipDay}>
          Skip a day
        </button>
        <button type="button" className="btn btn--chip" onClick={onSpawnTenants}>
          +20 tenants
        </button>
      </div>
    </div>
  );
}
