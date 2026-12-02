export type ProductCategoryKey = 'foundation' | 'productivity' | 'communication' | 'business';

export interface SovereignProductMeta {
  id: string;
  title: string;
  href: string;
  productHref: string;
  category: ProductCategoryKey;
  categoryLabel: string;
  tagline: string;
  desc: string;
  img: string;
  badge: string;
  gallery?: Array<{ src: string; alt?: string; label?: string }>;
}

export const PRODUCT_CATEGORIES: Array<{
  key: ProductCategoryKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  gridClass: string;
}> = [
  {
    key: 'foundation',
    label: 'Foundation',
    shortLabel: 'Security First',
    subtitle:
      'Identity masking, ephemeral secret burns, combined multi-cloud vault storage, and biometric credential vaults.',
    gridClass: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5',
  },
  {
    key: 'productivity',
    label: 'Productivity',
    shortLabel: 'Daily Work',
    subtitle:
      'Client-encrypted docs, spreadsheets, notes, whiteboards, Kanban boards, calendars, contacts, and booking links.',
    gridClass: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5',
  },
  {
    key: 'communication',
    label: 'Communication',
    shortLabel: 'Zero-Log People',
    subtitle:
      'Direct peer-to-peer WebRTC video conferencing and RAM-only ephemeral messaging rooms that leave zero residue.',
    gridClass: 'grid-cols-1 md:grid-cols-2 gap-6',
  },
  {
    key: 'business',
    label: 'Business',
    shortLabel: 'Deals & Execution',
    subtitle:
      'Confidential M&A deal pipelines and legally-binding e-signatures with zero-fee Bitcoin OpenTimestamps proofs.',
    gridClass: 'grid-cols-1 md:grid-cols-2 gap-6',
  },
];

