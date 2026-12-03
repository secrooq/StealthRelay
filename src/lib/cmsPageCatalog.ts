import { computeContentScores } from './cmsScoring';

export interface HomeFeatureBox {
  title: string;
  desc: string;
}

export interface HomePageSections {
  pillText: string;
  h1Line1: string;
  h1Line2: string;
  subTagline: string;
  description: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  featureBoxes: HomeFeatureBox[];
  marqueeLabel: string;
  cockpitBadge: string;
  cockpitTitle: string;
  cockpitDescription: string;
  cockpitBarTitle: string;
  workspacesBadge: string;
  workspacesTitle: string;
  workspacesDescription: string;
  workspace1Title: string;
  workspace1Tagline: string;
  workspace1Description: string;
  workspace2Title: string;
  workspace2Tagline: string;
  workspace2Description: string;
  suiteBadge: string;
  suiteTitle: string;
  suiteDescription: string;
  archBadge: string;
  archTitle: string;
  archDescription: string;
  faqTitle: string;
  faqDescription: string;
}

export const DEFAULT_HOME_SECTIONS: HomePageSections = {
  pillText: 'NO AI // NO LOGS // NO TRAINING // AUTO-BURN // SOVEREIGN ENCLAVE ACTIVE',
  h1Line1: 'StealthRelay',
  h1Line2: 'Confidential Zero Trace Workspace',
  subTagline: 'No AI. No Trace. Even We Can\'t Open It.',
  description:
    'A workspace so locked, even we can\'t open it. No AI ever sees it. Your files, chats, deals are locked on your device before they reach our servers — so no one can open them. Not us. Not AI. No one. When you\'re done, they burn. No trace left.',
  primaryCtaLabel: 'Enter Sovereign Workspace',
  primaryCtaHref: '/login',
  secondaryCtaLabel: 'Explore Products',
  secondaryCtaHref: '#all-products',
  featureBoxes: [
    {
      title: 'Zero Server Plaintext',
      desc: 'Locked on your device before upload. Even our engineers cannot open or decrypt your data.',
    },
    {
      title: 'Auto-Burn After Reading',
      desc: 'One-time secret links purge from RAM when opened. Zero traces or logs left behind forever.',
    },
    {
      title: 'NIST PQC ML-KEM-768',
      desc: 'Post-quantum lattice encryption shields your active workspace from future quantum decryption.',
    },
    {
      title: 'Passwordless Passkeys',
      desc: 'FIDO2 biometrics eliminate passwords forever. Hardware keys stop credential leaks.',
    },
  ],
  marqueeLabel: 'Trusted & Revered By Security Teams & Privacy Advocates Across',
  cockpitBadge: 'Sovereign Enclave Cockpit',
  cockpitTitle: 'One Unified Confidential Workspace',
  cockpitDescription:
    'Every tool your executive team needs to operate in secrecy. Client-side encrypted, zero telemetry, burned when completed.',
  cockpitBarTitle: 'Stealth Sovereign Worksuite • Zero Trace Enclave Armed',
  workspacesBadge: 'Architected For High-Stakes Operations',
  workspacesTitle: 'Two Workspaces. Absolute Secrecy.',
  workspacesDescription:
    'StealthRelay segregates your digital footprint into two hardened enclaves designed specifically for personal executive immunity and high-stakes business transactions.',
  workspace1Title: 'Executive Sovereign Enclave',
  workspace1Tagline: 'Personal Immunity & Credentials',
  workspace1Description:
    'Shield your personal digital footprint from data harvesters, AI scrapers, and credential dumps. Maintain your private identities, encrypted blueprints, and master passwords with client-side zero-knowledge isolation.',
  workspace2Title: 'High-Stakes Deal Enclave',
  workspace2Tagline: 'Ephemeral Negotiations & M&A',
  workspace2Description:
    'Conduct confidential acquisitions, litigation disclosures, and executive negotiations without leaving a digital trail. All communication runs ephemeral in browser RAM or connects directly peer-to-peer.',
  suiteBadge: 'Integrated Zero Trace Suite • 4 Categories',
  suiteTitle: 'One Sovereign Suite. Four Focused Pillars.',
  suiteDescription:
    'Every application shares one combined Stealth Vault storage pool and zero-knowledge master seed — organized cleanly across Foundation, Productivity, Communication, and Business.',
  archBadge: 'Quantum-Resistant Foundations',
  archTitle: 'Locked On Your Machine. Never On Our Servers.',
  archDescription:
    'We eliminated the attack surface entirely. No passwords to steal, no server plaintexts to subpoena, and no data retained to train artificial intelligence models.',
  faqTitle: 'Frequently Asked Questions',
  faqDescription: 'Clear, simple answers explaining how your privacy is guaranteed.',
};

