'use client';

import { Suspense, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthGate } from '@/components/layout/auth-gate';
import { PageHeader } from '@/components/layout';
import { MonthPicker, useSelectedMonth } from '@/components/rota/month-picker';
import { HolidayCoverageNotice } from '@/components/holidays/coverage-notice';
import { GeneratePanel } from '@/components/rota/generate-panel';
import { ShiftRow } from '@/components/rota/shift-row';
import { ReasonPanel, type SelectedShift } from '@/components/rota/reason-panel';
import { Badge, Card, CardHeader, EmptyState, ErrorState, SkeletonRows } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';
import { monthLabel, viewerTimeZone } from '@/lib/format';

export default function RotaPage() {
  return (
    <AuthGate>
      <Suspense fallback={<SkeletonRows rows={6} />}>
        <Rota />
      </Suspense>
    </AuthGate>
  );
}

function Rota() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { year, month } = useSelectedMonth();
  const viewerZone = viewerTimeZone();
  const [selected, setSelected] = useState<SelectedShift | null>(null);

  const me = useQuery(trpc.me.queryOptions());
  const monthQuery = useQuery(trpc.rota.month.queryOptions({ year, month }));
  const coverage = useQuery(trpc.rota.holidayCoverage.queryOptions({ year, month }));

  const generate = useMutation(
    trpc.rota.generate.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries();
        setSelected(null);
      },
    }),
  );

  const isLead = me.data?.role === 'lead';
  const stored = monthQuery.data;
  const shifts = stored?.shifts ?? [];
  const openCount = shifts.filter((s) => s.memberId === null).length;

  return (
    <>
      <PageHeader
        title={monthLabel(year, month)}
        description={`On-call rota. Times in your timezone (${viewerZone}) and in each member's own.`}
        action={<MonthPicker year={year} month={month} />}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-5">
        <div className="min-w-0 space-y-4">
          {coverage.data ? <HolidayCoverageNotice coverage={coverage.data} /> : null}

          {/*
            On a phone the sidebar is a long scroll away, so the explanation for
            the row just tapped is brought up here instead of being left behind.
          */}
          <AnimatePresence initial={false}>
            {selected ? (
              <motion.div
                key="inline-reason"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden lg:hidden"
              >
                <ReasonPanel
                  shift={selected}
                  viewerZone={viewerZone}
                  onClose={() => setSelected(null)}
                />
              </motion.div>
            ) : null}
          </AnimatePresence>

          <Card>
            <CardHeader
              title="Shifts"
              description={
                stored
                  ? `${shifts.length} slots, ${openCount > 0 ? `${openCount} uncovered` : 'all covered'}`
                  : 'Not generated yet'
              }
              action={
                openCount > 0 ? <Badge tone="danger">{openCount} uncovered</Badge> : undefined
              }
            />

            {monthQuery.isPending ? (
              <SkeletonRows rows={8} />
            ) : monthQuery.isError ? (
              <ErrorState
                title="Could not load the rota"
                detail={monthQuery.error.message}
                onRetry={() => void monthQuery.refetch()}
              />
            ) : shifts.length === 0 ? (
              <EmptyState
                title={`Nothing scheduled for ${monthLabel(year, month)}`}
                description={
                  isLead
                    ? 'Set the coverage this month needs, then generate. Every shift records why it went to that person.'
                    : 'Your lead has not generated this month yet.'
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {shifts.map((shift, index) => (
                  <ShiftRow
                    key={shift.id}
                    shift={shift}
                    index={index}
                    viewerZone={viewerZone}
                    selected={selected?.id === shift.id}
                    onSelect={() =>
                      setSelected((current) =>
                        current?.id === shift.id ? null : (shift as SelectedShift),
                      )
                    }
                  />
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* The sidebar follows the reader down a long month. */}
        <div className="space-y-4 lg:sticky lg:top-[72px] lg:self-start">
          {isLead ? (
            <GeneratePanel
              year={year}
              month={month}
              hasRota={Boolean(stored)}
              pending={generate.isPending}
              error={generate.error?.message ?? null}
              result={generate.data ?? null}
              onGenerate={(config) => generate.mutate(config)}
            />
          ) : null}

          <div className="hidden lg:block">
            <ReasonPanel shift={selected} viewerZone={viewerZone} />
          </div>
        </div>
      </div>
    </>
  );
}
