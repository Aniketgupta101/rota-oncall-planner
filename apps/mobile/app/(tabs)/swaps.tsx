import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTRPC } from '../../src/lib/trpc';
import {
  Button,
  Card,
  Empty,
  ErrorNote,
  Loading,
  SectionTitle,
  Tag,
} from '../../src/components/ui';
import { dateOnly, deviceZone, timeOnly, toIso, zoneLabel } from '../../src/lib/format';
import { color, mono, space } from '../../src/lib/theme';

type Row = {
  id: string;
  status: string;
  direction: 'incoming' | 'outgoing';
  message: string | null;
  requesterName: string;
  targetName: string;
  myShift: { startUtc: string | Date } | null;
  theirShift: { startUtc: string | Date } | null;
};

function when(shift: { startUtc: string | Date } | null, zone: string): string {
  if (!shift) return 'a shift that no longer exists';
  const iso = toIso(shift.startUtc);
  return `${dateOnly(iso, zone)} ${timeOnly(iso, zone)} ${zoneLabel(iso, zone)}`;
}

export default function SwapsScreen() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const zone = deviceZone();
  const [refreshing, setRefreshing] = useState(false);

  const swaps = useQuery(trpc.swaps.mine.queryOptions());
  const invalidate = () => void queryClient.invalidateQueries();

  const respond = useMutation(trpc.swaps.respond.mutationOptions({ onSuccess: invalidate }));
  const cancel = useMutation(trpc.swaps.cancel.mutationOptions({ onSuccess: invalidate }));
  const actionError = respond.error?.message ?? cancel.error?.message ?? null;

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await swaps.refetch();
    setRefreshing(false);
  }, [swaps]);

  const rows = (swaps.data ?? []) as Row[];
  const incoming = rows.filter((r) => r.direction === 'incoming');
  const outgoing = rows.filter((r) => r.direction === 'outgoing');

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      {actionError ? <ErrorNote message={actionError} /> : null}

      <View>
        <SectionTitle>Waiting on you</SectionTitle>
        <Card>
          {swaps.isPending ? (
            <Loading />
          ) : swaps.isError ? (
            <ErrorNote message={swaps.error.message} />
          ) : incoming.length === 0 ? (
            <Empty
              title="Nothing to answer"
              detail="When a colleague asks to take one of your shifts, it will appear here."
            />
          ) : (
            incoming.map((row) => (
              <View key={row.id} style={styles.row}>
                <Text style={styles.headline}>{row.requesterName} would like your shift</Text>
                <Text style={styles.detail}>They take {when(row.myShift, zone)}</Text>
                <Text style={styles.detail}>You take {when(row.theirShift, zone)}</Text>
                {row.message ? <Text style={styles.note}>{row.message}</Text> : null}

                {row.status === 'requested' ? (
                  <View style={styles.actions}>
                    <View style={styles.action}>
                      <Button
                        label="Accept"
                        variant="primary"
                        busy={respond.isPending}
                        onPress={() => respond.mutate({ swapId: row.id, accept: true })}
                      />
                    </View>
                    <View style={styles.action}>
                      <Button
                        label="Decline"
                        busy={respond.isPending}
                        onPress={() => respond.mutate({ swapId: row.id, accept: false })}
                      />
                    </View>
                  </View>
                ) : (
                  <View style={styles.status}>
                    <Tag tone="neutral">{row.status}</Tag>
                  </View>
                )}
              </View>
            ))
          )}
        </Card>
      </View>

      <View>
        <SectionTitle>Your requests</SectionTitle>
        <Card>
          {outgoing.length === 0 ? (
            <Empty
              title="You have not asked for a swap"
              detail="Swaps are proposed on the web, where you can see what one would do to the month before you send it."
            />
          ) : (
            outgoing.map((row) => (
              <View key={row.id} style={styles.row}>
                <Text style={styles.headline}>You asked {row.targetName} for a swap</Text>
                <Text style={styles.detail}>You give up {when(row.myShift, zone)}</Text>
                <Text style={styles.detail}>You take {when(row.theirShift, zone)}</Text>

                {row.status === 'requested' ? (
                  <View style={styles.actions}>
                    <View style={styles.action}>
                      <Button
                        label="Cancel request"
                        variant="danger"
                        busy={cancel.isPending}
                        onPress={() => cancel.mutate({ swapId: row.id })}
                      />
                    </View>
                  </View>
                ) : (
                  <View style={styles.status}>
                    <Tag tone="neutral">{row.status}</Tag>
                  </View>
                )}
              </View>
            ))
          )}
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space(4), gap: space(5) },
  row: {
    paddingVertical: space(3.5),
    paddingHorizontal: space(4),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  headline: { fontSize: 14, fontWeight: '600', color: color.ink },
  detail: { marginTop: space(1), fontSize: 12.5, color: color.inkMuted, ...mono },
  note: { marginTop: space(2), fontSize: 13, color: color.inkFaint, fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: space(2), marginTop: space(3) },
  action: { flex: 1 },
  status: { marginTop: space(2) },
});
