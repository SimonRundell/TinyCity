/**
 * AccountsDialog.jsx — the full city accounts, open any time (unlike the
 * end-of-week report, which is just a nudge to come check here): overall
 * performance, income vs outgoings, capacity vs demand for housing/jobs/
 * utilities over the last 8 weeks, and a live per-building trade-route
 * breakdown.
 */

/**
 * A small paired bar chart: two values per week, both growing up from a
 * shared baseline, scaled to the largest value seen across the whole
 * series so every mini-chart on the screen reads at a consistent scale.
 * @param {Object} props
 * @param {Array<{week:number, a:number, b:number}>} props.data
 * @param {string} props.labelA
 * @param {string} props.labelB
 */
function DualBarChart({ data, labelA, labelB }) {
  if (data.length === 0) {
    return <p className="accounts-chart__empty">No data yet — check back after your first rent day (every 7th day).</p>;
  }
  const max = Math.max(1, ...data.map((d) => Math.max(d.a, d.b)));
  return (
    <>
      <div className="accounts-chart__legend">
        <span>
          <span className="accounts-chart__legend-swatch accounts-chart__legend-swatch--a" />
          {labelA}
        </span>
        <span>
          <span className="accounts-chart__legend-swatch accounts-chart__legend-swatch--b" />
          {labelB}
        </span>
      </div>
      <div className="accounts-chart">
        {data.map((d) => (
          <div className="accounts-chart__week" key={d.week}>
            <div className="accounts-chart__bars" title={`Week ${d.week}: ${labelA} ${d.a}, ${labelB} ${d.b}`}>
              <div className="accounts-chart__bar accounts-chart__bar--a" style={{ height: `${Math.max(2, (d.a / max) * 70)}px` }} />
              <div className="accounts-chart__bar accounts-chart__bar--b" style={{ height: `${Math.max(2, (d.b / max) * 70)}px` }} />
            </div>
            <span className="accounts-chart__label">W{d.week}</span>
          </div>
        ))}
      </div>
    </>
  );
}

const TRADE_STATUS_LABEL = {
  offline: 'Offline (no road, power or water)',
  connected: 'Connected to a trade route',
  local: 'Local sales only',
};

/**
 * @param {Object} props
 * @param {object} props.snapshot from Game.getAccountsSnapshot()
 * @param {()=>void} props.onClose
 * @param {(packageId:string)=>void} props.onTakeLoan
 * @param {()=>void} props.onRepayLoanInFull
 * @param {(tenantId:string)=>void} props.onEvictTenant
 */
