import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '../../src/lib/trpc';
import { Card, Empty, ErrorNote, Loading, SectionTitle } from '../../src/components/ui';
import { ShiftCard } from '../../src/components/shift-card';
import { deviceZone } from '../../src/lib/format';
import { color, space } from '../../src/lib/theme';

export default function MyShiftsScreen() {
  const trpc = useTRPC();
  const viewerZone = deviceZone();
  const [refreshing, setRefreshing] = useState(false);

  const me = useQuery(trpc.me.queryOptions());
  const shifts = useQuery(trpc.rota.myUpcomingShifts.queryOptions());

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([me.refetch(), shifts.refetch()]);
    setRefreshing(false);
  }, [me, shifts]);

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      <SectionTitle>Showing times in {viewerZone}</SectionTitle>

      {me.data && !me.data.memberId ? (
        <View style={styles.notice}>
          <ErrorNote
            message={`You are signed in, but not on a rota. Ask your lead to add you on the Team page with this address: ${me.data.email}`}
          />
        </View>
      ) : null}

      <Card>
        {shifts.isPending ? (
          <Loading />
        ) : shifts.isError ? (
          <ErrorNote message={shifts.error.message} />
        ) : (shifts.data ?? []).length === 0 ? (
          <Empty
            title="Nothing coming up"
            detail="You have no on-call shifts ahead of you. Pull down to check again."
          />
        ) : (
          (shifts.data ?? []).map((shift) => (
            <ShiftCard key={shift.id} shift={shift} viewerZone={viewerZone} showWho={false} />
          ))
        )}
      </Card>

      {me.data?.name ? <Text style={styles.footer}>Signed in as {me.data.name}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space(4), gap: space(3) },
  notice: { marginBottom: space(1) },
  footer: { marginTop: space(2), fontSize: 12, color: color.inkFaint, textAlign: 'center' },
});
