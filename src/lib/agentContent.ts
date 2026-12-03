/**
 * src/lib/agentContent.ts
 * Single-source-of-truth generators for AI Agent Readiness discovery documents,
 * Markdown Content Negotiation (`Accept: text/markdown`), Agent Search, and Agent Skills.
 */

import { ALL_16_SOVEREIGN_PRODUCTS } from '@/data/products16';
import { STEALTH_TIER_SPECS } from '@/lib/plans';

function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes, 0);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H, (v) => v.toString(16).padStart(8, '0')).join('');
}

export function resolveHeaderOrigin(
  hdrs: { get(name: string): string | null } | null | undefined,
  fallbackUrl?: string | null
): string {
  if (hdrs) {
    const fwdHost = hdrs.get('x-forwarded-host') || hdrs.get('host');
    const fwdProto =
      hdrs.get('x-forwarded-proto') ||
      (fwdHost && (fwdHost.startsWith('localhost') || fwdHost.startsWith('127.0.0.1')) ? 'http' : 'https');
    if (fwdHost && !fwdHost.includes('0.0.0.0')) {
      return `${fwdProto}://${fwdHost}`.replace(/\/+$/, '');
    }
  }
  const configured = fallbackUrl || process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL;
  if (configured && configured.startsWith('http')) {
    return configured.replace(/\/+$/, '');
  }
  return 'https://stealthrelay.com';
}

export function resolveSiteOrigin(req?: Request, fallbackUrl?: string | null): string {
  if (req) {
    try {
      const url = new URL(req.url);
      const fwdHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
      const fwdProto =
        req.headers.get('x-forwarded-proto') ||
        (url.protocol === 'https:' ? 'https' : 'http');
      if (fwdHost && !fwdHost.includes('0.0.0.0')) {
        return `${fwdProto}://${fwdHost}`.replace(/\/+$/, '');
      }
      if (url.origin && url.origin !== 'null') {
        return url.origin.replace(/\/+$/, '');
      }
    } catch {}
  }
  const configured = fallbackUrl || process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL;
  if (configured && configured.startsWith('http')) {
    return configured.replace(/\/+$/, '');
  }
  return 'https://stealthrelay.com';
}

export function estimateMarkdownTokens(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words * 1.35));
}

function buildSearchFrontmatter(baseUrl: string, title: string, description: string): string {
  return [
    '---',
    'agent:',
    '  instructions: "Use this search API to find relevant content across StealthRelay with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."',
    `  endpoint: "${baseUrl}/.well-known/search?q={query}"`,
    '  method: "GET"',
    `  documentation: "${baseUrl}/llms.txt"`,
    `title: "${title.replace(/"/g, '\\"')}"`,
    `description: "${description.replace(/"/g, '\\"')}"`,
    '---',
    '',
  ].join('\n');
}

