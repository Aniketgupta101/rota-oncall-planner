'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { signIn, signUp } from '@/lib/auth-client';
import { Button, Field } from '@/components/ui';

type Mode = 'sign-in' | 'sign-up';

export default function SignInPage() {
  const router = useRouter();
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

    const result =
      mode === 'sign-in'
        ? await signIn.email({ email, password })
        : await signUp.email({ name, email, password });

    setBusy(false);

    if (result.error) {
      setError(result.error.message ?? 'That did not work. Check your details and try again.');
      return;
    }

    router.push('/');
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-12">
      <div className="w-full max-w-[380px]">
        <div className="mb-7">
          <h1 className="text-[20px] font-semibold tracking-tight text-ink">Rota</h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            On-call scheduling for teams spread across timezones.
          </p>
        </div>

        <div className="rounded-[3px] border border-line bg-surface p-5">
          <h2 className="text-[15px] font-semibold text-ink">
            {mode === 'sign-in' ? 'Sign in' : 'Create an account'}
          </h2>
          <p className="mt-0.5 mb-5 text-[13px] text-ink-muted">
            {mode === 'sign-in'
              ? 'Use the email address your lead added to the team.'
              : 'Use the email address your lead added, so your shifts are linked to you.'}
          </p>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'sign-up' ? (
              <Field label="Name">
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                />
              </Field>
            ) : null}

            <Field label="Email">
              <input
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </Field>

            <Field
              label="Password"
              hint={mode === 'sign-up' ? 'At least 10 characters.' : undefined}
            >
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === 'sign-up' ? 10 : undefined}
                autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
              />
            </Field>

            {error ? (
              <p
                role="alert"
                className="rounded-[2px] border-l-2 border-danger bg-surface px-3 py-2 text-[13px] text-danger"
              >
                {error}
              </p>
            ) : null}

            <Button type="submit" variant="primary" className="w-full" disabled={busy || !ready}>
              {busy ? 'Signing in' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
        </div>

        <p className="mt-4 text-center text-[13px] text-ink-muted">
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
