## 2024-06-17 - [Remove hardcoded AUTH_SECRET fallback]
**Vulnerability:** NextAuth `AUTH_SECRET` had a hardcoded default fallback string (`"stealth_relay_nextauth_secret_key_edge_v1_2026"`) directly embedded in the source code within `src/auth.ts` and `src/middleware.ts`.
**Learning:** The fallback allowed the application to silently bypass NextAuth's missing-secret error in production if the actual `AUTH_SECRET` environment variable wasn't set, relying on a compromised, publicly visible key instead.
**Prevention:** NextAuth secrets must not use hardcoded default fallbacks in source files. Always rely exclusively on environment variables (e.g., `getEnv('AUTH_SECRET') as string`) to ensure NextAuth fails securely if secrets are missing in production.
