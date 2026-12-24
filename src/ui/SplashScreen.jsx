/**
 * SplashScreen.jsx — the very first thing shown on launch: the app icon,
 * briefly, before the start menu. Auto-advances after a short pause, or
 * immediately on click/keypress for anyone who doesn't want to wait.
 */

import { useEffect } from 'react';
import CMLOGO from '/codemonkey.png';

const AUTO_ADVANCE_MS = 2200;

/** @param {{onContinue:()=>void}} props */
export default function SplashScreen({ onContinue }) {
  useEffect(() => {
    const timer = setTimeout(onContinue, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [onContinue]);

  return (
    <div
      className="splash-screen"
      role="button"
      tabIndex={0}
      aria-label="Tiny City — click or press any key to continue"
      onClick={onContinue}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onContinue();
      }}
    >
      <img src="/favicon.png" alt="" className="splash-screen__icon" />
      <img src={CMLOGO} alt="" className="splash-screen__codemonkey" />
      <p className="splash-screen__text"><strong>CodeMonkey Design</strong><br></br>put together by clever apes</p>
      <p className="splash-screen__hint">Click to continue</p>
    </div>
  );
}
