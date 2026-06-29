## 2024-05-27 - Removed Hardcoded Secrets and Bypasses

**Vulnerability:** Found hardcoded fallback for `AUTH_SECRET` in both `src/middleware.ts` and `src/auth.ts`, alongside a hardcoded 2FA backdoor `stealth_dev_bypass_root_2026` in the NextAuth authorization flow.
**Learning:** Hardcoded fallbacks undermine NextAuth's secure fail state and bypass backdoors introduce a severe security flaw that could easily leak into production.
**Prevention:** Always enforce explicit environment variables for secrets and never leave default strings in security-critical bypass paths.
