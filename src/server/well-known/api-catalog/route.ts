import { NextResponse } from 'next/server';
import { resolveSiteOrigin } from '@/lib/agentContent';


export async function GET(req: Request) {
  const origin = resolveSiteOrigin(req);

  const catalog = {
    linkset: [
      {
        anchor: `${origin}/api/`,
        'service-desc': [
          {
            href: `${origin}/openapi.json`,
            type: 'application/openapi+json',
          },
        ],
        'service-doc': [
          {
            href: `${origin}/llms-full.txt`,
            type: 'text/markdown',
          },
        ],
        status: [
          {
            href: `${origin}/api/status`,
            type: 'application/json',
          },
        ],
      },
      {
        anchor: `${origin}/mcp`,
        'service-desc': [
          {
            href: `${origin}/.well-known/mcp/server-card.json`,
            type: 'application/json',
          },
        ],
        'service-doc': [
          {
            href: `${origin}/llms.txt`,
            type: 'text/plain',
          },
        ],
      },
      {
        anchor: `${origin}/.well-known/search`,
        'service-doc': [
          {
            href: `${origin}/llms.txt`,
            type: 'text/plain',
          },
        ],
        'service-desc': [
          {
            href: `${origin}/openapi.json`,
            type: 'application/openapi+json',
          },
        ],
      },
    ],
  };

  return NextResponse.json(catalog, {
    status: 200,
    headers: {
      'Content-Type': 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
