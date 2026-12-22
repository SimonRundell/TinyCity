/**
 * GoalCard.jsx — the always-visible, collapsible goal card on the right
 * edge of the screen.
 */

import { useState } from 'react';

/** @param {{text:string}} props */
export default function GoalCard({ text }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`goal-card ${collapsed ? 'goal-card--collapsed' : ''}`}>
      <button
        type="button"
        className="goal-card__toggle"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
      >
        {collapsed ? 'Goal' : 'Hide'}
      </button>
      {!collapsed && (
        <div className="goal-card__body">
          <h2 className="goal-card__title">Current goal</h2>
          <p className="goal-card__text">{text}</p>
        </div>
      )}
    </div>
  );
}
