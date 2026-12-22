import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '../../src/lib/trpc';
import { Card, Empty, ErrorNote, Loading } from '../../src/components/ui';
import { ShiftCard } from '../../src/components/shift-card';
import { deviceZone, monthLabel } from '../../src/lib/format';
import { color, radius, space } from '../../src/lib/theme';

function shiftMonth(year: number, month: number, by: number) {
  const date = new Date(Date.UTC(year, month - 1 + by, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export default function TeamRotaScreen() {
  const trpc = useTRPC();
  const viewerZone = deviceZone();
  const now = new Date();
  const [when, setWhen] = useState({
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
  });
  const [refreshing, setRefreshing] = useState(false);

  const month = useQuery(trpc.rota.month.queryOptions(when));

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await month.refetch();
    setRefreshing(false);
  }, [month]);

  const shifts = month.data?.shifts ?? [];
  const uncovered = shifts.filter((s) => s.memberId === null).length;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      <View style={styles.monthBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => setWhen(shiftMonth(when.year, when.month, -1))}
          style={styles.step}
        >
          <Text style={styles.stepText}>Previous</Text>
        </Pressable>

        <Text style={styles.monthLabel}>{monthLabel(when.year, when.month)}</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => setWhen(shiftMonth(when.year, when.month, 1))}
          style={styles.step}
        >
          <Text style={styles.stepText}>Next</Text>
        </Pressable>
      </View>

      <Text style={styles.summary}>
        {month.data
          ? `${shifts.length} shifts, ${uncovered === 0 ? 'all covered' : `${uncovered} uncovered`}`
          : 'Not generated yet'}
      </Text>

      <Card>
        {month.isPending ? (
          <Loading />
        ) : month.isError ? (
          <ErrorNote message={month.error.message} />
        ) : shifts.length === 0 ? (
          <Empty
            title={`Nothing scheduled for ${monthLabel(when.year, when.month)}`}
            detail="Your lead has not generated this month yet."
          />
        ) : (
          shifts.map((shift) => (
            <ShiftCard key={shift.id} shift={shift} viewerZone={viewerZone} showWho />
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space(4), gap: space(3) },
  monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: {
    paddingVertical: space(1.5),
    paddingHorizontal: space(3),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.lineStrong,
    borderRadius: radius.base,
    backgroundColor: color.surface,
  },
  stepText: { fontSize: 12, fontWeight: '600', color: color.inkMuted },
  monthLabel: { fontSize: 15, fontWeight: '600', color: color.ink },
  summary: { fontSize: 12, color: color.inkFaint },
});
