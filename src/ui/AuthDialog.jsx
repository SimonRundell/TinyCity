/**
 * AuthDialog.jsx — log in, create an account, or reset a forgotten
 * password. Cloud saves and the leaderboard both need an account; playing
 * fully offline (no login) still works exactly as before.
 */

import { useState } from 'react';

/**
 * @param {Object} props
 * @param {'login'|'register'|'forgot'|'reset'} props.initialMode
 * @param {string} [props.initialResetToken] pre-filled when arriving via a password-reset email link
 * @param {(body:{email:string,password:string})=>Promise<{token:string,user:object}>} props.onLogin
 * @param {(body:{email:string,password:string,displayName:string})=>Promise<{token:string,user:object}>} props.onRegister
 * @param {(body:{email:string})=>Promise<{message:string}>} props.onRequestReset
 * @param {(body:{token:string,newPassword:string})=>Promise<{message:string}>} props.onResetPassword
 * @param {(result:{token:string,user:object})=>void} props.onAuthenticated
 * @param {()=>void} props.onClose
 */
export default function AuthDialog({
  initialMode = 'login',
  initialResetToken = '',
  onLogin,
  onRegister,
  onRequestReset,
  onResetPassword,
  onAuthenticated,
  onClose,
}) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const titles = {
    login: 'Log in',
    register: 'Create an account',
    forgot: 'Reset your password',
    reset: 'Choose a new password',
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const result = await onLogin({ email, password });
        onAuthenticated(result);
      } else if (mode === 'register') {
        const result = await onRegister({ email, password, displayName });
        onAuthenticated(result);
      } else if (mode === 'forgot') {
        const result = await onRequestReset({ email });
        setNotice(result.message);
      } else if (mode === 'reset') {
        const result = await onResetPassword({ token: resetToken, newPassword: password });
        setNotice(`${result.message} Log in below.`);
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="dialog-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={titles[mode]}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog">
        <h2 className="dialog__title">{titles[mode]}</h2>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode !== 'reset' && (
            <div className="settings-row">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          )}

          {mode === 'register' && (
            <div className="settings-row">
              <label htmlFor="auth-name">Display name</label>
              <input
                id="auth-name"
                type="text"
                required
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          )}

          {mode === 'reset' && (
            <div className="settings-row">
              <label htmlFor="auth-token">Reset code</label>
              <input
                id="auth-token"
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'reset') && (
            <div className="settings-row">
              <label htmlFor="auth-password">{mode === 'reset' ? 'New password' : 'Password'}</label>
              <span className="password-field">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-field__toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path
                        d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path
                        d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
                      <line x1="3" y1="21" x2="21" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  )}
                </button>
              </span>
            </div>
          )}

          {error && (
            <p className="auth-form__message auth-form__message--error" role="alert">
              {error}
            </p>
          )}
          {notice && <p className="auth-form__message auth-form__message--notice">{notice}</p>}

          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Please wait…' : titles[mode]}
          </button>
        </form>

        <div className="auth-form__switch">
          {mode === 'login' && (
            <>
              <button type="button" className="btn btn--outline" onClick={() => { setMode('register'); setError(''); setNotice(''); }}>
                Need an account? Sign up
              </button>
              <button type="button" className="btn btn--outline" onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}>
                Forgot password?
              </button>
            </>
          )}
          {mode === 'register' && (
            <button type="button" className="btn btn--outline" onClick={() => { setMode('login'); setError(''); setNotice(''); }}>
              Already have an account? Log in
            </button>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <button type="button" className="btn btn--outline" onClick={() => { setMode('login'); setError(''); setNotice(''); }}>
              Back to log in
            </button>
          )}
        </div>

        <button type="button" className="btn btn--outline" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
