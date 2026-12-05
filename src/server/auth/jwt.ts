import { SignJWT, jwtVerify } from "jose";

// Kept free of Prisma/DB imports so proxy.ts can use it for optimistic checks.

const ISSUER = "why-not";

type TokenType = "session" | "reset";

export interface TokenPayload {
  sub: string; // user id
  tv: number; // user.tokenVersion at issue time
  typ: TokenType;
}

function secretKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET is missing or too short");
  return new TextEncoder().encode(secret);
}

export async function signToken(payload: TokenPayload, expiresInSeconds: number) {
  return new SignJWT({ tv: payload.tv, typ: payload.typ })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresInSeconds)
    .sign(secretKey());
}

/** Returns the payload if the token is valid, unexpired and of the expected type; otherwise null. */
export async function verifyToken(token: string | undefined, type: TokenType): Promise<TokenPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { issuer: ISSUER, algorithms: ["HS256"] });
    if (payload.typ !== type || typeof payload.sub !== "string" || typeof payload.tv !== "number") return null;
    return { sub: payload.sub, tv: payload.tv, typ: type };
  } catch {
    return null;
  }
}
