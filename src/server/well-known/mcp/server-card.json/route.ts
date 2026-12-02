import { NextResponse } from 'next/server';
import { resolveSiteOrigin } from '@/lib/agentContent';


export async function GET(req: Request) {
  const origin = resolveSiteOrigin(req);

  const serverCard = {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: 'com.stealthrelay/workspace-mcp',
    title: 'StealthRelay MCP Server',
    version: '1.0.0',
    description:
      'Model Context Protocol (MCP) server for discovering StealthRelay’s 16 zero-knowledge encrypted applications, pricing tiers, cryptographic architecture, and searchable documentation.',
    websiteUrl: `${origin}/`,
    serverInfo: {
      name: 'stealthrelay',
      version: '1.0.0',
    },
    transport: {
      type: 'streamable-http',
      endpoint: `${origin}/mcp`,
    },
    remotes: [
      {
        type: 'streamable-http',
        url: `${origin}/mcp`,
        supportedProtocolVersions: ['2025-06-18', '2025-03-26'],
      },
    ],
    capabilities: {
      tools: { listChanged: false },
      resources: { subscribe: false, listChanged: false },
      prompts: { listChanged: false },
    },
    _meta: {
      websiteContent: {
        llmsTxtUrl: `${origin}/llms.txt`,
        llmsFullTxtUrl: `${origin}/llms-full.txt`,
        searchEndpointUrl: `${origin}/.well-known/search?q={query}`,
        webMcpManifestUrl: `${origin}/.well-known/webmcp.json`,
      },
    },
  };

  return NextResponse.json(serverCard, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