export const ALL_16_SOVEREIGN_PRODUCTS: SovereignProductMeta[] = [
  // FOUNDATION (4)
  {
    id: 'relay',
    title: 'Stealth Relay',
    href: '/stealthrelay',
    productHref: '/products/relay',
    category: 'foundation',
    categoryLabel: 'Foundation',
    tagline: 'Disposable email masks that keep your real inbox invisible.',
    desc: 'Stop spam and breaches from exposing your primary address. Generate throwaway aliases in 1 click and kill compromised masks forever.',
    img: '/screenshots/stealth_relay.webp',
    badge: 'Inbound Shield',
  },
  {
    id: 'vanish',
    title: 'Stealth Vanish',
    href: '/stealthvanish',
    productHref: '/products/vanish',
    category: 'foundation',
    categoryLabel: 'Foundation',
    tagline: 'Secret links that burn into dust the second they are read.',
    desc: 'Share credentials, tax IDs, or private payloads once. Automatic EXIF bleaching strips metadata before self-destruction.',
    img: '/screenshots/stealth_vanish.webp',
    badge: 'Auto-Burn',
  },
  {
    id: 'vault',
    title: 'Stealth Vault',
    href: '/stealthvault',
    productHref: '/products/vault',
    category: 'foundation',
    categoryLabel: 'Foundation',
    tagline: 'Unified multi-region zero-knowledge encrypted cloud vault.',
    desc: 'Unified encrypted file storage pooling capacity across your entire workspace. Encrypted locally in browser RAM with GF(2^8) Shamir sharding.',
    img: '/screenshots/stealth_vault_clean.webp',
    badge: 'AES-256-GCM',
  },
  {
    id: 'pass',
    title: 'Stealth Pass',
    href: '/stealthpass',
    productHref: '/products/pass',
    category: 'foundation',
    categoryLabel: 'Foundation',
    tagline: 'Biometric password vault with 4-mode CSPRNG generator.',
    desc: 'Seal logins, hardware 2FA codes, and passkeys under Argon2id derivation. Includes complex password, passphrase, token, and pattern generators.',
    img: '/screenshots/stealth_pass.webp',
    badge: 'Zero-Knowledge',
  },
  // PRODUCTIVITY (8)
  {
    id: 'writer',
    title: 'Stealth Writer',
    href: '/stealthwriter',
    productHref: '/products/writer',
    category: 'productivity',
    categoryLabel: 'Productivity',
    tagline: 'End-to-end encrypted collaborative rich documents.',
    desc: 'Draft specs, memos, and legal briefs with revision history and shared team editing backed directly by your combined Stealth Vault.',
    img: '/screenshots/stealth_writer_v3.webp',
    badge: 'E2EE Rich Docs',
    gallery: [
      {
        src: '/screenshots/stealth_writer_v3.webp',
        alt: 'Stealth Writer full-screen encrypted collaborative document editor',
        label: 'Document Editor',
      },
      {
        src: '/screenshots/stealth_writer_hub_v3.webp',
        alt: 'Stealth Writer encrypted document vault hub',
        label: 'Document Hub',
      },
    ],
  },
  {
    id: 'sheet',
    title: 'Stealth Sheet',
    href: '/stealthsheet',
    productHref: '/products/sheet',
    category: 'productivity',
    categoryLabel: 'Productivity',
    tagline: 'Zero-knowledge spreadsheets and financial models.',
    desc: 'Run budgets, payroll tables, and formulas entirely inside local browser RAM with zero cloud calculation telemetry or AI scraping.',
    img: '/screenshots/stealth_sheet.webp',
    badge: 'Local Formulas',
  },
  {
    id: 'notes',
    title: 'Stealth Notes',
    href: '/stealthnotes',
    productHref: '/products/notes',
    category: 'productivity',
    categoryLabel: 'Productivity',
    tagline: 'Confidential markdown scratchpad AI cannot train on.',
    desc: 'Capture sensitive thoughts, patent sketches, and operational checklists inside blind-hashed notebooks isolated from cloud crawlers.',
    img: '/screenshots/stealth_notes.webp',
    badge: 'Zero-AI Notes',
  },
  {
    id: 'canvas',
    title: 'Stealth Canvas',
    href: '/stealthcanvas',
    productHref: '/products/canvas',
    category: 'productivity',
    categoryLabel: 'Productivity',
    tagline: 'Infinite encrypted whiteboards and architecture diagrams.',
    desc: 'Launch flowcharts, Kanban layouts, mind maps, and system blueprints from 44+ local templates sealed in AES-256-GCM.',
    img: '/screenshots/stealth_canvas_v3.webp',
    badge: '44+ Templates',
    gallery: [
      {
        src: '/screenshots/stealth_canvas_v3.webp',
        alt: 'Stealth Canvas interactive Kanban and mindmap editorial board',
        label: 'Interactive Board',
      },
      {
        src: '/screenshots/stealth_canvas_hub_v3.webp',
        alt: 'Stealth Canvas encrypted template gallery and workspace hub',
        label: 'Canvas & Templates',
      },
    ],
  },
  {
    id: 'tasks',
    title: 'Stealth Tasks',
    href: '/stealthtasks',
    productHref: '/products/tasks',
    category: 'productivity',
    categoryLabel: 'Productivity',
    tagline: 'Private checklists and blind-hashed project milestones.',
    desc: 'Coordinate confidential sprints, security audits, and deliverables with encrypted titles, categories, and team assignments.',
    img: '/screenshots/stealth_tasks.webp',
    badge: 'Encrypted Kanban',
  },
  {
    id: 'calendar',
    title: 'Stealth Calendar',
    href: '/stealthcalendar',
    productHref: '/products/calendar',
    category: 'productivity',
    categoryLabel: 'Productivity',
    tagline: 'Post-quantum timeline with zero attendee leaks.',
    desc: 'Protect who you meet and why. Event subjects, locations, and guest lists stay encrypted with ML-KEM-768 envelopes.',
    img: '/screenshots/stealth_calendar.webp',
    badge: 'ML-KEM-768',
  },
  {
    id: 'contacts',
    title: 'Stealth Contacts',
    href: '/stealthcontacts',
    productHref: '/products/contacts',
    category: 'productivity',
    categoryLabel: 'Productivity',
    tagline: 'Encrypted people and organization directory.',
    desc: 'Manage executive networks, sources, and clients with blind-hashed lookup indexes and direct Stealth CRM deal synchronization.',
    img: '/screenshots/stealth_contacts.webp',
    badge: 'Blind-Hashed',
  },
  {
    id: 'bookings',
    title: 'Stealth Bookings',
    href: '/stealthbookings',
    productHref: '/products/bookings',
    category: 'productivity',
    categoryLabel: 'Productivity',
    tagline: 'Public scheduling pages with zero calendar leakage.',
    desc: 'Share clean client availability windows via HMAC-blinded time slots without exposing private appointments or calendar density.',
    img: '/screenshots/stealth_bookings_v3.webp',
    badge: 'HMAC Slots',
    gallery: [
      {
        src: '/screenshots/stealth_bookings_v3.webp',
        alt: 'Stealth Bookings 3-column calendar and available time slots selector',
        label: 'Calendar & Slots',
      },
      {
        src: '/screenshots/stealth_bookings_form_v3.webp',
        alt: 'Stealth Bookings confidential appointment reservation form',
        label: 'Booking Form',
      },
    ],
  },
  // COMMUNICATION (2)
  {
    id: 'meeting',
    title: 'Stealth Meeting',
    href: '/stealthmeeting',
    productHref: '/products/meeting',
    category: 'communication',
    categoryLabel: 'Communication',
    tagline: 'Peer-to-peer WebRTC video calls with host admission.',
    desc: 'Conduct confidential calls with password-gated rooms, lobby knock approval, and optional client-encrypted Stealth Vault recordings.',
    img: '/screenshots/stealth_meeting_v3.webp',
    badge: 'WebRTC P2P',
    gallery: [
      {
        src: '/screenshots/stealth_meeting_v3.webp',
        alt: 'Stealth Meeting live encrypted room with 3 active participants',
        label: 'Multi-Participant Call',
      },
      {
        src: '/screenshots/stealth_meeting_hub_v3.webp',
        alt: 'Stealth Meeting scheduling hub and encrypted recordings',
        label: 'Meeting Hub',
      },
    ],
  },
  {
    id: 'chat',
    title: 'Stealth Chat',
    href: '/stealthchat',
    productHref: '/products/chat',
    category: 'communication',
    categoryLabel: 'Communication',
    tagline: 'Ephemeral Double-Ratchet messaging and enclave rooms.',
    desc: 'Deploy Sovereign Enclave rooms or burn-on-close RAM channels protected by MLS forward secrecy and forensic anti-leak protections.',
    img: '/screenshots/stealth_chat.webp',
    badge: 'MLS + RAM',
  },
  // BUSINESS (2)
  {
    id: 'crm',
    title: 'Stealth CRM',
    href: '/stealthcrm',
    productHref: '/products/crm',
    category: 'business',
    categoryLabel: 'Business',
    tagline: 'Confidential M&A deal pipeline and client telemetry.',
    desc: 'Track due diligence, NDAs, deal values, and client meetings across custom stages without cloud CRMs harvesting pipeline intelligence.',
    img: '/screenshots/stealth_crm.webp',
    badge: 'Zero-Leak CRM',
  },
  {
    id: 'sign',
    title: 'Stealth Sign',
    href: '/stealthsign',
    productHref: '/products/sign',
    category: 'business',
    categoryLabel: 'Business',
    tagline: 'Legally-binding e-signatures anchored in Bitcoin.',
    desc: 'Place signature fields in browser RAM, gate recipients via offline 6-digit PINs, collect instant payments, and anchor OpenTimestamps proofs.',
    img: '/screenshots/stealth_sign.webp',
    badge: 'QES + Bitcoin',
  },
];
