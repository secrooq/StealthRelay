# StealthRelay — Confidential Zero Trace Workspace (Open User Verification Edition)

> **No AI. No Trace. No One Can Open It.**  
> **StealthRelay = Zero Trace Workspace**: A client-side encrypted **16-product workspace suite** powered by **NIST FIPS 203 ML-KEM-768/1024**, **WebCrypto AES-256-GCM**, **GF(2^8) 2-of-3 Shamir Secret Sharing**, **Argon2id**, **RAM EXIF/GPS Metadata Bleaching**, and **Passwordless FIDO2 Passkeys**.

[![Website](https://img.shields.io/badge/Production-stealthrelay.com-059669?style=flat-square)](https://stealthrelay.com)
[![Docs](https://img.shields.io/badge/Docs-stealthrelay.com%2Fdocs-111111?style=flat-square)](https://stealthrelay.com/docs)
[![Security Policy](https://img.shields.io/badge/Security-SECURITY.md-0f766e?style=flat-square)](./SECURITY.md)
[![LLMs Context](https://img.shields.io/badge/GEO-llms.txt-2563eb?style=flat-square)](https://stealthrelay.com/llms.txt)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue?style=flat-square)](./LICENSE)

---

## Direct Answer: What Is StealthRelay?

**StealthRelay is a zero-knowledge, no-AI encrypted workspace suite (`zero trace workspace`) where every file, password, note, document, chat, meeting, and e-signature is encrypted inside local browser RAM before touching any server.** This public repository releases the complete **User Area, UI, and client-side cryptography** so engineers and auditors can inspect, run, and verify every zero-knowledge guarantee locally.

---

## Why This Open-Source Edition Exists

Security claims should never require blind trust. By separating the **Public Verifiable User Edition** (`github.com/secrooq/StealthRelay`) from our private SaaS control plane, anyone can:

1. **Audit every line of cryptography**: Inspect `AES-256-GCM`, `ML-KEM-768/1024`, `GF(2^8)` Shamir threshold math, `Argon2id`/`PBKDF2` derivation, EXIF scrubbing, and FIDO2 WebAuthn verification without trusting opaque bundles.
2. **Customize or build your own frontend UI**: Fork the React 19 / Next.js 16 + Tailwind v4 components cleanly with zero vendor lock-in.
3. **Run local cryptographic tests & catch UI/logic bugs**: Boot the User Workspace locally via `npm run dev` and run the Vitest verification suite via `npm test`.
4. **Confirm zero secret or PII leakage**: Zero hardcoded secrets, zero operator admin panels, and zero production credentials ship in this repository.

---

## What Is Included in the 16-Product Encrypted Workspace Suite?

Every product operates under one unified **Confidential Zero Trace Workspace** and shared combined encrypted storage pool:

| Category | Product | Primary Focus Capability | Route |
| :--- | :--- | :--- | :--- |
| **Foundation** | **Stealth Relay** | Disposable email alias relay & metadata-free inbound forwarding | `/stealthrelay` · [Docs](https://stealthrelay.com/products/relay) |
| **Foundation** | **Stealth Vanish** | Burn-after-reading secret links purged from RAM on first open | `/stealthvanish` · [Docs](https://stealthrelay.com/products/vanish) |
| **Foundation** | **Stealth Vault** | Encrypted drive alternative with EXIF scrubbing & Shamir sharding | `/stealthvault` · [Docs](https://stealthrelay.com/products/vault) |
| **Foundation** | **Stealth Pass** | Zero-knowledge password manager with TOTP & leak audit | `/stealthpass` · [Docs](https://stealthrelay.com/products/pass) |
| **Productivity** | **Stealth Writer** | Private encrypted Google Docs alternative (zero AI training) | `/stealthwriter` · [Docs](https://stealthrelay.com/products/writer) |
| **Productivity** | **Stealth Sheet** | Encrypted spreadsheet alternative with local formula evaluation | `/stealthsheet` · [Docs](https://stealthrelay.com/products/sheet) |
| **Productivity** | **Stealth Notes** | Encrypted Markdown notes app with client-side E2EE notebooks | `/stealthnotes` · [Docs](https://stealthrelay.com/products/notes) |
| **Productivity** | **Stealth Canvas** | Encrypted infinite whiteboard for confidential architecture sketches | `/stealthcanvas` · [Docs](https://stealthrelay.com/products/canvas) |
| **Productivity** | **Stealth Tasks** | Encrypted Kanban task manager for zero-leak project sprints | `/stealthtasks` · [Docs](https://stealthrelay.com/products/tasks) |
| **Productivity** | **Stealth Calendar** | Zero-metadata encrypted calendar & encrypted availability rules | `/stealthcalendar` · [Docs](https://stealthrelay.com/products/calendar) |
| **Productivity** | **Stealth Contacts** | Encrypted address book contacts & CardDAV sync support | `/stealthcontacts` · [Docs](https://stealthrelay.com/products/contacts) |
| **Productivity** | **Stealth Bookings** | Private Calendly booking alternative with E2EE scheduling | `/stealthbookings` · [Docs](https://stealthrelay.com/products/bookings) |
| **Communication** | **Stealth Meeting** | End-to-end encrypted WebRTC video meetings & encrypted rooms | `/stealthmeeting` · [Docs](https://stealthrelay.com/products/meeting) |
| **Communication** | **Stealth Chat** | Ephemeral encrypted team chat with configurable burn timers | `/stealthchat` · [Docs](https://stealthrelay.com/products/chat) |
| **Business** | **Stealth CRM** | Encrypted confidential CRM pipelines, deals & audit logs | `/stealthcrm` · [Docs](https://stealthrelay.com/products/crm) |
| **Business** | **Stealth Sign** | Zero-knowledge e-signature envelopes & verifiable audit trails | `/stealthsign` · [Docs](https://stealthrelay.com/products/sign) |

---

## How Does StealthRelay Guarantee Zero-Knowledge Encryption?

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    USER BROWSER / LOCAL RAM ENCLAVE                     │
│                                                                         │
│  Input File / Doc ─▶ RAM EXIF/PDF Bleach ─▶ WebCrypto AES-256-GCM Seal  │
│                                                  │                      │
│  Master Passkey / Biometric ─▶ Argon2id / PBKDF2 ┴─▶ ML-KEM-768 Wrap    │
│                                                  │                      │
│  Threshold Recovery Seed ─▶ GF(2^8) Shamir 2-of-3 Split                 │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ Zero Plaintext Leaves Device
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│             ZERO-KNOWLEDGE STORAGE & RELAY LAYER (D1 / R2 / B2)         │
│       Stores ONLY sealed ciphertext blobs, IVs, and public routing      │
└─────────────────────────────────────────────────────────────────────────┘
```

- **Cipher Suite**: `AES-256-GCM` authenticated encryption via native `crypto.subtle` + **NIST FIPS 203 ML-KEM-768 / ML-KEM-1024** post-quantum KEM.
- **Secret Splitting**: Finite-field **GF(2^8) 2-of-3 Shamir Secret Sharing** so no single server node or backup provider can reconstruct master key material alone.
- **RAM Zeroization (`Sovereign Session Lock`)**: Locking the session zeroes in-memory Shamir shares and master cryptographic keys until unlocked with a RAM-only Vault PIN or Passkey.
- **Anti-AI Guarantee (`No AI Workspace`)**: Zero documents, vault objects, notes, spreadsheets, or conversations are ever indexed for LLM training (`Content-Signal` applies strictly to public marketing pages and docs, never private workspaces).

---

## How to Verify & Run StealthRelay Locally (Step-by-Step)

### Prerequisites
- **Node.js 20+** and **npm**

### 1. Clone and Configure Environment

```bash
git clone https://github.com/secrooq/StealthRelay.git
cd StealthRelay
npm install
cp .env.example .env.local
```

Set a random local `AUTH_SECRET` in `.env.local` (recommended):

```bash
openssl rand -hex 32
```

### 2. Run Cryptographic & Workspace Verification Tests

```bash
# Type-check entire TypeScript codebase
npx tsc --noEmit

# Execute Vitest cryptographic & zero-knowledge test suite
npm test
```

### 3. Start the Local Zero-Trace Workspace

```bash
npm run dev
```

Open **`http://localhost:3000`** to explore the public showcase, pricing workspace calculator, `/docs` security architecture, or launch `/login` -> `/overview` to inspect the User Workspace UI and network payloads in DevTools.

---

## Multi-Workspace Plan Scaling Model

Verified by unit tests in [`src/lib/plans.ts`](./src/lib/plans.ts) and [`tests/planScaling.test.ts`](./tests/planScaling.test.ts):

| Plan Tier | Default Workspaces (1 Seat) | Combined Storage Pool | Users / Workspace | Per-Seat Scaling (`N` Seats) |
| :--- | :---: | :---: | :---: | :--- |
| **Free** | `1` workspace | `2 GB` | `1` user | Fixed sandbox (`$0/mo`) |
| **Starter** | `3` workspaces | `100 GB` combined | `5` users/ws | `3N` workspaces · `100N GB` combined (`$15/mo` yearly per seat) |
| **Pro** | `5` workspaces | `500 GB` combined | `10` users/ws | `5N` workspaces · `500N GB` combined (`$41/mo` yearly per seat) |
| **Enterprise** | `10` workspaces | `3 TB (3072 GB)` combined | `30` users/ws | `10N` workspaces · `3N TB` combined (`$79/mo` yearly per seat) |

---

## What Is Excluded from This Public Repository?

To uphold defense-in-depth for production deployments on [`stealthrelay.com`](https://stealthrelay.com), this **Public Verifiable User Edition** strictly excludes:

- Operator/SuperAdmin portals (`/stealthadmin`), custom gateway routes, and RBAC personnel directories
- WAF firewall rules, Geo-Fence policies, and security telemetry tables
- Live payment provider keys, Stripe webhook secrets, and promo/coupon campaign logic
- Production Cloudflare D1 database IDs, environment secrets (`.env*`), and `workers/*/node_modules/`

---

## Frequently Asked Questions (AEO / GEO Reference)

### How can security researchers verify zero-knowledge encryption?
Inspect DevTools Network requests during file uploads (`/stealthvault`), note edits (`/stealthnotes`), secret link creation (`/stealthvanish`), or signature sealing (`/stealthsign`) while running locally (`npm run dev`), or audit the client crypto modules in `src/lib/` directly with `npm test`.

### Does StealthRelay use passwords or Google / GitHub SSO?
**StealthRelay does not use Google / GitHub login by design. Sign-in is Passkey-only** (hardware-bound FIDO2 / WebAuthn Passkeys + TOTP 2FA). Unlock with RAM-only Vault PIN or Passkey. Recovery requires **12-word Seed + Backup Email OTP + 48h hold**.

### Where are AI-readable documentation & structured schemas published?
- Live Portal: [https://stealthrelay.com](https://stealthrelay.com)
- Full Documentation: [https://stealthrelay.com/docs](https://stealthrelay.com/docs)
- AI Retrieval Index: [https://stealthrelay.com/llms.txt](https://stealthrelay.com/llms.txt) · [https://stealthrelay.com/llms-full.txt](https://stealthrelay.com/llms-full.txt) · [https://stealthrelay.com/ai.txt](https://stealthrelay.com/ai.txt)

---

## Security & Responsible Disclosure

Found a vulnerability? Never post unpatched security issues publicly. Read [SECURITY.md](./SECURITY.md) or submit a confidential report directly via our [Contact Portal](https://stealthrelay.com/contact) (`https://stealthrelay.com/contact`).

## License

Licensed under the [GNU Affero General Public License v3.0 (AGPL-3.0)](./LICENSE).
