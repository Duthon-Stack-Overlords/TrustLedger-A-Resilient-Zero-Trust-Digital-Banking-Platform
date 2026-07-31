import { Platform } from "react-native";
import * as AuthSession from "expo-auth-session";

// Android emulator's alias for the host machine's localhost. The web target
// runs directly on the host machine, so it uses localhost instead.
// Physical devices need the host's LAN IP — see mobile/README.md.
const KEYCLOAK_HOST = Platform.OS === "web" ? "localhost" : "10.0.2.2";
export const KEYCLOAK_ISSUER = `http://${KEYCLOAK_HOST}:8080/realms/trustledger`;
export const KEYCLOAK_CLIENT_ID = "trustledger-mobile";

export const discovery: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: `${KEYCLOAK_ISSUER}/protocol/openid-connect/auth`,
  tokenEndpoint: `${KEYCLOAK_ISSUER}/protocol/openid-connect/token`,
  revocationEndpoint: `${KEYCLOAK_ISSUER}/protocol/openid-connect/revoke`,
  endSessionEndpoint: `${KEYCLOAK_ISSUER}/protocol/openid-connect/logout`,
  userInfoEndpoint: `${KEYCLOAK_ISSUER}/protocol/openid-connect/userinfo`,
};

export type TokenResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

export async function refreshAccessToken(
  refreshToken: string
): Promise<TokenResponse> {
  const response = await fetch(discovery.tokenEndpoint!, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: KEYCLOAK_CLIENT_ID,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }).toString(),
  });

  if (!response.ok) {
    throw new Error(`Failed to refresh token: ${response.status}`);
  }

  return response.json();
}

export async function fetchUserInfo(accessToken: string) {
  const response = await fetch(discovery.userInfoEndpoint!, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch userinfo: ${response.status}`);
  }

  return response.json() as Promise<{ name?: string; given_name?: string; email?: string }>;
}
