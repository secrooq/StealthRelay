## 2025-02-15 - Hardcoded Bypass Secret in Two-Factor Authentication

**Vulnerability:** A hardcoded bypass secret `"stealth_dev_bypass_root_2026"` was present in the Two-Factor Authentication (TOTP) verification flow in `src/auth.ts`.
**Learning:** Hardcoded backdoor secrets must never be committed to source code, even for development/recovery purposes, as they provide a permanent backdoor for unauthorized access if discovered.
**Prevention:** Always default bypass expected secrets to `null`. If a bypass is strictly required (e.g., admin recovery), require the presence of an explicit environment variable (e.g., `process.env.ADMIN_BYPASS_SECRET`) that is only set in authorized environments.
