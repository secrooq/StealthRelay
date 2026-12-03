import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  estimateMarkdownTokens,
  resolveSiteOrigin,
  searchSiteForAgents,
} from '@/lib/agentContent';


export async function GET(req: NextRequest) {
  const origin = resolveSiteOrigin(req);
  const query = req.nextUrl.searchParams.get('q') || '';
  const accept = req.headers.get('accept') || '';

  let db: any = undefined;
  try {
    db = getDb();
  } catch {}

  const markdown = await searchSiteForAgents(query, origin, db);
  const tokens = estimateMarkdownTokens(markdown);

  if (accept.includes('application/json') && !accept.includes('text/markdown')) {
    return NextResponse.json(
      {
        query: query || 'StealthRelay Overview',
        endpoint: `${origin}/.well-known/search?q={query}`,
        markdown,
      },
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Accept-Query': 'text/plain, application/json',
          Vary: 'Accept',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );
  }

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Accept-Query': 'text/plain, application/json',
      'x-markdown-tokens': String(tokens),
      'Content-Signal': 'ai-train=yes, search=yes, ai-input=yes',
      Vary: 'Accept',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=60',
    },
  });
}
