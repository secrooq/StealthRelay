import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  buildMarkdownForPath,
  estimateMarkdownTokens,
  resolveSiteOrigin,
} from '@/lib/agentContent';


export async function GET(req: NextRequest) {
  const origin = resolveSiteOrigin(req);
  const requestedPath = req.nextUrl.searchParams.get('path') || '/';

  let db: any = undefined;
  try {
    db = getDb();
  } catch {}

  const { markdown } = await buildMarkdownForPath(requestedPath, origin, db);
  const tokens = estimateMarkdownTokens(markdown);

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      'x-markdown-tokens': String(tokens),
      'Content-Signal': 'ai-train=yes, search=yes, ai-input=yes',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=60',
    },
  });
}
