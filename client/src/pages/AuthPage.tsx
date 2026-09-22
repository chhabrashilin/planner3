import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { User } from '../../../shared/contracts.js';
import { api, errorMessage } from '../api.js';
import { useAuth } from '../auth.js';
export function AuthPage({ register = false }: { register?: boolean }) {
  const { setUser } = useAuth();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      setUser(
        await api<User>(register ? '/auth/register' : '/auth/login', {
          method: 'POST',
          body: JSON.stringify(values),
        }),
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-layout">
      <section className="auth-intro">
        <Link className="brand" to="/login">
          <span className="brand-mark">f.</span> FounderMatch
        </Link>
        <div>
          <p className="eyebrow">BUILD SOMETHING TOGETHER</p>
          <h1>Your next chapter starts with the right person.</h1>
          <p>
            Meet founders who share your interests, bring different strengths,
            and want to build alongside you.
          </p>
        </div>
        <p className="small">Discover. Connect. Start a conversation.</p>
      </section>
      <section className="auth-form">
        <p className="eyebrow">WELCOME {register ? 'ABOARD' : 'BACK'}</p>
        <h2>{register ? 'Create your account' : 'Sign in to FounderMatch'}</h2>
        <p>
          {register
            ? 'A few details to get started. Your profile comes next.'
            : 'Pick up where you left off.'}
        </p>
        <form onSubmit={submit}>
          {register && (
            <label>
              Full name
              <input
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={100}
              />
            </label>
          )}
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              required
              minLength={register ? 12 : 1}
              maxLength={72}
            />
            {register && <small>Use at least 12 characters.</small>}
          </label>
          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}
          <button disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          {register ? 'Already have an account?' : 'New to FounderMatch?'}{' '}
          <Link
            onClick={() => setError('')}
            to={register ? '/login' : '/register'}
          >
            {register ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
        <p className="small">
          Your email is shared only after you both express interest.
        </p>
      </section>
    </main>
  );
}
