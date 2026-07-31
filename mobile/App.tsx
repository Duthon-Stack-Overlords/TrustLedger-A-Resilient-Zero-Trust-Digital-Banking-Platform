import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { refreshAccessToken } from "./lib/auth";
import {
  clearTokens,
  loadTokens,
  saveTokens,
  type StoredTokens,
} from "./lib/secureStore";
import { SignInScreen } from "./screens/SignInScreen";
import { DashboardScreen } from "./screens/DashboardScreen";

export default function App() {
  const [tokens, setTokens] = useState<StoredTokens | null | undefined>(
    undefined
  ); // undefined = still loading from SecureStore

  useEffect(() => {
    (async () => {
      const stored = await loadTokens();
      if (!stored) {
        setTokens(null);
        return;
      }

      if (Date.now() < stored.accessTokenExpires) {
        setTokens(stored);
        return;
      }

      // Access token expired on relaunch — refresh silently (FR-003).
      try {
        const refreshed = await refreshAccessToken(stored.refreshToken);
        const next: StoredTokens = {
          accessToken: refreshed.access_token,
          refreshToken: refreshed.refresh_token,
          accessTokenExpires: Date.now() + refreshed.expires_in * 1000,
        };
        await saveTokens(next);
        setTokens(next);
      } catch {
        await clearTokens();
        setTokens(null);
      }
    })();
  }, []);

  const handleSignedIn = useCallback(async (next: StoredTokens) => {
    await saveTokens(next);
    setTokens(next);
  }, []);

  const handleSignOut = useCallback(async () => {
    await clearTokens();
    setTokens(null);
  }, []);

  if (tokens === undefined) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator />
        <StatusBar style="auto" />
      </View>
    );
  }

  return (
    <>
      {tokens ? (
        <DashboardScreen accessToken={tokens.accessToken} onSignOut={handleSignOut} />
      ) : (
        <SignInScreen onSignedIn={handleSignedIn} />
      )}
      <StatusBar style="light" />
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