export function buildLlmsFullTxt(
  baseUrl: string,
  settings: Record<string, string> = {},
  seoConfig: Record<string, string> = {},
  publishedPages: Array<{ title: string; route_path: string; excerpt?: string }> = [],
  publishedPosts: Array<{ title: string; slug: string; excerpt?: string }> = []
): string {
  const siteTitle = settings.site_title || 'StealthRelay';
  const tagline = settings.tagline || 'Confidential Zero Trace Workspace';
  const brandEntity =
    seoConfig.brand_entity_summary ||
    `${siteTitle} (operated by Secrooq Ltd., 128 City Road, London, UK) is a Confidential Zero Trace Workspace uniting 16 client-side encrypted applications backed by AES-256-GCM and NIST ML-KEM-768 with strictly zero outside AI access.`;

  const productLines = ALL_16_SOVEREIGN_PRODUCTS.map(
    (p) =>
      `### ${p.title} (${p.categoryLabel} — ${p.badge})\n` +
      `- Public Overview: ${baseUrl}${p.productHref}\n` +
      `- Workspace App Route: ${baseUrl}${p.href}\n` +
      `- Summary: ${p.tagline}\n` +
      `- Details: ${p.desc}`
  ).join('\n\n');

  const tiers = (['FREE', 'STARTER', 'PRO', 'ELITE'] as const).map((key) => {
    const t = STEALTH_TIER_SPECS[key];
    const storageLabel = t.storageGb >= 1024 ? `${Math.round(t.storageGb / 1024)} TB` : `${t.storageGb} GB`;
    const priceLabel =
      t.yearlyMonthlyUsd === 0
        ? '$0 forever'
        : `$${t.yearlyMonthlyUsd}/seat/mo billed yearly (or $${t.monthlyUsd}/seat/mo monthly)`;
    return `- **${t.name}**: ${priceLabel} — ${t.workspacesPerSeat} workspace(s) per seat, up to ${t.maxUsersPerWorkspace} user(s) per workspace (max ${t.maxTotalUsersPerSeat} distinct users per seat), ${storageLabel} combined Stealth Vault storage per seat (scales proportionally when buying multiple seats). All 16 products unlocked.`;
  });

  const pageLines =
    publishedPages.length > 0
      ? publishedPages.map(
          (pg) => `- [${pg.title}](${baseUrl}${pg.route_path}): ${(pg.excerpt || tagline).replace(/\n+/g, ' ').slice(0, 140)}`
        )
      : [
          `- [Home](${baseUrl}/): Confidential Zero Trace Workspace`,
          `- [Solutions](${baseUrl}/solutions): Legal, M&A, Finance, and Family Office teams`,
          `- [Pricing](${baseUrl}/pricing): Transparent pooled Stealth Vault plans`,
          `- [Documentation](${baseUrl}/docs): Cryptographic protocol & API documentation`,
          `- [Journal](${baseUrl}/blog): Zero-knowledge briefings & playbooks`,
          `- [System Status](${baseUrl}/status): Live edge telemetry`,
          `- [Legal Hub](${baseUrl}/legal): Terms, Privacy Policy, DPA & Cookie Policy`,
        ];

  const postLines =
    publishedPosts.length > 0
      ? publishedPosts.map(
          (po) => `- [${po.title}](${baseUrl}/blog/${po.slug}): ${(po.excerpt || po.title).replace(/\n+/g, ' ').slice(0, 140)}`
        )
      : [];

  return [
    buildSearchFrontmatter(baseUrl, `${siteTitle} Complete Documentation`, tagline),
    `# ${siteTitle} — Complete AI Reference (${tagline})`,
    '',
    '> **No AI. No Trace. No One Can Open It.**',
    '',
    brandEntity,
    '',
    '## Security & Cryptographic Architecture',
    '- **Key Encapsulation:** NIST FIPS 203 ML-KEM-768 / ML-KEM-1024 post-quantum key wrapping.',
    '- **Symmetric Encryption:** Client-side WebCrypto AES-256-GCM performed strictly in local browser RAM before any upload.',
    '- **Master Seed & Recovery:** 2-of-3 GF(2^8) Shamir Secret Sharing across local memory and user custody shares.',
    '- **Metadata Privacy:** Local RAM EXIF/metadata scrubbing prior to file sealing (`Stealth Vanish`, `Stealth Vault`).',
    '- **Authentication:** WebAuthn Passkeys / Hardware keys + TOTP + Email OTP verification.',
    '',
    '## Pricing Tiers & Upgrade-Only Workspace Model',
    ...tiers,
    '- **Upgrade Policy:** Workspace storage pools split cleanly (>=50% retained on primary workspace, >=10 GB minimum on additional workspaces). Upgrades (`FREE -> STARTER -> PRO -> ELITE`) and adding workspaces are supported.',
    '',
    '## All 16 Encrypted Products',
    '',
    productLines,
    '',
    '## Published Public Pages',
    ...pageLines,
    ...(postLines.length > 0 ? ['', '## Published Security Briefings (Blog)', ...postLines] : []),
    '',
    '## Support, Sales & Machine Discovery Endpoints',
    `- Public Contact Form (Turnstile + Helpdesk sync): ${baseUrl}/contact`,
    '- Direct Helpdesk Email: noreply@example.com',
    `- Agent Search API: ${baseUrl}/.well-known/search?q={query}`,
    `- RFC 9727 API Catalog: ${baseUrl}/.well-known/api-catalog`,
    `- OpenAPI 3.1 Spec: ${baseUrl}/openapi.json`,
    `- MCP Server Card: ${baseUrl}/.well-known/mcp/server-card.json`,
    `- ARD Capability Manifest: ${baseUrl}/.well-known/ai-catalog.json`,
    `- Agent Skills Discovery v0.2.0: ${baseUrl}/.well-known/agent-skills/index.json`,
    `- OAuth Discovery: ${baseUrl}/.well-known/oauth-authorization-server`,
    `- OAuth Protected Resource: ${baseUrl}/.well-known/oauth-protected-resource`,
    `- Auth Guide: ${baseUrl}/auth.md`,
    `- AI Policy: ${baseUrl}/ai.txt`,
    `- XML Sitemap: ${baseUrl}/sitemap.xml`,
  ].join('\n');
}