export default function AccountsDialog({ snapshot, onClose, onTakeLoan, onRepayLoanInFull, onEvictTenant }) {
  const {
    cash,
    population,
    jobs,
    tierName,
    consecutiveProfitableWeeks,
    jamsResolved,
    current,
    history,
    trade,
    bank,
    loanPackages,
    troubledTenants,
    allTenants,
    migrationThisWeek,
    weeklyRateRunRate,
  } = snapshot;

  const incomeVsOutgoings = history.map((w) => ({ week: w.week, a: w.income + w.commerce, b: w.upkeep + (w.loanRepayment || 0) }));
  const housing = history.map((w) => ({ week: w.week, a: w.housingCapacity, b: w.housingOccupied }));
  const jobsChart = history.map((w) => ({ week: w.week, a: w.jobCapacity, b: w.jobOccupied }));
  const power = history.map((w) => ({ week: w.week, a: w.powerSupply, b: w.powerDemand }));
  const water = history.map((w) => ({ week: w.week, a: w.waterSupply, b: w.waterDemand }));
  const migration = history.map((w) => ({ week: w.week, a: w.moveIns || 0, b: w.moveOuts || 0 }));

  return (
    <div
      className="dialog-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Accounts"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog dialog--wide">
        <h2 className="dialog__title">Accounts</h2>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Performance</h3>
          <dl className="report-grid">
            <dt>Cash on hand</dt>
            <dd>£{cash.toLocaleString()}</dd>
            <dt>Tier</dt>
            <dd>{tierName}</dd>
            <dt>Population</dt>
            <dd>{population}</dd>
            <dt>Employed</dt>
            <dd>{jobs}</dd>
            <dt>Unemployed tenants</dt>
            <dd>{current.unemployedTenants}</dd>
            <dt>Job vacancies</dt>
            <dd>{current.jobVacancies}</dd>
            <dt>Under-occupied homes</dt>
            <dd>{current.underoccupiedHomes}</dd>
            <dt>Average happiness</dt>
            <dd>{current.avgHappiness}%</dd>
            <dt>Consecutive profitable weeks</dt>
            <dd>{consecutiveProfitableWeeks}</dd>
            <dt>Traffic jams resolved</dt>
            <dd>{jamsResolved}</dd>
            <dt>Net migration (this week)</dt>
            <dd>
              {migrationThisWeek.net > 0 ? '+' : ''}
              {migrationThisWeek.net} ({migrationThisWeek.moveIns} in, {migrationThisWeek.moveOuts} out)
            </dd>
            <dt>Business rate run-rate</dt>
            <dd>£{weeklyRateRunRate.toLocaleString()}/week</dd>
          </dl>
          <p className="leaderboard__hint">
            Business rates no longer trickle in automatically — each commercial building pays out as a Silver coin every 28 days (4 weeks'
            worth at once). The run-rate above is just what's currently committed, for reference.
          </p>
        </section>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Bank</h3>
          <p className="accounts-bank__rate">
            Lending rate: <strong>{Math.round(bank.rate * 100)}%</strong> — {bank.label}
          </p>
          <p className="accounts-bank__rate">
            Cost of living: <strong>{bank.costIndex >= 1 ? '+' : ''}{Math.round((bank.costIndex - 1) * 100)}%</strong> — {bank.costLabel}
          </p>
          {bank.loan ? (
            <div className="accounts-bank__active">
              <dl className="report-grid">
                <dt>Borrowed</dt>
                <dd>£{bank.loan.principal.toLocaleString()}</dd>
                <dt>Rate locked at issue</dt>
                <dd>{Math.round(bank.loan.rate * 100)}%</dd>
                <dt>Weekly payment</dt>
                <dd>£{bank.loan.weeklyPayment.toLocaleString()}</dd>
                <dt>Weeks remaining</dt>
                <dd>
                  {bank.loan.weeksRemaining} of {bank.loan.termWeeks}
                </dd>
                <dt>Remaining balance</dt>
                <dd>£{Math.round(bank.loan.weeklyPayment * bank.loan.weeksRemaining).toLocaleString()}</dd>
              </dl>
              <button type="button" className="btn btn--outline" onClick={onRepayLoanInFull}>
                Pay off remaining balance
              </button>
            </div>
          ) : (
            <div className="accounts-bank__packages">
              {loanPackages.map((pkg) => (
                <div className="accounts-bank__package" key={pkg.id}>
                  <h4 className="accounts__chart-title">{pkg.name}</h4>
                  <p>
                    £{pkg.principal.toLocaleString()} over {pkg.termWeeks} weeks at {Math.round(pkg.rate * 100)}%
                  </p>
                  <p>
                    £{pkg.weeklyPayment.toLocaleString()}/week · £{pkg.totalRepayment.toLocaleString()} total
                  </p>
                  <button type="button" className="btn btn--outline" onClick={() => onTakeLoan(pkg.id)}>
                    Borrow
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Income vs outgoings</h3>
          <DualBarChart data={incomeVsOutgoings} labelA="Income (rent + commercial)" labelB="Outgoings (upkeep + loan)" />
        </section>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Capacity vs demand</h3>
          <div className="accounts__grid">
            <div>
              <h4 className="accounts__chart-title">Housing</h4>
              <DualBarChart data={housing} labelA="Capacity" labelB="Occupied" />
            </div>
            <div>
              <h4 className="accounts__chart-title">Jobs</h4>
              <DualBarChart data={jobsChart} labelA="Capacity" labelB="Employed" />
            </div>
            <div>
              <h4 className="accounts__chart-title">Power</h4>
              <DualBarChart data={power} labelA="Supply" labelB="Demand" />
            </div>
            <div>
              <h4 className="accounts__chart-title">Water</h4>
              <DualBarChart data={water} labelA="Supply" labelB="Demand" />
            </div>
            <div>
              <h4 className="accounts__chart-title">Migration</h4>
              <DualBarChart data={migration} labelA="Moved in" labelB="Moved out" />
            </div>
          </div>
        </section>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Trade routes</h3>
          {trade.length === 0 ? (
            <p>No trade-dependent buildings yet. Workshops and Factories earn more once connected by road to a map corner.</p>
          ) : (
            <table className="accounts-trade">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Building</th>
                  <th>Status</th>
                  <th>Rate</th>
                </tr>
              </thead>
              <tbody>
                {trade.map((t) => {
                  const status = !t.servedOk ? 'offline' : t.connected ? 'connected' : 'local';
                  return (
                    <tr key={t.id}>
                      <td>#{t.id.replace(/^b/, '')}</td>
                      <td>{t.name}</td>
                      <td className={`accounts-trade__status accounts-trade__status--${status}`}>{TRADE_STATUS_LABEL[status]}</td>
                      <td>£{t.rate}/wk</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Tenants to watch</h3>
          {troubledTenants.length === 0 ? (
            <p>No tenant issues right now — everyone's paid up.</p>
          ) : (
            <table className="accounts-trade">
              <thead>
                <tr>
                  <th>Tenant</th>
                  <th>Home</th>
                  <th>Owed</th>
                  <th>Status</th>
                  <th>Happiness</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {troubledTenants.map((t) => {
                  const status = t.inArrears ? 'arrears' : t.lateDays > 0 ? 'late' : 'owing';
                  const statusLabel = t.inArrears
                    ? `In arrears — ${t.lateDays}d late`
                    : t.lateDays > 0
                      ? `Late — ${t.lateDays}d`
                      : 'Owing';
                  return (
                    <tr key={t.id}>
                      <td>
                        {t.name} <span className="tenant-row__id">#{t.id.replace(/^t/, '')}</span>
                      </td>
                      <td>{t.homeName}</td>
                      <td>£{Math.round(t.owed)}</td>
                      <td className={`accounts-trade__status accounts-trade__status--${status}`}>{statusLabel}</td>
                      <td>{t.happiness}%</td>
                      <td>
                        <button type="button" className="btn btn--outline btn--danger" onClick={() => onEvictTenant(t.id)}>
                          Evict
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <section className="accounts__section">
          <h3 className="accounts__section-title">Who lives where</h3>
          <p className="leaderboard__hint">
            Every current tenant city-wide — unlike "Tenants to watch" above, this isn't just payment problems, it's the full
            roster, for auditing who's actually here.
          </p>
          {allTenants.length === 0 ? (
            <p>Nobody's moved in yet.</p>
          ) : (
            <div className="accounts__scroll">
              <table className="accounts-trade">
                <thead>
                  <tr>
                    <th>Tenant</th>
                    <th>Home</th>
                    <th>Job</th>
                    <th>Happiness</th>
                  </tr>
                </thead>
                <tbody>
                  {allTenants.map((t) => (
                    <tr key={t.id}>
                      <td>
                        {t.name} <span className="tenant-row__id">#{t.id.replace(/^t/, '')}</span>
                      </td>
                      <td>{t.homeName}</td>
                      <td>{t.jobStatus}</td>
                      <td>{t.happiness}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <button type="button" className="btn btn--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
