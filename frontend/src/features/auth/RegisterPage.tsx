import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import { register } from '../../api/auth';
import { getErrorMessage } from '../../api/client';
import { useAuth } from './useAuth';

export function RegisterPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password') ?? '');
    setError(null);
    if (new TextEncoder().encode(password).length > 72) {
      setError('Password must be at most 72 UTF-8 bytes.');
      return;
    }
    setSubmitting(true);
    try {
      const account = await register({
        name: String(data.get('name') ?? '').trim(),
        email: String(data.get('email') ?? ''),
        password,
      });
      navigate('/login', { replace: true, state: { registeredEmail: account.email } });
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
      </section>
      <section className="login-panel">
        <form className="login-card" onSubmit={handleSubmit}>
          <h2>Create your CloudOps account</h2>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}
          <label className="field">
            <span>Name</span>
            <input name="name" autoComplete="name" maxLength={100} required />
          </label>
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>
          <div className="field">
            <label htmlFor="registration-password">Password</label>
            <input
              id="registration-password"
              name="password"
              type="password"
              autoComplete="new-password"
              aria-describedby="registration-password-hint"
              minLength={15}
              maxLength={72}
              required
            />
            <small id="registration-password-hint">Use at least 15 characters.</small>
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
          <Link to="/login">Back to sign in</Link>
        </form>
      </section>
    </main>
  );
}
