import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ALL_16_SOVEREIGN_PRODUCTS } from '@/data/products16';
import { STEALTH_TIER_SPECS } from '@/lib/plans';
import { resolveSiteOrigin, searchSiteForAgents } from '@/lib/agentContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MCP_TOOLS = [
  {
    name: 'search_stealthrelay',
    description: 'Search StealthRelay products, pricing plans, cryptography docs, and published articles.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keywords or natural-language question' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_pricing_tiers',
    description: 'Retrieve StealthRelay Free, Starter, Pro, and Enterprise plans, storage limits, and upgrade-only rules.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'get_product_info',
    description: 'Get details for any of StealthRelay’s 16 encrypted applications.',
    inputSchema: {
      type: 'object',
      properties: {
        productId: {
          type: 'string',
          description: 'Optional product slug (e.g. vault, relay, vanish, pass, writer, sign)',
        },
      },
    },
  },
  {
    name: 'get_security_architecture',
    description: 'Retrieve StealthRelay’s cryptographic specification (ML-KEM-768/1024, AES-256-GCM, GF(2^8) Shamir).',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

export async function GET(req: NextRequest) {
  const origin = resolveSiteOrigin(req);
  return NextResponse.json(
    {
      name: 'stealthrelay',
      version: '1.0.0',
      protocolVersion: '2025-06-18',
      transport: 'streamable-http',
      endpoint: `${origin}/mcp`,
      serverCard: `${origin}/.well-known/mcp/server-card.json`,
      tools: MCP_TOOLS.map((t) => t.name),
    },
    {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
      },
    }
  );
}

export async function POST(req: NextRequest) {
  const origin = resolveSiteOrigin(req);
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
      { status: 400 }
    );
  }

  const id = body?.id ?? null;
  const method = String(body?.method || '');

  if (method === 'initialize') {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-06-18',
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'stealthrelay', version: '1.0.0' },
        },
      },
      { headers: { 'Access-Control-Allow-Origin': '*' } }
    );
  }

  if (method === 'notifications/initialized' || method === 'ping') {
    return NextResponse.json(
      { jsonrpc: '2.0', id, result: {} },
      { headers: { 'Access-Control-Allow-Origin': '*' } }
    );
  }

  if (method === 'tools/list') {
    return NextResponse.json(
      { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } },
      { headers: { 'Access-Control-Allow-Origin': '*' } }
    );
  }

  if (method === 'tools/call') {
    const toolName = String(body?.params?.name || '');
    const args = body?.params?.arguments || {};

    if (toolName === 'search_stealthrelay') {
      let db: any = undefined;
      try {
        db = getDb();
      } catch {}
      const text = await searchSiteForAgents(String(args.query || ''), origin, db);
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text }] },
      });
    }

    if (toolName === 'get_pricing_tiers') {
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  currency: 'USD',
                  upgradeOnly: true,
                  tiers: STEALTH_TIER_SPECS,
                  checkoutUrl: `${origin}/checkout`,
                },
                null,
                2
              ),
            },
          ],
        },
      });
    }

    if (toolName === 'get_product_info') {
      const pid = String(args.productId || '').trim().toLowerCase();
      const matches = pid
        ? ALL_16_SOVEREIGN_PRODUCTS.filter((p) => p.id === pid || p.title.toLowerCase().includes(pid))
        : ALL_16_SOVEREIGN_PRODUCTS;
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(matches, null, 2) }],
        },
      });
    }

    if (toolName === 'get_security_architecture') {
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  postQuantumKem: 'NIST FIPS 203 ML-KEM-768 / ML-KEM-1024',
                  symmetricCipher: 'WebCrypto AES-256-GCM (client browser RAM)',
                  keySharing: 'GF(2^8) 2-of-3 Shamir Secret Sharing',
                  metadataPrivacy: 'Client-side RAM EXIF/header stripping',
                  authentication: 'WebAuthn Passkeys, Hardware YubiKey, TOTP 2FA, Email OTP',
                  architectureUrl: `${origin}/security`,
                },
                null,
                2
              ),
            },
          ],
        },
      });
    }

    return NextResponse.json(
      { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${toolName}` } },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } },
    { status: 404 }
  );
}
