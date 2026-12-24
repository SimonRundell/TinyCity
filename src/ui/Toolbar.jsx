/**
 * Toolbar.jsx — bottom tool switcher: Road, Build, Bulldoze, Inspect,
 * Overlays, plus the Avenue toggle once unlocked.
 */

import { TOOLS } from '../engine/input/Tools.js';

const TOOL_LABELS = [
  { id: TOOLS.ROAD, label: 'Road', key: '1' },
  { id: TOOLS.BUILD, label: 'Build', key: '2' },
  { id: TOOLS.BULLDOZE, label: 'Bulldoze', key: '3' },
  { id: TOOLS.INSPECT, label: 'Inspect', key: '4' },
];

const OVERLAYS = ['none', 'traffic', 'happiness', 'power', 'water', 'noise', 'ids', 'homeVacancies', 'jobVacancies', 'occupants'];
const OVERLAY_LABELS = {
  none: 'None',
  ids: 'Building IDs',
  homeVacancies: 'Tenant Vacancies',
  jobVacancies: 'Job Vacancies',
  occupants: 'Who Lives Where',
};

/**
 * @param {Object} props
 * @param {string} props.activeTool
 * @param {(tool:string)=>void} props.onSelectTool
 * @param {boolean} props.buildTrayOpen
 * @param {string} props.overlay
 * @param {(overlay:string)=>void} props.onSelectOverlay
 * @param {number} props.tier
 * @param {string} props.roadKind
 * @param {(kind:string)=>void} props.onSelectRoadKind
 * @param {boolean} props.canUndo
 * @param {()=>void} props.onUndo
 * @param {number} props.dueCount number of buildings with a coin bubble
 * @param {number} props.dueTotal total rent shown on all coin bubbles, in pounds — ticks
 * down live as unpaid rent decays (see Economy.js decayUnpaidRentContinuous)
 * @param {boolean} props.dueLate true if any uncollected tenant is at least a day late
 * @param {boolean} props.dueArrears true if any uncollected tenant is in arrears (3+ days late)
 * @param {()=>void} props.onCollectAll
 * @param {()=>void} props.onOpenRentManager
 * @param {()=>void} props.onOpenAccounts
 * @param {()=>void} props.onOpenLeaderboard
 */
export default function Toolbar({
  activeTool,
  onSelectTool,
  overlay,
  onSelectOverlay,
  tier,
  roadKind,
  onSelectRoadKind,
  canUndo,
  onUndo,
  dueCount,
  dueTotal,
  dueLate,
  dueArrears,
  onCollectAll,
  onOpenRentManager,
  onOpenAccounts,
  onOpenLeaderboard,
}) {
  return (
    <div className="toolbar-bottom">
      <div className="toolbar-bottom__tools" role="group" aria-label="Tools">
        {TOOL_LABELS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="btn btn--tool"
            aria-pressed={activeTool === t.id}
            onClick={() => onSelectTool(t.id)}
            title={`${t.label} (${t.key})`}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          className="btn btn--tool"
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo the last road or building placement (Ctrl+Z)"
        >
          Undo
        </button>
        <button
          type="button"
          className={`btn btn--tool btn--collect${dueArrears ? ' btn--collect-arrears' : dueLate ? ' btn--collect-late' : ''}`}
          disabled={dueCount === 0}
          onClick={onCollectAll}
          title={
            dueArrears
              ? 'Some of this is from tenants in arrears and losing value fast — collect it before it is gone.'
              : dueLate
                ? 'Some of this is already late and losing value — do not let it sit.'
                : 'Collect every coin at once (C). Keeps a 5% handling fee and gives no combo bonus, so clicking coins one by one pays better.'
          }
        >
          {dueCount > 0 ? `Collect all (£${dueTotal})` : 'Collect all'}
        </button>
        <button type="button" className="btn btn--tool" onClick={onOpenRentManager} title="View every dwelling and set rents individually or in bulk">
          Rents
        </button>
        <button type="button" className="btn btn--tool" onClick={onOpenAccounts} title="Performance, income vs outgoings, capacity vs demand and trade routes">
          Accounts
        </button>
        <button type="button" className="btn btn--tool" onClick={onOpenLeaderboard} title="Top cloud-saved cities by score">
          Leaderboard
        </button>
      </div>

      {activeTool === TOOLS.ROAD && (
        <div className="toolbar-bottom__sub" role="group" aria-label="Road kind">
          <button type="button" className="btn btn--chip" aria-pressed={roadKind === 'street'} onClick={() => onSelectRoadKind('street')}>
            Street
          </button>
          {tier >= 3 && (
            <button type="button" className="btn btn--chip" aria-pressed={roadKind === 'avenue'} onClick={() => onSelectRoadKind('avenue')}>
              Avenue
            </button>
          )}
        </div>
      )}

      <div className="toolbar-bottom__overlays" role="group" aria-label="Overlays">
        <label className="overlay-select-label" htmlFor="overlay-select">
          Overlay
        </label>
        <select id="overlay-select" value={overlay} onChange={(e) => onSelectOverlay(e.target.value)}>
          {OVERLAYS.map((o) => (
            <option key={o} value={o}>
              {OVERLAY_LABELS[o] || o[0].toUpperCase() + o.slice(1)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
