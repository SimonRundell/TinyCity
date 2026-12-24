/**
 * OccupantOverlay.jsx — "Who lives where": a badge over every occupied home
 * naming each tenant and their id. Read-only: click-through to the map
 * underneath, same as the vacancy overlays it shares a layer class with.
 */

/**
 * @param {Object} props
 * @param {Array<{id:string, x:number, y:number, tenants:{id:string,name:string}[]}>} props.labels
 */
export default function OccupantOverlay({ labels }) {
  return (
    <div className="vacancy-layer" aria-hidden="true">
      {labels.map((l) => (
        <span key={l.id} className="occupant-label" style={{ left: `${l.x}px`, top: `${l.y}px` }}>
          {l.tenants.map((t) => `${t.name} #${t.id.replace(/^t/, '')}`).join(', ')}
        </span>
      ))}
    </div>
  );
}
