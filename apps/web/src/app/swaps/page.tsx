'use client';

import { Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AuthGate } from '@/components/layout/auth-gate';
import { PageHeader } from '@/components/layout';
import { MonthPicker, useSelectedMonth } from '@/components/rota/month-picker';
import { Card, CardHeader, EmptyState, ErrorState, SkeletonRows } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';
import { monthLabel, viewerTimeZone } from '@/lib/format';
import { ProposePanel } from '@/components/swaps/propose-panel';
import { RequestList } from '@/components/swaps/request-list';

export default function SwapsPage() {
  return (
    <AuthGate>
      <Suspense fallback={<SkeletonRows rows={5} />}>
        <Swaps />
      </Suspense>
    </AuthGate>
  );
}

function Swaps() {
  const trpc = useTRPC();
  const { year, month } = useSelectedMonth();
  const viewerZone = viewerTimeZone();

  const me = useQuery(trpc.me.queryOptions());
  const monthQuery = useQuery(trpc.rota.month.queryOptions({ year, month }));
  const swaps = useQuery(trpc.swaps.mine.queryOptions());

  const memberId = me.data?.memberId ?? null;
  const rows = swaps.data ?? [];
  const incoming = rows.filter((r) => r.direction === 'incoming');
  const outgoing = rows.filter((r) => r.direction === 'outgoing');

  return (
    <>
      <PageHeader
        title="Swaps"
        description={`Times shown in your timezone (${viewerZone}).`}
        action={<MonthPicker year={year} month={month} />}
      />

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-4 sm:space-y-5">
          <RequestList
            title="Waiting on you"
            description="Swaps someone has asked you to agree to."
            empty={{
              title: 'Nothing to answer',
              description: 'When a colleague asks to take one of your shifts, it will appear here.',
            }}
            rows={incoming}
            viewerZone={viewerZone}
          />
          <RequestList
            title="Your requests"
            description="Swaps you have asked for."
            empty={{
              title: 'You have not asked for a swap',
              description:
                'Offer one of your shifts in exchange for another and the request will show up here.',
            }}
            rows={outgoing}
            viewerZone={viewerZone}
          />
        </div>

        <div className="lg:sticky lg:top-[72px]">
          {me.isPending || monthQuery.isPending ? (
            <SkeletonRows rows={4} />
          ) : monthQuery.isError ? (
            <ErrorState
              title="Could not load the rota"
              detail={monthQuery.error.message}
              onRetry={() => void monthQuery.refetch()}
            />
          ) : !memberId ? (
            <Card>
              <CardHeader title="Propose a swap" />
              <EmptyState
                title="Your account is not linked to a team member"
                description="Ask your lead to add you to the team with the email address you signed in with."
              />
            </Card>
          ) : !monthQuery.data ? (
            <Card>
              <CardHeader title="Propose a swap" />
              <EmptyState
                title={`Nothing scheduled for ${monthLabel(year, month)}`}
                description="There is no rota to swap within this month yet."
              />
            </Card>
          ) : (
            <ProposePanel
              shifts={monthQuery.data.shifts}
              myMemberId={memberId}
              viewerZone={viewerZone}
            />
          )}
        </div>
      </div>
    </>
  );
}
