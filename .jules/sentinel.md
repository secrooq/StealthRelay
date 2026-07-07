## YYYY-MM-DD - Hardcoded bypass secret
**Vulnerability:** A hardcoded bypass secret `"stealth_dev_bypass_root_2026"` in `src/auth.ts` allows bypassing 2FA if the `ADMIN_BYPASS_SECRET` environment variable is not set.
**Learning:** Hardcoded bypass secrets in code can lead to authentication bypass vulnerabilities in production environments. Even if intended for development, they should not be checked into the source tree. If the env variable defaults to null, it ensures the application fails securely.
**Prevention:** Never use hardcoded secrets. Instead, require an environment variable. If the environment variable isn't present, the expected secret should be set to null, causing the bypass check to fail safely.