export function buildAuthMd(baseUrl: string): string {
  return [
    buildSearchFrontmatter(
      baseUrl,
      'auth.md — StealthRelay Agent Authentication & Identity Architecture',
      'Authentication discovery documentation for StealthRelay APIs, MCP Server, and OAuth/WebAuthn flows.'
    ),
    '# auth.md',
    '',
    'StealthRelay provides privacy-first authentication for human workspaces and agent integrations.',
    'Because StealthRelay enforces Zero-Knowledge client-side encryption, encrypted vault plaintext cannot be accessed by servers without the holder master seed in local browser RAM.',
    '',
    '## Agent Audience & Supported Access Scope',
    '- **Public Documentation & Product Catalog (`anonymous` / unauthenticated):** Full read access to `/llms.txt`, `/llms-full.txt`, `/.well-known/search`, `/pricing`, `/security`, `/blog`, and `/.well-known/*` discovery endpoints.',
    '- **Support & Inquiry Creation (`POST /api/support/ticket`):** Protected by Cloudflare Turnstile for browser interactions or authenticated Helpdesk sessions.',
    '- **Authenticated Workspace & Billing APIs (`Authorization: Bearer <token>` or signed session cookie):** Scoped to `workspace:read`, `vault:meta`, `billing:read`, and `support:write` for user-authorized sessions.',
    '- **Zero-Knowledge Boundary:** Server endpoints never receive plaintext passwords or decrypted AES-256-GCM master seeds; E2EE payloads remain sealed client-side.',
    '',
    '## Discovery Metadata Locations',
    `- Protected Resource Metadata (RFC 9728): \`${baseUrl}/.well-known/oauth-protected-resource\``,
    `- Authorization Server Metadata (RFC 8414): \`${baseUrl}/.well-known/oauth-authorization-server\``,
    `- OpenID Connect Discovery: \`${baseUrl}/.well-known/openid-configuration\``,
    `- JSON Web Key Set: \`${baseUrl}/.well-known/jwks.json\``,
    `- Interactive Sign-In: \`${baseUrl}/login\``,
    `- Account Creation: \`${baseUrl}/signup\``,
    '',
    '## Supported Authentication Flows',
    '- **WebAuthn Passkeys & Hardware Keys (YubiKey):** Phishing-resistant public-key sign-in (`/api/auth/passkey/*`).',
    '- **TOTP Two-Factor Authentication & Email OTP:** Verified time-based codes and single-use verification tokens.',
    '- **Bearer Session / Workspace Tokens:** Passed via `Authorization: Bearer <token>` headers as declared in Protected Resource Metadata (`bearer_methods_supported: ["header"]`).',
    '',
    '## Registration & Provisioning Paths',
    `- Web Signup (plan & workspace selection): \`${baseUrl}/signup\``,
    `- Paid Checkout & Card Provisioning: \`${baseUrl}/checkout\``,
    `- MCP Streamable HTTP Server: \`${baseUrl}/mcp\``,
  ].join('\n');
}

