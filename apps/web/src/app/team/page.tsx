'use client';

import { Suspense, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthGate } from '@/components/layout/auth-gate';
import { PageHeader } from '@/components/layout';
import { AnimatePresence, motion } from 'motion/react';
import { MemberForm } from '@/components/team/member-form';
import { MemberList } from '@/components/team/member-list';
import { Button, Card, CardHeader, EmptyState, ErrorState, SkeletonRows } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';

export default function TeamPage() {
  return (
    <AuthGate>
      <Suspense fallback={<SkeletonRows rows={6} />}>
        <Team />
      </Suspense>
    </AuthGate>
  );
}

function Team() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);

  const me = useQuery(trpc.me.queryOptions());
  const members = useQuery(trpc.members.list.queryOptions());
  const isLead = me.data?.role === 'lead';

  const invalidate = () => void queryClient.invalidateQueries();

  const deactivate = useMutation(
    trpc.members.deactivate.mutationOptions({ onSuccess: invalidate }),
  );
  const reactivate = useMutation(
    trpc.members.reactivate.mutationOptions({ onSuccess: invalidate }),
  );

  const rows = members.data ?? [];
  const active = rows.filter((m) => m.active);

  return (
    <>
      <PageHeader
        title="Team"
        description={
          isLead
            ? 'Where each person is based decides their weekend, their night hours and which holidays apply.'
            : 'Your team. Only a lead can make changes.'
        }
        action={
          isLead && !adding ? (
            <Button variant="primary" onClick={() => setAdding(true)}>
              Add member
            </Button>
          ) : undefined
        }
      />

      <div className="space-y-4 sm:space-y-5">
        <AnimatePresence initial={false}>
          {adding ? (
            <motion.div
              key="member-form"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <MemberForm
                onDone={() => {
                  setAdding(false);
                  invalidate();
                }}
                onCancel={() => setAdding(false)}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>

        <Card>
          <CardHeader title="Members" description={`${active.length} active of ${rows.length}`} />

          {members.isPending ? (
            <SkeletonRows rows={6} />
          ) : members.isError ? (
            <ErrorState
              title="Could not load the team"
              detail={members.error.message}
              onRetry={() => void members.refetch()}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              title="Nobody on the team yet"
              description="Add the people who take on-call turns. You need at least one before a rota can be generated."
              action={
                isLead ? (
                  <Button variant="primary" onClick={() => setAdding(true)}>
                    Add the first member
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <MemberList
              members={rows}
              canEdit={isLead}
              busy={deactivate.isPending || reactivate.isPending}
              onDeactivate={(id) => deactivate.mutate({ id })}
              onReactivate={(id) => reactivate.mutate({ id })}
            />
          )}
        </Card>

        {isLead ? (
          <p className="text-xs text-ink-faint">
            Deactivating keeps a member&rsquo;s past shifts intact; they are simply left out of
            future rotas.
          </p>
        ) : null}
      </div>
    </>
  );
}
