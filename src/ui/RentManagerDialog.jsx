/**
 * RentManagerDialog.jsx — lists every building with an adjustable rate in
 * the city (housing paying tenant rent, and jobs/service/utility buildings
 * paying a commercial rate) with its unique id and occupancy, and lets the
 * player adjust that rate one building at a time, for a checkbox
 * selection, or for every listed building at once.
 */

import { useMemo, useState } from 'react';
import { buildingsById } from '../data/buildings.js';
import { RENT_LEVEL_MIN, RENT_LEVEL_MAX } from '../engine/Sim/Economy.js';

/**
 * @param {Object} props
 * @param {object[]} props.buildings building instances with rentLevel != null (housing or commercial)
 * @param {(buildingId:string, rentLevel:number)=>void} props.onSetRent
 * @param {(buildingIds:string[], percentChange:number)=>void} props.onAdjustRentMany
 * @param {()=>void} props.onClose
 */
export default function RentManagerDialog({ buildings, onSetRent, onAdjustRentMany, onClose }) {
  const [selected, setSelected] = useState(() => new Set());
  const [bulkChange, setBulkChange] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all' | 'housing' | 'commercial'
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' or a specific buildingId

  /** Distinct building types present in the city for the given category, for the Type dropdown. */
  const typesIn = (wantHousing) => {
    const seen = new Map();
    for (const b of buildings) {
      const def = buildingsById[b.buildingId];
      if ((def.category === 'housing') === wantHousing && !seen.has(def.id)) seen.set(def.id, def.name);
    }
    return Array.from(seen.entries());
  };
  const housingTypes = useMemo(() => typesIn(true), [buildings]);
  const commercialTypes = useMemo(() => typesIn(false), [buildings]);

  const filtered = useMemo(
    () =>
      buildings.filter((b) => {
        const isHousing = buildingsById[b.buildingId].category === 'housing';
        if (categoryFilter === 'housing' && !isHousing) return false;
        if (categoryFilter === 'commercial' && isHousing) return false;
        if (typeFilter !== 'all' && b.buildingId !== typeFilter) return false;
        return true;
      }),
    [buildings, categoryFilter, typeFilter],
  );
  const sorted = useMemo(
    () => [...filtered].sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1))),
    [filtered],
  );
  const selectedIds = sorted.map((b) => b.id).filter((id) => selected.has(id));
  const allSelected = sorted.length > 0 && selectedIds.length === sorted.length;

  const toggleOne = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(sorted.map((b) => b.id)));
  };

  return (
    <div
      className="dialog-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Rent and Rates Manager"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog dialog--wide">
        <h2 className="dialog__title">Rent &amp; Rates Manager</h2>

        {buildings.length === 0 ? (
          <p>
            Nothing to manage yet. Housing pays tenant rent; shops, offices and utilities pay a commercial rate —
            place one of either to set its rate here.
          </p>
        ) : (
          <>
            <div className="rent-manager__filters" role="group" aria-label="Filter buildings">
              <label htmlFor="rent-filter-category">Show</label>
              <select
                id="rent-filter-category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setTypeFilter('all');
                }}
              >
                <option value="all">All buildings</option>
                <option value="housing">Dwellings</option>
                <option value="commercial">Commercial</option>
              </select>

              {categoryFilter !== 'all' && (
                <>
                  <label htmlFor="rent-filter-type">Type</label>
                  <select id="rent-filter-type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                    <option value="all">{categoryFilter === 'housing' ? 'All dwellings' : 'All commercial'}</option>
                    {(categoryFilter === 'housing' ? housingTypes : commercialTypes).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>

            {sorted.length === 0 ? (
              <p>No buildings match this filter.</p>
            ) : (
              <>
                <div className="rent-manager__bulk">
                  <p className="rent-manager__bulk-hint">
                    Raises or lowers each building's own rate by this percentage — a building already below standard
                    and one already well above it both move by the same proportion, they don't get set to one flat
                    rate.
                  </p>
                  <div className="rent-manager__bulk-slider rent-slider">
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={() => setBulkChange((c) => Math.max(-0.5, Math.round((c - 0.05) * 100) / 100))}
                      disabled={bulkChange <= -0.5}
                      aria-label="Lower bulk rate change"
                    >
                      −
                    </button>
                    <input
                      type="range"
                      min="-0.5"
                      max="0.5"
                      step="0.01"
                      value={bulkChange}
                      onChange={(e) => setBulkChange(Number(e.target.value))}
                      aria-label="Bulk rate change, from -50 percent to +50 percent of each building's own current rate"
                    />
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={() => setBulkChange((c) => Math.min(0.5, Math.round((c + 0.05) * 100) / 100))}
                      disabled={bulkChange >= 0.5}
                      aria-label="Raise bulk rate change"
                    >
                      +
                    </button>
                    <span className="rent-manager__bulk-value">
                      {bulkChange > 0 ? '+' : ''}
                      {Math.round(bulkChange * 100)}%
                    </span>
                  </div>
                  <div className="rent-manager__bulk-actions">
                    <button
                      type="button"
                      className="btn btn--outline"
                      disabled={selectedIds.length === 0 || bulkChange === 0}
                      onClick={() => onAdjustRentMany(selectedIds, bulkChange)}
                    >
                      Apply to selected ({selectedIds.length})
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline"
                      disabled={bulkChange === 0}
                      onClick={() => onAdjustRentMany(sorted.map((b) => b.id), bulkChange)}
                    >
                      Apply to all shown ({sorted.length})
                    </button>
                  </div>
                </div>

                <div className="rent-manager__list">
                  <div className="rent-manager__row rent-manager__row--header">
                    <span className="rent-manager__cell rent-manager__cell--check">
                      <input
                        id="rent-select-all"
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleAll}
                        aria-label="Select all buildings"
                      />
                    </span>
                    <span className="rent-manager__cell rent-manager__cell--id">ID</span>
                    <span className="rent-manager__cell rent-manager__cell--name">Building</span>
                    <span className="rent-manager__cell rent-manager__cell--type">Type</span>
                    <span className="rent-manager__cell rent-manager__cell--occ">Occupancy</span>
                    <span className="rent-manager__cell rent-manager__cell--rent">Rate</span>
                  </div>

                  {sorted.map((b) => {
                    const def = buildingsById[b.buildingId];
                    const idLabel = `#${b.id.replace(/^b/, '')}`;
                    const isHousing = def.category === 'housing';
                    const amount = Math.round((isHousing ? def.rent : def.income) * b.rentLevel);
                    const occupancyCount = isHousing ? b.tenantIds.length : b.jobTenantIds.length;
                    const occupancyLabel = isHousing ? 'tenants' : 'workers';
                    const occupancyAbbrev = isHousing ? 'tnt' : 'wkr';
                    return (
                      <div key={b.id} className="rent-manager__row">
                        <span className="rent-manager__cell rent-manager__cell--check">
                          <input
                            id={`rent-select-${b.id}`}
                            type="checkbox"
                            checked={selected.has(b.id)}
                            onChange={() => toggleOne(b.id)}
                            aria-label={`Select ${def.name} ${idLabel}`}
                          />
                        </span>
                        <label htmlFor={`rent-select-${b.id}`} className="rent-manager__cell rent-manager__cell--id">
                          {idLabel}
                        </label>
                        <span className="rent-manager__cell rent-manager__cell--name">{def.name}</span>
                        <span className="rent-manager__cell rent-manager__cell--type">{isHousing ? 'Housing' : 'Business'}</span>
                        <span className="rent-manager__cell rent-manager__cell--occ" title={`${occupancyCount}/${def.capacity} ${occupancyLabel}`}>
                          {occupancyCount}/{def.capacity} {occupancyAbbrev}
                        </span>
                        <span className="rent-manager__cell rent-manager__cell--rent">
                          <span className="rent-manager__rent-amount" title={isHousing ? 'Per tenant, per week' : 'Per week'}>
                            £{amount}
                            {isHousing ? '/tnt' : ''}
                          </span>
                          <span className="rent-slider rent-slider--compact">
                            <button
                              type="button"
                              className="btn btn--outline"
                              onClick={() => onSetRent(b.id, b.rentLevel - 0.1)}
                              disabled={b.rentLevel <= RENT_LEVEL_MIN}
                              aria-label={`Lower rate for ${def.name} ${idLabel}`}
                            >
                              −
                            </button>
                            <input
                              type="range"
                              min={RENT_LEVEL_MIN}
                              max={RENT_LEVEL_MAX}
                              step="0.05"
                              value={b.rentLevel}
                              onChange={(e) => onSetRent(b.id, Number(e.target.value))}
                              aria-label={`Rate for ${def.name} ${idLabel}, from ${Math.round(RENT_LEVEL_MIN * 100)}% to ${Math.round(RENT_LEVEL_MAX * 100)}% of standard rate`}
                            />
                            <button
                              type="button"
                              className="btn btn--outline"
                              onClick={() => onSetRent(b.id, b.rentLevel + 0.1)}
                              disabled={b.rentLevel >= RENT_LEVEL_MAX}
                              aria-label={`Raise rate for ${def.name} ${idLabel}`}
                            >
                              +
                            </button>
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        <button type="button" className="btn btn--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
