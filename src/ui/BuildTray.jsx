/**
 * BuildTray.jsx — the category tray of building cards shown when the
 * Build tool is active. Icon-free cards (name, cost, a short utility note).
 * A building not yet unlocked for the current tier, or one that's aged out
 * of a narrative upgrade chain (see `obsolescent` in data/buildings.js),
 * simply isn't shown — there's nothing to show it as locked for. Each
 * category's cards sit in one horizontally-scrollable row with arrow
 * buttons, since a late-game city can have a couple of dozen Jobs options
 * unlocked at once.
 */

import { useRef } from 'react';
import { buildings, buildingsById, CATEGORY } from '../data/buildings.js';

const CATEGORY_LABEL = {
  [CATEGORY.HOUSING]: 'Housing',
  [CATEGORY.JOBS]: 'Jobs',
  [CATEGORY.SERVICE]: 'Service',
  [CATEGORY.UTILITY]: 'Utility',
  [CATEGORY.DECOR]: 'Decor',
};

const SCROLL_STEP = 260;

/** Short utility note for a building card: what it supplies, or what it needs. */
function utilityNote(b) {
  if (b.supplies) return `Supplies ${b.supply} ${b.supplies}`;
  const needs = [];
  if (b.power > 0) needs.push(`${b.power} power`);
  if (b.water > 0) needs.push(`${b.water} water`);
  return needs.length ? `Uses ${needs.join(', ')}` : '';
}

/** One category's row of building cards, with left/right scroll arrows for when it overflows. */
function CategoryRow({ cat, items, cash, selectedBuildingId, onSelect }) {
  const scrollerRef = useRef(null);
  const scrollBy = (dx) => scrollerRef.current?.scrollBy({ left: dx, behavior: 'smooth' });

  return (
    <div className="build-tray__category">
      <h3 className="build-tray__category-title">{CATEGORY_LABEL[cat]}</h3>
      <div className="build-tray__row">
        <button type="button" className="btn btn--chip build-tray__scroll-btn" onClick={() => scrollBy(-SCROLL_STEP)} aria-label={`Scroll ${CATEGORY_LABEL[cat]} left`}>
          &lsaquo;
        </button>
        <div className="build-tray__cards" ref={scrollerRef}>
          {items.map((b) => {
            const affordable = cash >= b.cost;
            return (
              <button
                key={b.id}
                type="button"
                className="building-card"
                aria-pressed={selectedBuildingId === b.id}
                onClick={() => onSelect(b.id)}
                title={b.description}
              >
                <span className="building-card__name">{b.name}</span>
                <span className={`building-card__cost ${!affordable ? 'building-card__cost--short' : ''}`}>£{b.cost.toLocaleString()}</span>
                {utilityNote(b) && <span className="building-card__meta">{utilityNote(b)}</span>}
              </button>
            );
          })}
        </div>
        <button type="button" className="btn btn--chip build-tray__scroll-btn" onClick={() => scrollBy(SCROLL_STEP)} aria-label={`Scroll ${CATEGORY_LABEL[cat]} right`}>
          &rsaquo;
        </button>
      </div>
    </div>
  );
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
  const byCategory = Object.values(CATEGORY)
    .map((cat) => ({
      cat,
      items: buildings.filter((b) => b.category === cat && b.tier <= tier && !(b.obsolescent && tier >= b.tier + 2)),
    }))
    .filter(({ items }) => items.length > 0);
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
            <CategoryRow key={cat} cat={cat} items={items} cash={cash} selectedBuildingId={selectedBuildingId} onSelect={onSelect} />
          ))}
        </div>
      )}
    </div>
  );
}