export interface CorePageInput {
  id: string;
  title: string;
  h1_title: string;
  slug: string;
  route_path: string;
  hero_subtitle: string;
  focus_keyword: string;
  secondary_keywords: string;
  og_image: string;
  category: string;
  tags: string[];
  aeo_answer_box?: string;
  geo_definition?: string;
  quotable_line?: string;
  faqs?: Array<{ q: string; a: string }>;
  howto_steps?: Array<{ name: string; text: string }>;
  facts?: Array<{ fact: string; sourceUrl: string }>;
  content_override?: string;
  sections_json?: string;
}

const DEFAULT_AUTHOR = {
  author_name: 'StealthRelay Security Engineering',
  author_role: 'Zero-Knowledge Cryptography & Infrastructure Team',
  author_bio:
    'Cryptographic systems engineers maintaining client-side AES-256-GCM, NIST ML-KEM post-quantum encapsulation, and multi-region Vault storage.',
};

function buildCorePageRecord(spec: CorePageInput) {
  const canonicalUrl =
    spec.route_path === '/' ? 'https://stealthrelay.com' : `https://stealthrelay.com${spec.route_path}`;

  const defaultAnswerBox =
    spec.aeo_answer_box ||
    `${spec.title} encrypts confidential files, credentials, and communications inside local browser memory using AES-256-GCM and post-quantum key encapsulation before any upload leaves your device. Neither StealthRelay infrastructure operators, multi-cloud storage providers, nor outside AI models can ever read or train on your plaintext work.`;

  const defaultDefinition =
    spec.geo_definition ||
    `${spec.title} = a zero-knowledge component of StealthRelay's Confidential Zero Trace Workspace that executes client-side encryption locally and isolates server nodes from decryption keys.`;

  const defaultQuote =
    spec.quotable_line ||
    `With ${spec.title}, keys remain on your device so nobody outside your workspace can open your files—not AI, and not us.`;

  const defaultFaqs = spec.faqs || [
    {
      q: `How does ${spec.title} protect files and data from AI scanning?`,
      a: `All encryption and metadata stripping execute inside local browser RAM before any upload occurs. Because servers only receive ciphertext, external LLMs and indexing crawlers cannot parse or train on your records.`,
    },
    {
      q: `Can StealthRelay engineers or storage providers open ${spec.title} content?`,
      a: `No. Decryption keys are derived locally with memory-hard KDFs or URL fragment keys and never leave your client boundary, keeping servers mathematically blind.`,
    },
    {
      q: `What cryptographic standards power ${spec.title}?`,
      a: `${spec.title} combines hardware-accelerated W3C WebCrypto AES-256-GCM with NIST FIPS 203 post-quantum key encapsulation and authenticated integrity verification.`,
    },
    {
      q: `Does ${spec.title} share storage quota with the rest of my workspace?`,
      a: `Yes. Encrypted records share one unified per-workspace pool spanning 2 GB on Free, 100 GB on Starter, 500 GB on Pro, and 3 TB on Enterprise.`,
    },
    {
      q: `How are short-lived or high-volume assets routed and deleted?`,
      a: `Payloads under 50 MB route to low-latency Cloudflare R2 edge storage while payloads 50 MB and above route to Backblaze B2 archival buckets, and burning or deletion purges ciphertext across nodes.`,
    },
  ];

  const defaultFacts = spec.facts || [
    {
      fact: 'W3C Web Cryptography API provides native browser-side AES-GCM encryption primitives without transmitting raw key material.',
      sourceUrl: 'https://www.w3.org/TR/WebCryptoAPI/',
    },
    {
      fact: 'NIST FIPS 203 standardizes ML-KEM (Module-Lattice-Based Key-Encapsulation Mechanism) for post-quantum key establishment.',
      sourceUrl: 'https://csrc.nist.gov/pubs/fips/203/final',
    },
    {
      fact: 'StealthRelay enforces client-side key derivation and metadata scrubbing prior to multi-cloud upload.',
      sourceUrl: 'https://stealthrelay.com/security',
    },
  ];

  const body =
    spec.content_override ||
    `# ${spec.h1_title}

${defaultAnswerBox}

## How does ${spec.title} prevent unauthorized access?

${spec.hero_subtitle} Every workflow around **${spec.focus_keyword}** runs cryptographic operations inside your browser using W3C Web Cryptography API primitives before ciphertext reaches edge nodes or storage buckets.

## What security guarantees apply to ${spec.title}?

| Architecture Layer | Implementation Standard | Zero-Knowledge Guarantee |
| :--- | :--- | :--- |
| Payload Encryption | AES-256-GCM Client Sandbox | Keys stay strictly on your device |
| Key Exchange | NIST FIPS 203 ML-KEM | Post-quantum forward confidentiality |
| Multi-Cloud Storage | Cloudflare R2 (<50 MB) + Backblaze B2 (>=50 MB) | Encrypted ciphertext only on remote storage |

## How do teams deploy ${spec.title}?

1. Create or open a Confidential Zero Trace Workspace using Passkey WebAuthn or Email OTP.
2. Derive or unlock your local master seed completely inside your browser session.
3. Collaborate and share across the unified StealthRelay suite with zero third-party AI training or tracking beacons.`;

  const rawTitleWithBrand = `${spec.h1_title} | StealthRelay`;
  const shortTitleWithBrand = `${spec.title} | StealthRelay`;
  let metaTitle =
    rawTitleWithBrand.length <= 72
      ? rawTitleWithBrand
      : shortTitleWithBrand.length <= 72
      ? shortTitleWithBrand
      : spec.title.slice(0, 58) + ' | StealthRelay';
  if (metaTitle.length > 74) {
    metaTitle = metaTitle.slice(0, 71).trimEnd() + '...';
  }

  const rawMetaDesc = `${spec.hero_subtitle} Built for ${spec.focus_keyword} with zero AI scanning and client-side encryption.`;
  let metaDesc = rawMetaDesc.length <= 168 ? rawMetaDesc : spec.hero_subtitle.slice(0, 165).trimEnd();
  if (metaDesc.length < 75) {
    metaDesc = `${metaDesc} Zero AI training, zero plaintext logs, encrypted in browser RAM.`.slice(0, 168);
  }
  const ogDesc = spec.hero_subtitle.slice(0, 120);

  const row = {
    id: spec.id,
    title: spec.title,
    h1_title: spec.h1_title,
    slug: spec.slug,
    route_path: spec.route_path,
    status: 'published' as const,
    hero_subtitle: spec.hero_subtitle,
    excerpt: spec.hero_subtitle,
    content: body,
    featured_image: spec.og_image,
    categories: JSON.stringify([spec.category]),
    tags: JSON.stringify(spec.tags),
    content_language: 'en',
    visibility: 'public' as const,
    ownership_user_id: 'security@stealthrelay.com',
    bylines: DEFAULT_AUTHOR.author_name,
    published_at: '2026-11-26T00:00:00.000Z',
    expires_at: '',
    who_can_edit: 'super_admin' as const,
    approval_status: 'approved' as const,
    approved_by: 'security@stealthrelay.com',
    approved_at: '2026-11-26T00:00:00.000Z',
    content_modified: 0,
    meta_title: metaTitle,
    meta_description: metaDesc,
    focus_keyword: spec.focus_keyword,
    secondary_keywords: spec.secondary_keywords,
    canonical_url: canonicalUrl,
    noindex: 0,
    aeo_answer_box: defaultAnswerBox,
    aeo_h2_questions: 1,
    aeo_faqs_json: JSON.stringify(defaultFaqs),
    aeo_has_table_or_list: 1,
    aeo_speakable: 1,
    aeo_speakable_text: defaultAnswerBox,
    aeo_howto_steps_json: JSON.stringify(
      spec.howto_steps || [
        { name: 'Initialize Workspace', text: `Sign in via FIDO2 Passkey or Email OTP to activate ${spec.title}.` },
        { name: 'Encrypt Locally', text: 'Browser sandbox derives AES-256-GCM keys and scrubs sensitive metadata.' },
        { name: 'Share with Controls', text: 'Distribute access links with optional expiration, password, or burn rules.' },
      ]
    ),
    geo_summary: `${spec.title} delivers ${spec.hero_subtitle.toLowerCase()} Because encryption completes inside browser memory prior to network transmission, AI scrapers and cloud hosts observe only ciphertext.`,
    geo_definition: defaultDefinition,
    geo_facts_json: JSON.stringify(defaultFacts),
    geo_entity: `StealthRelay, ${spec.title}, Zero Trace Workspace`,
    geo_quotable_line: defaultQuote,
    author_name: DEFAULT_AUTHOR.author_name,
    author_role: DEFAULT_AUTHOR.author_role,
    author_bio: DEFAULT_AUTHOR.author_bio,
    show_last_updated: 1,
    og_title: metaTitle,
    og_description: ogDesc,
    og_image: spec.og_image,
    twitter_card: 'summary_large_image' as const,
    social_avatar: '/social-avatar.png',
    sections_json: spec.sections_json || '{}',
    is_core: 1,
    author: 'security@stealthrelay.com',
  };

  const scores = computeContentScores(row, 'page');
  return {
    ...row,
    seo_score: scores.seoScore,
    aeo_score: scores.aeoScore,
    geo_score: scores.geoScore,
  };
}

