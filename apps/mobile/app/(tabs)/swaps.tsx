import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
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
import { dateOnly, deviceZone, monthLabel, timeOnly, toIso, zoneLabel } from '../../src/lib/format';
import { color, mono, radius, space } from '../../src/lib/theme';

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

function shiftMonth(year: number, month: number, by: number) {
  const date = new Date(Date.UTC(year, month - 1 + by, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function when(shift: { startUtc: string | Date } | null, zone: string): string {
  if (!shift) return 'a shift that no longer exists';
  const iso = toIso(shift.startUtc);
  return `${dateOnly(iso, zone)} ${timeOnly(iso, zone)} ${zoneLabel(iso, zone)}`;
}

export default function SwapsScreen() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const zone = deviceZone();
  const now = new Date();
  const [whenMonth, setWhenMonth] = useState({
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
  });
  const [myShiftId, setMyShiftId] = useState('');
  const [theirShiftId, setTheirShiftId] = useState('');
  const [note, setNote] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const me = useQuery(trpc.me.queryOptions());
  const month = useQuery(trpc.rota.month.queryOptions(whenMonth));
  const swaps = useQuery(trpc.swaps.mine.queryOptions());
  const invalidate = () => void queryClient.invalidateQueries();

  const myMemberId = me.data?.memberId ?? null;
  const monthShifts = month.data?.shifts ?? [];
  const myShifts = useMemo(
    () => (myMemberId ? monthShifts.filter((s) => s.memberId === myMemberId) : []),
    [monthShifts, myMemberId],
  );
  const colleagueShifts = useMemo(
    () =>
      myMemberId ? monthShifts.filter((s) => s.memberId !== null && s.memberId !== myMemberId) : [],
    [monthShifts, myMemberId],
  );

  const readyToPreview = myShiftId !== '' && theirShiftId !== '';
  const preview = useQuery({
    ...trpc.swaps.preview.queryOptions({ myShiftId, theirShiftId }),
    enabled: readyToPreview,
    retry: false,
  });

  const propose = useMutation(
    trpc.swaps.request.mutationOptions({
      onSuccess: () => {
        invalidate();
        setMyShiftId('');
        setTheirShiftId('');
        setNote('');
      },
    }),
  );
  const respond = useMutation(trpc.swaps.respond.mutationOptions({ onSuccess: invalidate }));
  const cancel = useMutation(trpc.swaps.cancel.mutationOptions({ onSuccess: invalidate }));
  const actionError =
    propose.error?.message ?? respond.error?.message ?? cancel.error?.message ?? null;

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([me.refetch(), month.refetch(), swaps.refetch()]);
    setRefreshing(false);
  }, [me, month, swaps]);

  const rows = (swaps.data ?? []) as Row[];
  const incoming = rows.filter((r) => r.direction === 'incoming');
  const outgoing = rows.filter((r) => r.direction === 'outgoing');

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      {actionError ? <ErrorNote message={actionError} /> : null}

      <View>
        <SectionTitle>Propose a swap</SectionTitle>
        <View style={styles.monthBar}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setWhenMonth(shiftMonth(whenMonth.year, whenMonth.month, -1));
              setMyShiftId('');
              setTheirShiftId('');
            }}
            style={styles.step}
          >
            <Text style={styles.stepText}>Previous</Text>
          </Pressable>
          <Text style={styles.monthLabel}>{monthLabel(whenMonth.year, whenMonth.month)}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setWhenMonth(shiftMonth(whenMonth.year, whenMonth.month, 1));
              setMyShiftId('');
              setTheirShiftId('');
            }}
            style={styles.step}
          >
            <Text style={styles.stepText}>Next</Text>
          </Pressable>
        </View>

        <Card>
          {month.isPending ? (
            <Loading />
          ) : !myMemberId ? (
            <Empty
              title="Account not linked"
              detail="Ask your lead to add you to the team with this email address."
            />
          ) : myShifts.length === 0 ? (
            <Empty
              title={`No shifts for you in ${monthLabel(whenMonth.year, whenMonth.month)}`}
              detail="Switch months to pick one of your shifts and preview a swap."
            />
          ) : (
            <View style={styles.proposeBody}>
              <Text style={styles.fieldLabel}>1. Your shift to offer</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                {myShifts.map((s) => {
                  const selected = s.id === myShiftId;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => setMyShiftId(selected ? '' : s.id)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {dateOnly(toIso(s.startUtc), zone)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={[styles.fieldLabel, { marginTop: space(3) }]}>
                2. Colleague shift to take
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                {colleagueShifts.map((s) => {
                  const selected = s.id === theirShiftId;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => setTheirShiftId(selected ? '' : s.id)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {dateOnly(toIso(s.startUtc), zone)} · {s.memberName ?? 'Unassigned'}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {readyToPreview ? (
                <View style={styles.previewBox}>
                  {preview.isPending ? (
                    <Loading />
                  ) : preview.isError ? (
                    <ErrorNote message={preview.error.message} />
                  ) : preview.data ? (
                    <>
                      <View style={styles.previewHeader}>
                        <Tag tone={preview.data.allowed ? 'accent' : 'danger'}>
                          {preview.data.allowed ? 'Allowed' : 'Breaks a rule'}
                        </Tag>
                        <Text style={styles.previewSpread}>
                          Spread {preview.data.before.spreadScore} →{' '}
                          {preview.data.after.spreadScore}
                        </Text>
                      </View>
                      <Text style={styles.previewSummary}>
                        {preview.data.allowed
                          ? preview.data.spreadChange < 0
                            ? 'Makes the month fairer.'
                            : preview.data.spreadChange === 0
                              ? 'Keeps the month just as even.'
                              : `Raises spread by ${preview.data.spreadChange}.`
                          : preview.data.violations
                              .map((v) => `${v.memberName}: ${v.rule}`)
                              .join(' · ') || 'Would leave a slot uncovered.'}
                      </Text>
                    </>
                  ) : null}
                </View>
              ) : null}

              <TextInput
                style={styles.noteInput}
                value={note}
                onChangeText={setNote}
                maxLength={280}
                placeholder="Optional note for your colleague"
                placeholderTextColor={color.inkFaint}
              />

              <View style={{ marginTop: space(3) }}>
                <Button
                  label="Request swap"
                  variant="primary"
                  busy={propose.isPending}
                  disabled={!readyToPreview || preview.data?.allowed !== true}
                  onPress={() =>
                    propose.mutate({
                      myShiftId,
                      theirShiftId,
                      ...(note.trim() ? { message: note.trim() } : {}),
                    })
                  }
                />
              </View>
            </View>
          )}
        </Card>
      </View>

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
              detail="Pick one of your shifts above to preview fairness impact and send a request."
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
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space(2.5),
  },
  step: {
    paddingVertical: space(1.5),
    paddingHorizontal: space(3),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.lineStrong,
    borderRadius: radius.base,
    backgroundColor: color.surface,
  },
  stepText: { fontSize: 12, fontWeight: '600', color: color.inkMuted },
  monthLabel: { fontSize: 14, fontWeight: '600', color: color.ink },
  proposeBody: { padding: space(4) },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: color.inkFaint,
    marginBottom: space(1.5),
  },
  chipRow: { flexDirection: 'row' },
  chip: {
    paddingVertical: space(1.5),
    paddingHorizontal: space(3),
    marginRight: space(2),
    borderRadius: radius.base,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.lineStrong,
    backgroundColor: color.canvas,
  },
  chipSelected: { borderColor: color.accent, backgroundColor: color.accent },
  chipText: { fontSize: 12, fontWeight: '600', color: color.ink },
  chipTextSelected: { color: '#fff' },
  previewBox: {
    marginTop: space(3),
    padding: space(3),
    borderRadius: radius.base,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    backgroundColor: color.canvas,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewSpread: { fontSize: 12, fontWeight: '600', color: color.ink, ...mono },
  previewSummary: { marginTop: space(1.5), fontSize: 12.5, color: color.inkMuted },
  noteInput: {
    marginTop: space(3),
    height: 40,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.lineStrong,
    borderRadius: radius.base,
    paddingHorizontal: space(3),
    fontSize: 13,
    color: color.ink,
    backgroundColor: color.surface,
  },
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
