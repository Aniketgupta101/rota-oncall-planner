import Constants from 'expo-constants';

/**
 * Where the API lives.
 *
 * `localhost` on a phone means the phone itself, so a device or emulator needs
 * the host machine's address. Expo reports the address the bundler is served
 * from, which is exactly that machine, so the default is derived from it
 * rather than left as a value every reviewer has to edit by hand.
 */
function inferredHost(): string | null {
  const url = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  const host = url?.split(':')[0];
  return host && host.length > 0 ? host : null;
}

function resolveApiUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit && explicit.trim().length > 0) return explicit.replace(/\/$/, '');

  const host = inferredHost();
  if (host) return `http://${host}:3001`;

  return 'http://localhost:3001';
}

export const apiUrl = resolveApiUrl();
