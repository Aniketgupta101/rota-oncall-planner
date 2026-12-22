import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { color, radius, space } from '../lib/theme';

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

/** A state marker always carries its word, never colour alone. */
export function Tag({
  tone,
  children,
}: {
  tone: 'weekend' | 'night' | 'holiday' | 'danger' | 'neutral' | 'accent';
  children: ReactNode;
}) {
  const tones = {
    weekend: color.weekend,
    night: color.night,
    holiday: color.holiday,
    danger: color.danger,
    neutral: color.inkFaint,
    accent: color.accent,
  };
  return (
    <View style={styles.tag}>
      <View style={[styles.tagRule, { backgroundColor: tones[tone] }]} />
      <Text style={[styles.tagText, { color: tones[tone] }]}>{children}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'secondary',
  disabled,
  busy,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  busy?: boolean;
}) {
  const isPrimary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        isPrimary ? styles.buttonPrimary : styles.buttonSecondary,
        (disabled || busy) && styles.buttonDisabled,
        pressed && styles.buttonPressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={isPrimary ? '#fff' : color.ink} size="small" />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            isPrimary && { color: '#fff' },
            variant === 'danger' && { color: color.danger },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDetail}>{detail}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.empty}>
      <ActivityIndicator color={color.inkFaint} />
    </View>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <View style={styles.error}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderColor: color.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: color.inkFaint,
    marginBottom: space(2),
  },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tagRule: { width: 2, height: 9 },
  tagText: { fontSize: 10, fontWeight: '600', letterSpacing: 0.4 },
  button: {
    height: 42,
    borderRadius: radius.base,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space(4),
  },
  buttonPrimary: { backgroundColor: color.accent, borderColor: color.accent },
  buttonSecondary: { backgroundColor: color.surface, borderColor: color.lineStrong },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.8 },
  buttonLabel: { fontSize: 14, fontWeight: '600', color: color.ink },
  empty: { paddingVertical: space(10), paddingHorizontal: space(5), alignItems: 'center' },
  emptyTitle: { fontSize: 14, fontWeight: '600', color: color.ink, textAlign: 'center' },
  emptyDetail: {
    marginTop: space(1),
    fontSize: 13,
    color: color.inkMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  error: {
    borderLeftWidth: 2,
    borderLeftColor: color.danger,
    backgroundColor: color.surface,
    paddingVertical: space(2),
    paddingHorizontal: space(3),
  },
  errorText: { fontSize: 13, color: color.danger },
});
