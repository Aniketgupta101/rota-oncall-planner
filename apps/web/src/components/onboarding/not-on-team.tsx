'use client';

import { StandaloneScreen } from './standalone';

/**
 * Signed in, but their address is not on the team. Says so plainly and shows
 * the address, because the fix is for a lead to add exactly that one — and the
 * person usually signed up with a different address than the lead expected.
 */
export function NotOnTeam({ email }: { email: string }) {
  return (
    <StandaloneScreen>
      <div className="mb-5">
        <p className="eyebrow">Not on the team</p>
        <h1 className="mt-1.5 text-display leading-tight font-semibold tracking-[-0.02em] text-ink">
          You are signed in, but not on a rota
        </h1>
      </div>

      <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-4 sm:p-5">
        <p className="text-sm leading-relaxed text-ink-muted">
          Your lead adds people by email address. Nobody on this team has been added with the
          address you signed in with:
        </p>
        <p className="tabular mt-3 border-l-2 border-accent bg-sunken py-2 pl-3 text-sm text-ink">
          {email}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Send it to your lead and ask them to add you on the Team page. Once they have, your shifts
          appear here the next time you open the app.
        </p>
      </div>
    </StandaloneScreen>
  );
}
