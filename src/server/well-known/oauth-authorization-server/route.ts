import { NextResponse } from 'next/server';
import { resolveSiteOrigin } from '@/lib/agentContent';


export async function GET(req: Request) {
  const origin = resolveSiteOrigin(req);

  const metadata = {
    issuer: origin,
    authorization_endpoint: `${origin}/login`,
    token_endpoint: `${origin}/api/auth/callback/credentials`,
    jwks_uri: `${origin}/.well-known/jwks.json`,
    registration_endpoint: `${origin}/signup`,
    scopes_supported: ['openid', 'profile', 'email', 'workspace:read', 'vault:meta', 'billing:read', 'support:write'],
    response_types_supported: ['code', 'token'],
    grant_types_supported: ['authorization_code', 'client_credentials'],
    token_endpoint_auth_methods_supported: ['client_secret_post', 'private_key_jwt', 'none'],
    code_challenge_methods_supported: ['S256'],
    service_documentation: `${origin}/auth.md`,
  };

  return NextResponse.json(metadata, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
