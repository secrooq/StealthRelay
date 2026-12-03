import { NextResponse } from 'next/server';
import { ALL_16_SOVEREIGN_PRODUCTS } from '@/data/products16';
import { resolveSiteOrigin } from '@/lib/agentContent';


export async function GET(req: Request) {
  const origin = resolveSiteOrigin(req);

  const doc = {
    $schema: 'https://agentprotocol.ai/schemas/agents.json',
    version: '1.0.0',
    siteInfo: {
      name: 'StealthRelay',
      description:
        'Zero-knowledge, post-quantum encrypted productivity, storage, meeting, chat, CRM, and e-signature suite.',
      logoUrl: `${origin}/icon-192.png`,
      primaryUrl: origin,
    },
    aiContent: {
      llmsTxt: `${origin}/llms.txt`,
      llmsFullTxt: `${origin}/llms-full.txt`,
      searchApi: `${origin}/.well-known/search?q={query}`,
      markdownNegotiation: {
        description: 'Send Accept: text/markdown to any public StealthRelay route to receive Markdown.',
        examples: [
          `${origin}/`,
          `${origin}/pricing`,
          `${origin}/security`,
          `${origin}/contact`,
          `${origin}/products/vault`,
        ],
      },
    },
    capabilities: [
      {
        name: 'SearchSite',
        description: 'Search StealthRelay products, security specs, pricing, and briefings',
        endpoint: `${origin}/.well-known/search?q={query}`,
        method: 'GET',
        contentType: 'text/markdown',
      },
      {
        name: 'GetLLMContext',
        description: 'Returns concise curated overview for AI/LLM consumption',
        endpoint: `${origin}/llms.txt`,
        method: 'GET',
        contentType: 'text/plain',
      },
      {
        name: 'GetFullContext',
        description: 'Returns complete expanded documentation inline',
        endpoint: `${origin}/llms-full.txt`,
        method: 'GET',
        contentType: 'text/markdown',
      },
      {
        name: 'GetProductInfo',
        description: 'Returns Markdown documentation for any StealthRelay product slug',
        endpoint: `${origin}/products/{slug}`,
        method: 'GET',
        contentType: 'text/markdown',
        parameters: {
          slug: {
            type: 'string',
            enum: ALL_16_SOVEREIGN_PRODUCTS.map((p) => p.id),
          },
        },
      },
    ],
  };

  return NextResponse.json(doc, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
