/**
 * LoanPaidOffSplash.jsx — a brief, celebratory centre-screen take-over for
 * the moment a bank loan is fully repaid (on schedule, or early via the
 * Accounts screen). Auto-dismisses after a few seconds, or on click/key
 * press; doesn't pause or block the game underneath.
 */

import { useEffect } from 'react';

const CONFETTI_COLOURS = ['--colour-primary', '--colour-accent', '--colour-success', '--colour-warning'];

/**
 * @param {Object} props
 * @param {number} props.principal the loan's original borrowed amount, in pounds
 * @param {()=>void} props.onDone called once the celebration should end
 */
export default function LoanPaidOffSplash({ principal, onDone }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 3200);
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') onDone();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDone]);

  const confetti = Array.from({ length: 24 }, (_, i) => ({
    left: `${(i * 37) % 100}%`,
    delay: `${(i % 8) * 0.12}s`,
    colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
  }));

  return (
    <div className="loan-splash" role="status" aria-live="polite" onClick={onDone}>
      <div className="loan-splash__confetti" aria-hidden="true">
        {confetti.map((c, i) => (
          <span
            key={i}
            className="loan-splash__confetti-piece"
            style={{ left: c.left, animationDelay: c.delay, background: `var(${c.colour})` }}
          />
        ))}
      </div>
      <div className="loan-splash__card">
        <p className="loan-splash__eyebrow">Debt-free</p>
        <h2 className="loan-splash__title">Loan paid off!</h2>
        <p className="loan-splash__body">Your £{principal.toLocaleString()} loan is fully repaid.</p>
        <p className="loan-splash__hint">Click anywhere to continue</p>
      </div>
    </div>
  );
}
