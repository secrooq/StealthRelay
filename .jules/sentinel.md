## 2025-02-14 - Fix Hardcoded Secrets & Fail-Open Vulnerabilities in Auth

**Vulnerability:** Found a fail-open pattern in `verifyTurnstile` that would allow an attacker to bypass Turnstile CAPTCHA checks if the `TURNSTILE_SECRET_KEY` was missing in production by falling back to a dummy pass-through key (`1x00000000000000000000000000000000AA`). Additionally, found a hardcoded 2FA bypass secret (`stealth_dev_bypass_root_2026`) that allowed potential backdoor access to the admin panel.
**Learning:** Security verifications should never fail-open or default to successful bypass states when configuration is missing. Hardcoded developer credentials must not be left in production-ready files.
**Prevention:** Implement "fail closed" patterns by explicitly checking `process.env.NODE_ENV !== 'production'` for dummy keys. Default bypass secrets to `null` and mandate explicit environment variables to enable bypass access.
