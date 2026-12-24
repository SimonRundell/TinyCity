/**
 * VacancyOverlay.jsx — screen-projected badges over every building with a
 * free slot, for the "Tenant Vacancies" and "Job Vacancies" overlays.
 * Read-only: click-through to the map underneath so it never steals a
 * tile click. Shared between both overlays; `kind` picks the colour and
 * wording so vacancy count is never the only signal distinguishing them.
 */

/**
 * @param {Object} props
 * @param {Array<{id:string, x:number, y:number, vacant:number, capacity:number}>} props.labels
 * @param {'home'|'job'} props.kind
 */
export default function VacancyOverlay({ labels, kind }) {
  const word = kind === 'home' ? 'free' : 'open';
  return (
    <div className="vacancy-layer" aria-hidden="true">
      {labels.map((l) => (
        <span key={l.id} className={`vacancy-label vacancy-label--${kind}`} style={{ left: `${l.x}px`, top: `${l.y}px` }}>
          {l.vacant} {word}
        </span>
      ))}
    </div>
  );
}