export function getAllFrontendCorePages() {
  const specs: CorePageInput[] = [
    {
      id: 'pg_home',
      title: 'Home — Confidential Zero Trace Workspace',
      h1_title: 'StealthRelay — Confidential Zero Trace Workspace',
      slug: 'home',
      route_path: '/',
      hero_subtitle: 'The private workspace AI cannot read: encrypted email, files, passwords, meetings, docs, and CRM under one unified pool.',
      focus_keyword: 'zero trace workspace',
      secondary_keywords: 'zero knowledge workspace, no ai workspace, encrypted workspace suite',
      og_image: '/og-image.png',
      category: 'Platform',
      tags: ['zero-trace-workspace', 'zero-knowledge', 'no-ai'],
      geo_definition:
        'Zero Trace Workspace = a browser-encrypted work suite where decryption keys never leave client hardware and neither servers nor third-party AI can inspect contents.',
      quotable_line: 'No AI. No Trace. We cannot open your files, even if we wanted to.',
      sections_json: JSON.stringify(DEFAULT_HOME_SECTIONS),
      faqs: [
        {
          q: 'What does "Zero Trace Workspace" mean?',
          a: 'Once you finish your work or close your session, there is no history, no logs, and no leftover plaintext files on any server. Everything is locked on your device with keys only you have, and self-destructing links burn permanently.',
        },
        {
          q: 'Can AI models or web crawlers train on my documents?',
          a: 'No. Never. Before any file or note is synchronized, it is encrypted on your computer with AES-256-GCM. Even if an AI crawler scanned our servers, it would only see random scrambled bytes that cannot be decrypted.',
        },
        {
          q: 'What happens when someone opens a burn-after-reading secret?',
          a: 'The instant the recipient opens the link, the encrypted payload is downloaded to their browser, decrypted once inside volatile RAM, and immediately erased from the server so refreshing yields 404.',
        },
        {
          q: 'Why are Passkeys safer than traditional passwords?',
          a: 'Passwords can be phished, guessed, or intercepted in database breaches. Passkeys use hardware-bound WebAuthn biometrics like Apple Face ID or Windows Hello so no master password is stored server-side.',
        },
        {
          q: 'Can StealthRelay or government agencies decrypt my files?',
          a: 'No. StealthRelay uses zero-knowledge client-side encryption where your keys remain on your device. We hold no master key, backdoor, or server escrow capable of unlocking your data.',
        },
      ],
    },
    {
      id: 'pg_pricing',
      title: 'Pricing & Per-Workspace Storage Tiers',
      h1_title: 'Simple Encrypted Workspace Pricing',
      slug: 'pricing',
      route_path: '/pricing',
      hero_subtitle: 'All StealthRelay encrypted apps unlocked on every tier with unified per-workspace Stealth Vault storage.',
      focus_keyword: 'encrypted workspace pricing',
      secondary_keywords: 'zero knowledge pricing, private cloud workspace tiers, per workspace billing',
      og_image: '/og-image.png',
      category: 'Platform',
      tags: ['pricing', 'zero-knowledge', 'enterprise'],
    },
    {
      id: 'pg_about',
      title: 'About StealthRelay',
      h1_title: 'About StealthRelay — Mathematical Privacy by Design',
      slug: 'about',
      route_path: '/about',
      hero_subtitle: 'Our mission at Secrooq Ltd. to make mathematical zero-knowledge privacy effortless for high-trust teams.',
      focus_keyword: 'about stealthrelay',
      secondary_keywords: 'secrooq ltd, zero knowledge engineering, privacy mission',
      og_image: '/og-image.png',
      category: 'Company',
      tags: ['about', 'zero-knowledge', 'trust'],
    },
    {
      id: 'pg_contact',
      title: 'Contact StealthRelay Support & Sales',
      h1_title: 'Contact StealthRelay Support & Enterprise Team',
      slug: 'contact',
      route_path: '/contact',
      hero_subtitle: 'Reach our support and engineering helpdesk securely via Cloudflare Turnstile-protected encrypted intake.',
      focus_keyword: 'contact stealthrelay',
      secondary_keywords: 'enterprise security onboarding, support helpdesk, stealthrelay ticket',
      og_image: '/og-image.png',
      category: 'Company',
      tags: ['contact', 'support', 'enterprise'],
    },
    {
      id: 'pg_solutions',
      title: 'Enterprise & High-Trust Solutions',
      h1_title: 'Confidential Solutions for M&A, Legal & Security Teams',
      slug: 'solutions',
      route_path: '/solutions',
      hero_subtitle: 'Deploy isolated deal rooms, zero-AI office tools, out-of-band meetings, and Bitcoin-anchored e-signatures.',
      focus_keyword: 'confidential enterprise solutions',
      secondary_keywords: 'm&a virtual data room, legal confidential workspace, family office security',
      og_image: '/screenshots/stealth_crm.webp',
      category: 'Solutions',
      tags: ['m-and-a', 'law-firms', 'family-office'],
    },
    {
      id: 'pg_docs',
      title: 'Documentation — StealthRelay Encrypted Suite',
      h1_title: 'StealthRelay Cryptographic & Product Documentation',
      slug: 'docs',
      route_path: '/docs',
      hero_subtitle: 'Architecture specifications for ML-KEM post-quantum encapsulation, GF(2^8) Shamir sharding, and unified Vault storage.',
      focus_keyword: 'stealthrelay documentation',
      secondary_keywords: 'cryptographic architecture docs, shamir secret sharing guide, pwa install',
      og_image: '/og-image.png',
      category: 'Resources',
      tags: ['documentation', 'ml-kem-1024', 'shamir-secret-sharing'],
    },
    {
      id: 'pg_status',
      title: 'System Status — Sovereign Edge & Vault Telemetry',
      h1_title: 'StealthRelay Live Edge & Storage System Status',
      slug: 'status',
      route_path: '/status',
      hero_subtitle: 'Inspect live health telemetry across edge routing relays, Cloudflare R2, Backblaze B2 buckets, and enclave workers.',
      focus_keyword: 'stealthrelay system status',
      secondary_keywords: 'edge latency telemetry, vault storage uptime, cloudflare r2 backblaze b2 status',
      og_image: '/og-image.png',
      category: 'Platform',
      tags: ['status', 'uptime', 'infrastructure'],
    },
    {
      id: 'pg_blog',
      title: 'StealthRelay Journal (Blog)',
      h1_title: 'StealthRelay Journal — Zero Trace Guides & Security Briefings',
      slug: 'blog',
      route_path: '/blog',
      hero_subtitle: 'Practical comparisons, product guides, and workflows explaining why AI cannot inspect zero-knowledge workspaces.',
      focus_keyword: 'zero trace security blog',
      secondary_keywords: 'copilot alternatives, google workspace privacy comparisons, zero knowledge guides',
      og_image: '/og-image.png',
      category: 'Resources',
      tags: ['blog', 'comparisons', 'product-guides'],
    },
    {
      id: 'pg_legal',
      title: 'Legal Hub — Secrooq Ltd. Governance',
      h1_title: 'StealthRelay Legal & Compliance Hub',
      slug: 'legal',
      route_path: '/legal',
      hero_subtitle: 'Central index for Terms of Service, Privacy Policy, Data Processing Addendum, Cookie Policy, and Disclosures.',
      focus_keyword: 'stealthrelay legal hub',
      secondary_keywords: 'secrooq ltd compliance, gdpr documentation, terms privacy links',
      og_image: '/og-image.png',
      category: 'Legal',
      tags: ['legal', 'gdpr', 'compliance'],
    },
    {
      id: 'pg_terms',
      title: 'Terms of Service',
      h1_title: 'StealthRelay Terms of Service',
      slug: 'terms',
      route_path: '/terms',
      hero_subtitle: 'Contractual terms governing workspace access, zero-knowledge key custody, acceptable use, and England & Wales jurisdiction.',
      focus_keyword: 'stealthrelay terms of service',
      secondary_keywords: 'zero knowledge acceptable use, subscription terms, secrooq ltd terms',
      og_image: '/og-image.png',
      category: 'Legal',
      tags: ['legal', 'terms'],
    },
    {
      id: 'pg_privacy',
      title: 'Privacy Policy',
      h1_title: 'StealthRelay Privacy Policy — Zero Data Retention',
      slug: 'privacy',
      route_path: '/privacy',
      hero_subtitle: 'Strict metadata minimization guarantees explaining how zero-knowledge cryptography keeps payloads unreadable on servers.',
      focus_keyword: 'stealthrelay privacy policy',
      secondary_keywords: 'zero telemetry, gdpr consent mode, encrypted storage privacy policy',
      og_image: '/og-image.png',
      category: 'Legal',
      tags: ['legal', 'privacy', 'gdpr'],
    },
    {
      id: 'pg_dpa',
      title: 'Data Processing Addendum (DPA)',
      h1_title: 'GDPR Data Processing Addendum (DPA)',
      slug: 'dpa',
      route_path: '/dpa',
      hero_subtitle: 'GDPR Art. 28 and UK GDPR Standard Contractual Clauses for organizations running regulated encrypted workspaces.',
      focus_keyword: 'stealthrelay dpa',
      secondary_keywords: 'gdpr art 28 processor, standard contractual clauses, enterprise dpa',
      og_image: '/og-image.png',
      category: 'Legal',
      tags: ['legal', 'dpa', 'gdpr'],
    },
    {
      id: 'pg_cookie_policy',
      title: 'Cookie Policy',
      h1_title: 'StealthRelay Cookie Policy & Consent Disclosures',
      slug: 'cookie-policy',
      route_path: '/cookie-policy',
      hero_subtitle: 'Transparent disclosure of essential session tokens, Turnstile anti-bot cookies, and opt-in telemetry preferences.',
      focus_keyword: 'stealthrelay cookie policy',
      secondary_keywords: 'strictly necessary cookies, consent mode disclosure, session security',
      og_image: '/og-image.png',
      category: 'Legal',
      tags: ['legal', 'cookies'],
    },
    {
      id: 'pg_prod_relay',
      title: 'Stealth Relay',
      h1_title: 'Stealth Relay — Disposable Email Masks & Tracker Stripping',
      slug: 'products/relay',
      route_path: '/products/relay',
      hero_subtitle: 'Protect your real email inbox with instant disposable aliases, custom domains, and automated 1x1 tracker removal.',
      focus_keyword: 'disposable email alias relay',
      secondary_keywords: 'anonymous email forwarding, srs email masking, tracker pixel removal',
      og_image: '/screenshots/stealth_relay.webp',
      category: 'Foundation',
      tags: ['stealth-relay', 'email-masking', 'foundation'],
    },
    {
      id: 'pg_prod_vanish',
      title: 'Stealth Vanish',
      h1_title: 'Stealth Vanish — Self-Destructing Secrets & Burn Links',
      slug: 'products/vanish',
      route_path: '/products/vanish',
      hero_subtitle: 'Send one-time encrypted messages and files up to 250 MB that burn physically from servers after reading.',
      focus_keyword: 'burn after reading secret link',
      secondary_keywords: 'self destructing file share, ephemeral link, url fragment encryption',
      og_image: '/screenshots/stealth_vanish.webp',
      category: 'Foundation',
      tags: ['stealth-vanish', 'burn-link', 'ephemeral-sharing'],
    },
    {
      id: 'pg_prod_vault',
      title: 'Stealth Vault',
      h1_title: 'Stealth Vault — Files No One Can Open',
      slug: 'products/vault',
      route_path: '/products/vault',
      hero_subtitle: 'Zero-knowledge encrypted drive storing your files across Cloudflare R2 (<50MB) and Backblaze B2 (>=50MB) with keys kept strictly on your device.',
      focus_keyword: 'encrypted drive alternative',
      secondary_keywords: 'zero knowledge cloud storage, shamir secret sharing vault, google drive alternative no ai',
      og_image: '/screenshots/stealth_vault_clean.webp',
      category: 'Foundation',
      tags: ['stealth-vault', 'encrypted-storage', 'google-drive-alternative'],
      aeo_answer_box:
        'Stealth Vault stores your files with keys on your device using client-side AES-256-GCM encryption and NIST FIPS 203 post-quantum wrapping before upload. Unlike traditional cloud drives, StealthRelay servers and outside AI models never receive decryption keys and cannot open, index, or train on your files.',
      geo_definition:
        'Stealth Vault = a zero-knowledge encrypted file storage vault combining client-side AES-256-GCM key custody, invisible leak watermarking, and dual R2/Backblaze B2 encrypted sharding.',
      quotable_line: 'Stealth Vault encrypts every file on your device first—we cannot open your files, even if we wanted to.',
    },
    {
      id: 'pg_prod_pass',
      title: 'Stealth Pass',
      h1_title: 'Stealth Pass — Zero-Knowledge Password & 2FA Vault',
      slug: 'products/pass',
      route_path: '/products/pass',
      hero_subtitle: 'Biometric password vault using memory-hard Argon2id derivation and zero-leak credential sharing links.',
      focus_keyword: 'zero knowledge password manager',
      secondary_keywords: '1password alternative zero knowledge, argon2id password vault, secure password sharing',
      og_image: '/screenshots/stealth_pass.webp',
      category: 'Foundation',
      tags: ['stealth-pass', 'password-manager', 'argon2id'],
    },
    {
      id: 'pg_prod_writer',
      title: 'Stealth Writer',
      h1_title: 'Stealth Writer — Encrypted Docs Without AI Training',
      slug: 'products/writer',
      route_path: '/products/writer',
      hero_subtitle: 'Collaborative rich-text documents encrypted client-side in your browser so Copilot or Gemini cannot scan drafts.',
      focus_keyword: 'private encrypted google docs alternative',
      secondary_keywords: 'zero ai document editor, e2ee docs collaboration, encrypted legal drafts',
      og_image: '/screenshots/stealth_writer_v3.webp',
      category: 'Productivity',
      tags: ['stealth-writer', 'google-docs-alternative', 'encrypted-docs'],
    },
    {
      id: 'pg_prod_sheet',
      title: 'Stealth Sheet',
      h1_title: 'Stealth Sheet — Confidential Spreadsheets & Cap Tables',
      slug: 'products/sheet',
      route_path: '/products/sheet',
      hero_subtitle: 'Zero-knowledge financial models, formulas, and cap tables encrypted inside local RAM before saving to Stealth Vault.',
      focus_keyword: 'encrypted spreadsheet alternative',
      secondary_keywords: 'private excel alternative, confidential cap table spreadsheet, zero ai spreadsheets',
      og_image: '/screenshots/stealth_sheet.webp',
      category: 'Productivity',
      tags: ['stealth-sheet', 'cap-table', 'finance'],
    },
    {
      id: 'pg_prod_notes',
      title: 'Stealth Notes',
      h1_title: 'Stealth Notes — Confidential Markdown Notebooks AI Cannot Train On',
      slug: 'products/notes',
      route_path: '/products/notes',
      hero_subtitle: 'Private encrypted notes, nested folders, and read-only shared notebooks sealed on your device.',
      focus_keyword: 'encrypted markdown notes app',
      secondary_keywords: 'private notion alternative, zero knowledge note taking, e2ee notebook',
      og_image: '/screenshots/stealth_notes.webp',
      category: 'Productivity',
      tags: ['stealth-notes', 'zero-knowledge'],
    },
    {
      id: 'pg_prod_canvas',
      title: 'Stealth Canvas',
      h1_title: 'Stealth Canvas — Encrypted Whiteboards & Architecture Diagrams',
      slug: 'products/canvas',
      route_path: '/products/canvas',
      hero_subtitle: 'Infinite collaborative whiteboards, flowcharts, and Kanban boards protected with local client-side AES-256-GCM.',
      focus_keyword: 'encrypted infinite whiteboard',
      secondary_keywords: 'private miro alternative, confidential flowcharts, zero knowledge canvas',
      og_image: '/screenshots/stealth_canvas_v3.webp',
      category: 'Productivity',
      tags: ['stealth-canvas', 'templates', 'workflows'],
    },
    {
      id: 'pg_prod_tasks',
      title: 'Stealth Tasks',
      h1_title: 'Stealth Tasks — Encrypted Kanban Boards & Blind-Hashed Checklists',
      slug: 'products/tasks',
      route_path: '/products/tasks',
      hero_subtitle: 'Coordinate sensitive deal milestones and sprint checklists without exposing project names to cloud indexers.',
      focus_keyword: 'encrypted kanban task manager',
      secondary_keywords: 'private trello alternative, confidential project tracking, blind hashed tasks',
      og_image: '/screenshots/stealth_tasks.webp',
      category: 'Productivity',
      tags: ['stealth-tasks', 'workflows'],
    },
    {
      id: 'pg_prod_calendar',
      title: 'Stealth Calendar',
      h1_title: 'Stealth Calendar — Zero-Metadata Schedule & Client Timeline',
      slug: 'products/calendar',
      route_path: '/products/calendar',
      hero_subtitle: 'Encrypted private event scheduling that shields attendee names, meeting titles, and notes from server logs.',
      focus_keyword: 'zero metadata encrypted calendar',
      secondary_keywords: 'private team calendar, e2ee event scheduler, confidential schedule',
      og_image: '/screenshots/stealth_calendar.webp',
      category: 'Productivity',
      tags: ['stealth-calendar', 'zero-knowledge'],
    },
    {
      id: 'pg_prod_contacts',
      title: 'Stealth Contacts',
      h1_title: 'Stealth Contacts — Encrypted Address Book & Blind-Hash Search',
      slug: 'products/contacts',
      route_path: '/products/contacts',
      hero_subtitle: 'Store sensitive executive, client, and source directories with CardDAV parity and local AES-GCM encryption.',
      focus_keyword: 'encrypted address book contacts',
      secondary_keywords: 'private crm directory, zero knowledge contacts, blind hash lookup',
      og_image: '/screenshots/stealth_contacts.webp',
      category: 'Productivity',
      tags: ['stealth-contacts', 'zero-knowledge'],
    },
    {
      id: 'pg_prod_bookings',
      title: 'Stealth Bookings',
      h1_title: 'Stealth Bookings — Confidential Scheduling Links Without Leaks',
      slug: 'products/bookings',
      route_path: '/products/bookings',
      hero_subtitle: 'Share public availability pages while HMAC-blinding calendar slots and automatically creating private meeting rooms.',
      focus_keyword: 'private calendly booking alternative',
      secondary_keywords: 'zero leak appointment scheduler, encrypted booking link, hmac slot availability',
      og_image: '/screenshots/stealth_bookings_v3.webp',
      category: 'Productivity',
      tags: ['stealth-bookings', 'workflows'],
    },
    {
      id: 'pg_prod_meeting',
      title: 'Stealth Meeting',
      h1_title: 'Stealth Meeting — Zero-AI E2EE Video Meetings & Waiting Rooms',
      slug: 'products/meeting',
      route_path: '/products/meeting',
      hero_subtitle: 'Peer-to-peer WebRTC video conferencing with host admission, no third-party transcription bots, and encrypted Backblaze B2 archival recordings.',
      focus_keyword: 'end to end encrypted video meeting',
      secondary_keywords: 'zoom alternative no ai bot, private webrtc video calls, encrypted meeting recording',
      og_image: '/screenshots/stealth_meeting_v3.webp',
      category: 'Communication',
      tags: ['stealth-meeting', 'no-ai'],
    },
    {
      id: 'pg_prod_chat',
      title: 'Stealth Chat',
      h1_title: 'Stealth Chat — Post-Quantum Double-Ratchet Ephemeral Rooms',
      slug: 'products/chat',
      route_path: '/products/chat',
      hero_subtitle: 'RAM-only ephemeral encrypted chat channels utilizing dual R2/B2 Shamir shards without persistent database message logs.',
      focus_keyword: 'ephemeral encrypted team chat',
      secondary_keywords: 'double ratchet browser chat, zero disk messaging, private slack alternative',
      og_image: '/screenshots/stealth_chat.webp',
      category: 'Communication',
      tags: ['stealth-chat', 'zero-trace-workspace'],
    },
    {
      id: 'pg_prod_crm',
      title: 'Stealth CRM',
      h1_title: 'Stealth CRM — Confidential Deal Pipelines & Client Analytics',
      slug: 'products/crm',
      route_path: '/products/crm',
      hero_subtitle: 'Manage M&A deal stages, valuations, and high-trust client relationships inside client-encrypted Kanban and table views.',
      focus_keyword: 'encrypted confidential crm',
      secondary_keywords: 'm&a deal pipeline crm, private salesforce alternative, zero knowledge crm',
      og_image: '/screenshots/stealth_crm.webp',
      category: 'Business',
      tags: ['stealth-crm', 'm-and-a', 'virtual-data-room'],
    },
    {
      id: 'pg_prod_sign',
      title: 'Stealth Sign',
      h1_title: 'Stealth Sign — Zero-Knowledge E-Signatures & Bitcoin Proof',
      slug: 'products/sign',
      route_path: '/products/sign',
      hero_subtitle: 'Execute legally binding NDAs and closing contracts with 6-digit signer PIN verification and zero-fee Bitcoin OpenTimestamps.',
      focus_keyword: 'zero knowledge e signature',
      secondary_keywords: 'docusign alternative encrypted, bitcoin opentimestamps pdf sign, pin verified e sign',
      og_image: '/screenshots/stealth_sign.webp',
      category: 'Business',
      tags: ['stealth-sign', 'docusign-alternative', 'legal-contracts'],
    },
  ];

  return specs.map(buildCorePageRecord);
}
