import { NextResponse } from 'next/server';
import { resolveSiteOrigin } from '@/lib/agentContent';


export async function GET(req: Request) {
  const origin = resolveSiteOrigin(req);

  const prm = {
    resource: origin,
    resource_name: 'StealthRelay Zero-Knowledge Workspace API',
    authorization_servers: [origin],
    jwks_uri: `${origin}/.well-known/jwks.json`,
    scopes_supported: ['workspace:read', 'vault:meta', 'billing:read', 'support:write'],
    bearer_methods_supported: ['header'],
    resource_documentation: `${origin}/auth.md`,
  };

  return NextResponse.json(prm, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
