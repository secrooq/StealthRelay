## 2025-02-27 - [Hardcoded Dummy Secret Fallback Bypass]
**Vulnerability:** The application was using a hardcoded dummy secret (`1x000...AA`) as a fallback if `TURNSTILE_SECRET_KEY` was missing from the environment. This dummy key explicitly bypassed verification, returning `true`.
**Learning:** If the environment variable was accidentally unconfigured or omitted in production, the application would 'fail open', allowing attackers to completely bypass Turnstile CAPTCHA and rate limit protections across auth and newsletter endpoints.
**Prevention:** Implement a 'fail closed' mechanism. If a secret environment variable is missing, explicitly return `false` or throw an error. Restrict any hardcoded dummy bypass keys strictly to non-production development environments.
