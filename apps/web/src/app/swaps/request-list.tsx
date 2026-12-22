'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@rota/api/router';
import { Badge, Button, Card, CardHeader, EmptyState } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';
import { dateOnly, timeOnly, zoneLabel } from '@/lib/format';

/**
 * Taken from the router's own output rather than written out again here, so a
 * change to what the API returns is a compile error in this file instead of a
 * field that silently renders as undefined.
 */
export type SwapRow = inferRouterOutputs<AppRouter>['swaps']['mine'][number];
type Shift = SwapRow['myShift'];

const statusTone: Record<string, 'neutral' | 'accent' | 'danger'> = {
  requested: 'accent',
  accepted: 'accent',
  rejected: 'neutral',
  cancelled: 'neutral',
  expired: 'danger',
};

function when(shift: Shift, viewerZone: string): string {
  if (!shift) return 'a shift that no longer exists';
  const iso =
    typeof shift.startUtc === 'string' ? shift.startUtc : new Date(shift.startUtc).toISOString();
  return `${dateOnly(iso, viewerZone)} ${timeOnly(iso, viewerZone)} ${zoneLabel(iso, viewerZone)}`;
}

export function RequestList({
  title,
  description,
  empty,
  rows,
  viewerZone,
}: {
  title: string;
  description: string;
  /** What this list says when it holds nothing. Written, not derived. */
  empty: { title: string; description: string };
  rows: SwapRow[];
  viewerZone: string;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const invalidate = () => void queryClient.invalidateQueries();

  const respond = useMutation(trpc.swaps.respond.mutationOptions({ onSuccess: invalidate }));
  const cancel = useMutation(trpc.swaps.cancel.mutationOptions({ onSuccess: invalidate }));
  const error = respond.error?.message ?? cancel.error?.message ?? null;

  return (
    <Card>
      <CardHeader title={title} description={description} />

      {error ? (
        <p role="alert" className="border-b border-line px-5 py-2.5 text-[13px] text-danger">
          {error}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState title={empty.title} description={empty.description} />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => {
            const open = row.status === 'requested';
            const other = row.direction === 'incoming' ? row.requesterName : row.targetName;

            return (
              <li key={row.id} className="px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-ink">
                      {row.direction === 'incoming'
                        ? `${other} would like your shift`
                        : `You asked ${other} for a swap`}
                    </p>
                    <p className="mt-1 text-[13px] text-ink-muted tabular">
                      {row.direction === 'incoming' ? 'They take' : 'You give up'}{' '}
                      {when(row.myShift, viewerZone)}
                    </p>
                    <p className="text-[13px] text-ink-muted tabular">
                      {row.direction === 'incoming' ? 'You take' : 'You take'}{' '}
                      {when(row.theirShift, viewerZone)}
                    </p>
                    {row.message ? (
                      <p className="mt-2 text-[13px] text-ink-faint italic">“{row.message}”</p>
                    ) : null}
                  </div>

                  <Badge tone={statusTone[row.status] ?? 'neutral'}>{row.status}</Badge>
                </div>

                {open ? (
                  <div className="mt-3 flex gap-2">
                    {row.direction === 'incoming' ? (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={respond.isPending}
                          onClick={() => respond.mutate({ swapId: row.id, accept: true })}
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          disabled={respond.isPending}
                          onClick={() => respond.mutate({ swapId: row.id, accept: false })}
                        >
                          Decline
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={cancel.isPending}
                        onClick={() => cancel.mutate({ swapId: row.id })}
                      >
                        Cancel request
                      </Button>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
