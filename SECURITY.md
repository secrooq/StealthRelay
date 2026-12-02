# Security Policy & Cryptographic Verification

## Our Zero-Knowledge Architecture

**StealthRelay** is built as a **Zero Trace Workspace**:

1. **Client-Side Sealing (`src/lib/*Crypto*.ts`, `src/lib/pqc*`, `src/lib/shamir*`)**: All documents, vault files, passwords, notes, calendars, chat payloads, CRM records, and e-signature envelopes are encrypted in local RAM inside your browser via **WebCrypto AES-256-GCM** before leaving the device.
2. **Post-Quantum Key Encapsulation (`src/lib/`)**: Hybrid **NIST FIPS 203 ML-KEM-768 / ML-KEM-1024** key wrapping protects enclave payloads against Harvest-Now, Decrypt-Later quantum attacks.
3. **Threshold Custody (`GF(2^8)` Shamir 2-of-3)**: Sovereign enclave secrets split across threshold shares using finite-field Shamir interpolation with strict local RAM zeroization on session lock.
4. **RAM Metadata Bleaching (`src/lib/metadataBleach.ts` / `piexifjs`)**: Canvas re-rendering and binary header stripping remove EXIF GPS coordinates, camera serials, and author tags prior to encryption.
5. **Passwordless Identity**: Users authenticate with hardware-bound **FIDO2/WebAuthn Passkeys** (Face ID, Touch ID, Windows Hello, YubiKey), TOTP 2FA (`otplib`), and client-verifiable **12-word BIP39 recovery seeds** (`@scure/bip39`).

## What Is Included vs. Excluded in This Repository

- **Included (Open for Public Security Audit & Self-Hosting)**:
  - Complete user-facing Next.js frontend and 16-product Zero Trace Workspace suite.
  - All client-side cryptographic implementations (AES-256-GCM, ML-KEM-768/1024, GF(2^8) Shamir, Argon2id/PBKDF2, EXIF/PDF scrubbing, TOTP, Passkeys).
  - User authentication, workspace partitioning, and Vitest verification suites.
- **Excluded (Managed Cloud Infrastructure Only)**:
  - No API keys, OAuth secrets, `AUTH_SECRET`, Stripe payment secrets, coupon databases, Cloudflare D1 production IDs, WAF rules, or internal admin portals are published here.

## Reporting a Vulnerability

If you discover a cryptographic flaw, XSS vector, zero-knowledge boundary bypass, or authentication issue:

1. **Do NOT open a public GitHub issue** for unpatched security vulnerabilities.
2. Submit your confidential disclosure directly through our Turnstile-protected **[Contact Page](https://stealthrelay.com/contact)** (`https://stealthrelay.com/contact`) with reproduction steps, proof-of-concept details, and affected file paths.
3. Expect an acknowledgment within **24 hours** and a remediation update within **72 hours**.

For public cryptographic documentation, see [stealthrelay.com/docs](https://stealthrelay.com/docs) and [`llms.txt`](https://stealthrelay.com/llms.txt).
