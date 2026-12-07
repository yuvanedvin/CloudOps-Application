import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { getErrorMessage } from '../../api/client';
import { useAuth } from './useAuth';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const registeredEmail = (location.state as { registeredEmail?: string } | null)?.registeredEmail;
  const [email, setEmail] = useState(registeredEmail ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from ?? '/', { replace: true });
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-brand">
        <div className="brand brand-large">
          <span className="brand-mark">C</span>
          <span>CloudOps</span>
        </div>
        <div className="login-brand-copy">
          <p className="eyebrow">Deployment control plane</p>
          <h1>Ship with visibility, not guesswork.</h1>
          <p>
            Register applications, track every environment, and keep production releases behind a
            clear approval gate.
          </p>
        </div>
        <ul className="login-points">
          <li>Central application and environment registry</li>
          <li>Deployment history with GitHub Actions events</li>
          <li>Production approvals and a complete audit trail</li>
        </ul>
        <p className="login-footnote">
          CloudOps records and gates deployments. GitHub Actions ships them.
        </p>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={handleSubmit}>
          <div>
            <p className="eyebrow">Welcome back</p>
            <h2>Sign in to CloudOps</h2>
            <p className="muted">Use your team account to continue.</p>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {registeredEmail && <p role="status">Account created. Sign in with your new password.</p>}

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>

          <Link to="/register">Create an account</Link>

          <p className="login-hint">
            Local demo accounts are listed in the repository README. Disable them with
            <code> SEED_DEMO_USERS=false</code> outside local development.
          </p>
        </form>
      </section>
    </main>
  );
}