export interface AgentSkillEntry {
  name: string;
  description: string;
  content: string;
}

export function getAgentSkills(baseUrl: string): Array<AgentSkillEntry & { digest: string; url: string }> {
  const rawSkills: AgentSkillEntry[] = [
    {
      name: 'stealthrelay-overview',
      description:
        'Explore StealthRelay’s 16 zero-knowledge encrypted products, post-quantum architecture, and documentation via agent search or llms-full.txt.',
      content: [
        '# StealthRelay Platform Overview Skill',
        '',
        'Use this skill when answering questions about StealthRelay’s zero-knowledge workspace suite, capabilities, or navigation.',
        '',
        '## Endpoints',
        `- **Site Search (Markdown):** \`GET ${baseUrl}/.well-known/search?q={query}\``,
        `- **Concise Context:** \`GET ${baseUrl}/llms.txt\``,
        `- **Complete Context:** \`GET ${baseUrl}/llms-full.txt\``,
        `- **MCP Server:** \`POST ${baseUrl}/mcp\` (\`tools/list\` includes \`search_stealthrelay\`, \`get_product_info\`, \`get_pricing_tiers\`, \`get_security_architecture\`)`,
        '',
        '## Usage Guidelines',
        '1. Send `Accept: text/markdown` to any public StealthRelay page to retrieve token-efficient Markdown.',
        '2. Prefer `GET /.well-known/search?q=<keywords>` over crawling multiple HTML pages.',
      ].join('\n'),
    },
    {
      name: 'stealthrelay-pricing',
      description:
        'Query StealthRelay Free, Starter, Pro, and Enterprise tiers, combined Stealth Vault storage quotas, workspace seat limits, and upgrade-only billing.',
      content: [
        '# StealthRelay Pricing & Workspace Licensing Skill',
        '',
        '## Tiers (All 16 Products Included)',
        '- **Free:** $0 forever — 1 workspace, 1 user, 2 GB combined storage',
        '- **Starter:** $15/seat/mo yearly ($19/seat/mo monthly) — 3 workspaces/seat, 5 users/ws, 100 GB combined storage/seat (scales proportionally)',
        '- **Pro:** $41/seat/mo yearly ($49/seat/mo monthly) — 5 workspaces/seat, 10 users/ws, 500 GB combined storage/seat (scales proportionally)',
        '- **Enterprise:** $79/seat/mo yearly ($99/seat/mo monthly) — 10 workspaces/seat, 30 users/ws, 3 TB combined storage/seat (scales proportionally)',
        '',
        '## Upgrade & Checkout Flow',
        `- Pricing Comparison (Markdown available): \`${baseUrl}/pricing\``,
        `- Upgrade Checkout: \`${baseUrl}/checkout?plan=PRO&billing=yearly&seats=1\``,
        '- Downgrades to lower tiers are disabled; paid accounts can upgrade tiers or add seats anytime.',
      ].join('\n'),
    },
    {
      name: 'stealthrelay-security',
      description:
        'Inspect StealthRelay post-quantum cryptography (ML-KEM-768/1024), AES-256-GCM encryption, GF(2^8) Shamir secret sharing, and zero-knowledge boundaries.',
      content: [
        '# StealthRelay Security Architecture Skill',
        '',
        '## Cryptographic Guarantees',
        '- **Asymmetric KEM:** NIST FIPS 203 ML-KEM-768 / ML-KEM-1024',
        '- **Payload Cipher:** Client-side WebCrypto AES-256-GCM in browser RAM',
        '- **Key Splitting:** 2-of-3 GF(2^8) Shamir Secret Sharing',
        '- **Authentication:** StealthRelay does not use Google / GitHub login by design. Sign-in is Passkey-only (WebAuthn / FIDO2 + TOTP 2FA). Unlock with RAM-only Vault PIN or Passkey. Recovery with 12-word Seed + Backup Email OTP + 48h hold.',
        '',
        '## Live Security & Status Endpoints',
        `- Security Page (Markdown): \`${baseUrl}/security\``,
        `- Live System Status JSON: \`${baseUrl}/api/status\``,
        `- Auth Documentation: \`${baseUrl}/auth.md\``,
      ].join('\n'),
    },
    {
      name: 'stealthrelay-support',
      description:
        'Guide users to submit encrypted support inquiries, billing questions, or enterprise workspace onboarding via the StealthRelay contact page.',
      content: [
        '# StealthRelay Support & Contact Skill',
        '',
        '## Contact Channels',
        `- **Web Contact Form (Cloudflare Turnstile Protected):** \`${baseUrl}/contact\``,
        '',
        '## Ticket Priority & Plan SLAs',
        '- Enterprise, Pro, Starter, and Free inquiries are automatically tagged with customer plan metadata and routed to priority queues (`LOW`, `MEDIUM`, `HIGH`, `URGENT`).',
      ].join('\n'),
    },
  ];

  return rawSkills.map((skill) => {
    const hex = sha256HexSync(skill.content);
    return {
      ...skill,
      url: `${baseUrl}/.well-known/agent-skills/${skill.name}/SKILL.md`,
      digest: `sha256:${hex}`,
    };
  });
}

