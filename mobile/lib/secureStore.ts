import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export type StoredTokens = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
};

const KEY = "trustledger.tokens";

// expo-secure-store has no web implementation (no Keystore/Keychain there),
// so the web target falls back to localStorage — fine for local dev/demo,
// not a substitute for SecureStore's OS-level encryption on native.
const isWeb = Platform.OS === "web";

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  const value = JSON.stringify(tokens);
  if (isWeb) {
    window.localStorage.setItem(KEY, value);
    return;
  }
  await SecureStore.setItemAsync(KEY, value);
}

export async function loadTokens(): Promise<StoredTokens | null> {
  const raw = isWeb
    ? window.localStorage.getItem(KEY)
    : await SecureStore.getItemAsync(KEY);
  return raw ? (JSON.parse(raw) as StoredTokens) : null;
}

export async function clearTokens(): Promise<void> {
  if (isWeb) {
    window.localStorage.removeItem(KEY);
    return;
  }
  await SecureStore.deleteItemAsync(KEY);
}
