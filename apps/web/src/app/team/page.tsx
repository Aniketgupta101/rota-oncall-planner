'use client';

import { Suspense, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthGate } from '@/components/auth-gate';
import { PageHeading } from '@/components/app-shell';
import { MemberForm } from './member-form';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  SkeletonRows,
} from '@/components/ui';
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
      <PageHeading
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

      <div className="space-y-5">
        {adding ? (
          <MemberForm
            onDone={() => {
              setAdding(false);
              invalidate();
            }}
            onCancel={() => setAdding(false)}
          />
        ) : null}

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
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-line text-left text-[12px] text-ink-muted">
                  <th className="px-5 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Based in</th>
                  <th className="px-3 py-2 font-medium">Timezone</th>
                  <th className="px-3 py-2 font-medium">Role</th>
                  {isLead ? <th className="px-5 py-2 text-right font-medium">Actions</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((m) => (
                  <tr key={m.id} className={m.active ? '' : 'opacity-55'}>
                    <td className="px-5 py-2.5">
                      <p className="font-medium text-ink">{m.name}</p>
                      <p className="text-[12px] text-ink-faint">{m.email}</p>
                    </td>
                    <td className="px-3 py-2.5 text-ink-muted">{m.countryCode}</td>
                    <td className="px-3 py-2.5 text-ink-muted">{m.timezone}</td>
                    <td className="px-3 py-2.5">
                      <Badge tone={m.role === 'lead' ? 'accent' : 'neutral'}>
                        {m.role === 'lead' ? 'Lead' : 'Engineer'}
                      </Badge>
                      {!m.active ? (
                        <span className="ml-1.5">
                          <Badge tone="neutral">Inactive</Badge>
                        </span>
                      ) : null}
                    </td>
                    {isLead ? (
                      <td className="px-5 py-2.5 text-right">
                        {m.active ? (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={deactivate.isPending}
                            onClick={() => deactivate.mutate({ id: m.id })}
                          >
                            Deactivate
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            disabled={reactivate.isPending}
                            onClick={() => reactivate.mutate({ id: m.id })}
                          >
                            Reactivate
                          </Button>
                        )}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        {isLead ? (
          <p className="text-[12px] text-ink-faint">
            Deactivating keeps a member&rsquo;s past shifts intact; they are simply left out of
            future rotas.
          </p>
        ) : null}
      </div>
    </>
  );
}
