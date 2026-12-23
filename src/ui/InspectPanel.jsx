/**
 * InspectPanel.jsx — anchored panel showing details for a selected
 * building: tenants, jobs, connectivity, power, and for each tenant a
 * plain-English breakdown of their happiness and pay factor.
 */

import { useState } from 'react';
import { buildingsById } from '../data/buildings.js';
import { LOCAL_ONLY_FACTOR, RENT_LEVEL_MIN, RENT_LEVEL_MAX } from '../engine/Sim/Economy.js';

const FACTOR_LABEL = {
  1: 'Pays in full: happy and employed',
  0.85: 'Pays 85 percent: content and employed',
  0.5: 'Pays 50 percent: unhappy, often late',
  0.35: 'Pays 35 percent: unemployed, always late',
  0: 'Pays nothing: home not connected, or has no power or water',
};

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function nearestFactorLabel(factor) {
  const keys = Object.keys(FACTOR_LABEL).map(Number);
  const nearest = keys.reduce((a, b) => (Math.abs(b - factor) < Math.abs(a - factor) ? b : a));
  return FACTOR_LABEL[nearest];
}

/**
 * @param {Object} props
 * @param {object|null} props.building building instance from World
 * @param {Map} props.tenants tenant map from TenantSystem
 * @param {(factor:number)=>number} props.payFactor
 * @param {()=>void} props.onClose
 * @param {()=>void} props.onBulldoze
 * @param {()=>void} props.onEvictArrears
 * @param {(rentLevel:number)=>void} props.onSetRent
 * @param {boolean} [props.tradeConnected] for a tradeDependent building, whether its road reaches a border stub
 */
