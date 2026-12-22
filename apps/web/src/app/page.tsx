'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AuthGate } from '@/components/auth-gate';
import { PageHeading } from '@/components/app-shell';
import { MonthPicker, useSelectedMonth } from '@/components/month-picker';
import { HolidayCoverageNotice } from '@/components/holiday-coverage-notice';
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  SkeletonRows,
  Stat,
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
      <PageHeading
        title={monthLabel(year, month)}
        description={
          stored
            ? `Generated ${new Date(stored.month.generatedAt ?? Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.`
            : 'This month has not been generated yet.'
        }
        action={
          <div className="flex items-center gap-3">
            <MonthPicker year={year} month={month} />
            <Link href={{ pathname: '/rota', query: { year, month } }}>
              <Button variant={stored ? 'primary' : 'secondary'}>
                {stored ? 'Open rota' : 'Set up rota'}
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
        <div className="space-y-5">
          <Card className="grid grid-cols-2 divide-x divide-line md:grid-cols-4">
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
              tone={spread !== null && spread > 6 ? 'flag' : 'accent'}
              detail="Lower is fairer"
            />
            <Stat
              label="On a holiday"
              value={holidayShifts}
              tone={holidayShifts > 0 ? 'flag' : 'neutral'}
              detail={holidayShifts > 0 ? 'Review before publishing' : 'None'}
            />
          </Card>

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
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-line text-left text-[12px] text-ink-muted">
                    <th className="px-5 py-2 font-medium">Member</th>
                    <th className="px-3 py-2 text-right font-medium">Shifts</th>
                    <th className="px-3 py-2 text-right font-medium">Weekend</th>
                    <th className="px-3 py-2 text-right font-medium">Night</th>
                    <th className="px-5 py-2 text-right font-medium">Holiday</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {load.map((row) => (
                    <tr key={row.memberId}>
                      <td className="px-5 py-2.5 font-medium text-ink">{row.memberName}</td>
                      <td className="px-3 py-2.5 text-right tabular">{row.shifts}</td>
                      <td className="px-3 py-2.5 text-right tabular text-ink-muted">
                        {row.weekend}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular text-ink-muted">{row.night}</td>
                      <td className="px-5 py-2.5 text-right">
                        {row.holiday > 0 ? (
                          <Badge tone="holiday">{row.holiday}</Badge>
                        ) : (
                          <span className="tabular text-ink-faint">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}
    </>
  );
}

type Shift = {
  memberId: string | null;
  memberName: string | null;
  isWeekendForAssignee: boolean;
  isNightForAssignee: boolean;
  isHolidayForAssignee: boolean;
};

function buildLoad(shifts: Shift[]) {
  const rows = new Map<
    string,
    {
      memberId: string;
      memberName: string;
      shifts: number;
      weekend: number;
      night: number;
      holiday: number;
    }
  >();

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
