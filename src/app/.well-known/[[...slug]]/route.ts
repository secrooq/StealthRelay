import { NextRequest, NextResponse } from "next/server";
import * as r1 from "@/server/well-known/agent-skills/[skill]/SKILL.md/route";
import * as r2 from "@/server/well-known/agent-skills/index.json/route";
import * as r8 from "@/server/well-known/mcp/server-card.json/route";
import * as r0 from "@/server/well-known/agent-card.json/route";
import * as r3 from "@/server/well-known/agent.json/route";
import * as r4 from "@/server/well-known/agents.json/route";
import * as r5 from "@/server/well-known/ai-catalog.json/route";
import * as r6 from "@/server/well-known/api-catalog/route";
import * as r7 from "@/server/well-known/jwks.json/route";
import * as r9 from "@/server/well-known/oauth-authorization-server/route";
import * as r10 from "@/server/well-known/oauth-protected-resource/route";
import * as r11 from "@/server/well-known/openid-configuration/route";
import * as r12 from "@/server/well-known/search/route";
import * as r13 from "@/server/well-known/webmcp.json/route";

export const runtime = 'nodejs';
export const dynamic = "force-dynamic";

type RouteModule = Record<string, ((req: NextRequest, context?: any) => Promise<Response> | Response) | undefined>;

const ROUTES: Array<{ segs: string[]; mod: RouteModule }> = [
  { segs: ["agent-skills","[skill]","SKILL.md"], mod: r1 },
  { segs: ["agent-skills","index.json"], mod: r2 },
  { segs: ["mcp","server-card.json"], mod: r8 },
  { segs: ["agent-card.json"], mod: r0 },
  { segs: ["agent.json"], mod: r3 },
  { segs: ["agents.json"], mod: r4 },
  { segs: ["ai-catalog.json"], mod: r5 },
  { segs: ["api-catalog"], mod: r6 },
  { segs: ["jwks.json"], mod: r7 },
  { segs: ["oauth-authorization-server"], mod: r9 },
  { segs: ["oauth-protected-resource"], mod: r10 },
  { segs: ["openid-configuration"], mod: r11 },
  { segs: ["search"], mod: r12 },
  { segs: ["webmcp.json"], mod: r13 }
];

function matchRoute(patternSegs: string[], actualSegs: string[]): Record<string, string | string[]> | null {
  const params: Record<string, string | string[]> = {};
  let i = 0;
  for (; i < patternSegs.length; i++) {
    const pat = patternSegs[i];
    if (pat.startsWith("[[...") && pat.endsWith("]]")) {
      const name = pat.slice(5, -2);
      params[name] = actualSegs.slice(i);
      return params;
    }
    if (pat.startsWith("[...") && pat.endsWith("]")) {
      const name = pat.slice(4, -1);
      if (i >= actualSegs.length) return null;
      params[name] = actualSegs.slice(i);
      return params;
    }
    if (i >= actualSegs.length) return null;
    if (pat.startsWith("[") && pat.endsWith("]")) {
      params[pat.slice(1, -1)] = actualSegs[i];
    } else if (pat !== actualSegs[i]) {
      return null;
    }
  }
  return i === actualSegs.length ? params : null;
}

async function dispatch(
  req: NextRequest,
  context: { params: Promise<{ slug?: string[] }> },
  method: string
) {
  const { slug = [] } = await context.params;
  for (const entry of ROUTES) {
    const params = matchRoute(entry.segs, slug);
    if (!params) continue;
    const fn = entry.mod[method] || (method === "HEAD" ? entry.mod.GET : undefined);
    if (!fn) {
      return NextResponse.json({ error: "Method Not Allowed" }, { status: 405 });
    }
    return fn(req, { params: Promise.resolve(params) });
  }
  return NextResponse.json({ error: "Not Found" }, { status: 404 });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "GET");
}
export async function POST(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "POST");
}
export async function PUT(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "PUT");
}
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "PATCH");
}
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "DELETE");
}
export async function OPTIONS(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "OPTIONS");
}
export async function HEAD(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "HEAD");
}
