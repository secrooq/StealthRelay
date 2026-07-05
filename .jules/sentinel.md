## 2024-07-05 - Remove hardcoded NextAuth secret fallbacks
**Vulnerability:** NextAuth used a hardcoded fallback secret (`stealth_relay_nextauth_secret_key_edge_v1_2026`) when `AUTH_SECRET` was missing.
**Learning:** Hardcoded fallbacks undermine secure deployment architecture because they implicitly grant valid session tokens using a predictable key if environment variables fail to load.
**Prevention:** Always cast environment variables securely (e.g. `getEnv("AUTH_SECRET") as string`) to enforce "fail closed" behavior where missing secrets explicitly cause NextAuth to crash or deny access rather than falling back to an insecure state.
