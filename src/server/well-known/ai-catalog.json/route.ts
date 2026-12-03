import { NextResponse } from 'next/server';
import { resolveSiteOrigin } from '@/lib/agentContent';


export async function GET(req: Request) {
  const origin = resolveSiteOrigin(req);
  let fqdn = 'stealthrelay.com';
  try {
    fqdn = new URL(origin).hostname;
  } catch {}

  const catalog = {
    specVersion: '1.0',
    host: {
      displayName: 'StealthRelay',
      identifier: `did:web:${fqdn}`,
      documentationUrl: `${origin}/llms.txt`,
    },
    entries: [
      {
        identifier: `urn:air:${fqdn}:api:openapi`,
        displayName: 'StealthRelay REST & Discovery OpenAPI Spec',
        type: 'application/vnd.oai.openapi+json',
        url: `${origin}/openapi.json`,
        description:
          'OpenAPI 3.1 specification covering StealthRelay agent search, status checks, support tickets, billing, and MCP endpoint.',
        tags: ['stealthrelay', 'api', 'openapi'],
        representativeQueries: [
          'What public REST endpoints does StealthRelay expose?',
          'How do I check StealthRelay service status or submit a support inquiry?',
        ],
      },
      {
        identifier: `urn:air:${fqdn}:mcp:server-card`,
        displayName: 'StealthRelay MCP Server Card',
        type: 'application/mcp-server-card+json',
        url: `${origin}/.well-known/mcp/server-card.json`,
        description:
          'Streamable HTTP Model Context Protocol server card exposing search, pricing, product, and security architecture tools.',
        tags: ['stealthrelay', 'mcp', 'tools'],
        representativeQueries: [
          'How do AI agents connect to the StealthRelay MCP server?',
          'What MCP tools does StealthRelay expose?',
        ],
      },
      {
        identifier: `urn:air:${fqdn}:skills:index`,
        displayName: 'StealthRelay Agent Skills Discovery Index',
        type: 'application/agent-skills+json',
        url: `${origin}/.well-known/agent-skills/index.json`,
        description:
          'Verified v0.2.0 discovery index of StealthRelay SKILL.md modules covering overview, pricing, security, and support.',
        tags: ['stealthrelay', 'agent-skills', 'security'],
        representativeQueries: [
          'What agent skills does StealthRelay publish?',
          'How does StealthRelay pricing and workspace quota splitting work?',
        ],
      },
      {
        identifier: `urn:air:${fqdn}:docs:llms-txt`,
        displayName: 'StealthRelay LLM Reference Index (llms.txt)',
        type: 'text/plain',
        url: `${origin}/llms.txt`,
        description:
          'Concise Markdown index covering all 16 encrypted StealthRelay products, cryptographic primitives, and pricing tiers.',
        tags: ['stealthrelay', 'documentation', 'llms.txt'],
        representativeQueries: [
          'Summarize StealthRelay’s 16 zero-knowledge products',
          'Compare StealthRelay Free, Starter, Pro, and Enterprise plans',
        ],
      },
    ],
  };

  return NextResponse.json(catalog, {
    status: 200,
    headers: {
      'Content-Type': 'application/ai-catalog+json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
