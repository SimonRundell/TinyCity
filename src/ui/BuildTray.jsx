/**
 * BuildTray.jsx — the category tray of building cards shown when the
 * Build tool is active. Shows icon-free cards with name, cost and a lock
 * badge when a building is not yet unlocked for the current tier.
 */

import { buildings, buildingsById, CATEGORY } from '../data/buildings.js';
import { tiers } from '../data/tiers.js';

const CATEGORY_LABEL = {
  [CATEGORY.HOUSING]: 'Housing',
  [CATEGORY.JOBS]: 'Jobs',
  [CATEGORY.SERVICE]: 'Service',
  [CATEGORY.UTILITY]: 'Utility',
  [CATEGORY.DECOR]: 'Decor',
};

/** Short utility note for a building card: what it supplies, or what it needs. */
function utilityNote(b) {
  if (b.supplies) return `Supplies ${b.supply} ${b.supplies}`;
  const needs = [];
  if (b.power > 0) needs.push(`${b.power} power`);
  if (b.water > 0) needs.push(`${b.water} water`);
  return needs.length ? `Uses ${needs.join(', ')}` : '';
}

function tierNameFor(tierId) {
  return tiers.find((t) => t.id === tierId)?.name || `Tier ${tierId}`;
}

/**
 * The tray collapses to a single header bar once a building is picked (see
 * App.jsx), so the map underneath is fully clickable and draggable for
 * placement. The header bar itself stays, with a toggle to reopen the
 * full catalogue.
 *
 * @param {Object} props
 * @param {number} props.tier current city tier
 * @param {string|null} props.selectedBuildingId
 * @param {(id:string)=>void} props.onSelect
 * @param {number} props.cash
 * @param {boolean} props.collapsed
 * @param {()=>void} props.onToggleCollapsed
 */
export default function BuildTray({ tier, selectedBuildingId, onSelect, cash, collapsed, onToggleCollapsed }) {
  const byCategory = Object.values(CATEGORY).map((cat) => ({
    cat,
    items: buildings.filter((b) => b.category === cat),
  }));
  const selectedDef = selectedBuildingId ? buildingsById[selectedBuildingId] : null;

  return (
    <div className={`build-tray ${collapsed ? 'build-tray--collapsed' : ''}`} role="region" aria-label="Building catalogue">
      <div className="build-tray__header">
        <span className="build-tray__selection">
          {selectedDef ? (
            <>
              Placing: <strong>{selectedDef.name}</strong> — click the map to place it
            </>
          ) : (
            'Choose a building below, then click the map to place it'
          )}
        </span>
        <button type="button" className="btn btn--chip" onClick={onToggleCollapsed}>
          {collapsed ? 'Change building' : 'Hide catalogue (map stays clickable)'}
        </button>
      </div>

      {!collapsed && (
        <div className="build-tray__body">
          {byCategory.map(({ cat, items }) => (
            <div className="build-tray__category" key={cat}>
              <h3 className="build-tray__category-title">{CATEGORY_LABEL[cat]}</h3>
              <div className="build-tray__cards">
                {items.map((b) => {
                  const locked = b.tier > tier;
                  const affordable = cash >= b.cost;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className="building-card"
                      disabled={locked}
                      aria-pressed={selectedBuildingId === b.id}
                      aria-disabled={locked}
                      onClick={() => !locked && onSelect(b.id)}
                      title={locked ? `Unlocks at ${tierNameFor(b.tier)}` : b.description}
                    >
                      <span className="building-card__name">{b.name}</span>
                      <span className={`building-card__cost ${!affordable && !locked ? 'building-card__cost--short' : ''}`}>
                        £{b.cost.toLocaleString()}
                      </span>
                      {utilityNote(b) && <span className="building-card__meta">{utilityNote(b)}</span>}
                      {locked && <span className="building-card__lock">Locked: {tierNameFor(b.tier)}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
