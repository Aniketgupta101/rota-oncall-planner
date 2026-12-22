import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const key = 'rota.session-token';

/**
 * The session token lives in the device keystore, not in AsyncStorage.
 * AsyncStorage is a readable file on a rooted or jailbroken device, and this
 * token is enough to act as the engineer who owns it.
 *
 * The web app keeps using its HTTP-only cookie. A phone has no cookie jar
 * worth relying on across restarts, so the API accepts the same session as a
 * bearer token instead.
 *
 * expo-secure-store has no web implementation: on web its native module is
 * absent and every call throws. The app runs on web during development and
 * review, so it falls back to localStorage there, which is the same guarantee
 * the browser already gives the web client. On a device the keystore is used
 * and the fallback is never reached.
 */
const keystoreAvailable = Platform.OS !== 'web';

function webStorage(): Storage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

export async function readToken(): Promise<string | null> {
  if (!keystoreAvailable) return webStorage()?.getItem(key) ?? null;
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    // A locked or unavailable keystore means no usable session, which is the
    // same outcome as not being signed in. Throwing here would leave the app
    // on a screen that can never load.
    return null;
  }
}

export async function writeToken(token: string): Promise<void> {
  if (!keystoreAvailable) {
    webStorage()?.setItem(key, token);
    return;
  }
  await SecureStore.setItemAsync(key, token);
}

export async function clearToken(): Promise<void> {
  if (!keystoreAvailable) {
    webStorage()?.removeItem(key);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Already gone, or the keystore is unavailable. Either way there is
    // nothing left to clear and signing out must still finish.
  }
}
