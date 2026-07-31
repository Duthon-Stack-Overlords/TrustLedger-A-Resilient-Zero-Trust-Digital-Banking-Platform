import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { discovery, KEYCLOAK_CLIENT_ID } from "../lib/auth";
import type { StoredTokens } from "../lib/secureStore";

WebBrowser.maybeCompleteAuthSession();

const redirectUri = AuthSession.makeRedirectUri();

export function SignInScreen({
  onSignedIn,
}: {
  onSignedIn: (tokens: StoredTokens) => void;
}) {
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: KEYCLOAK_CLIENT_ID,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      usePKCE: true,
      scopes: ["openid", "email", "profile"],
    },
    discovery
  );

  useEffect(() => {
    if (response?.type !== "success" || !request?.codeVerifier) {
      return;
    }

    (async () => {
      const result = await AuthSession.exchangeCodeAsync(
        {
          clientId: KEYCLOAK_CLIENT_ID,
          code: response.params.code,
          redirectUri,
          extraParams: { code_verifier: request.codeVerifier! },
        },
        discovery
      );

      onSignedIn({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken ?? "",
        accessTokenExpires: Date.now() + (result.expiresIn ?? 300) * 1000,
      });
    })();
  }, [response]);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>TRUSTLEDGER</Text>
        <Text style={styles.title}>Every request re-verified.</Text>
        <Text style={styles.subtitle}>No single key.</Text>
        <Text style={styles.body}>
          Sign in with your password and a one-time code from your
          authenticator app. There is no master key that unlocks everything —
          every request, from every device, is checked on its own.
        </Text>
        <TouchableOpacity
          style={styles.button}
          disabled={!request}
          onPress={() => promptAsync()}
        >
          {request ? (
            <Text style={styles.buttonText}>Verify &amp; Sign In</Text>
          ) : (
            <ActivityIndicator color="#fff" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0d12",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#12151c",
    borderColor: "#232733",
    borderWidth: 1,
    borderRadius: 16,
    padding: 28,
  },
  badge: {
    color: "#7c9dff",
    fontSize: 13,
    letterSpacing: 1,
    marginBottom: 16,
  },
  title: {
    color: "#f4f5f7",
    fontSize: 26,
    fontWeight: "700",
    marginBottom: 4,
  },
  subtitle: {
    color: "#8b93a7",
    fontSize: 16,
    marginBottom: 16,
  },
  body: {
    color: "#b3b9c8",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 28,
  },
  button: {
    backgroundColor: "#3b6ef6",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontSize: 15,
    fontWeight: "600",
  },
});
