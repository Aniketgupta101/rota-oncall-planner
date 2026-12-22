'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, CardHeader, EmptyState } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';
import { dateOnly, timeOnly, zoneLabel } from '@/lib/format';
import { ImpactSummary } from './impact-summary';

type Shift = {
  id: string;
  startUtc: string;
  memberId: string | null;
  memberName: string | null;
};

function shiftLabel(shift: Shift, viewerZone: string): string {
  const iso =
    typeof shift.startUtc === 'string' ? shift.startUtc : new Date(shift.startUtc).toISOString();
  return `${dateOnly(iso, viewerZone)} ${timeOnly(iso, viewerZone)} ${zoneLabel(iso, viewerZone)}`;
}

/**
 * The preview is the point of this panel: an engineer sees what the swap does
 * to the month's fairness, and which rule it would break, before anyone is
 * asked. Both numbers come from the engine in the API.
 */
export function ProposePanel({
  shifts,
  myMemberId,
  viewerZone,
}: {
  shifts: Shift[];
  myMemberId: string;
  viewerZone: string;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [myShiftId, setMyShiftId] = useState('');
  const [theirShiftId, setTheirShiftId] = useState('');
  const [message, setMessage] = useState('');

  const mine = useMemo(() => shifts.filter((s) => s.memberId === myMemberId), [shifts, myMemberId]);
  const theirs = useMemo(
    () => shifts.filter((s) => s.memberId !== null && s.memberId !== myMemberId),
    [shifts, myMemberId],
  );

  const ready = myShiftId !== '' && theirShiftId !== '';
  const preview = useQuery({
    ...trpc.swaps.preview.queryOptions({ myShiftId, theirShiftId }),
    enabled: ready,
    retry: false,
  });

  const request = useMutation(
    trpc.swaps.request.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries();
        setMyShiftId('');
        setTheirShiftId('');
        setMessage('');
      },
    }),
  );

  if (mine.length === 0) {
    return (
      <Card>
        <CardHeader title="Propose a swap" />
        <EmptyState
          title="You have no shifts this month"
          description="Once your lead generates a rota that includes you, you can offer one of your shifts in exchange for another."
        />
      </Card>
    );
  }

  const select =
    'h-9 w-full rounded-[6px] border border-line-strong bg-surface px-2.5 text-[13px] text-ink';

  return (
    <Card>
      <CardHeader
        title="Propose a swap"
        description="Nothing moves until the other engineer agrees."
      />
      <div className="space-y-4 px-5 py-4">
        <div>
          <label htmlFor="my-shift" className="mb-1.5 block text-[13px] font-medium text-ink">
            My shift
          </label>
          <select
            id="my-shift"
            className={select}
            value={myShiftId}
            onChange={(e) => setMyShiftId(e.target.value)}
          >
            <option value="">Choose one of your shifts</option>
            {mine.map((s) => (
              <option key={s.id} value={s.id}>
                {shiftLabel(s, viewerZone)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="their-shift" className="mb-1.5 block text-[13px] font-medium text-ink">
            In exchange for
          </label>
          <select
            id="their-shift"
            className={select}
            value={theirShiftId}
            onChange={(e) => setTheirShiftId(e.target.value)}
          >
            <option value="">Choose a shift to take</option>
            {theirs.map((s) => (
              <option key={s.id} value={s.id}>
                {shiftLabel(s, viewerZone)} — {s.memberName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="swap-message" className="mb-1.5 block text-[13px] font-medium text-ink">
            Note <span className="font-normal text-ink-faint">optional</span>
          </label>
          <input
            id="swap-message"
            className={select}
            maxLength={280}
            placeholder="Why you are asking"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        {ready ? (
          <ImpactSummary
            pending={preview.isPending}
            error={preview.error?.message ?? null}
            impact={preview.data ?? null}
          />
        ) : null}

        {request.error ? (
          <p role="alert" className="text-[13px] text-danger">
            {request.error.message}
          </p>
        ) : null}

        <Button
          variant="primary"
          disabled={!ready || request.isPending || preview.data?.allowed !== true}
          onClick={() =>
            request.mutate({
              myShiftId,
              theirShiftId,
              ...(message.trim() ? { message: message.trim() } : {}),
            })
          }
        >
          {request.isPending ? 'Sending…' : 'Send request'}
        </Button>
      </div>
    </Card>
  );
}
