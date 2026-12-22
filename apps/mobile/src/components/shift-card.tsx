import { StyleSheet, Text, View } from 'react-native';
import { color, mono, space } from '../lib/theme';
import { crossesDay, dateOnly, timeOnly, toIso, zoneLabel } from '../lib/format';
import { Tag } from './ui';

/**
 * Both clients render a shift the same way, but they get them from different
 * procedures: the team rota names whoever is on call, while an engineer's own
 * upcoming shifts do not, because the answer is always them.
 */
export type ShiftLike = {
  startUtc: string | Date;
  memberName?: string | null;
  memberTimezone?: string | null;
  isWeekendForAssignee: boolean;
  isNightForAssignee: boolean;
  isHolidayForAssignee: boolean;
};

export function ShiftCard({
  shift,
  viewerZone,
  showWho,
}: {
  shift: ShiftLike;
  viewerZone: string;
  showWho: boolean;
}) {
  const iso = toIso(shift.startUtc);
  const theirZone = shift.memberTimezone ?? null;
  const differentDay = theirZone ? crossesDay(iso, viewerZone, theirZone) : false;

  return (
    <View style={styles.row}>
      <View style={styles.when}>
        <Text style={styles.date}>{dateOnly(iso, viewerZone)}</Text>
        <Text style={styles.time}>
          {timeOnly(iso, viewerZone)} {zoneLabel(iso, viewerZone)}
        </Text>
      </View>

      <View style={styles.body}>
        {showWho ? (
          <Text style={styles.who} numberOfLines={1}>
            {shift.memberName ?? 'Nobody on call'}
          </Text>
        ) : null}

        {theirZone ? (
          <Text style={styles.theirTime} numberOfLines={1}>
            {timeOnly(iso, theirZone)} {zoneLabel(iso, theirZone)} their time
            {differentDay ? `, ${dateOnly(iso, theirZone)}` : ''}
          </Text>
        ) : null}

        <View style={styles.tags}>
          {shift.isWeekendForAssignee ? <Tag tone="weekend">Weekend</Tag> : null}
          {shift.isNightForAssignee ? <Tag tone="night">Night</Tag> : null}
          {shift.isHolidayForAssignee ? <Tag tone="holiday">Holiday</Tag> : null}
          {showWho && !shift.memberName ? <Tag tone="danger">Uncovered</Tag> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: space(3),
    paddingVertical: space(3),
    paddingHorizontal: space(4),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  when: { width: 96 },
  date: { fontSize: 13, fontWeight: '600', color: color.ink, ...mono },
  time: { marginTop: 2, fontSize: 11, color: color.inkFaint, ...mono },
  body: { flex: 1, minWidth: 0 },
  who: { fontSize: 14, fontWeight: '600', color: color.ink },
  theirTime: { marginTop: 2, fontSize: 12, color: color.inkMuted, ...mono },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: space(2) },
});
