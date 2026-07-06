
## 2025-02-27 - Hardcoded Admin 2FA Backdoor & Default Secrets
**Vulnerability:** Found a hardcoded 2FA admin recovery bypass secret (`stealth_dev_bypass_root_2026`) and default fallback NextAuth secrets (`stealth_relay_nextauth_secret_key_edge_v1_2026`) in `src/auth.ts` and `src/middleware.ts`.
**Learning:** Hardcoding default secrets in production code as fallbacks completely negates the security provided by environment variables. A hardcoded backdoor allows trivial authentication bypass if the environment variable is missing or misconfigured.
**Prevention:** Implement a strict "fail closed" pattern. Never hardcode backdoor bypass secrets or authentication secrets in source code, even as defaults. Always initialize secrets as `null` or explicitly read from environment variables, and verify their presence.
