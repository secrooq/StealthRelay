import { NextResponse } from 'next/server';
import { resolveSiteOrigin } from '@/lib/agentContent';


export async function GET(req: Request) {
  const origin = resolveSiteOrigin(req);

  const manifest = {
    spec: 'webmcp/0.1',
    name: 'StealthRelay Web Tools',
    description:
      'Browser-callable WebMCP tools for searching StealthRelay documentation, reading pages in Markdown, inspecting pricing plans, and exploring all 16 encrypted products.',
    tools: [
      {
        name: 'search',
        title: 'Search StealthRelay',
        description: 'Full-text search across StealthRelay products, security architecture, pricing, and blog briefings.',
        url: `${origin}/.well-known/search?q={query}`,
        method: 'GET',
        parameters: [
          {
            name: 'q',
            type: 'string',
            description: 'Search keywords or natural-language question',
          },
        ],
      },
      {
        name: 'read_page',
        title: 'Read a StealthRelay page in Markdown',
        description: 'Fetch the machine-readable Markdown version of any StealthRelay public page.',
        url: `${origin}/api/agent-markdown?path=/{path}`,
        method: 'GET',
        parameters: [
          {
            name: 'path',
            type: 'string',
            description: 'Public route path such as pricing, security, contact, or products/vault',
          },
        ],
      },
      {
        name: 'get_pricing_tiers',
        title: 'Get StealthRelay Pricing Tiers',
        description: 'Return Free, Starter, Pro, and Enterprise storage pools, seat limits, and upgrade rules.',
        url: `${origin}/pricing`,
        method: 'GET',
      },
    ],
  };

  return NextResponse.json(manifest, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
