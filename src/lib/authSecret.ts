import { getEnv } from "./db";

declare global {
  var __srEphemeralAuthSecret: string | undefined;
}

/**
 * Returns the runtime AUTH_SECRET from environment bindings.
 * Never ships a hardcoded static secret in public source control; if unset during
 * local evaluation/build, generates an ephemeral per-process CSPRNG secret.
 */
export function getAuthSecret(): string {
  const fromEnv = (getEnv("AUTH_SECRET") || process.env.AUTH_SECRET || "").trim();
  if (fromEnv) return fromEnv;

  if (!globalThis.__srEphemeralAuthSecret) {
    globalThis.__srEphemeralAuthSecret = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  }
  return globalThis.__srEphemeralAuthSecret;
}
