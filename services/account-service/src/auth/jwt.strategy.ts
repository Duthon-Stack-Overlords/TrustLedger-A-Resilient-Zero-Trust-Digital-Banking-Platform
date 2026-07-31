import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import * as jwksRsa from "jwks-rsa";

export interface KeycloakJwtPayload {
  sub: string;
  preferred_username: string;
  iss: string;
  realm_access?: { roles?: string[] };
  exp: number;
}

export interface AuthenticatedUser {
  sub: string;
  username: string;
  roles: string[];
}

// Validates tokens issued by the shared Keycloak realm — this service never
// trusts a shared secret or the gateway's word alone (NFR-002/003
// zero-trust): every request's JWT signature, issuer, and expiry are
// independently verified here via Keycloak's published JWKS.
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    const issuer = process.env.KEYCLOAK_ISSUER;
    if (!issuer) {
      throw new Error("KEYCLOAK_ISSUER must be set");
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      issuer,
      algorithms: ["RS256"],
      secretOrKeyProvider: jwksRsa.passportJwtSecret({
        cache: true,
        cacheMaxAge: 10 * 60 * 1000,
        rateLimit: true,
        jwksRequestsPerMinute: 10,
        jwksUri: process.env.KEYCLOAK_JWKS_URI ?? `${issuer}/protocol/openid-connect/certs`,
      }),
    });
  }

  validate(payload: KeycloakJwtPayload): AuthenticatedUser {
    if (!payload.sub || !payload.preferred_username) {
      throw new UnauthorizedException("Malformed token");
    }
    return {
      sub: payload.sub,
      username: payload.preferred_username,
      roles: payload.realm_access?.roles ?? [],
    };
  }
}
