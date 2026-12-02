import { NextResponse } from 'next/server';
import { getAgentSkills, resolveSiteOrigin } from '@/lib/agentContent';


export async function GET(
  req: Request,
  context: { params: Promise<{ skill: string }> }
) {
  const { skill } = await context.params;
  const origin = resolveSiteOrigin(req);
  const match = getAgentSkills(origin).find((s) => s.name === skill);

  if (!match) {
    return new NextResponse('Skill not found', { status: 404 });
  }

  return new NextResponse(match.content, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
