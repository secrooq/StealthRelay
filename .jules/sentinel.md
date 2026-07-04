
## 2025-05-18 - Remove Hardcoded Secrets
**Vulnerability:** Hardcoded fallback secrets for AUTH_SECRET and ADMIN_BYPASS_SECRET were found in src/auth.ts and src/middleware.ts.
**Learning:** These fallbacks undermine security by providing attackers a known backdoor or key if environment variables are missing.
**Prevention:** Always fail securely by removing hardcoded fallback secrets and strictly requiring explicit environment variables.
