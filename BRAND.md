# StealthRelay Brand Specifications

## Brand Overview
StealthRelay is a zero-trust cryptographic digital workspace providing end-to-end encrypted storage, disposable email obfuscation relays, and client-side metadata sanitization.

Its aesthetic standard is the **Light Cryptographic Console**: a high-contrast, razor-sharp, distraction-free interface inspired by modern Swiss utility consoles and high-security cryptographic appliances.

---

## Core Visual Philosophy
1. **Light Cryptographic Canvas:** Clean white (`#FFFFFF`) and subtle off-white slate (`#F8FAFC`, `#FCFCFA`) backdrops paired with deep, high-contrast black typography (`#111111`) and controls.
2. **Crisp Precision Borders:** Razor-thin 1px neutral borders (`#E5E7EB` / `border-slate-200`) providing structural hierarchy without visual noise.
3. **Semantic Cryptographic Badges:** Soft pastel-tinted pill badges that communicate operational security states at a glance:
   - **SHA-256 Validated / Active E2EE:** Soft emerald (`bg-emerald-50 text-emerald-700 border-emerald-200`)
   - **AES-256-GCM / Client RAM:** Monospace slate (`bg-slate-100 text-slate-700 border-slate-200`)
   - **Cloudflare R2 Backend:** Amber status dot (`#F59E0B`)
   - **Integrity Verified:** Emerald check pill (`✓ Verified`)
4. **High-Contrast Action Hierarchy:** Primary actions use solid deep black (`bg-neutral-950 text-white rounded-xl hover:bg-neutral-800`), secondary actions use ghost slate outlines (`bg-white border border-[#E5E7EB] hover:bg-slate-50`).

---

## Color Palette Tokens

| Usage | Hex | Tailwind Token |
|---|---|---|
| **Primary Canvas** | `#FFFFFF` | `bg-white` |
| **Console Backdrop** | `#F8FAFC` / `#FCFCFA` | `bg-slate-50` / `bg-[#FCFCFA]` |
| **Card Surface** | `#FFFFFF` | `bg-white border border-[#E5E7EB]` |
| **Primary Text** | `#111111` | `text-[#111111]` |
| **Secondary Text** | `#4B5563` / `#6B7280` | `text-slate-600` / `text-slate-500` |
| **Structural Borders** | `#E5E7EB` | `border-slate-200` / `border-[#E5E7EB]` |
| **Primary Buttons** | `#111111` | `bg-[#111111] hover:bg-neutral-800 text-white` |
| **Cryptographic Active** | `#059669` (Emerald-600) | `text-emerald-700 bg-emerald-50 border-emerald-200` |
| **Warning / Sensitive** | `#DC2626` (Red-600) | `text-rose-700 bg-rose-50 border-rose-200` |

---

## Typography Standards
1. **Headings:** High-density Sans-Serif (`Inter`), bold/extrabold with tight letter tracking (`tracking-tight`).
2. **Metadata & Cryptographic Values:** Monospace (`JetBrains Mono`, `font-mono`) for hashes, FUSE mount paths, cipher modes, chunk sizes, and system telemetry.
