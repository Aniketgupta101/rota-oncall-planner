'use client';

import { Badge } from '@/components/ui';

export type Impact = {
  allowed: boolean;
  spreadChange: number;
  coverageChange: number;
  before: { spreadScore: number };
  after: { spreadScore: number };
  violations: { memberName: string; rule: string }[];
};

/**
 * Says plainly what the swap does. A smaller spread score is a more even
 * month, so a negative change is an improvement and is labelled as one rather
 * than shown as a bare number the reader has to interpret.
 */
export function ImpactSummary({
  impact,
  pending,
  error,
}: {
  impact: Impact | null;
  pending: boolean;
  error: string | null;
}) {
  if (pending) {
    return (
      <div className="rounded-[var(--radius-sm)] border border-line bg-sunken px-3.5 py-3">
        <p className="text-sm text-ink-muted">Checking what this would do</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-[var(--radius-sm)] border-l-2 border-danger bg-surface px-3.5 py-3">
        <p className="text-sm text-danger">{error}</p>
      </div>
    );
  }

  if (!impact) return null;

  const fairness =
    impact.spreadChange === 0
      ? 'Leaves the month just as even as it is now.'
      : impact.spreadChange < 0
        ? `Makes the month more even (${impact.before.spreadScore} → ${impact.after.spreadScore}).`
        : `Makes the month less even (${impact.before.spreadScore} → ${impact.after.spreadScore}).`;

  return (
    <div className="rounded-[var(--radius-sm)] border border-line bg-sunken px-3.5 py-3">
      <div className="flex items-center gap-2">
        {impact.allowed ? (
          <Badge tone="accent">Allowed</Badge>
        ) : (
          <Badge tone="danger">Not allowed</Badge>
        )}
        {impact.coverageChange > 0 ? <Badge tone="danger">Leaves a gap</Badge> : null}
      </div>

      <p className="mt-2 text-sm text-ink-muted">{fairness}</p>

      {impact.violations.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {impact.violations.map((v, i) => (
            <li key={`${v.memberName}-${i}`} className="text-sm text-danger">
              {v.memberName}: {v.rule}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
