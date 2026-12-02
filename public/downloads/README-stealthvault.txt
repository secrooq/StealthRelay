StealthRelay Zero-Knowledge Vault Sync Daemon
Version: 0.1.0 (MIT Licensed)

To run the desktop sync client on any OS (Linux / macOS / Windows):
1. Ensure Node.js (>= 18) is installed.
2. In your terminal, run:
   npx tsx desktop-sync/cli.ts
   OR
   npm run sync-client

Files placed inside ~/StealthVault/Sync will automatically encrypt client-side
using Argon2id + AES-256-GCM and sync to your StealthRelay Vault.
