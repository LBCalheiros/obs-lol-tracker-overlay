import crypto from "node:crypto";
import type { CookieOptions, NextFunction, Request, Response } from "express";

export const SESSION_COOKIE_NAME = "overlay_admin_session";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

interface SessionPayload {
  user: string;
  exp: number;
}

function getAuthEnv() {
  return {
    adminUser: process.env.ADMIN_USER ?? "",
    adminPassword: process.env.ADMIN_PASSWORD ?? "",
    sessionSecret: process.env.SESSION_SECRET ?? "",
  };
}

/** Checks whether all required authentication environment variables are set. */
export function isAuthConfigured(): boolean {
  const { adminUser, adminPassword, sessionSecret } = getAuthEnv();
  return Boolean(adminUser && adminPassword && sessionSecret);
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");

  if (bufA.length !== bufB.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufA, bufB);
}

/** Validates user credentials against ADMIN_USER and ADMIN_PASSWORD. */
export function verifyCredentials(username: string, password: string): boolean {
  const { adminUser, adminPassword, sessionSecret } = getAuthEnv();
  if (!adminUser || !adminPassword || !sessionSecret) {
    return false;
  }

  return safeEqual(username, adminUser) && safeEqual(password, adminPassword);
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

/** Creates an HMAC-signed session token for the given username. */
export function createSessionToken(username: string): string {
  const { sessionSecret } = getAuthEnv();
  if (!sessionSecret) {
    throw new Error("SESSION_SECRET não configurado.");
  }

  const payload: SessionPayload = {
    user: username,
    exp: Date.now() + SESSION_TTL_MS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = signPayload(payloadB64, sessionSecret);

  return `${payloadB64}.${signature}`;
}

/** Verifies an HMAC-signed session token and returns its payload if valid. */
export function verifySessionToken(token: string): SessionPayload | null {
  const { adminUser, sessionSecret } = getAuthEnv();
  if (!adminUser || !sessionSecret || !token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) {
    return null;
  }

  const expectedSignature = signPayload(payloadB64, sessionSecret);
  if (!safeEqual(signature, expectedSignature)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as SessionPayload;

    if (
      typeof decoded.user !== "string" ||
      typeof decoded.exp !== "number" ||
      decoded.exp <= Date.now() ||
      !safeEqual(decoded.user, adminUser)
    ) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

/** Parses an HTTP Cookie header string into a key-value map. */
export function parseCookies(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }

  const cookies: Record<string, string> = {};

  for (const pair of cookieHeader.split(";")) {
    const separatorIndex = pair.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const name = pair.slice(0, separatorIndex).trim();
    const rawValue = pair.slice(separatorIndex + 1).trim();
    if (!name) {
      continue;
    }

    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      cookies[name] = rawValue;
    }
  }

  return cookies;
}

/** Returns cookie options for the admin session cookie. */
export function getSessionCookieOptions(req: Request): CookieOptions {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction || req.secure,
    path: "/admin",
    maxAge: SESSION_TTL_MS,
  };
}

/** Checks if the incoming request carries a valid admin session cookie. */
export function isAuthenticatedRequest(req: Request): boolean {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  return Boolean(token && verifySessionToken(token));
}

/** Express middleware requiring a valid admin session, redirecting otherwise. */
export function requireAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!isAuthenticatedRequest(req)) {
    res.redirect("/admin/login");
    return;
  }

  next();
}
