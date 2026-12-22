import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signIn } from '../src/lib/auth';
import { apiUrl } from '../src/lib/api';
import { Button, ErrorNote } from '../src/components/ui';
import { color, radius, space } from '../src/lib/theme';

export default function SignInScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      // Anything cached belongs to whoever was signed in before.
      queryClient.clear();
      router.replace('/');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Rota</Text>
          <Text style={styles.subtitle}>On-call scheduling for teams across timezones.</Text>

          <View style={styles.form}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholder="you@example.com"
              placeholderTextColor={color.inkFaint}
            />

            <Text style={[styles.label, styles.labelSpaced]}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType="password"
              onSubmitEditing={() => void submit()}
            />

            {error ? (
              <View style={styles.errorSlot}>
                <ErrorNote message={error} />
              </View>
            ) : null}

            <View style={styles.action}>
              <Button
                label="Sign in"
                variant="primary"
                busy={busy}
                disabled={email.trim() === '' || password === ''}
                onPress={() => void submit()}
              />
            </View>

            <Text style={styles.hint}>
              Use the address your lead added to the team. Accounts are created on the web.
            </Text>
            <Text style={styles.server}>{apiUrl}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.canvas },
  fill: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: space(6) },
  title: { fontSize: 22, fontWeight: '700', color: color.ink, letterSpacing: -0.4 },
  subtitle: { marginTop: space(1), fontSize: 13, color: color.inkMuted },
  form: {
    marginTop: space(7),
    backgroundColor: color.surface,
    borderColor: color.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    padding: space(5),
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: color.inkFaint,
    marginBottom: space(1.5),
  },
  labelSpaced: { marginTop: space(4) },
  input: {
    height: 42,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.lineStrong,
    borderRadius: radius.base,
    paddingHorizontal: space(3),
    fontSize: 15,
    color: color.ink,
    backgroundColor: color.surface,
  },
  errorSlot: { marginTop: space(4) },
  action: { marginTop: space(5) },
  hint: { marginTop: space(4), fontSize: 12, color: color.inkFaint, lineHeight: 17 },
  server: { marginTop: space(2), fontSize: 11, color: color.inkFaint, fontFamily: 'monospace' },
});
