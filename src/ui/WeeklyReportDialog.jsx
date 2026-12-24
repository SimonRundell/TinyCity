/**
 * WeeklyReportDialog.jsx — the dawn-after-rent-day report: a light nudge
 * with this week's headline numbers and the biggest problem in plain
 * English. Charts, history and the per-building trade breakdown all live
 * in the Accounts screen, open any time via the toolbar.
 */

/** @param {{report:object, onClose:()=>void, onOpenAccounts:()=>void}} props */
export default function WeeklyReportDialog({ report, onClose, onOpenAccounts }) {
  if (!report) return null;

  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Weekly report">
      <div className="dialog">
        <h2 className="dialog__title">Weekly report</h2>
        <dl className="report-grid">
          <dt>Rent collected</dt>
          <dd>£{report.income.toLocaleString()}</dd>
          <dt>Commercial income</dt>
          <dd>£{report.commerce.toLocaleString()}</dd>
          <dt>Upkeep paid</dt>
          <dd>£{report.upkeep.toLocaleString()}</dd>
          {report.loanRepayment > 0 && (
            <>
              <dt>Loan repayment</dt>
              <dd>£{report.loanRepayment.toLocaleString()}</dd>
            </>
          )}
          <dt>Net change</dt>
          <dd className={report.net >= 0 ? 'report-grid__positive' : 'report-grid__negative'}>
            {report.net >= 0 ? '+' : ''}
            £{report.net.toLocaleString()}
          </dd>
          <dt>Tenants late this week</dt>
          <dd>{report.late}</dd>
          <dt>Net migration</dt>
          <dd className={report.netMigration >= 0 ? 'report-grid__positive' : 'report-grid__negative'}>
            {report.netMigration > 0 ? '+' : ''}
            {report.netMigration} ({report.moveIns} in, {report.moveOuts} out)
          </dd>
        </dl>

        <p className="report-advice">{report.problem}</p>

        <div className="dialog__actions">
          <button type="button" className="btn btn--outline" onClick={onOpenAccounts}>
            Open Accounts
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