export default function InspectPanel({ building, tenants, payFactor, onClose, onBulldoze, onEvictArrears, onSetRent, tradeConnected }) {
  const [confirmingBulldoze, setConfirmingBulldoze] = useState(false);
  if (!building) return null;
  const def = buildingsById[building.buildingId];
  const tenantList = building.tenantIds.map((id) => tenants.get(id)).filter(Boolean);
  const hasArrears = tenantList.some((t) => t.inArrears);
  const rentLevel = building.rentLevel;

  return (
    <div className="inspect-panel" role="dialog" aria-label={`${def.name} details`}>
      <div className="inspect-panel__header">
        <h2>{def.name}</h2>
        <button type="button" className="btn btn--icon" onClick={onClose} aria-label="Close panel">
          Close
        </button>
      </div>
      <p className="inspect-panel__status">
        {building.connected ? 'Connected to a road' : 'Not connected — build a road to it'}
        {def.power > 0 ? (building.powered ? ' · Powered' : ' · No power') : ''}
        {def.water > 0 ? (building.watered ? ' · Water and sewage' : ' · No water or sewage') : ''}
      </p>
      {def.supplies && (
        <p className="inspect-panel__status">
          {building.online ? `Serving ${building.load} of ${building.supply} units of ${def.supplies}` : `Offline: ${def.supplies === 'power' ? 'needs a road connection, or a power cut is on' : 'needs a road connection and power'}`}
          {building.online && building.load >= building.supply ? ' · Full, nothing more can be added' : ''}
        </p>
      )}
      {(def.power > 0 || def.water > 0) && (
        <p className="inspect-panel__status">
          Uses {def.power > 0 ? `${def.power} power` : ''}
          {def.power > 0 && def.water > 0 ? ' and ' : ''}
          {def.water > 0 ? `${def.water} water` : ''}
        </p>
      )}
      {def.tradeDependent && (
        <p className="inspect-panel__status">
          {tradeConnected
            ? 'Connected to a trade route — earning its full rate below.'
            : 'Not connected to a trade route — only earning local sales below. Build a road to one of the 4 map corners for the full rate.'}
        </p>
      )}

      {def.category === 'housing' && (
        <div className="inspect-panel__tenants">
          <h3>Tenants ({tenantList.length}/{def.capacity})</h3>
          <ul>
            {tenantList.map((t) => (
              <li key={t.id} className={t.inArrears ? 'tenant-row tenant-row--arrears' : 'tenant-row'}>
                <strong>{t.name} </strong>
                <span className="tenant-row__id">#{t.id.replace(/^t/, '')}</span> — {Math.round(t.happiness)}% happy,
                owes £{Math.round(t.rentOwed)}, pays on {DAY_NAMES[t.dueDay ?? 0]}
                <div className="tenant-row__factor">{nearestFactorLabel(payFactor(t))}</div>
                {t.moodReasons.length > 0 && <div className="tenant-row__reasons">{t.moodReasons.join(', ')}</div>}
              </li>
            ))}
            {tenantList.length === 0 && <li>No tenants yet.</li>}
          </ul>
        </div>
      )}

      {(def.category === 'jobs' || def.category === 'utility') && def.capacity > 0 && (
        <div className="inspect-panel__tenants">
          <h3>Workers ({building.jobTenantIds.length}/{def.capacity})</h3>
          <ul>
            {building.jobTenantIds
              .map((id) => tenants.get(id))
              .filter(Boolean)
              .map((t) => (
                <li key={t.id} className="tenant-row">
                  <strong>{t.name}</strong> <span className="tenant-row__id">#{t.id.replace(/^t/, '')}</span>
                </li>
              ))}
            {building.jobTenantIds.length === 0 && <li>No workers yet.</li>}
          </ul>
        </div>
      )}

      {rentLevel != null && (() => {
        const isHousing = def.category === 'housing';
        let amount = Math.round((isHousing ? def.rent : def.income) * rentLevel);
        if (!isHousing && def.tradeDependent && !tradeConnected) amount = Math.round(amount * LOCAL_ONLY_FACTOR);
        return (
          <div className="inspect-panel__rent">
            <h3>{isHousing ? `Rent: £${amount} per tenant per week` : `Rate: £${amount} per week`}</h3>
            <div className="rent-slider">
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => onSetRent(rentLevel - 0.1)}
                disabled={rentLevel <= RENT_LEVEL_MIN}
                aria-label={isHousing ? 'Lower rent' : 'Lower rate'}
              >
                −
              </button>
              <input
                type="range"
                min={RENT_LEVEL_MIN}
                max={RENT_LEVEL_MAX}
                step="0.05"
                value={rentLevel}
                onChange={(e) => onSetRent(Number(e.target.value))}
                aria-label={`${isHousing ? 'Rent' : 'Rate'} level, from ${Math.round(RENT_LEVEL_MIN * 100)}% to ${Math.round(RENT_LEVEL_MAX * 100)}% of standard rate`}
              />
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => onSetRent(rentLevel + 0.1)}
                disabled={rentLevel >= RENT_LEVEL_MAX}
                aria-label={isHousing ? 'Raise rent' : 'Raise rate'}
              >
                +
              </button>
            </div>
            <p className="inspect-panel__rent-hint">
              {isHousing
                ? rentLevel > 1
                  ? 'Higher rent brings in more cash but lowers tenant happiness and puts off new tenants.'
                  : rentLevel < 1
                    ? 'Lower rent earns less but keeps tenants happier and attracts new ones faster.'
                    : 'Standard rent: no happiness bonus or penalty.'
                : rentLevel > 1
                  ? 'Higher rate brings in more cash.'
                  : rentLevel < 1
                    ? 'Lower rate earns less.'
                    : 'Standard rate.'}
            </p>
          </div>
        );
      })()}

      <div className="inspect-panel__actions">
        {hasArrears && (
          <button type="button" className="btn btn--danger" onClick={onEvictArrears}>
            Evict tenants in arrears
          </button>
        )}
        {confirmingBulldoze ? (
          <div className="inspect-panel__confirm" role="alertdialog" aria-label="Confirm bulldoze">
            <p>
              Bulldoze this {def.name}
              {tenantList.length > 0 ? ` and remove its ${tenantList.length} tenant(s)` : ''}? You'll get back 50%
              of its cost.
            </p>
            <div className="inspect-panel__confirm-actions">
              <button type="button" className="btn btn--outline" onClick={() => setConfirmingBulldoze(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  setConfirmingBulldoze(false);
                  onBulldoze();
                }}
              >
                Yes, bulldoze it
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn--outline" onClick={() => setConfirmingBulldoze(true)}>
            Bulldoze (refund 50%)
          </button>
        )}
      </div>
    </div>
  );
}
