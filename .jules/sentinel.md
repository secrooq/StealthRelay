
## 2025-06-06 - Hardcoded Admin 2FA Bypass

**Vulnerability:** Found a hardcoded string `stealth_dev_bypass_root_2026` serving as an unguessable 2FA code backdoor in `src/auth.ts` when `ADMIN_BYPASS_SECRET` is unset.
**Learning:** Development backdoors left in production code can completely compromise user authentication models (especially 2FA).
**Prevention:** Use cryptographically secure fallbacks (like `crypto.randomUUID()`) when expected administrative environment variables are absent, guaranteeing failure defaults safely.
