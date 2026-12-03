import { NextResponse } from 'next/server';
import { buildAuthMd, estimateMarkdownTokens, resolveSiteOrigin } from '@/lib/agentContent';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const baseUrl = resolveSiteOrigin(req);
  const body = buildAuthMd(baseUrl);
  const tokens = estimateMarkdownTokens(body);

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'x-markdown-tokens': String(tokens),
      'Content-Signal': 'ai-train=yes, search=yes, ai-input=yes',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
