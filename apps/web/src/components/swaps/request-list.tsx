'use client';

import { motion } from 'motion/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@rota/api/router';
import { Badge, Button, Card, CardHeader, EmptyState, InlineError } from '@/components/ui';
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

      {error ? <InlineError message={error} className="mx-4 mt-3" /> : null}

      {rows.length === 0 ? (
        <EmptyState title={empty.title} description={empty.description} />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row, index) => {
            const open = row.status === 'requested';
            const incoming = row.direction === 'incoming';
            const other = incoming ? row.requesterName : row.targetName;

            return (
              <motion.li
                key={row.id}
                className="px-4 py-4"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index, 8) * 0.02 }}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-sm font-medium text-ink">
                    {incoming ? `${other} would like your shift` : `You asked ${other} for a swap`}
                  </p>
                  <span className="shrink-0 pt-0.5">
                    <Badge tone={statusTone[row.status] ?? 'neutral'}>{row.status}</Badge>
                  </span>
                </div>

                <dl className="mt-2.5 space-y-1">
                  <Leg
                    label={incoming ? 'They take' : 'You give up'}
                    value={when(row.myShift, viewerZone)}
                  />
                  <Leg label="You take" value={when(row.theirShift, viewerZone)} />
                </dl>

                {row.message ? (
                  <p className="mt-2.5 border-l-2 border-line pl-2.5 text-sm text-ink-muted italic">
                    {row.message}
                  </p>
                ) : null}

                {open ? (
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {incoming ? (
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
              </motion.li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Each side of the exchange, with the label narrow enough to leave the date room. */
function Leg({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <dt className="eyebrow w-[68px] shrink-0">{label}</dt>
      <dd className="tabular min-w-0 text-sm text-ink-muted">{value}</dd>
    </div>
  );
}
