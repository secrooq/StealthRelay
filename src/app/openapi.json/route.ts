import { NextResponse } from 'next/server';
import { resolveSiteOrigin } from '@/lib/agentContent';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const origin = resolveSiteOrigin(req);

  const spec = {
    openapi: '3.1.0',
    info: {
      title: 'StealthRelay API & Agent Discovery Specification',
      version: '1.0.0',
      description:
        'Public & authenticated APIs for StealthRelay zero-knowledge workspace operations, Helpdesk ticket intake, subscription billing, system health, and AI agent search.',
      contact: {
        name: 'StealthRelay Support',
        email: 'info@stealthrelay.com',
        url: `${origin}/contact`,
      },
    },
    servers: [
      {
        url: origin,
        description: 'Production StealthRelay Edge Server',
      },
    ],
    paths: {
      '/.well-known/search': {
        get: {
          summary: 'Search StealthRelay content for AI agents',
          parameters: [
            {
              name: 'q',
              in: 'query',
              required: false,
              schema: { type: 'string' },
              description: 'Keywords or natural-language search query',
            },
          ],
          responses: {
            '200': {
              description: 'Relevant results returned as Markdown or JSON',
            },
          },
        },
      },
      '/api/status': {
        get: {
          summary: 'Operational health check for StealthRelay edge enclaves and storage fabric',
          responses: {
            '200': {
              description: 'Operational status payload',
            },
          },
        },
      },
      '/api/support/ticket': {
        post: {
          summary: 'Submit Helpdesk ticket from public Contact page (Cloudflare Turnstile protected)',
          responses: {
            '200': {
              description: 'Helpdesk ticket created with SR-XXXX identifier',
            },
          },
        },
      },
      '/api/billing/manage': {
        get: {
          summary: 'Retrieve authenticated workspace plan limits, payment methods, and invoices',
          responses: {
            '200': { description: 'Billing state payload' },
            '401': { description: 'Authentication required' },
          },
        },
        post: {
          summary: 'Upgrade subscription tier or provision additional workspaces (no downgrades)',
          responses: {
            '200': { description: 'Plan upgraded or workspace capacity provisioned' },
            '400': { description: 'Invalid request or downgrade blocked (DOWNGRADE_NOT_ALLOWED)' },
          },
        },
      },
      '/mcp': {
        post: {
          summary: 'StealthRelay Model Context Protocol (MCP) Streamable HTTP JSON-RPC endpoint',
          responses: {
            '200': { description: 'JSON-RPC 2.0 response' },
          },
        },
      },
    },
  };

  return NextResponse.json(spec, {
    status: 200,
    headers: {
      'Content-Type': 'application/openapi+json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
