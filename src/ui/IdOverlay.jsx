/**
 * IdOverlay.jsx — screen-projected labels showing the unique id of every
 * rateable building (housing or commercial), for the "Building IDs"
 * overlay. Read-only: click-through to the map underneath so it never
 * steals a tile click.
 */

/**
 * @param {Object} props
 * @param {Array<{id:string, x:number, y:number}>} props.labels
 */
export default function IdOverlay({ labels }) {
  return (
    <div className="id-layer" aria-hidden="true">
      {labels.map((l) => (
        <span key={l.id} className="id-label" style={{ left: `${l.x}px`, top: `${l.y}px` }}>
          #{l.id.replace(/^b/, '')}
        </span>
      ))}
    </div>
  );
}
