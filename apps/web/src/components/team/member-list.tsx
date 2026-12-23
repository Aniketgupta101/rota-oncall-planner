'use client';

import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@rota/api/router';
import { Badge, Button } from '@/components/ui';

export type Member = inferRouterOutputs<AppRouter>['members']['list'][number];

/**
 * A list rather than a table: the four facts about a person do not line up into
 * columns worth scanning, and a table of them forces a phone to scroll
 * sideways to reach the one control that matters.
 */
export function MemberList({
  members,
  canEdit,
  busy,
  onDeactivate,
  onReactivate,
}: {
  members: Member[];
  canEdit: boolean;
  busy: boolean;
  onDeactivate: (id: string) => void;
  onReactivate: (id: string) => void;
}) {
  return (
    <ul className="divide-y divide-line">
      {members.map((m) => (
        <li
          key={m.id}
          className={`flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-3.5 ${m.active ? '' : 'opacity-60'}`}
        >
          <div className="min-w-0 flex-1 basis-[200px]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p className="text-sm font-medium text-ink">{m.name}</p>
              <Badge tone={m.role === 'lead' ? 'accent' : 'neutral'}>
                {m.role === 'lead' ? 'Lead' : 'Engineer'}
              </Badge>
              {m.active ? null : <Badge tone="neutral">Inactive</Badge>}
            </div>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-ink-faint">
              <span className="truncate">{m.email}</span>
              <span className="tabular text-ink-muted">
                {m.countryCode} · {m.timezone}
              </span>
            </p>
          </div>

          {canEdit ? (
            <div className="shrink-0">
              {m.active ? (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={busy}
                  onClick={() => onDeactivate(m.id)}
                >
                  Deactivate
                </Button>
              ) : (
                <Button size="sm" disabled={busy} onClick={() => onReactivate(m.id)}>
                  Reactivate
                </Button>
              )}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
