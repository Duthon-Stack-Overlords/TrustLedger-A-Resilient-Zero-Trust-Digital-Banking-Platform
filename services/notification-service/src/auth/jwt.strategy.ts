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

// Duplicated verbatim from account-service/src/auth/jwt.strategy.ts — this
// repo has no shared-package tooling, so each service independently
// verifies every token's signature, issuer, and expiry against Keycloak's
// JWKS rather than trusting Kong or account-service's word for it
// (NFR-002/003 zero-trust).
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
