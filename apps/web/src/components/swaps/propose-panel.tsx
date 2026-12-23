'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, CardHeader, EmptyState, Field, InlineError } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';
import { dateOnly, timeOnly, zoneLabel } from '@/lib/format';
import { ImpactSummary } from '@/components/swaps/impact-summary';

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

  return (
    <Card>
      <CardHeader
        title="Propose a swap"
        description="Nothing moves until the other engineer agrees."
      />
      <div className="space-y-4 px-4 py-4">
        <Field label="My shift">
          {(field) => (
            <select
              {...field}
              className="input select"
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
          )}
        </Field>

        <Field label="In exchange for">
          {(field) => (
            <select
              {...field}
              className="input select"
              value={theirShiftId}
              onChange={(e) => setTheirShiftId(e.target.value)}
            >
              <option value="">Choose a shift to take</option>
              {theirs.map((s) => (
                <option key={s.id} value={s.id}>
                  {shiftLabel(s, viewerZone)}, {s.memberName}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label="Note" hint="Optional. The other engineer sees this with the request.">
          {(field) => (
            <input
              {...field}
              className="input"
              maxLength={280}
              placeholder="Why you are asking"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          )}
        </Field>

        {ready ? (
          <ImpactSummary
            pending={preview.isPending}
            error={preview.error?.message ?? null}
            impact={preview.data ?? null}
          />
        ) : null}

        {request.error ? <InlineError message={request.error.message} /> : null}

        <Button
          variant="primary"
          block
          disabled={!ready || request.isPending || preview.data?.allowed !== true}
          onClick={() =>
            request.mutate({
              myShiftId,
              theirShiftId,
              ...(message.trim() ? { message: message.trim() } : {}),
            })
          }
        >
          {request.isPending ? 'Sending' : 'Send request'}
        </Button>
      </div>
    </Card>
  );
}