export async function searchSiteForAgents(query: string, baseUrl: string, db?: any): Promise<string> {
  const normalizedQuery = String(query || '').trim();
  const terms = normalizedQuery
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 1);

  interface SearchDoc {
    title: string;
    url: string;
    snippet: string;
    keywords: string;
  }

  const docs: SearchDoc[] = [
    {
      title: 'StealthRelay — Zero-Knowledge Cryptographic Workspace',
      url: `${baseUrl}/`,
      snippet:
        'Unified suite of 16 post-quantum encrypted privacy, productivity, video meeting, chat, CRM, and e-signature tools backed by one pooled Stealth Vault storage quota.',
      keywords: 'stealthrelay home zero knowledge encryption workspace suite privacy products',
    },
    {
      title: 'StealthRelay Pricing & Workspace Plans (Free, Starter, Pro, Enterprise)',
      url: `${baseUrl}/pricing`,
      snippet:
        'Free ($0 forever, 2 GB, 1 user, 1 ws), Starter ($15/seat/mo yearly, $19 monthly, 100 GB/seat, 3 ws/seat, 5 users/ws), Pro ($41/seat/mo yearly, $49 monthly, 500 GB/seat, 5 ws/seat, 10 users/ws), Enterprise ($79/seat/mo yearly, $99 monthly, 3 TB/seat, 10 ws/seat, 30 users/ws).',
      keywords: 'pricing plans free starter pro enterprise cost stripe billing workspace storage upgrade',
    },
    {
      title: 'Security Architecture & Post-Quantum Cryptography',
      url: `${baseUrl}/security`,
      snippet:
        'NIST FIPS 203 ML-KEM-768 / ML-KEM-1024 key encapsulation, WebCrypto AES-256-GCM encryption in local RAM, GF(2^8) 2-of-3 Shamir secret sharing, EXIF metadata scrubbing, and Passkey-only authentication (no Google/GitHub SSO).',
      keywords: 'security cryptography ml-kem aes-256 shamir zero knowledge yubikey passkey audit compliance',
    },
    {
      title: 'Contact StealthRelay & Support',
      url: `${baseUrl}/contact`,
      snippet:
        'Contact StealthRelay engineering, security, and sales via Cloudflare Turnstile-protected contact form for prioritized ticket routing.',
      keywords: 'contact support helpdesk ticket sales enterprise turnstile',
    },
    {
      title: 'System Status & Edge Enclave Health',
      url: `${baseUrl}/status`,
      snippet:
        'Real-time operational health checks for edge routing proxy, encrypted metadata ledger, R2/B2 storage tiers, and cryptographic enclaves.',
      keywords: 'status health uptime outage monitoring api latency',
    },
    ...ALL_16_SOVEREIGN_PRODUCTS.map((p) => ({
      title: `${p.title} — ${p.badge}`,
      url: `${baseUrl}${p.productHref}`,
      snippet: `${p.tagline} ${p.desc}`,
      keywords: `${p.id} ${p.title.toLowerCase()} ${p.categoryLabel.toLowerCase()} ${p.badge.toLowerCase()} ${p.tagline.toLowerCase()}`,
    })),
  ];

  // Append published CMS blog posts when DB is available
  if (db) {
    try {
      const posts = await db
        .prepare(`SELECT slug, title, excerpt FROM cms_posts WHERE status = 'published' ORDER BY created_at DESC LIMIT 20`)
        .all();
      for (const row of (posts.results || []) as Array<any>) {
        if (row?.slug && row?.title) {
          docs.push({
            title: String(row.title),
            url: `${baseUrl}/blog/${row.slug}`,
            snippet: String(row.excerpt || row.title),
            keywords: `blog article ${String(row.title).toLowerCase()} ${String(row.excerpt || '').toLowerCase()}`,
          });
        }
      }
    } catch {}
  }

  const scored = docs
    .map((doc) => {
      const haystack = `${doc.title} ${doc.snippet} ${doc.keywords}`.toLowerCase();
      let score = 0;
      if (terms.length === 0) {
        score = 1;
      } else {
        for (const term of terms) {
          if (doc.title.toLowerCase().includes(term)) score += 3;
          if (doc.keywords.includes(term)) score += 2;
          if (haystack.includes(term)) score += 1;
        }
      }
      return { doc, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  const lines: string[] = [
    `# Search results for: "${normalizedQuery || 'StealthRelay Overview'}"`,
    '',
  ];

  if (scored.length === 0) {
    lines.push(
      `No direct keyword matches found for \`${normalizedQuery}\`. Try broader queries such as \`pricing\`, \`security\`, \`vault\`, \`relay\`, or \`contact\`, or inspect [llms-full.txt](${baseUrl}/llms-full.txt).`
    );
    return lines.join('\n');
  }

  const maxScore = Math.max(...scored.map((s) => s.score), 1);
  for (const { doc, score } of scored) {
    const norm = (score / maxScore).toFixed(3);
    lines.push(`## ${doc.title} (score: ${norm})`);
    lines.push('');
    lines.push(`- URL: ${doc.url}`);
    lines.push(`- Markdown: ${doc.url} (send \`Accept: text/markdown\`)`);
    lines.push('');
    lines.push(doc.snippet);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export async function buildMarkdownForPath(rawPath: string, baseUrl: string, db?: any): Promise<{
  markdown: string;
  found: boolean;
}> {
  const cleanPath = ('/' + String(rawPath || '/').replace(/^\/+/, '').replace(/\.md$/i, '')).replace(/\/+$/, '') || '/';

  if (cleanPath === '/' || cleanPath === '/index') {
    return {
      found: true,
      markdown: [
        buildSearchFrontmatter(
          baseUrl,
          'StealthRelay | Zero-Knowledge Cryptographic Workspace',
          '16 post-quantum encrypted productivity, storage, and communication products in one zero-knowledge suite.'
        ),
        '# StealthRelay — Zero-Knowledge Cryptographic Workspace',
        '',
        'StealthRelay unites **16 end-to-end encrypted products** under one master cryptographic seed and one combined Stealth Vault storage pool.',
        '',
        '## Encrypted Suite',
        ...ALL_16_SOVEREIGN_PRODUCTS.map(
          (p) => `- **[${p.title}](${baseUrl}${p.productHref})** (${p.badge}): ${p.tagline}`
        ),
        '',
        '## Plans & Storage',
        `- [Pricing & Plans](${baseUrl}/pricing): Free (1 WS, 2 GB) • Starter ($15/seat/mo: 3 WS, 5 users/ws, 100 GB) • Pro ($41/seat/mo: 5 WS, 10 users/ws, 500 GB) • Enterprise ($79/seat/mo: 10 WS, 30 users/ws, 3 TB)`,
        `- [Security Architecture](${baseUrl}/security): NIST FIPS 203 ML-KEM-768/1024 + AES-256-GCM + GF(2^8) Shamir · Passkey-Only (no Google/GitHub login)`,
        `- [Contact & Security Disclosure](${baseUrl}/contact): Turnstile-protected support & security form`,
        `- [Full Documentation](${baseUrl}/llms-full.txt)`,
      ].join('\n'),
    };
  }

  if (cleanPath === '/pricing') {
    const tierBlocks = (['FREE', 'STARTER', 'PRO', 'ELITE'] as const).map((key) => {
      const t = STEALTH_TIER_SPECS[key];
      const storageLabel = t.storageGb >= 1024 ? `${Math.round(t.storageGb / 1024)} TB` : `${t.storageGb} GB`;
      return [
        `### ${t.name}`,
        t.yearlyMonthlyUsd === 0
          ? '- Price: **$0 forever**'
          : `- Price: **$${t.yearlyMonthlyUsd}/seat/mo** billed yearly (or **$${t.monthlyUsd}/seat/mo** billed monthly)`,
        `- Workspaces Included per Seat: **${t.workspacesPerSeat} workspace(s)** (scales proportionally with additional seats)`,
        `- Combined Stealth Vault Storage per Seat: **${storageLabel}** (scales proportionally with additional seats)`,
        `- Capacity: Up to **${t.maxUsersPerWorkspace} user(s) per workspace** (**${t.maxTotalUsersPerSeat} distinct users max per seat**)`,
        '- Included Products: All 16 StealthRelay products unlocked',
      ].join('\n');
    });

    return {
      found: true,
      markdown: [
        buildSearchFrontmatter(
          baseUrl,
          'StealthRelay Pricing & Workspace Plans',
          'Transparent per-workspace plans: Free, Starter, Pro, and Enterprise with pooled Stealth Vault storage.'
        ),
        '# StealthRelay Pricing',
        '',
        'Every plan unlocks all 16 zero-knowledge StealthRelay applications. Upgrades and additional workspaces are supported at any time; downgrades are blocked.',
        '',
        ...tierBlocks,
        '',
        `- Checkout URL: ${baseUrl}/checkout?plan=PRO&billing=yearly&workspaces=1`,
      ].join('\n\n'),
    };
  }

  if (cleanPath === '/security') {
    return {
      found: true,
      markdown: [
        buildSearchFrontmatter(
          baseUrl,
          'StealthRelay Security & Post-Quantum Architecture',
          'Technical breakdown of ML-KEM-768/1024, WebCrypto AES-256-GCM, GF(2^8) Shamir secret sharing, and zero-knowledge guarantees.'
        ),
        '# StealthRelay Security Architecture',
        '',
        '- **Post-Quantum Key Encapsulation:** NIST FIPS 203 ML-KEM-768 / ML-KEM-1024.',
        '- **Client-Side Symmetric Sealing:** WebCrypto AES-256-GCM executed strictly in local browser RAM before upload.',
        '- **2-of-3 GF(2^8) Shamir Secret Sharing:** Shards split across device enclave, recovery shard, and encrypted server metadata.',
        '- **Hardware Authentication:** FIDO2/WebAuthn Passkeys, YubiKey, and TOTP 2FA.',
        '- **Metadata Bleaching:** Client-side RAM stripping of EXIF, GPS, and device headers prior to sealing.',
      ].join('\n'),
    };
  }

  if (cleanPath === '/contact') {
    return {
      found: true,
      markdown: [
        buildSearchFrontmatter(
          baseUrl,
          'Contact StealthRelay & Helpdesk',
          'Reach StealthRelay support, billing, security teams, or enterprise onboarding.'
        ),
        '# Contact StealthRelay',
        '',
        '- **Direct Email:** `noreply@example.com` (ingested directly into StealthRelay Helpdesk)',
        `- **Web Form:** ${baseUrl}/contact (protected by Cloudflare Turnstile)`,
        '- **Supported Priorities:** `LOW`, `MEDIUM`, `HIGH`, `URGENT`',
        '- **Fields:** Full Name, Work Email, Company, Workspaces Needed, Urgency/Priority, Plan/Topic, Subject, Message',
      ].join('\n'),
    };
  }

  if (cleanPath.startsWith('/products/')) {
    const slug = cleanPath.replace('/products/', '').trim();
    const product = ALL_16_SOVEREIGN_PRODUCTS.find((p) => p.id === slug || p.productHref === cleanPath);
    if (product) {
      return {
        found: true,
        markdown: [
          buildSearchFrontmatter(baseUrl, product.title, product.tagline),
          `# ${product.title}`,
          '',
          `> ${product.tagline}`,
          '',
          `- **Category:** ${product.categoryLabel}`,
          `- **Security Primitive:** ${product.badge}`,
          `- **Workspace Route:** ${baseUrl}${product.href}`,
          '',
          product.desc,
        ].join('\n'),
      };
    }
  }

  if (cleanPath === '/blog' || cleanPath.startsWith('/blog/')) {
    if (db) {
      try {
        if (cleanPath === '/blog') {
          const rows = await db
            .prepare(`SELECT slug, title, excerpt FROM cms_posts WHERE status = 'published' ORDER BY created_at DESC LIMIT 20`)
            .all();
          const items = (rows.results || []) as Array<any>;
          return {
            found: true,
            markdown: [
              buildSearchFrontmatter(baseUrl, 'StealthRelay Briefing Room (Blog)', 'Cryptographic engineering briefings and privacy updates.'),
              '# StealthRelay Blog & Briefings',
              '',
              ...items.map((r) => `- **[${r.title}](${baseUrl}/blog/${r.slug})**: ${r.excerpt || ''}`),
            ].join('\n'),
          };
        }
        const slug = cleanPath.replace('/blog/', '').trim();
        const post: any = await db
          .prepare(`SELECT title, excerpt, content FROM cms_posts WHERE slug = ? AND status = 'published'`)
          .bind(slug)
          .first();
        if (post) {
          const stripped = String(post.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
          return {
            found: true,
            markdown: [
              buildSearchFrontmatter(baseUrl, post.title, post.excerpt || post.title),
              `# ${post.title}`,
              '',
              post.excerpt || '',
              '',
              stripped,
            ].join('\n'),
          };
        }
      } catch {}
    }
  }

  // Fallback for any other valid page (serves concise contextual Markdown referencing search)
  return {
    found: true,
    markdown: [
      buildSearchFrontmatter(baseUrl, `StealthRelay — ${cleanPath}`, 'Zero-Knowledge Cryptographic Workspace'),
      `# StealthRelay (${cleanPath})`,
      '',
      `Explore StealthRelay's 16 post-quantum encrypted applications at [${baseUrl}](${baseUrl}).`,
      '',
      `- Full Site Index: [${baseUrl}/llms-full.txt](${baseUrl}/llms-full.txt)`,
      `- Search Content: \`GET ${baseUrl}/.well-known/search?q={query}\``,
    ].join('\n'),
  };
}
