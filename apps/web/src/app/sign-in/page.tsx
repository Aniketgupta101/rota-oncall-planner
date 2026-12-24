'use client';

import { useEffect, useState } from 'react';
import { signIn, signUp } from '@/lib/auth-client';
import { Button, Field, InlineError } from '@/components/ui';

type Mode = 'sign-in' | 'sign-up';

export default function SignInPage() {
  const [mode, setMode] = useState<Mode>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /**
   * Until React has hydrated, this form has no submit handler, so pressing the
   * button performs a native submit: the browser navigates to this same page,
   * the fields clear, and nothing else happens. No request is made and no
   * error is shown, so it reads as a dead button rather than a slow one. The
   * button stays disabled until the handler is actually attached.
   */
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const result =
        mode === 'sign-in'
          ? await signIn.email({ email, password })
          : await signUp.email({ name, email, password });

      if (result.error) {
        setError(result.error.message ?? 'That did not work. Check your details and try again.');
        return;
      }

      // Full navigation ensures AuthGate reads the freshly set session cookie
      // rather than racing Better Auth's in-memory session signal.
      window.location.assign('/');
    } catch {
      // A refused or unreachable API rejects rather than returning an error,
      // and without this the button sticks on "Signing in" with nothing said.
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[100svh] items-center justify-center px-5 py-10 sm:px-6 sm:py-12">
      <div className="w-full max-w-[380px]">
        <div className="mb-7">
          <h1 className="text-xl font-semibold tracking-tight text-ink">Rota</h1>
          <p className="mt-1 text-sm text-ink-muted">
            On-call scheduling for teams spread across timezones.
          </p>
        </div>

        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-md font-semibold text-ink">
            {mode === 'sign-in' ? 'Sign in' : 'Create an account'}
          </h2>
          <p className="mt-0.5 mb-5 text-sm text-ink-muted">
            {mode === 'sign-in'
              ? 'Use the email address your lead added to the team.'
              : 'If your lead has already added you, sign up with that address and your shifts link to you automatically.'}
          </p>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'sign-up' ? (
              <Field label="Name">
                {(field) => (
                  <input
                    {...field}
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoComplete="name"
                  />
                )}
              </Field>
            ) : null}

            <Field label="Email">
              {(field) => (
                <input
                  {...field}
                  className="input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              )}
            </Field>

            <Field
              label="Password"
              hint={mode === 'sign-up' ? 'At least 10 characters.' : undefined}
            >
              {(field) => (
                <input
                  {...field}
                  className="input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={mode === 'sign-up' ? 10 : undefined}
                  autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                />
              )}
            </Field>

            {error ? <InlineError message={error} /> : null}

            <Button type="submit" variant="primary" block disabled={busy || !ready}>
              {busy ? 'Signing in' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
        </div>

        <p className="mt-4 text-center text-sm text-ink-muted">
          {mode === 'sign-in' ? 'No account yet?' : 'Already have an account?'}{' '}
          <button
            type="button"
            className="font-medium text-accent underline underline-offset-2"
            onClick={() => {
              setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
              setError(null);
            }}
          >
            {mode === 'sign-in' ? 'Create one' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}
