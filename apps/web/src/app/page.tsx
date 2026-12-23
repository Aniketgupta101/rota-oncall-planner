'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AuthGate } from '@/components/layout/auth-gate';
import { PageHeader } from '@/components/layout';
import { MonthPicker, useSelectedMonth } from '@/components/rota/month-picker';
import { HolidayCoverageNotice } from '@/components/holidays/coverage-notice';
import { LoadList, type LoadRow } from '@/components/dashboard/load-list';
import {
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  SkeletonRows,
  Stat,
  StatGrid,
  Button,
} from '@/components/ui';
import { useTRPC } from '@/lib/trpc';
import { monthLabel } from '@/lib/format';

export default function DashboardPage() {
  return (
    <AuthGate>
      <Suspense fallback={<SkeletonRows rows={5} />}>
        <Dashboard />
      </Suspense>
    </AuthGate>
  );
}

function Dashboard() {
  const trpc = useTRPC();
  const { year, month } = useSelectedMonth();

  const me = useQuery(trpc.me.queryOptions());
  const monthQuery = useQuery(trpc.rota.month.queryOptions({ year, month }));
  const coverage = useQuery(trpc.rota.holidayCoverage.queryOptions({ year, month }));

  const isLead = me.data?.role === 'lead';
  const stored = monthQuery.data;
  const shifts = stored?.shifts ?? [];

  const assigned = shifts.filter((s) => s.memberId !== null);
  const openSlots = shifts.length - assigned.length;
  const holidayShifts = assigned.filter((s) => s.isHolidayForAssignee).length;

  const load = buildLoad(assigned);
  const spread = stored?.month.spreadScore ?? null;

  return (
    <>
      <PageHeader
        title={monthLabel(year, month)}
        description={
          stored
            ? `Generated ${generatedOn(stored.month.generatedAt)}.`
            : 'This month has not been generated yet.'
        }
        action={
          <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
            <MonthPicker year={year} month={month} />
            <Link href={{ pathname: '/rota', query: { year, month } }} className="shrink-0">
              <Button variant={stored ? 'primary' : 'secondary'}>
                {stored ? 'Open rota' : isLead ? 'Set up rota' : 'View rota'}
              </Button>
            </Link>
          </div>
        }
      />

      {monthQuery.isPending ? (
        <Card>
          <SkeletonRows rows={5} />
        </Card>
      ) : monthQuery.isError ? (
        <Card>
          <ErrorState
            title="Could not load this month"
            detail={monthQuery.error.message}
            onRetry={() => void monthQuery.refetch()}
          />
        </Card>
      ) : !stored ? (
        <Card>
          <EmptyState
            title={`No rota for ${monthLabel(year, month)}`}
            description={
              isLead
                ? 'Choose the coverage this month needs and generate it. Every shift will come with the reason it went to that person.'
                : 'Your lead has not generated this month yet. You will see your shifts here once they do.'
            }
            action={
              isLead ? (
                <Link href={{ pathname: '/rota', query: { year, month } }}>
                  <Button variant="primary">Set up this month</Button>
                </Link>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-4 sm:space-y-5">
          <StatGrid>
            <Stat label="Shifts" value={shifts.length} detail={`${assigned.length} assigned`} />
            <Stat
              label="Uncovered"
              value={openSlots}
              tone={openSlots > 0 ? 'danger' : 'neutral'}
              detail={openSlots > 0 ? 'Nobody is on call' : 'Every slot covered'}
            />
            <Stat
              label="Fairness spread"
              value={spread ?? 'n/a'}
              tone={spread !== null && spread > 6 ? 'holiday' : 'accent'}
              detail="Lower is fairer"
            />
            <Stat
              label="On a holiday"
              value={holidayShifts}
              tone={holidayShifts > 0 ? 'holiday' : 'neutral'}
              detail={holidayShifts > 0 ? 'Review before publishing' : 'None'}
            />
          </StatGrid>

          {coverage.data ? <HolidayCoverageNotice coverage={coverage.data} /> : null}

          <Card>
            <CardHeader
              title="Load this month"
              description="Totals per person, counted in their own local time."
              action={
                <Link href={{ pathname: '/rota', query: { year, month } }}>
                  <Button size="sm">See every shift</Button>
                </Link>
              }
            />
            {load.length === 0 ? (
              <EmptyState
                title="Nothing assigned"
                description="No shift in this month has an assignee."
              />
            ) : (
              <LoadList rows={load} />
            )}
          </Card>
        </div>
      )}
    </>
  );
}

function generatedOn(iso: string | null | undefined): string {
  const at = iso ? new Date(iso) : new Date();
  return at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

type Shift = {
  memberId: string | null;
  memberName: string | null;
  isWeekendForAssignee: boolean;
  isNightForAssignee: boolean;
  isHolidayForAssignee: boolean;
};

function buildLoad(shifts: Shift[]): LoadRow[] {
  const rows = new Map<string, LoadRow>();

  for (const s of shifts) {
    if (!s.memberId) continue;
    const row = rows.get(s.memberId) ?? {
      memberId: s.memberId,
      memberName: s.memberName ?? 'Unknown',
      shifts: 0,
      weekend: 0,
      night: 0,
      holiday: 0,
    };
    row.shifts += 1;
    if (s.isWeekendForAssignee) row.weekend += 1;
    if (s.isNightForAssignee) row.night += 1;
    if (s.isHolidayForAssignee) row.holiday += 1;
    rows.set(s.memberId, row);
  }

  return [...rows.values()].sort(
    (a, b) => b.shifts - a.shifts || a.memberName.localeCompare(b.memberName),
  );
}
